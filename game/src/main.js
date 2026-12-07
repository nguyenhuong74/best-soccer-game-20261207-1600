// Sunset Strikers — bootstrap and the main loop.
//
// Wires the modules together: a canvas, the input, the world, the AI,
// the renderer and the sound. Runs the match at a fixed step, and
// freezes on a staged screenshot scene when the URL asks for one.

import { VIEW } from './config.js';
import { createInput } from './input.js';
import { createWorld, startMatch, stepWorld } from './world.js';
import { stepAI } from './ai.js';
import { createRenderer } from './render.js';
import { createAudio } from './audio.js';
import { shotName, shotSeed, applyShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const input = createInput(canvas);
input.attach();
const audio = createAudio();
const renderer = createRenderer(canvas);

// A screenshot scene fixes its seed; live play seeds from the clock.
const shot = shotName();
const seed = shot ? shotSeed() : (Date.now() % 2147483647);
const world = createWorld(seed);
const staged = applyShot(world, input, shot);

// Sounds follow the match: a whistle at kick-off and full time, a
// cheer on a goal, a thump when the ball is struck.
let lastScore = world.score.home + world.score.away;
let lastPhase = world.phase;

function playMatchSounds() {
  if (world.phase === 'goal' && lastPhase !== 'goal') audio.cheer();
  if (world.phase === 'fulltime' && lastPhase !== 'fulltime') audio.whistle(true);
  if (world.phase === 'play' && lastPhase === 'title') audio.whistle(false);
  const goals = world.score.home + world.score.away;
  if (goals !== lastScore) lastScore = goals;
  lastPhase = world.phase;
}

let lastTime = performance.now();

// The loop: fixed 1/60 steps, clamped so a slow frame cannot jump
// the match, then one draw.
function frame(now) {
  const elapsed = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  input.update();

  if (!staged) {
    if (world.phase === 'title' && input.startPressed) {
      audio.click();
      startMatch(world);
    } else if (world.phase === 'fulltime' && input.restartPressed) {
      audio.click();
      startMatch(world);
    } else if (world.phase === 'play' && input.pausePressed) {
      world.paused = !world.paused;
      audio.click();
    }
    if (world.phase === 'play' && !world.paused) {
      stepAI(world, elapsed);
    }
    stepWorld(world, input, elapsed);
    playMatchSounds();
  }
  renderer.draw(world);
  input.consumeActions();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
