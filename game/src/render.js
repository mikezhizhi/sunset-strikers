// Sunset Strikers — everything the eye sees, painted on one canvas:
// stands and crowd, the striped pitch with its markings, both goals, the
// players and ball, the scoreboard and clock, and the title / goal /
// full-time screens. Nothing here changes match state.

import {
  BALL_R,
  GOAL_DEPTH,
  GOAL_MOUTH,
  PITCH,
  PLAYER_R,
  TEAMS,
  VIEW_H,
  VIEW_W,
} from './config.js';
import { createRandom, range } from './random.js';
import {
  GOAL_BOTTOM,
  GOAL_TOP,
  PHASE_FULLTIME,
  PHASE_GOAL,
  PHASE_KICKOFF,
  PHASE_PLAY,
  PHASE_TITLE,
  PITCH_CX,
  PITCH_CY,
  clockText,
} from './world.js';

const CROWD_COLORS = ['#ffd23f', '#ff8fa3', '#7ec8ff', '#ffffff', '#ff9d5c', '#b8f28a', '#e3b8ff'];

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;

  // The crowd is fixed per page load: dots with a seat, a colour and a
  // bounce phase, so the stands feel alive without re-rolling each frame.
  const crowdRng = createRandom(20261207);
  const crowd = [];
  for (let i = 0; i < 520; i++) {
    const band = i % 2 === 0 ? 'top' : 'bottom';
    crowd.push({
      x: range(crowdRng, 8, VIEW_W - 8),
      y: band === 'top' ? range(crowdRng, 10, 58) : range(crowdRng, 688, 712),
      color: CROWD_COLORS[Math.floor(crowdRng() * CROWD_COLORS.length)],
      r: range(crowdRng, 2.2, 3.6),
      phase: range(crowdRng, 0, Math.PI * 2),
      speed: range(crowdRng, 1.5, 3.5),
    });
  }
  const ballTrail = [];

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawStands(t, excitement) {
    ctx.fillStyle = '#232a3d';
    ctx.fillRect(0, 0, VIEW_W, PITCH.y - 6);
    ctx.fillRect(0, PITCH.y + PITCH.h + 6, VIEW_W, VIEW_H - (PITCH.y + PITCH.h + 6));
    ctx.fillStyle = '#2c3550';
    ctx.fillRect(0, PITCH.y - 10, VIEW_W, 4);
    ctx.fillRect(0, PITCH.y + PITCH.h + 6, VIEW_W, 4);
    // Advertising hoardings along the touchlines.
    const ads = [
      { text: 'SUNSET STRIKERS', color: '#ff7a1a' },
      { text: 'AZURE WAVES', color: '#1e6fff' },
      { text: 'GOLDEN HOUR CUP', color: '#ffd23f' },
      { text: 'MAKE.FUN', color: '#37d67a' },
    ];
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ads.forEach((ad, i) => {
      const x = 130 + i * 340;
      ctx.fillStyle = '#10141f';
      roundRect(x - 95, PITCH.y + PITCH.h + 14, 190, 22, 6);
      ctx.fill();
      ctx.fillStyle = ad.color;
      ctx.fillText(ad.text, x, PITCH.y + PITCH.h + 25);
    });
    for (const c of crowd) {
      const bounce = excitement > 0 ? Math.sin(t * c.speed * 3 + c.phase) * 3 * excitement : 0;
      ctx.fillStyle = c.color;
      ctx.beginPath();
      ctx.arc(c.x, c.y + bounce, c.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPitch() {
    // Mowing stripes.
    const stripes = 12;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#3da33d' : '#359235';
      ctx.fillRect(PITCH.x + (i * PITCH.w) / stripes, PITCH.y, PITCH.w / stripes + 1, PITCH.h);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
    // Halfway line and centre circle + spot.
    ctx.beginPath();
    ctx.moveTo(PITCH_CX, PITCH.y);
    ctx.lineTo(PITCH_CX, PITCH.y + PITCH.h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH_CX, PITCH_CY, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath();
    ctx.arc(PITCH_CX, PITCH_CY, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes and six-yard boxes, both ends.
    for (const side of [0, 1]) {
      const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(Math.min(x0, x0 + dir * 150), PITCH_CY - 130, 150, 260);
      ctx.strokeRect(Math.min(x0, x0 + dir * 62), PITCH_CY - 78, 62, 156);
      // Penalty spot and arc.
      const px = x0 + dir * 108;
      ctx.beginPath();
      ctx.arc(px, PITCH_CY, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(px, PITCH_CY, 62, side === 0 ? -0.9 : Math.PI - 0.9, side === 0 ? 0.9 : Math.PI + 0.9);
      ctx.stroke();
    }
    // Corner arcs.
    for (const [cx, cy, a0] of [
      [PITCH.x, PITCH.y, 0],
      [PITCH.x + PITCH.w, PITCH.y, Math.PI / 2],
      [PITCH.x + PITCH.w, PITCH.y + PITCH.h, Math.PI],
      [PITCH.x, PITCH.y + PITCH.h, -Math.PI / 2],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 18, a0, a0 + Math.PI / 2);
      ctx.stroke();
    }
  }

  function drawGoal(x, isLeft) {
    // Frame posts + net, drawn just outside the pitch line.
    const gx = isLeft ? x - GOAL_DEPTH : x;
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(gx, GOAL_TOP, GOAL_DEPTH, GOAL_MOUTH);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(gx + (i * GOAL_DEPTH) / 4, GOAL_TOP);
      ctx.lineTo(gx + (i * GOAL_DEPTH) / 4, GOAL_BOTTOM);
      ctx.stroke();
    }
    for (let i = 1; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(gx, GOAL_TOP + (i * GOAL_MOUTH) / 6);
      ctx.lineTo(gx + GOAL_DEPTH, GOAL_TOP + (i * GOAL_MOUTH) / 6);
      ctx.stroke();
    }
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x, GOAL_TOP);
    ctx.lineTo(gx + (isLeft ? 0 : GOAL_DEPTH), GOAL_TOP);
    ctx.lineTo(gx + (isLeft ? 0 : GOAL_DEPTH), GOAL_BOTTOM);
    ctx.lineTo(x, GOAL_BOTTOM);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, GOAL_TOP, 5, 0, Math.PI * 2);
    ctx.arc(x, GOAL_BOTTOM, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPlayer(p, isControlled, t) {
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + PLAYER_R - 2, PLAYER_R * 0.95, PLAYER_R * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();
    if (isControlled) {
      // Selection ring + a small arrow above the driven player.
      ctx.strokeStyle = '#ffd23f';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_R + 7 + Math.sin(t * 5) * 1.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffd23f';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - PLAYER_R - 20);
      ctx.lineTo(p.x - 7, p.y - PLAYER_R - 9);
      ctx.lineTo(p.x + 7, p.y - PLAYER_R - 9);
      ctx.closePath();
      ctx.fill();
    }
    const team = TEAMS[p.team];
    // Legs (two little socks) and body.
    const moving = Math.hypot(p.vx, p.vy) > 40;
    const step = moving ? Math.sin(t * 14 + p.num * 2) * 4 : 0;
    ctx.fillStyle = team.sock;
    ctx.fillRect(p.x - 8, p.y + 8 + step, 5, 8);
    ctx.fillRect(p.x + 3, p.y + 8 - step, 5, 8);
    ctx.fillStyle = team.shirt;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.shirtDark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_R - 1, 0, Math.PI * 2);
    ctx.stroke();
    // Head.
    ctx.fillStyle = p.skin;
    ctx.beginPath();
    ctx.arc(p.x + p.faceX * 3, p.y - 4 + p.faceY * 3, 6.5, 0, Math.PI * 2);
    ctx.fill();
    // Shirt number, big enough to read at a glance.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.num), p.x, p.y + 5);
    // Role tag for the keeper.
    if (p.role === 'GK') {
      ctx.fillStyle = '#ffd23f';
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.fillText('GK', p.x, p.y - PLAYER_R - 12);
    }
  }

  function drawBall(match, t) {
    const b = match.ball;
    ballTrail.push({ x: b.x, y: b.y, z: b.z });
    if (ballTrail.length > 7) ballTrail.shift();
    // Motion trail when the ball is flying.
    const speed = Math.hypot(b.vx, b.vy);
    if (speed > 260) {
      for (let i = 0; i < ballTrail.length; i++) {
        const tp = ballTrail[i];
        ctx.fillStyle = `rgba(255,255,255,${0.05 + (i / ballTrail.length) * 0.16})`;
        ctx.beginPath();
        ctx.arc(tp.x, tp.y - tp.z * 0.35, BALL_R * (0.5 + (i / ballTrail.length) * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Shadow stays on the grass; the ball lifts with z.
    const lift = b.z * 0.35;
    const squash = Math.max(0.4, 1 - b.z / 500);
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.beginPath();
    ctx.ellipse(b.x, b.y + BALL_R - 1, BALL_R * squash, BALL_R * 0.36 * squash, 0, 0, Math.PI * 2);
    ctx.fill();
    const by = b.y - lift;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(b.x, by, BALL_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#222222';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(b.x, by, BALL_R - 0.7, 0, Math.PI * 2);
    ctx.stroke();
    // Pentagon patches.
    ctx.fillStyle = '#222222';
    ctx.beginPath();
    ctx.arc(b.x, by, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(b.x - 5.5, by - 3.5, 2, 0, Math.PI * 2);
    ctx.arc(b.x + 5.5, by - 3.5, 2, 0, Math.PI * 2);
    ctx.arc(b.x - 4, by + 5, 2, 0, Math.PI * 2);
    ctx.arc(b.x + 4, by + 5, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawScoreboard(match) {
    // [chip SUN] [● clock] [score] [AZU chip] — kept clear of each other
    // by fixed zones, so nothing ever overlaps the kit chips.
    const w = 440;
    const h = 52;
    const x = VIEW_W / 2 - w / 2;
    const y = 10;
    ctx.fillStyle = 'rgba(12,16,28,0.92)';
    roundRect(x, y, w, h, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.5;
    roundRect(x, y, w, h, 12);
    ctx.stroke();
    ctx.textBaseline = 'middle';
    // Home kit chip.
    ctx.fillStyle = TEAMS.home.shirt;
    roundRect(x + 14, y + 14, 26, 24, 5);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('SUN', x + 48, y + 27);
    // Away kit chip.
    ctx.fillStyle = TEAMS.away.shirt;
    roundRect(x + w - 40, y + 14, 26, 24, 5);
    ctx.fill();
    ctx.textAlign = 'right';
    ctx.fillText('AZU', x + w - 48, y + 27);
    // Clock with a live dot, in its own zone left of the score.
    const live = match.phase === PHASE_PLAY && !match.paused;
    ctx.fillStyle = live ? '#37d67a' : '#ffd23f';
    ctx.beginPath();
    ctx.arc(x + 116, y + 27, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 17px system-ui, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(clockText(match), x + 128, y + 27);
    // Score, big in the middle.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${match.score.home}  –  ${match.score.away}`, VIEW_W / 2, y + 26);
  }

  function drawHintBar(match) {
    // A dark pill along the bottom edge so the hint stays readable over
    // the crowd, with the stamina bar for the driven player at its right.
    ctx.fillStyle = 'rgba(10,12,24,0.72)';
    roundRect(56, VIEW_H - 26, 900, 20, 9);
    ctx.fill();
    const p = match.controlled;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillText('WASD / arrows — move    Space / J — shoot    K / X — pass    Shift — sprint    Click — shoot at cursor    P — pause', 68, VIEW_H - 16);
    if (p && match.phase === PHASE_PLAY) {
      const bw = 140;
      const bx = VIEW_W - 272;
      const by = VIEW_H - 16;
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      roundRect(bx - 4, by - 8, bw + 8, 15, 7);
      ctx.fill();
      ctx.fillStyle = p.stamina < 25 ? '#ff5a5a' : '#37d67a';
      roundRect(bx, by - 4.5, (bw * p.stamina) / 100, 9, 4);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillText(`STAMINA  #${p.num}`, bx + bw + 10, by + 1);
    }
  }

  function drawConfetti(match) {
    for (const c of match.confetti) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, c.life));
      ctx.fillStyle = c.color;
      ctx.translate(c.x, c.y);
      ctx.rotate(c.life * 6);
      ctx.fillRect(-c.size / 2, -c.size / 2, c.size, c.size * 0.6);
      ctx.restore();
    }
  }

  function drawBanner(lines, accent) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let y = VIEW_H / 2 - 70;
    for (const line of lines) {
      ctx.font = line.big ? 'bold 84px system-ui, sans-serif' : 'bold 26px system-ui, sans-serif';
      ctx.lineWidth = line.big ? 12 : 6;
      ctx.strokeStyle = 'rgba(0,0,0,0.55)';
      ctx.strokeText(line.text, VIEW_W / 2, y);
      ctx.fillStyle = line.color || accent;
      ctx.fillText(line.text, VIEW_W / 2, y);
      y += line.big ? 92 : 42;
    }
    ctx.restore();
  }

  function drawTitle(match) {
    ctx.fillStyle = 'rgba(10,12,24,0.62)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // Golden-hour sun badge.
    const sunY = 150;
    const grad = ctx.createRadialGradient(VIEW_W / 2, sunY, 8, VIEW_W / 2, sunY, 120);
    grad.addColorStop(0, 'rgba(255,190,60,0.95)');
    grad.addColorStop(0.5, 'rgba(255,122,26,0.55)');
    grad.addColorStop(1, 'rgba(255,122,26,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(VIEW_W / 2, sunY, 120, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.arc(VIEW_W / 2, sunY, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff7a1a';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('GOLDEN HOUR CUP', VIEW_W / 2, sunY + 84);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 76px system-ui, sans-serif';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.strokeText('SUNSET STRIKERS', VIEW_W / 2, 300);
    ctx.fillText('SUNSET STRIKERS', VIEW_W / 2, 300);
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillStyle = '#ffd9a8';
    ctx.fillText('Sunset Strikers  vs  Azure Waves  ·  five-a-side  ·  2:00  ·  first to 3', VIEW_W / 2, 356);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('WASD / arrows to move  ·  Space or J to shoot  ·  K or X to pass', VIEW_W / 2, 420);
    ctx.fillText('Shift to sprint  ·  click to shoot at the cursor  ·  P to pause', VIEW_W / 2, 450);
    const pulse = 0.65 + Math.sin(match.phaseT * 4) * 0.35;
    ctx.fillStyle = `rgba(255,210,63,${pulse})`;
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText('PRESS ENTER OR CLICK TO KICK OFF', VIEW_W / 2, 520);
    if (match.best > 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.font = '16px system-ui, sans-serif';
      ctx.fillText(`Best result so far: won ${match.best} – 0`, VIEW_W / 2, 566);
    }
  }

  function drawFullTime(match) {
    ctx.fillStyle = 'rgba(10,12,24,0.66)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const homeWon = match.score.home > match.score.away;
    const draw = match.score.home === match.score.away;
    const headline = draw
      ? 'IT ENDS ALL SQUARE'
      : homeWon
        ? 'SUNSET STRIKERS WIN!'
        : 'AZURE WAVES WIN';
    const accent = draw ? '#ffd23f' : homeWon ? '#ff7a1a' : '#1e6fff';
    drawBanner(
      [
        { text: 'FULL TIME', big: true, color: '#ffffff' },
        { text: headline, big: false, color: accent },
        { text: `Sunset Strikers ${match.score.home}  –  ${match.score.away} Azure Waves`, big: false, color: '#ffffff' },
      ],
      '#ffffff',
    );
    ctx.textAlign = 'center';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('Press R or click to play again', VIEW_W / 2, VIEW_H / 2 + 130);
  }

  function drawPause() {
    ctx.fillStyle = 'rgba(10,12,24,0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    drawBanner([{ text: 'PAUSED', big: true, color: '#ffffff' }, { text: 'Press P to resume', big: false, color: '#ffd23f' }], '#ffffff');
  }

  function drawKickoffFlash(match) {
    const a = Math.max(0, 1 - match.phaseT / 0.9);
    if (a <= 0) return;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.strokeText('KICK OFF!', VIEW_W / 2, VIEW_H / 2 - 120);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('KICK OFF!', VIEW_W / 2, VIEW_H / 2 - 120);
    ctx.restore();
  }

  return {
    draw(match) {
      const t = match.phaseT + performance.now() / 1000;
      const excitement = match.phase === PHASE_GOAL ? 1 : match.phase === PHASE_PLAY ? 0.35 : 0.12;
      ctx.clearRect(0, 0, VIEW_W, VIEW_H);
      ctx.fillStyle = '#1c5c1c';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      drawStands(t, excitement);
      drawPitch();
      drawGoal(PITCH.x, true);
      drawGoal(PITCH.x + PITCH.w, false);
      // Players sorted by y so nearer ones overlap correctly.
      const all = [...match.home, ...match.away].sort((a, b) => a.y - b.y);
      for (const p of all) drawPlayer(p, p === match.controlled && match.phase === PHASE_PLAY, t);
      drawBall(match, t);
      drawConfetti(match);
      drawScoreboard(match);
      if (match.phase === PHASE_PLAY || match.phase === PHASE_KICKOFF) drawHintBar(match);
      if (match.phase === PHASE_KICKOFF) drawKickoffFlash(match);
      if (match.phase === PHASE_GOAL) {
        const team = TEAMS[match.scorer];
        drawBanner(
          [
            { text: 'GOAL!', big: true, color: '#ffd23f' },
            { text: `${team.name} score — ${match.score.home} : ${match.score.away}`, big: false, color: '#ffffff' },
          ],
          '#ffd23f',
        );
      }
      if (match.phase === PHASE_TITLE) drawTitle(match);
      if (match.phase === PHASE_FULLTIME) drawFullTime(match);
      if (match.paused && match.phase === PHASE_PLAY) drawPause();
      if (match.shotFlash > 0) {
        ctx.fillStyle = `rgba(255,255,255,${match.shotFlash * 2})`;
        ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      }
    },
  };
}

export { PHASE_TITLE, PHASE_PLAY, PHASE_GOAL, PHASE_FULLTIME, PHASE_KICKOFF };
