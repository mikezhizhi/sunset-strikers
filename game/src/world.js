// Sunset Strikers — the match itself: players, ball physics, AI, goals,
// the clock and the phase machine (title → kickoff → play → goal → full
// time). No drawing here; render.js paints whatever this holds.

import {
  BALL_R,
  FORMATION,
  GOAL_DEPTH,
  GOAL_FREEZE_MS,
  GOAL_MOUTH,
  MATCH_SECONDS,
  PHYSICS,
  PITCH,
  PLAYER_R,
  STAMINA,
  TEAMS,
  VIEW_H,
  VIEW_W,
  WIN_GOALS,
} from './config.js';
import { range } from './random.js';

export const PHASE_TITLE = 'title';
export const PHASE_KICKOFF = 'kickoff';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_FULLTIME = 'fulltime';

const PITCH_CX = PITCH.x + PITCH.w / 2;
const PITCH_CY = PITCH.y + PITCH.h / 2;
const GOAL_TOP = PITCH_CY - GOAL_MOUTH / 2;
const GOAL_BOTTOM = PITCH_CY + GOAL_MOUTH / 2;

function makePlayer(team, slot, index, skin) {
  return {
    team: team.key,
    role: slot.role,
    num: index + 1,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    homeX: 0,
    homeY: 0,
    faceX: team.key === 'home' ? 1 : -1,
    faceY: 0,
    stamina: STAMINA.max,
    sprinting: false,
    skin,
    kickCooldown: 0,
  };
}

function placeTeam(match, teamKey, attackRight) {
  const team = TEAMS[teamKey];
  const players = [];
  FORMATION.forEach((slot, i) => {
    const p = makePlayer(team, slot, i, team.skin[i % team.skin.length]);
    // Formation x is measured from the team's own goal.
    const fx = attackRight ? slot.x : 1 - slot.x;
    p.homeX = PITCH.x + fx * PITCH.w;
    p.homeY = PITCH.y + slot.y * PITCH.h;
    p.x = p.homeX;
    p.y = p.homeY;
    players.push(p);
  });
  return players;
}

export function createMatch(rng) {
  const match = {
    rng,
    phase: PHASE_TITLE,
    paused: false,
    phaseT: 0, // seconds spent in the current phase
    clock: MATCH_SECONDS, // seconds left on the match clock
    score: { home: 0, away: 0 },
    home: placeTeam(null, 'home', true),
    away: placeTeam(null, 'away', false),
    ball: { x: PITCH_CX, y: PITCH_CY, vx: 0, vy: 0, z: 0, vz: 0, lastTouch: null },
    controlled: null, // the home outfield player the human drives
    scorer: null, // team key that scored the latest goal
    lastGoalAt: 0,
    events: [], // drained each frame: {type, ...}
    best: 0,
    confetti: [], // {x,y,vx,vy,color,life}
    kickoffCount: 0,
    shotFlash: 0, // brief white flash after a big shot
  };
  match.controlled = nearestOutfield(match.home, match.ball);
  return match;
}

function emit(match, type, data = {}) {
  match.events.push({ type, ...data });
}

export function drainEvents(match) {
  const out = match.events;
  match.events = [];
  return out;
}

function nearestOutfield(players, ball) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    if (p.role === 'GK') continue;
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

function clampToPitch(p, margin = PLAYER_R) {
  p.x = Math.max(PITCH.x + margin, Math.min(PITCH.x + PITCH.w - margin, p.x));
  p.y = Math.max(PITCH.y + margin, Math.min(PITCH.y + PITCH.h - margin, p.y));
}

function movePlayer(p, tx, ty, dt, maxSpeed) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 2) {
    p.vx *= Math.exp(-PHYSICS.playerDrag * dt);
    p.vy *= Math.exp(-PHYSICS.playerDrag * dt);
  } else {
    const sp = Math.min(maxSpeed, d * 6);
    p.vx += (dx / d) * PHYSICS.playerAccel * dt;
    p.vy += (dy / d) * PHYSICS.playerAccel * dt;
    const v = Math.hypot(p.vx, p.vy);
    if (v > sp) {
      p.vx = (p.vx / v) * sp;
      p.vy = (p.vy / v) * sp;
    }
    p.faceX = dx / d;
    p.faceY = dy / d;
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  clampToPitch(p);
}

