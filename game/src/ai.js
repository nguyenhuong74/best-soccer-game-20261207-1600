// Sunset Strikers — the AI that runs every player but yours.
//
// Each side has the same brain: hold a formation that slides with the
// ball, press the carrier when defending, support the carrier when
// attacking, and let the keeper guard the line. The away team uses it
// for all five players; the home team uses it for the four you are not
// controlling. Decisions are cheap and local, so the game stays fair.

import { PITCH, GOAL, AI_SPEED, GK_SPEED, TRAP_RADIUS, WALK_SPEED, SPRINT_SPEED } from './config.js';
import { TEAMS } from './config.js';
import { movePlayer, passBall, shootBall, clearBall, tackle } from './world.js';

// Run one AI step for every player except the controlled one.
export function stepAI(world, dt) {
  if (world.phase !== 'play' || world.paused) return;
  if (world.freezeTimer > 0) return;
  for (const player of world.players) {
    if (player === world.controlled) continue;
    thinkPlayer(world, player, dt);
  }
}

// One player's decision for this frame.
function thinkPlayer(world, player, dt) {
  const ball = world.ball;
  const team = TEAMS[player.team];
  const hasBall = ball.owner === player;
  const ownBall = ball.owner && ball.owner.team === player.team;

  if (player.role === 'gk') {
    thinkKeeper(world, player, dt);
    return;
  }
  if (hasBall) {
    thinkCarrier(world, player, dt);
    return;
  }
  if (ownBall) {
    thinkSupport(world, player, dt);
    return;
  }
  thinkDefend(world, player, dt);
}

// The keeper: guard the line between the ball and the goal, rush out
// to smother a loose ball close in, and clear anything they catch.
function thinkKeeper(world, player, dt) {
  const ball = world.ball;
  const team = TEAMS[player.team];
  const goalX = team.attacks === 1 ? PITCH.x : PITCH.x + PITCH.width;
  const goalY = PITCH.y + PITCH.height / 2;
  const lineX = goalX + (team.attacks === 1 ? 16 : -16);

  if (ball.owner === player) {
    // Caught it: clear upfield after a beat.
    player.clearTimer = (player.clearTimer ?? 0.4) - dt;
    if (player.clearTimer <= 0) {
      clearBall(world, player);
      player.clearTimer = 0.8;
    }
    return;
  }
  player.clearTimer = 0.4;

  const ballDist = Math.hypot(ball.x - player.x, ball.y - player.y);
  const loose = !ball.owner;
  if (loose && ballDist < 150 && ball.z < 30) {
    // Rush the loose ball.
    runToward(world, player, ball.x, ball.y, GK_SPEED, dt);
    return;
  }
  // A shot is coming at the goal: dive to cut it off. The keeper reads
  // the ball's flight and gets there fast, and can catch a ball that is
  // still rising (the trap check lets keepers take balls up to z 70).
  const towardGoal = (goalX - ball.x) * ball.vx > 0;
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  if (loose && towardGoal && ballSpeed > 300 && ballDist < 430) {
    const timeToLine = Math.abs((goalX - ball.x) / (ball.vx || 1));
    const interceptY = ball.y + ball.vy * timeToLine;
    runToward(world, player, lineX, interceptY, GK_SPEED + 80, dt);
    return;
  }
  // Shuffle along the line: a point between the ball and the goal,
  // pulled a little out when the ball is far away. When the ball is
  // close the keeper tracks it tightly, ready to dive.
  const nearBall = Math.min(1, Math.abs(ball.x - goalX) / PITCH.width);
  const track = 0.55 + (1 - nearBall) * 0.4;
  const guardY = goalY + (ball.y - goalY) * track;
  const guardX = lineX + (ball.x - goalX) * 0.05 * team.attacks;
  const clampedY = Math.max(
    PITCH.y + (PITCH.height - GOAL.mouth) / 2 + 12,
    Math.min(PITCH.y + (PITCH.height + GOAL.mouth) / 2 - 12, guardY),
  );
  runToward(world, player, guardX, clampedY, GK_SPEED, dt);
}

// The ball carrier: dribble at the goal, shoot when the angle is
// good, pass when a teammate is better placed or a defender closes in.
function thinkCarrier(world, player, dt) {
  const ball = world.ball;
  const team = TEAMS[player.team];
  const goalX = team.attacks === 1 ? PITCH.x + PITCH.width : PITCH.x;
  const goalY = PITCH.y + PITCH.height / 2;
  const distGoal = Math.hypot(goalX - player.x, goalY - player.y);
  const nearestFoe = nearestOpponent(world, player);
  const pressure = nearestFoe ? Math.hypot(nearestFoe.x - player.x, nearestFoe.y - player.y) : 999;

  player.decideTimer = (player.decideTimer ?? 0) - dt;
  if (player.decideTimer <= 0) {
    player.decideTimer = 0.35 + world.rng() * 0.25;
    const angle = Math.abs(Math.atan2(player.y - goalY, Math.abs(goalX - player.x)));
    const shootingLane = distGoal < 300 && angle < 0.55;
    if (shootingLane && pressure > 42 && world.rng() < 0.42) {
      shootBall(world, player);
      return;
    }
    if (pressure < 55 && world.rng() < 0.35) {
      // A defender is on them: lay it off to a teammate.
      passBall(world, player, null, null);
      return;
    }
    if (distGoal > 460 && world.rng() < 0.18) {
      // Far out with no pressure: switch the play.
      passBall(world, player, null, null);
      return;
    }
  }
  // Dribble: at the goal, steering around the nearest defender.
  let dirX = goalX - player.x;
  let dirY = (goalY - player.y) * 0.6;
  if (nearestFoe && pressure < 90) {
    const awayX = player.x - nearestFoe.x;
    const awayY = player.y - nearestFoe.y;
    const len = Math.hypot(awayX, awayY) || 1;
    dirX += (awayX / len) * 0.9;
    dirY += (awayY / len) * 0.9;
  }
  const len = Math.hypot(dirX, dirY) || 1;
  const sprint = distGoal > 260 && pressure > 110 && player.stamina > 30;
  movePlayer(world, player, dirX / len, dirY / len, dt, sprint);
}

