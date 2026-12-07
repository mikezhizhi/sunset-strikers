// Sunset Strikers — boot and the one loop: input is read every frame, the
// match advances in fixed 1/60 s steps (several in a slow frame, none in
// a fast one), and the renderer paints what is there. The game moves
// between title, kick-off, play, goal and full-time screens.
//
// ?seed=N fixes the kick-off pattern. ?shot=start|play|goal|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.

import { BEST_KEY } from './config.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { createRandom } from './random.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';
import {
  PHASE_FULLTIME,
  PHASE_GOAL,
  PHASE_KICKOFF,
  PHASE_PLAY,
  PHASE_TITLE,
  createMatch,
  drainEvents,
  startMatch,
  updateMatch,
} from './world.js';

const STEP = 1 / 60;
/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const audio = createAudio();
const input = createInput(canvas);
const renderer = createRenderer(canvas);
const match = createMatch(createRandom(seed));

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function writeBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    /* best score is a nicety, never a failure */
  }
}

match.best = readBest();

function announce(text) {
  if (status) status.textContent = text;
}

function handleEvents() {
  for (const e of drainEvents(match)) {
    if (e.type === 'kick') audio.kick(e.power ?? 1);
    else if (e.type === 'pass') audio.pass();
    else if (e.type === 'post') audio.post();
    else if (e.type === 'whistle') audio.whistle(e.long === true);
    else if (e.type === 'cheer') audio.cheer();
    else if (e.type === 'fanfare') audio.fanfare();
    else if (e.type === 'goal') {
      announce(
        `${e.team === 'home' ? 'Sunset Strikers' : 'Azure Waves'} score! ` +
          `${match.score.home} – ${match.score.away}`,
      );
    }
  }
}

function handleScreens() {
  // M mutes the synthesized sounds, in any screen.
  if (input.wasPressed('mute')) {
    const muted = audio.toggleMute();
    announce(muted ? 'Sound off.' : 'Sound on.');
  }
  // Title: Enter / Space / click kicks off.
  if (match.phase === PHASE_TITLE) {
    const click = input.takeClick();
    if (input.wasPressed('confirm') || click) {
      audio.unlock();
      audio.click();
      startMatch(match);
      announce('Kick off! Sunset Strikers against Azure Waves.');
    }
    return;
  }
  // Full time: R / click starts a fresh match.
  if (match.phase === PHASE_FULLTIME) {
    const click = input.takeClick();
    if (input.wasPressed('restart') || click) {
      audio.unlock();
      audio.click();
      startMatch(match);
      announce('Kick off! Sunset Strikers against Azure Waves.');
    }
    return;
  }
  // Play: P pauses and resumes; M is not bound, clicks aim shots.
  if (match.phase === PHASE_PLAY || match.phase === PHASE_KICKOFF || match.phase === PHASE_GOAL) {
    if (input.wasPressed('pause') && match.phase === PHASE_PLAY) {
      match.paused = !match.paused;
      announce(match.paused ? 'Paused.' : 'Back underway.');
    }
    if (input.wasPressed('restart')) {
      audio.unlock();
      startMatch(match);
      announce('Kick off! Sunset Strikers against Azure Waves.');
    }
  }
}

function frame(now) {
  const dt = Math.min(MAX_FRAME, (now - frame.last) / 1000 || 0);
  frame.last = now;
  // Screen changes (kick-off, pause, restart, mute) are edge-triggered:
  // handle them once per frame, not once per fixed step, or a long frame
  // would fire the same press twice and toggle pause straight back off.
  handleScreens();
  let remaining = dt;
  while (remaining > 0) {
    const step = Math.min(STEP, remaining);
    if (!match.paused) updateMatch(match, input, step);
    handleEvents();
    remaining -= step;
  }
  renderer.draw(match);
  // Remember a home win so the title screen can brag about it.
  if (match.phase === PHASE_FULLTIME && match.score.home > match.score.away && match.score.home > match.best) {
    match.best = match.score.home;
    writeBest(match.best);
  }
  input.endFrame();
  requestAnimationFrame(frame);
}
frame.last = performance.now();

if (shot) {
  // Screenshot mode: stage the scene, paint it twice, signal readiness.
  stageShot(match, shot);
  renderer.draw(match);
  renderer.draw(match);
  window.__shotReady = true;
  window.__game = { match, input, audio, renderer };
} else {
  window.__game = { match, input, audio, renderer, startMatch: () => startMatch(match) };
  announce('Sunset Strikers. Press Enter to kick off.');
  requestAnimationFrame(frame);
}
