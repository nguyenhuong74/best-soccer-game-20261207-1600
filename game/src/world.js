// Sunset Strikers — the match itself.
//
// world.js owns the state every other module reads: the players, the
// ball, the score, the clock and the phase of the match. It steps the
// physics (dribbling, passes, rising shots, tackles) and decides when
// the ball is a goal, a throw-in or a goal kick, and when the match
// ends. It never draws anything and never reads the keyboard: the AI
// and the human player tell it where to run through `movePlayer`.

import {
  PITCH, GOAL, MATCH_SECONDS, PLAYER_RADIUS, BALL_RADIUS,
  WALK_SPEED, SPRINT_SPEED, AI_SPEED, GK_SPEED,
  STAMINA_MAX, STAMINA_DRAIN, STAMINA_REGEN, STAMINA_SPRINT_FLOOR,
  PASS_SPEED, SHOT_SPEED, SHOT_LIFT, CLEAR_SPEED,
  BALL_FRICTION, BALL_STOP, GRAVITY,
  TRAP_RADIUS, TACKLE_RADIUS, TACKLE_COOLDOWN,
  CELEBRATION_SECONDS, RESTART_FREEZE,
  TEAMS, FORMATION, SHIRT_NUMBERS, THROW_IN_SPOT_MARGIN,
} from './config.js';
import { makeRng, randomPick } from './random.js';

// Phases the match moves through. 'title' waits for kick-off, 'play'
// is live, 'goal' is the celebration after a goal, 'fulltime' is the
// result screen. `paused` is a flag on top of 'play'.
export const PHASES = ['title', 'play', 'goal', 'fulltime'];

export function createWorld(seed) {
  const rng = makeRng(seed);
  const world = {
    rng,
    phase: 'title',
    paused: false,
    clock: MATCH_SECONDS,
    score: { home: 0, away: 0 },
    players: [],
    ball: null,
    controlled: null,
    // Who kicked off last, so the conceding team restarts.
    kickoffTeam: 'home',
    celebrateTimer: 0,
    celebrateScorer: null,
    freezeTimer: 0,
    banner: null,
    bannerTimer: 0,
    crowdExcite: 0,
    confetti: [],
    // Crowd dots are fixed for the match so the stands don't shimmer.
    crowd: [],
    stats: { passes: 0, shots: 0, tackles: 0, goals: 0 },
    elapsed: 0,
    // The last player to touch the ball, for throw-ins.
    lastTouch: null,
    // Goal flash: which goal just scored, for the renderer's glow.
    goalFlash: 0,
    goalFlashTeam: null,
  };
  resetMatch(world);
  buildCrowd(world);
  return world;
}

// Put every player on their formation spot and the ball on the spot.
export function resetMatch(world) {
  world.players = [];
  for (const [teamKey, team] of Object.entries(TEAMS)) {
    FORMATION.forEach((spot, i) => {
      const x = team.attacks === 1
        ? PITCH.x + spot.x * PITCH.width
        : PITCH.x + (1 - spot.x) * PITCH.width;
      const y = PITCH.y + spot.y * PITCH.height;
      world.players.push({
        team: teamKey,
        index: i,
        role: spot.role,
        number: SHIRT_NUMBERS[teamKey][i],
        x, y,
        homeX: x, homeY: y,
        vx: 0, vy: 0,
        facing: team.attacks,
        facingY: 0,
        stamina: STAMINA_MAX,
        sprinting: false,
        speed: 0,
        tackleTimer: 0,
        stumbleTimer: 0,
        noTrapTimer: 0,
        hasBall: false,
        skin: team.skin[i % team.skin.length],
      });
    });
  }
  world.ball = {
    x: PITCH.x + PITCH.width / 2,
    y: PITCH.y + PITCH.height / 2,
    z: 0, vx: 0, vy: 0, vz: 0,
    owner: null,
    spin: 0,
  };
  world.controlled = world.players.find((p) => p.team === 'home' && p.role === 'fw');
  world.ball.owner = world.players.find((p) => p.team === 'home' && p.role === 'fw');
  world.ball.owner.hasBall = true;
  world.lastTouch = world.ball.owner;
}