// A teammate without the ball: get open ahead of the carrier, in a
// lane the carrier can reach. If a pass is coming to them, they run to
// meet it instead of holding their shape.
function thinkSupport(world, player, dt) {
  const ball = world.ball;
  const team = TEAMS[player.team];
  const carrier = ball.owner;
  if (!ball.owner && ball.intended === player) {
    runToward(world, player, ball.x, ball.y, AI_SPEED + 20, dt);
    return;
  }
  const dir = team.attacks;
  // Anchor ahead of the carrier, spread across the pitch by role.
  const lane = player.role === 'fw' ? 0.62 : player.role === 'mf' ? 0.42 : 0.24;
  const ahead = carrier.x + dir * PITCH.width * 0.16;
  let targetX = PITCH.x + PITCH.width * (dir === 1 ? lane : 1 - lane);
  targetX = targetX * 0.55 + ahead * 0.45;
  const spread = player.role === 'df'
    ? (player.index === 1 ? 0.28 : 0.72)
    : 0.5 + (player.index % 2 === 0 ? -0.18 : 0.18);
  const targetY = PITCH.y + PITCH.height * spread;
  // Drift towards the ball's half so the shape stays compact.
  const driftY = targetY * 0.7 + ball.y * 0.3;
  runToward(world, player, targetX, driftY, AI_SPEED, dt);
}

// Defending: the nearest outfielder presses the carrier, the next one
// cuts the passing lane, the rest fall back to their shape.
function thinkDefend(world, player, dt) {
  const ball = world.ball;
  const team = TEAMS[player.team];
  const carrier = ball.owner;
  const myDist = carrier ? Math.hypot(carrier.x - player.x, carrier.y - player.y) : Infinity;

  // A loose ball is there to be won: the nearest defender goes to it.
  if (!carrier) {
    runToward(world, player, ball.x, ball.y, AI_SPEED + 12, dt);
    return;
  }

  // Who on my team is closest to the carrier? They press.
  let presser = null;
  let pressDist = Infinity;
  for (const mate of world.players) {
    if (mate.team !== player.team || mate.role === 'gk') continue;
    const d = carrier ? Math.hypot(carrier.x - mate.x, carrier.y - mate.y) : Infinity;
    if (d < pressDist) {
      pressDist = d;
      presser = mate;
    }
  }
  if (player === presser && carrier) {
    runToward(world, player, carrier.x, carrier.y, AI_SPEED, dt);
    const d = Math.hypot(carrier.x - player.x, carrier.y - player.y);
    if (d < TRAP_RADIUS + 14) tackle(world, player);
    return;
  }
  // Second closest: step between the carrier and the goal.
  const goalX = team.attacks === 1 ? PITCH.x : PITCH.x + PITCH.width;
  const goalY = PITCH.y + PITCH.height / 2;
  let second = null;
  let secondDist = Infinity;
  for (const mate of world.players) {
    if (mate.team !== player.team || mate.role === 'gk' || mate === presser) continue;
    const d = carrier ? Math.hypot(carrier.x - mate.x, carrier.y - mate.y) : Infinity;
    if (d < secondDist) {
      secondDist = d;
      second = mate;
    }
  }
  if (player === second && carrier) {
    const midX = (carrier.x + goalX) / 2;
    const midY = (carrier.y + goalY) / 2;
    runToward(world, player, midX, midY, AI_SPEED, dt);
    return;
  }
  // Everyone else: hold the shape, shifted towards the ball.
  const shift = (ball.x - (PITCH.x + PITCH.width / 2)) / PITCH.width * 0.3;
  const homeX = player.homeX + shift * PITCH.width * team.attacks * 0.5;
  const homeY = player.homeY + (ball.y - player.homeY) * 0.18;
  runToward(world, player, homeX, homeY, AI_SPEED, dt);
}

// Run towards a point, stopping once close enough to hold position.
// `speed` is a floor on the pace: a keeper's dive runs faster than a
// keeper usually does, while a far-off support run still sprints.
function runToward(world, player, x, y, speed, dt) {
  const dx = x - player.x;
  const dy = y - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 6) {
    movePlayer(world, player, 0, 0, dt, false);
    return;
  }
  const sprint = dist > 130 && player.stamina > 25;
  const natural = player.role === 'gk' ? GK_SPEED : sprint ? SPRINT_SPEED : WALK_SPEED;
  const pace = Math.max(speed, natural);
  movePlayer(world, player, dx / dist, dy / dist, dt, sprint, pace);
}

// The nearest opponent to a player, for pressure and dribbling.
function nearestOpponent(world, player) {
  let best = null;
  let bestDist = Infinity;
  for (const other of world.players) {
    if (other.team === player.team) continue;
    const d = Math.hypot(other.x - player.x, other.y - player.y);
    if (d < bestDist) {
      bestDist = d;
      best = other;
    }
  }
  return best;
}