/** Put everyone on their marks and the ball on the spot. */
export function resetKickoff(match, concedingTeam) {
  for (const p of [...match.home, ...match.away]) {
    p.x = p.homeX;
    p.y = p.homeY;
    p.vx = 0;
    p.vy = 0;
    p.stamina = Math.min(STAMINA.max, p.stamina + 25);
  }
  // The team that conceded kicks off: nudge its forwards to the spot.
  const kickTeam = concedingTeam === 'home' ? match.away : match.home;
  const fw = kickTeam.find((p) => p.role === 'FW');
  if (fw) {
    fw.x = PITCH_CX - 26;
    fw.y = PITCH_CY;
  }
  match.ball.x = PITCH_CX;
  match.ball.y = PITCH_CY;
  match.ball.vx = 0;
  match.ball.vy = 0;
  match.ball.z = 0;
  match.ball.vz = 0;
  match.ball.lastTouch = null;
  match.controlled = nearestOutfield(match.home, match.ball);
  match.kickoffCount += 1;
}

export function startMatch(match) {
  match.score.home = 0;
  match.score.away = 0;
  match.clock = MATCH_SECONDS;
  match.scorer = null;
  match.confetti = [];
  resetKickoff(match, 'away');
  match.phase = PHASE_KICKOFF;
  match.phaseT = 0;
  emit(match, 'whistle', { long: false });
}

function spawnConfetti(match, x, y, n = 90) {
  const colors = ['#ff7a1a', '#ffd23f', '#1e6fff', '#ffffff', '#ff4d6d', '#37d67a'];
  for (let i = 0; i < n; i++) {
    match.confetti.push({
      x: x + range(match.rng, -30, 30),
      y: y + range(match.rng, -20, 20),
      vx: range(match.rng, -160, 160),
      vy: range(match.rng, -260, -40),
      color: colors[Math.floor(match.rng() * colors.length)],
      life: range(match.rng, 1.2, 2.4),
      size: range(match.rng, 4, 8),
    });
  }
}

function onGoal(match, scoringTeam) {
  match.score[scoringTeam] += 1;
  match.scorer = scoringTeam;
  match.phase = PHASE_GOAL;
  match.phaseT = 0;
  const gx = scoringTeam === 'home' ? PITCH.x + PITCH.w : PITCH.x;
  spawnConfetti(match, gx, PITCH_CY, 120);
  emit(match, 'goal', { team: scoringTeam });
  emit(match, 'cheer');
  if (match.score.home >= WIN_GOALS || match.score.away >= WIN_GOALS) {
    match.lastGoalAt = match.clock;
  }
}

function endMatch(match) {
  match.phase = PHASE_FULLTIME;
  match.phaseT = 0;
  emit(match, 'whistle', { long: true });
  if (match.score.home > match.score.away) emit(match, 'fanfare');
}

function ballHitsGoalFrame(match) {
  // Ball crossed a goal line outside the mouth: it hit the post/frame.
  const b = match.ball;
  const pastLeft = b.x - BALL_R < PITCH.x;
  const pastRight = b.x + BALL_R > PITCH.x + PITCH.w;
  const outsideMouth = b.y < GOAL_TOP || b.y > GOAL_BOTTOM;
  if ((pastLeft || pastRight) && outsideMouth) {
    if (pastLeft) {
      b.x = PITCH.x + BALL_R;
      b.vx = Math.abs(b.vx) * 0.7;
    } else {
      b.x = PITCH.x + PITCH.w - BALL_R;
      b.vx = -Math.abs(b.vx) * 0.7;
    }
    emit(match, 'post');
    return true;
  }
  return false;
}

function updateBall(match, dt) {
  const b = match.ball;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  const drag = Math.exp(-PHYSICS.ballDrag * dt);
  b.vx *= drag;
  b.vy *= drag;
  if (Math.hypot(b.vx, b.vy) < PHYSICS.ballStopSpeed) {
    b.vx = 0;
    b.vy = 0;
  }
  // Shot arc: z rises then falls back to the grass.
  if (b.z > 0 || b.vz !== 0) {
    b.z += b.vz * dt;
    b.vz -= 900 * dt;
    if (b.z <= 0) {
      b.z = 0;
      b.vz = 0;
    }
  }
  // Top and bottom touchlines bounce the ball back in.
  if (b.y - BALL_R < PITCH.y) {
    b.y = PITCH.y + BALL_R;
    b.vy = Math.abs(b.vy) * 0.6;
  }
  if (b.y + BALL_R > PITCH.y + PITCH.h) {
    b.y = PITCH.y + PITCH.h - BALL_R;
    b.vy = -Math.abs(b.vy) * 0.6;
  }
  // Goal lines: in the mouth is a goal, outside it is the post.
  const inMouth = b.y > GOAL_TOP + 4 && b.y < GOAL_BOTTOM - 4;
  if (b.x - BALL_R < PITCH.x && inMouth) {
    onGoal(match, 'away');
    return;
  }
  if (b.x + BALL_R > PITCH.x + PITCH.w && inMouth) {
    onGoal(match, 'home');
    return;
  }
  if (b.x - BALL_R < PITCH.x || b.x + BALL_R > PITCH.x + PITCH.w) {
    ballHitsGoalFrame(match);
  }
  // Keep the ball inside the bowl behind the goals.
  b.x = Math.max(PITCH.x - GOAL_DEPTH, Math.min(PITCH.x + PITCH.w + GOAL_DEPTH, b.x));
}