// Fixed crowd dots for the two stands, with a home colour each.
function buildCrowd(world) {
  const rng = makeRng(20261207);
  const dots = [];
  const rows = [
    { y0: 12, y1: 88, count: 260 },
    { y0: 636, y1: 708, count: 260 },
  ];
  const colors = ['#ffd166', '#ef476f', '#06d6a0', '#f8f9fa', '#ff9f1c', '#8ecae6', '#fb8500', '#e0aaff', '#caffbf', '#ffc6ff'];
  for (const row of rows) {
    for (let i = 0; i < row.count; i++) {
      dots.push({
        x: 30 + rng() * (1280 - 60),
        y: row.y0 + rng() * (row.y1 - row.y0),
        r: 3 + rng() * 3.5,
        color: colors[Math.floor(rng() * colors.length)],
        bob: rng() * Math.PI * 2,
        bobSpeed: 2 + rng() * 3,
      });
    }
  }
  world.crowd = dots;
}

// The player on `team` closest to the ball, for switching control.
export function nearestToBall(world, team, roleFilter) {
  let best = null;
  let bestDist = Infinity;
  for (const p of world.players) {
    if (p.team !== team) continue;
    if (roleFilter && !roleFilter(p)) continue;
    const d = Math.hypot(p.x - world.ball.x, p.y - world.ball.y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

// Move a player by a unit direction for one step, with stamina.
// `speedOverride` (the keeper's dive, a chase) replaces the role speed.
export function movePlayer(world, player, dirX, dirY, dt, sprint, speedOverride) {
  const wantSprint = sprint && player.stamina > STAMINA_SPRINT_FLOOR && player.stumbleTimer <= 0;
  const top = speedOverride ?? (player.role === 'gk' ? GK_SPEED : wantSprint ? SPRINT_SPEED : WALK_SPEED);
  const len = Math.hypot(dirX, dirY);
  if (len > 0.01 && player.stumbleTimer <= 0) {
    const nx = dirX / len;
    const ny = dirY / len;
    player.x += nx * top * dt;
    player.y += ny * top * dt;
    player.facing = nx !== 0 ? Math.sign(nx) : player.facing;
    player.facingY = ny;
    player.speed = top;
    player.sprinting = wantSprint;
    if (wantSprint) player.stamina = Math.max(0, player.stamina - STAMINA_DRAIN * dt);
  } else {
    player.speed = 0;
    player.sprinting = false;
  }
  if (!wantSprint) player.stamina = Math.min(STAMINA_MAX, player.stamina + STAMINA_REGEN * dt);
  if (player.tackleTimer > 0) player.tackleTimer -= dt;
  if (player.stumbleTimer > 0) player.stumbleTimer -= dt;
  // Keep players on the pitch, allowing the keeper a step into the net.
  const margin = PLAYER_RADIUS + 2;
  const minX = PITCH.x - (player.role === 'gk' ? GOAL.depth : 0) + margin * 0.4;
  const maxX = PITCH.x + PITCH.width + (player.role === 'gk' ? GOAL.depth : 0) - margin * 0.4;
  player.x = Math.max(minX, Math.min(maxX, player.x));
  player.y = Math.max(PITCH.y + margin, Math.min(PITCH.y + PITCH.height - margin, player.y));
}

// The controlled player is the home outfielder nearest the ball while
// the away team has it, or the carrier while the home team has it.
export function updateControl(world) {
  if (world.ball.owner && world.ball.owner.team === 'home') {
    world.controlled = world.ball.owner;
    return;
  }
  const nearest = nearestToBall(world, 'home', (p) => p.role !== 'gk');
  if (nearest) world.controlled = nearest;
}

// A pass from `from` towards a teammate. `dirX/dirY` is the aim; when
// it is null the pass goes to the best-placed teammate ahead.
export function passBall(world, from, dirX, dirY) {
  const mates = world.players.filter((p) => p.team === from.team && p !== from && p.role !== 'gk');
  if (mates.length === 0) return false;
  let aimX = dirX;
  let aimY = dirY;
  if (aimX === null || aimY === null) {
    aimX = from.facing;
    aimY = from.facingY;
    if (Math.hypot(aimX, aimY) < 0.1) {
      aimX = TEAMS[from.team].attacks;
      aimY = 0;
    }
  }
  const alen = Math.hypot(aimX, aimY) || 1;
  aimX /= alen;
  aimY /= alen;
  // Score each teammate by how well they sit in the aim direction and
  // how open they are: forward passes to space beat sideways ones.
  let best = null;
  let bestScore = -Infinity;
  for (const mate of mates) {
    const dx = mate.x - from.x;
    const dy = mate.y - from.y;
    const dist = Math.hypot(dx, dy) || 1;
    const alignment = (dx * aimX + dy * aimY) / dist;
    if (alignment < -0.25) continue;
    const forward = dx * TEAMS[from.team].attacks;
    let openness = 0;
    for (const opp of world.players) {
      if (opp.team === from.team) continue;
      const od = Math.hypot(opp.x - mate.x, opp.y - mate.y);
      if (od < 90) openness -= (90 - od) / 90;
    }
    const score = alignment * 2 + forward / 400 + openness - dist / 900;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  const target = best || mates[0];
  releaseBall(world, from);
  const dx = target.x - world.ball.x;
  const dy = target.y - world.ball.y;
  const dist = Math.hypot(dx, dy) || 1;
  // Lead the receiver a little so the pass travels to meet them.
  const lead = 0.22;
  const tx = target.x + target.vx * lead;
  const ty = target.y + target.vy * lead;
  const tdx = tx - world.ball.x;
  const tdy = ty - world.ball.y;
  const tdist = Math.hypot(tdx, tdy) || 1;
  // Short passes travel slower, so a missed one dies before the goal.
  const passSpeed = Math.max(230, Math.min(PASS_SPEED, tdist * 1.35));
  world.ball.vx = (tdx / tdist) * passSpeed;
  world.ball.vy = (tdy / tdist) * passSpeed;
  world.ball.vz = 0;
  world.ball.intended = target;
  world.stats.passes += 1;
  return true;
}

// A shot at the opponent's goal. Power and lift grow with distance so
// long shots rise and dip instead of rolling along the ground.
export function shootBall(world, from) {
  const goalX = TEAMS[from.team].attacks === 1
    ? PITCH.x + PITCH.width
    : PITCH.x;
  // Aim inside the mouth, but not always on target: a wide shot sails
  // past the post and becomes a goal kick.
  const goalY = PITCH.y + PITCH.height / 2 + (world.rng() - 0.5) * GOAL.mouth * 0.9;
  releaseBall(world, from);
  const dx = goalX - world.ball.x;
  const dy = goalY - world.ball.y;
  const dist = Math.hypot(dx, dy) || 1;
  const power = SHOT_SPEED * (0.85 + Math.min(0.3, dist / 1600));
  world.ball.vx = (dx / dist) * power;
  world.ball.vy = (dy / dist) * power;
  world.ball.vz = SHOT_LIFT * Math.min(1, dist / 500);
  world.ball.intended = null;
  world.stats.shots += 1;
}

// A clearance upfield, for keepers and defenders under pressure.
export function clearBall(world, from) {
  const dir = TEAMS[from.team].attacks;
  releaseBall(world, from);
  world.ball.vx = dir * CLEAR_SPEED * (0.8 + world.rng() * 0.4);
  world.ball.vy = (world.rng() - 0.5) * 320;
  world.ball.vz = 140 + world.rng() * 120;
  world.ball.intended = null;
}

// Let go of the ball: it keeps its current spot and takes a velocity.
// A dribbled ball rides ahead of its carrier, so pull it back inside
// the pitch first: a tackle on the goal line must not release a ball
// that is already over it.
function releaseBall(world, from) {
  if (world.ball.owner === from) {
    from.hasBall = false;
    world.ball.owner = null;
  }
  world.ball.x = Math.max(PITCH.x + 6, Math.min(PITCH.x + PITCH.width - 6, world.ball.x));
  world.ball.y = Math.max(PITCH.y + 6, Math.min(PITCH.y + PITCH.height - 6, world.ball.y));
  world.lastTouch = from;
}

// A tackle attempt: close in, and the carrier may lose the ball.
export function tackle(world, from) {
  if (from.tackleTimer > 0 || from.stumbleTimer > 0) return false;
  from.tackleTimer = TACKLE_COOLDOWN;
  const carrier = world.ball.owner;
  if (!carrier || carrier.team === from.team) return false;
  const d = Math.hypot(carrier.x - from.x, carrier.y - from.y);
  if (d > TACKLE_RADIUS + PLAYER_RADIUS) return false;
  world.stats.tackles += 1;
  if (world.rng() < 0.55) {
    // Won it: the ball pops loose in front of the tackler, and the
    // tackled player cannot win it straight back.
    releaseBall(world, carrier);
    const dx = carrier.x - from.x;
    const dy = carrier.y - from.y;
    const len = Math.hypot(dx, dy) || 1;
    world.ball.vx = (dx / len) * 300;
    world.ball.vy = (dy / len) * 300;
    world.ball.vz = 60;
    carrier.stumbleTimer = 0.45;
    carrier.noTrapTimer = 0.9;
    return true;
  }
  // Missed: the tackler stumbles and the carrier gets away.
  from.stumbleTimer = 0.55;
  return false;
}

// One simulation step. `human` moves the controlled player; the AI
// module moves everyone else before this runs.
export function stepWorld(world, human, dt) {
  world.elapsed += dt;
  if (world.phase === 'goal') {
    world.celebrateTimer -= dt;
    world.crowdExcite = Math.max(0, world.crowdExcite - dt * 0.25);
    updateConfetti(world, dt);
    if (world.celebrateTimer <= 0) {
      kickoff(world, world.kickoffTeam);
    }
    return;
  }
  if (world.phase !== 'play' || world.paused) return;
  if (world.freezeTimer > 0) {
    world.freezeTimer -= dt;
    return;
  }

  // The clock only runs while the ball is live.
  world.clock -= dt;
  if (world.clock <= 0) {
    world.clock = 0;
    endMatch(world);
    return;
  }
  if (world.bannerTimer > 0) world.bannerTimer -= dt;
  world.crowdExcite = Math.max(0, world.crowdExcite - dt * 0.08);
  updateConfetti(world, dt);
  for (const p of world.players) {
    if (p.noTrapTimer > 0) p.noTrapTimer -= dt;
  }

  // Human control: move, pass, shoot, tackle, click-to-pass.
  if (human && world.controlled) {
    const c = world.controlled;
    movePlayer(world, c, human.moveX, human.moveY, dt, human.sprint);
    if (human.passPressed && world.ball.owner === c) passBall(world, c, human.moveX, human.moveY);
    if (human.shootPressed && world.ball.owner === c) shootBall(world, c);
    if (human.tacklePressed) tackle(world, c);
    if (!human.clickConsumed && human.clickX !== null && world.ball.owner === c) {
      const dx = human.clickX - c.x;
      const dy = human.clickY - c.y;
      if (Math.hypot(dx, dy) > 20) passBall(world, c, dx, dy);
    }
  }

  updateControl(world);
  stepBall(world, dt);
}

function updateConfetti(world, dt) {
  for (const piece of world.confetti) {
    piece.x += piece.vx * dt;
    piece.y += piece.vy * dt;
    piece.vy += 320 * dt;
    piece.life -= dt;
    piece.rot += piece.spin * dt;
  }
  world.confetti = world.confetti.filter((p) => p.life > 0 && p.y < 740);
}

// The ball: dribble with its owner, or fly free with friction, height
// and the out-of-play rules.
function stepBall(world, dt) {
  const ball = world.ball;
  if (ball.owner) {
    const o = ball.owner;
    ball.x = o.x + o.facing * (PLAYER_RADIUS + BALL_RADIUS - 2);
    ball.y = o.y + o.facingY * (PLAYER_RADIUS + BALL_RADIUS - 2);
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    return;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z > 0) {
    ball.vz -= GRAVITY * dt;
  } else {
    ball.z = 0;
    if (ball.vz < -140) ball.vz = -ball.vz * 0.35;
    else ball.vz = 0;
  }
  const drag = Math.exp(-BALL_FRICTION * dt);
  ball.vx *= drag;
  ball.vy *= drag;
  ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.02;
  if (Math.hypot(ball.vx, ball.vy) < BALL_STOP) {
    ball.vx = 0;
    ball.vy = 0;
  }

  const inMouth = ball.y > PITCH.y + (PITCH.height - GOAL.mouth) / 2
    && ball.y < PITCH.y + (PITCH.height + GOAL.mouth) / 2;
  const leftLine = PITCH.x;
  const rightLine = PITCH.x + PITCH.width;

  // A goal: the ball crossed a goal line inside the mouth, low enough
  // to count (a ball flying over the bar is a goal kick instead). The
  // mouth reads 150 px tall on screen, so a ball up to z 120 is under it.
  if (ball.z < 120) {
    if (ball.x < leftLine - 4 && inMouth) return registerGoal(world, 'away');
    if (ball.x > rightLine + 4 && inMouth) return registerGoal(world, 'home');
  }

  // Behind the goal line but outside the mouth: a goal kick.
  if (ball.x < leftLine - GOAL.depth || ball.x > rightLine + GOAL.depth) {
    restartGoalKick(world);
    return;
  }
  // Over a touchline: a throw-in to the team that did not touch it last.
  if (ball.y < PITCH.y - 2 || ball.y > PITCH.y + PITCH.height + 2) {
    restartThrowIn(world);
    return;
  }
  // Loose-ball trap: the nearest player on either side takes it. The
  // intended receiver reads the pass early and traps it from further
  // out, so a pass that beats its man still finds its target. A
  // keeper can catch a rising ball; an outfielder only a low one.
  if (ball.z < 70) {
    let best = null;
    let bestDist = Infinity;
    let bestReach = TRAP_RADIUS;
    for (const p of world.players) {
      if (p.noTrapTimer > 0) continue;
      const zMax = p.role === 'gk' ? 70 : 24;
      if (ball.z >= zMax) continue;
      if (p.role === 'gk' && Math.abs(p.x - ball.x) > 60) continue;
      const d = Math.hypot(p.x - ball.x, p.y - ball.y);
      let reach = ball.intended === p ? TRAP_RADIUS + 16 : TRAP_RADIUS;
      // A keeper stretches further for a fast ball coming at the goal.
      const ballSpeed = Math.hypot(ball.vx, ball.vy);
      if (p.role === 'gk' && ballSpeed > 300) reach += 12;
      if (d - reach < bestDist - bestReach) {
        bestDist = d;
        bestReach = reach;
        best = p;
      }
    }
    if (best && bestDist < bestReach) {
      ball.owner = best;
      best.hasBall = true;
      world.lastTouch = best;
      ball.intended = null;
      ball.vx = 0;
      ball.vy = 0;
      ball.vz = 0;
      ball.z = 0;
      updateControl(world);
    }
  }
}

// A goal: score it, celebrate, and hand the kick-off to the other side.
function registerGoal(world, scoringTeam) {
  world.score[scoringTeam] += 1;
  world.stats.goals += 1;
  world.phase = 'goal';
  world.celebrateTimer = CELEBRATION_SECONDS;
  world.celebrateScorer = scoringTeam;
  world.kickoffTeam = scoringTeam === 'home' ? 'away' : 'home';
  world.crowdExcite = 1;
  world.goalFlash = 1;
  world.goalFlashTeam = scoringTeam;
  world.banner = 'GOAL!';
  world.bannerTimer = CELEBRATION_SECONDS;
  if (world.ball.owner) world.ball.owner.hasBall = false;
  world.ball.owner = null;
  spawnConfetti(world, scoringTeam);
}

// Confetti bursts from the stands above the goal that was scored in.
function spawnConfetti(world, scoringTeam) {
  const goalX = scoringTeam === 'home' ? PITCH.x + PITCH.width : PITCH.x;
  const colors = ['#ffd166', '#ef476f', '#06d6a0', '#ff5a3c', '#2f7fe0', '#f8f9fa'];
  for (let i = 0; i < 160; i++) {
    world.confetti.push({
      x: goalX + (world.rng() - 0.5) * 320,
      y: 90 + world.rng() * 60,
      vx: (world.rng() - 0.5) * 260,
      vy: 40 + world.rng() * 160,
      rot: world.rng() * Math.PI * 2,
      spin: (world.rng() - 0.5) * 12,
      color: colors[Math.floor(world.rng() * colors.length)],
      life: 1.6 + world.rng() * 1.4,
      size: 4 + world.rng() * 5,
    });
  }
}

// Restart from the centre after a goal.
function kickoff(world, team) {
  world.phase = 'play';
  world.celebrateScorer = null;
  world.banner = 'KICK OFF';
  world.bannerTimer = 1.1;
  const cx = PITCH.x + PITCH.width / 2;
  const cy = PITCH.y + PITCH.height / 2;
  for (const p of world.players) {
    const spot = FORMATION[p.index];
    p.x = TEAMS[p.team].attacks === 1
      ? PITCH.x + spot.x * PITCH.width
      : PITCH.x + (1 - spot.x) * PITCH.width;
    p.y = PITCH.y + spot.y * PITCH.height;
    p.vx = 0;
    p.vy = 0;
    p.stamina = Math.min(STAMINA_MAX, p.stamina + 25);
    p.hasBall = false;
    p.stumbleTimer = 0;
  }
  const taker = world.players.find((p) => p.team === team && p.role === 'fw');
  taker.x = cx - TEAMS[team].attacks * 26;
  taker.y = cy;
  world.ball.x = cx;
  world.ball.y = cy;
  world.ball.z = 0;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.vz = 0;
  world.ball.owner = taker;
  taker.hasBall = true;
  world.lastTouch = taker;
  world.controlled = team === 'home' ? taker : nearestToBall(world, 'home', (p) => p.role !== 'gk');
  world.freezeTimer = RESTART_FREEZE;
}

// A throw-in: the ball stops on the touchline and the other team takes it.
function restartThrowIn(world) {
  const ball = world.ball;
  const other = world.lastTouch && world.lastTouch.team === 'home' ? 'away' : 'home';
  ball.y = Math.max(PITCH.y + THROW_IN_SPOT_MARGIN,
    Math.min(PITCH.y + PITCH.height - THROW_IN_SPOT_MARGIN, ball.y));
  ball.x = Math.max(PITCH.x + 20, Math.min(PITCH.x + PITCH.width - 20, ball.x));
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.z = 0;
  const taker = nearestToBall(world, other);
  taker.x = ball.x;
  taker.y = ball.y + (ball.y < PITCH.y + PITCH.height / 2 ? 16 : -16);
  ball.owner = taker;
  taker.hasBall = true;
  world.lastTouch = taker;
  world.freezeTimer = RESTART_FREEZE;
  world.banner = 'THROW-IN';
  world.bannerTimer = 0.9;
  updateControl(world);
}

// A goal kick: the defending keeper takes the ball from the box.
function restartGoalKick(world) {
  const ball = world.ball;
  const defending = ball.x < PITCH.x + PITCH.width / 2 ? 'home' : 'away';
  const keeper = world.players.find((p) => p.team === defending && p.role === 'gk');
  ball.x = keeper.x + TEAMS[defending].attacks * 30;
  ball.y = keeper.y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.owner = keeper;
  keeper.hasBall = true;
  world.lastTouch = keeper;
  world.freezeTimer = RESTART_FREEZE;
  world.banner = 'GOAL KICK';
  world.bannerTimer = 0.9;
  updateControl(world);
}

// The clock hit zero: show the result and stop the match.
function endMatch(world) {
  world.phase = 'fulltime';
  world.banner = null;
  if (world.ball.owner) world.ball.owner.hasBall = false;
  world.ball.owner = null;
  world.ball.vx = 0;
  world.ball.vy = 0;
}

// Start a fresh match from the title screen.
export function startMatch(world) {
  world.score = { home: 0, away: 0 };
  world.clock = MATCH_SECONDS;
  world.stats = { passes: 0, shots: 0, tackles: 0, goals: 0 };
  world.confetti = [];
  world.crowdExcite = 0;
  world.banner = 'KICK OFF';
  world.bannerTimer = 1.2;
  world.phase = 'play';
  world.paused = false;
  world.freezeTimer = 0.8;
  resetMatch(world);
}

// Who won, for the full-time screen: 'home', 'away' or 'draw'.
export function matchWinner(world) {
  if (world.score.home > world.score.away) return 'home';
  if (world.score.away > world.score.home) return 'away';
  return 'draw';
}

// Clock text, "01:23".
export function clockText(world) {
  const total = Math.max(0, Math.ceil(world.clock));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

// A one-line summary of the match so far, for the dossier and the HUD.
export function matchSummary(world) {
  return `${TEAMS.home.short} ${world.score.home} - ${world.score.away} ${TEAMS.away.short} · ${clockText(world)}`;
}
