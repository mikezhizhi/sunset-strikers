// Sunset Strikers — deterministic ?shot= scenes for screenshots.
// ?shot=start|play|goal|end (with &seed=N) stages one scene, paints it
// twice, then sets window.__shotReady so a headless run can capture it.
// The scenes are built from the live match state, never from stills.

import { PITCH } from './config.js';
import { createRandom } from './random.js';
import {
  PHASE_FULLTIME,
  PHASE_GOAL,
  PHASE_PLAY,
  PHASE_TITLE,
  PITCH_CX,
  PITCH_CY,
  resetKickoff,
  startMatch,
} from './world.js';

const SHOT_SEEDS = { start: 11, play: 7, goal: 23, end: 42 };

export function stageShot(match, shot) {
  const seed = SHOT_SEEDS[shot] ?? 1;
  match.rng = createRandom(seed);
  // A fresh, deterministic match for every shot.
  match.score.home = 0;
  match.score.away = 0;
  match.clock = 120;
  match.confetti = [];
  match.paused = false;

  if (shot === 'start') {
    match.phase = PHASE_TITLE;
    match.phaseT = 1.4;
    match.best = 2;
    resetKickoff(match, 'away');
    return;
  }

  if (shot === 'play') {
    startMatch(match);
    match.phase = PHASE_PLAY;
    match.phaseT = 0;
    match.clock = 72; // 1:12 left, mid-match
    match.score.home = 1;
    match.score.away = 0;
    // A live attack: home forward driving at the box, ball at his feet.
    const fw = match.home.find((p) => p.role === 'FW' && p.num === 4);
    const df = match.away.find((p) => p.role === 'DF');
    const gk = match.away.find((p) => p.role === 'GK');
    fw.x = PITCH.x + PITCH.w * 0.72;
    fw.y = PITCH_CY - 40;
    fw.faceX = 1;
    fw.faceY = 0.1;
    fw.vx = 120;
    fw.vy = 10;
    match.ball.x = fw.x + 26;
    match.ball.y = fw.y + 4;
    match.ball.vx = 90;
    match.ball.vy = 8;
    match.ball.lastTouch = 'home';
    df.x = PITCH.x + PITCH.w * 0.8;
    df.y = PITCH_CY + 30;
    gk.x = PITCH.x + PITCH.w - 40;
    gk.y = PITCH_CY - 20;
    match.controlled = fw;
    return;
  }

  if (shot === 'goal') {
    startMatch(match);
    match.phase = PHASE_GOAL;
    match.phaseT = 0.7;
    match.score.home = 2;
    match.score.away = 0;
    match.scorer = 'home';
    // The ball is in the net; the scorer runs toward the corner flag.
    const fw = match.home.find((p) => p.role === 'FW' && p.num === 4);
    fw.x = PITCH.x + PITCH.w * 0.86;
    fw.y = PITCH_CY - 90;
    fw.vx = 140;
    fw.vy = -60;
    match.ball.x = PITCH.x + PITCH.w + 12;
    match.ball.y = PITCH_CY + 10;
    match.ball.vx = 0;
    match.ball.vy = 0;
    match.controlled = fw;
    // Confetti already in the air over the goal.
    for (let i = 0; i < 80; i++) {
      match.confetti.push({
        x: PITCH.x + PITCH.w - 60 + match.rng() * 160 - 80,
        y: PITCH_CY - 160 + match.rng() * 200,
        vx: (match.rng() - 0.5) * 120,
        vy: 40 + match.rng() * 120,
        color: ['#ff7a1a', '#ffd23f', '#ffffff', '#ff4d6d'][Math.floor(match.rng() * 4)],
        life: 1 + match.rng(),
        size: 4 + match.rng() * 4,
      });
    }
    return;
  }

  if (shot === 'end') {
    startMatch(match);
    match.phase = PHASE_FULLTIME;
    match.phaseT = 1.2;
    match.clock = 0;
    match.score.home = 3;
    match.score.away = 1;
    match.scorer = 'home';
    return;
  }

  // Unknown shot: fall back to the title scene.
  match.phase = PHASE_TITLE;
  match.phaseT = 1.4;
  resetKickoff(match, 'away');
}