function playerTouchesBall(p, match) {
  const b = match.ball;
  const d = Math.hypot(p.x - b.x, p.y - b.y);
  return d < PLAYER_R + BALL_R + 3;
}

function dribble(match, p, dt) {
  const b = match.ball;
  if (!playerTouchesBall(p, match)) return;
  const speed = Math.hypot(b.vx, b.vy);
  if (speed > 340) return; // a fast ball is not dribbled, it is met
  const moving = Math.hypot(p.vx, p.vy) > 30;
  const dirX = moving ? p.vx / Math.hypot(p.vx, p.vy) : p.faceX;
  const dirY = moving ? p.vy / Math.hypot(p.vx, p.vy) : p.faceY;
  // Nudge the ball just ahead of the boot so it travels with the run.
  const targetX = p.x + dirX * (PLAYER_R + BALL_R - 2);
  const targetY = p.y + dirY * (PLAYER_R + BALL_R - 2);
  b.x += (targetX - b.x) * Math.min(1, 14 * dt);
  b.y += (targetY - b.y) * Math.min(1, 14 * dt);
  b.vx = p.vx * 0.9;
  b.vy = p.vy * 0.9;
  b.lastTouch = p.team;
}

function shoot(match, p, targetX, targetY, power = 1) {
  const b = match.ball;
  const dx = targetX - b.x;
  const dy = targetY - b.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = Math.min(PHYSICS.maxShotSpeed, PHYSICS.kickPower * power);
  b.vx = (dx / d) * speed;
  b.vy = (dy / d) * speed;
  b.vz = 150 + 120 * power; // the shot rises off the grass
  b.lastTouch = p.team;
  match.shotFlash = 0.12;
  emit(match, 'kick', { power });
}

