// Sunset Strikers — staged scenes for the entry's screenshots.
//
// The game reads `?shot=<name>&seed=<n>` from the page URL. When a
// shot is set, the match is arranged into a fixed, deterministic scene
// and frozen there, so the screenshots are real renders of the game's
// own code in a browser, showing the game at its best:
//
//   start  — the title screen over the lined-up teams
//   play   — mid-match, 1–0, the ball travelling towards goal
//   goal   — the GOAL! celebration, confetti and a cheering crowd
//   end    — the full-time screen with the final score
//
// With no `shot` parameter the game plays normally.

import { PITCH, GOAL, MATCH_SECONDS } from './config.js';
import { TEAMS } from './config.js';
import { resetMatch, startMatch, stepWorld } from './world.js';
import { stepAI } from './ai.js';

export function shotName() {
  const params = new URLSearchParams(window.location.search);
  return params.get('shot');
}

export function shotSeed() {
  const params = new URLSearchParams(window.location.search);
  const seed = Number.parseInt(params.get('seed') || '7', 10);
  return Number.isFinite(seed) ? seed : 7;
}

// Arrange the world for a screenshot. Returns true when a shot was
// applied (the main loop then renders it frozen).
export function applyShot(world, input, name) {
  if (!name) return false;
  switch (name) {
    case 'start':
      return applyStart(world);
    case 'play':
      return applyPlay(world, input);
    case 'goal':
      return applyGoal(world);
    case 'end':
      return applyEnd(world);
    default:
      return false;
  }
}

// Title screen: teams lined up, ball on the spot, clock full.
function applyStart(world) {
  world.phase = 'title';
  world.clock = MATCH_SECONDS;
  world.score = { home: 0, away: 0 };
  world.elapsed = 1.2;
  resetMatch(world);
  return true;
}

// Mid-match: simulate 24 seconds of AI-only play from kick-off, then
// freeze on live play with the ball owned and the teams spread out.
// Goals may happen on the way: the celebration and kick-off run
// inside the sim, so the freeze always lands on live play, never on a
// celebration. The scoreline is staged back to 1–0 for the cover.
function applyPlay(world, input) {
  startMatch(world);
  world.clock = 83;
  const dt = 1 / 60;
  for (let i = 0; i < 24 * 60; i++) {
    driveControlled(world, input);
    stepAI(world, dt);
    stepWorld(world, input, dt);
  }
  // Keep stepping until the match is live again with the ball owned in
  // the middle of the pitch, so the cover shows open play, not a
  // goalmouth scramble.
  for (let i = 0; i < 20 * 60; i++) {
    if (
      world.phase === 'play' && world.freezeTimer <= 0 && world.ball.owner
      && world.ball.owner.role !== 'gk'
      && world.ball.x > 380 && world.ball.x < 900
    ) break;
    driveControlled(world, input);
    stepAI(world, dt);
    stepWorld(world, input, dt);
  }
  input.overrideMove = null;
  world.freezeTimer = 0;
  world.banner = null;
  world.bannerTimer = 0;
  world.score = { home: 1, away: 0 };
  world.clock = 83;
  world.elapsed = 40;
  return true;
}

// Drive the controlled player towards the ball so the staged match
// looks like real play, not a kick-off. Sets the move vector directly:
// the sim runs synchronously at load, before the main loop's
// input.update() ever runs.
function driveControlled(world, input) {
  const ball = world.ball;
  const c = world.controlled;
  let mv;
  if (c && ball.owner !== c) {
    const dx = ball.x - c.x;
    const dy = ball.y - c.y;
    const len = Math.hypot(dx, dy) || 1;
    mv = { x: dx / len, y: dy / len };
  } else {
    mv = { x: TEAMS.home.attacks, y: 0 };
  }
  input.overrideMove = mv;
  input.moveX = mv.x;
  input.moveY = mv.y;
  input.sprint = false;
}

// A goal has just gone in: the Foxes lead 2–1, the crowd is up and
// the confetti is falling over the right-hand net.
function applyGoal(world) {
  startMatch(world);
  world.score = { home: 2, away: 1 };
  world.clock = 34;
  world.phase = 'goal';
  world.celebrateTimer = 2.2;
  world.celebrateScorer = 'home';
  world.kickoffTeam = 'away';
  world.crowdExcite = 1;
  world.goalFlash = 1;
  world.goalFlashTeam = 'home';
  world.banner = 'GOAL!';
  world.bannerTimer = 2.2;
  world.elapsed = 88;
  // The ball rests inside the right-hand net.
  world.ball.owner = null;
  world.ball.x = PITCH.x + PITCH.width + GOAL.depth - 8;
  world.ball.y = PITCH.y + PITCH.height / 2 + 12;
  world.ball.z = 0;
  world.ball.vx = 0;
  world.ball.vy = 0;
  world.ball.vz = 0;
  // Scatter the Foxes around the goal in celebration, Herons flat.
  for (const p of world.players) {
    if (p.team === 'home' && p.role !== 'gk') {
      p.x = PITCH.x + PITCH.width - 120 - world.rng() * 160;
      p.y = PITCH.y + PITCH.height / 2 + (world.rng() - 0.5) * 260;
    }
  }
  for (let i = 0; i < 130; i++) {
    world.confetti.push({
      x: PITCH.x + PITCH.width - 160 + (world.rng() - 0.5) * 420,
      y: 120 + world.rng() * 160,
      vx: (world.rng() - 0.5) * 200,
      vy: 30 + world.rng() * 120,
      rot: world.rng() * Math.PI * 2,
      spin: (world.rng() - 0.5) * 10,
      color: ['#ffd166', '#ef476f', '#06d6a0', '#ff5a3c', '#f8f9fa'][i % 5],
      life: 1.5 + world.rng(),
      size: 4 + world.rng() * 5,
    });
  }
  return true;
}

// Full time: the Foxes won 3–2, and the result screen is up.
function applyEnd(world) {
  startMatch(world);
  world.score = { home: 3, away: 2 };
  world.clock = 0;
  world.stats = { passes: 41, shots: 9, tackles: 12, goals: 5 };
  world.phase = 'fulltime';
  world.banner = null;
  world.bannerTimer = 0;
  world.elapsed = 121;
  return true;
}