function passBall(match, p, aimX, aimY) {
  const mates = (p.team === 'home' ? match.home : match.away).filter((m) => m !== p);
  if (mates.length === 0) return;
  // Best mate: the one most in the aim direction, weighted by closeness.
  let best = null;
  let bestScore = -Infinity;
  const aimLen = Math.hypot(aimX - p.x, aimY - p.y) || 1;
  const ax = (aimX - p.x) / aimLen;
  const ay = (aimY - p.y) / aimLen;
  for (const m of mates) {
    const dx = m.x - p.x;
    const dy = m.y - p.y;
    const d = Math.hypot(dx, dy) || 1;
    const align = (dx / d) * ax + (dy / d) * ay;
    const score = align * 2 - d / 500;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  if (!best) return;
  const b = match.ball;
  const leadX = best.x + best.vx * 0.25;
  const leadY = best.y + best.vy * 0.25;
  const dx = leadX - b.x;
  const dy = leadY - b.y;
  const d = Math.hypot(dx, dy) || 1;
  b.vx = (dx / d) * PHYSICS.passPower;
  b.vy = (dy / d) * PHYSICS.passPower;
  b.vz = 60;
  b.lastTouch = p.team;
  emit(match, 'pass');
}

function updateControlled(match, input, dt) {
  const p = match.controlled;
  if (!p) return;
  const mv = input.moveVector();
  const wantSprint = input.sprinting() && p.stamina > 0 && (mv.x !== 0 || mv.y !== 0);
  p.sprinting = wantSprint;
  if (wantSprint) {
    p.stamina = Math.max(0, p.stamina - STAMINA.sprintDrain * dt);
  } else {
    p.stamina = Math.min(STAMINA.max, p.stamina + STAMINA.regen * dt);
  }
  const tired = p.stamina < STAMINA.tiredBelow ? 0.82 : 1;
  const maxSpeed = PHYSICS.playerMaxSpeed * (wantSprint ? PHYSICS.sprintMultiplier : 1) * tired;
  const accel = PHYSICS.playerAccel;
  p.vx += mv.x * accel * dt;
  p.vy += mv.y * accel * dt;
  const v = Math.hypot(p.vx, p.vy);
  if (v > maxSpeed) {
    p.vx = (p.vx / v) * maxSpeed;
    p.vy = (p.vy / v) * maxSpeed;
  }
  if (mv.x !== 0 || mv.y !== 0) {
    p.faceX = mv.x;
    p.faceY = mv.y;
  }
  p.vx *= Math.exp(-PHYSICS.playerDrag * 0.35 * dt);
  p.vy *= Math.exp(-PHYSICS.playerDrag * 0.35 * dt);
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  clampToPitch(p);
  p.kickCooldown = Math.max(0, p.kickCooldown - dt);

  const hasBall = playerTouchesBall(p, match);
  if (hasBall && p.kickCooldown <= 0) {
    if (input.wasPressed('shoot')) {
      // Aim at the opponent goal; holding up/down bends the aim.
      const goalX = PITCH.x + PITCH.w + 10;
      const aimY = PITCH_CY + mv.y * 70;
      shoot(match, p, goalX, aimY, 1);
      p.kickCooldown = 0.35;
    } else if (input.wasPressed('pass')) {
      const aimX = p.x + (mv.x !== 0 || mv.y !== 0 ? mv.x * 200 : p.faceX * 200);
      const aimY = p.y + (mv.x !== 0 || mv.y !== 0 ? mv.y * 200 : p.faceY * 200);
      passBall(match, p, aimX, aimY);
      p.kickCooldown = 0.3;
    }
  }
  // Mouse click: shoot the ball toward the cursor when close to it.
  const click = input.takeClick();
  if (click && hasBall && p.kickCooldown <= 0) {
    shoot(match, p, click.x, click.y, 0.9);
    p.kickCooldown = 0.35;
  }
  dribble(match, p, dt);
}

function updateTeammateAI(match, p, dt) {
  const b = match.ball;
  // Support spot: formation slot pulled toward the ball, so the shape
  // stretches up the pitch as the attack builds.
  const pull = 0.22;
  const tx = p.homeX + (b.x - PITCH_CX) * pull;
  const ty = p.homeY + (b.y - PITCH_CY) * pull * 0.7;
  // The nearest free mate presses the ball carrier when it is close.
  const dBall = Math.hypot(p.x - b.x, p.y - b.y);
  const freeMates = match.home.filter((m) => m !== match.controlled && m.role !== 'GK');
  const closestMate = freeMates.reduce(
    (best, m) => (Math.hypot(m.x - b.x, m.y - b.y) < Math.hypot(best.x - b.x, best.y - b.y) ? m : best),
    freeMates[0] ?? p,
  );
  const isClosestMate = closestMate === p;
  if (isClosestMate && dBall < 260 && b.lastTouch === 'away') {
    movePlayer(p, b.x, b.y, dt, PHYSICS.playerMaxSpeed * 0.92);
  } else {
    movePlayer(p, tx, ty, dt, PHYSICS.playerMaxSpeed * 0.8);
  }
  dribble(match, p, dt);
}

function updateOpponentAI(match, p, dt) {
  const b = match.ball;
  if (p.role === 'GK') {
    // The keeper shuffles along the line tracking the ball, and rushes out
    // only when the ball is right on top of the box.
    const guardX = PITCH.x + PITCH.w - 34;
    const dBall = Math.hypot(p.x - b.x, p.y - b.y);
    if (dBall < 130 && b.vx > 60) {
      movePlayer(p, b.x, b.y, dt, PHYSICS.playerMaxSpeed * 1.05);
    } else {
      const ty = Math.max(GOAL_TOP + 12, Math.min(GOAL_BOTTOM - 12, b.y));
      movePlayer(p, guardX, ty, dt, PHYSICS.playerMaxSpeed * 0.9);
    }
    dribble(match, p, dt);
    return;
  }
  const dBall = Math.hypot(p.x - b.x, p.y - b.y);
  const chasers = match.away.filter((m) => m.role !== 'GK');
  const closest = chasers.reduce((best, m) =>
    Math.hypot(m.x - b.x, m.y - b.y) < Math.hypot(best.x - b.x, best.y - b.y) ? m : best, chasers[0]);
  if (p === closest) {
    // Press the ball; when close enough, win it and shoot at the home goal.
    movePlayer(p, b.x, b.y, dt, PHYSICS.playerMaxSpeed * 0.98);
    if (playerTouchesBall(p, match) && p.kickCooldown <= 0) {
      const inRange = Math.hypot(b.x - PITCH.x, b.y - PITCH_CY) < 430;
      if (inRange && match.rng() < 0.5) {
        shoot(match, p, PITCH.x - 10, PITCH_CY + range(match.rng, -40, 40), 0.95);
      } else {
        // Otherwise knock it on to a mate up the pitch.
        passBall(match, p, PITCH.x - 200, PITCH_CY + range(match.rng, -160, 160));
      }
      p.kickCooldown = 0.5;
    }
  } else {
    // Hold a shifted formation slot, ready for the outlet pass.
    const pull = 0.3;
    const tx = p.homeX + (b.x - PITCH_CX) * pull;
    const ty = p.homeY + (b.y - PITCH_CY) * pull * 0.7;
    movePlayer(p, tx, ty, dt, PHYSICS.playerMaxSpeed * 0.8);
  }
  p.kickCooldown = Math.max(0, p.kickCooldown - dt);
  dribble(match, p, dt);
}

function updateHomeKeeper(match, dt) {
  const gk = match.home.find((p) => p.role === 'GK');
  const b = match.ball;
  const guardX = PITCH.x + 34;
  const dBall = Math.hypot(gk.x - b.x, gk.y - b.y);
  if (dBall < 130 && b.vx < -60) {
    movePlayer(gk, b.x, b.y, dt, PHYSICS.playerMaxSpeed * 1.05);
  } else {
    const ty = Math.max(GOAL_TOP + 12, Math.min(GOAL_BOTTOM - 12, b.y));
    movePlayer(gk, guardX, ty, dt, PHYSICS.playerMaxSpeed * 0.9);
  }
  dribble(match, gk, dt);
}

function updateConfetti(match, dt) {
  for (const c of match.confetti) {
    c.vy += 420 * dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.vx *= Math.exp(-0.6 * dt);
    c.life -= dt;
  }
  match.confetti = match.confetti.filter((c) => c.life > 0 && c.y < VIEW_H + 20);
}

/** Advance the match one fixed step. Input is ignored outside play. */
export function updateMatch(match, input, dt) {
  match.phaseT += dt;
  match.shotFlash = Math.max(0, match.shotFlash - dt);
  updateConfetti(match, dt);

  if (match.phase === PHASE_TITLE || match.phase === PHASE_FULLTIME) {
    // Idle sway: players mill around their marks so the scene stays alive.
    const t = match.phaseT;
    for (const p of [...match.home, ...match.away]) {
      p.x = p.homeX + Math.sin(t * 0.7 + p.num) * 6;
      p.y = p.homeY + Math.cos(t * 0.9 + p.num * 2) * 4;
    }
    match.ball.x = PITCH_CX + Math.sin(t * 0.5) * 4;
    match.ball.y = PITCH_CY + Math.cos(t * 0.6) * 3;
    return;
  }

  if (match.paused) return;

  if (match.phase === PHASE_KICKOFF) {
    if (match.phaseT > 0.9) {
      match.phase = PHASE_PLAY;
      match.phaseT = 0;
    }
    return;
  }

  if (match.phase === PHASE_GOAL) {
    if (match.phaseT * 1000 >= GOAL_FREEZE_MS) {
      if (match.score.home >= WIN_GOALS || match.score.away >= WIN_GOALS) {
        endMatch(match);
      } else {
        resetKickoff(match, match.scorer);
        match.phase = PHASE_KICKOFF;
        match.phaseT = 0;
        emit(match, 'whistle', { long: false });
      }
    }
    return;
  }

  // PHASE_PLAY
  match.clock = Math.max(0, match.clock - dt);
  updateControlled(match, input, dt);
  for (const p of match.home) {
    if (p === match.controlled || p.role === 'GK') continue;
    updateTeammateAI(match, p, dt);
  }
  updateHomeKeeper(match, dt);
  for (const p of match.away) updateOpponentAI(match, p, dt);
  updateBall(match, dt);

  // The human's player is always the nearest home outfield player to the ball.
  const next = nearestOutfield(match.home, match.ball);
  if (next && next !== match.controlled) match.controlled = next;

  if (match.clock <= 0 && match.phase === PHASE_PLAY) endMatch(match);
}

/** Seconds left, formatted as M:SS for the scoreboard. */
export function clockText(match) {
  const s = Math.max(0, Math.ceil(match.clock));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export { PITCH_CX, PITCH_CY, GOAL_TOP, GOAL_BOTTOM };
