// Sunset Strikers — every sound is synthesized with WebAudio: no audio
// files, no network. The context is created lazily on the first user
// gesture so headless screenshot runs stay silent and error-free.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    const c = ensure();
    if (!c || !master || muted) return;
    try {
      const t0 = c.currentTime;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(g);
      g.connect(master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch {
      /* a sound that fails to play must never break the game */
    }
  }

  function noise(dur, vol, filterFreq, sweepTo) {
    const c = ensure();
    if (!c || !master || muted) return;
    try {
      const t0 = c.currentTime;
      const len = Math.max(1, Math.floor(c.sampleRate * dur));
      const buf = c.createBuffer(1, len, c.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = c.createBufferSource();
      src.buffer = buf;
      const filter = c.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(filterFreq, t0);
      if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, t0 + dur);
      filter.Q.value = 0.8;
      const g = c.createGain();
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      src.connect(filter);
      filter.connect(g);
      g.connect(master);
      src.start(t0);
      src.stop(t0 + dur + 0.02);
    } catch {
      /* silent failure, as above */
    }
  }

  return {
    /** Call from any real input event; safe to call any time. */
    unlock() {
      const c = ensure();
      if (c && c.state === 'suspended') c.resume().catch(() => {});
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    /** Short thump when a boot meets the ball. */
    kick(power = 1) {
      noise(0.09, 0.5 * power, 300, 120);
      tone(140, 0.1, 'sine', 0.5 * power, 55);
    },
    /** Soft tap for a pass. */
    pass() {
      noise(0.06, 0.3, 700, 300);
      tone(220, 0.07, 'triangle', 0.25, 160);
    },
    /** Bounce tick when the ball hits a post. */
    post() {
      tone(880, 0.16, 'square', 0.18, 620);
      tone(1320, 0.1, 'sine', 0.1, 900);
    },
    /** Two-blast referee whistle: kick-off and full time. */
    whistle(long = false) {
      const c = ensure();
      if (!c || muted) return;
      tone(2350, long ? 0.55 : 0.28, 'square', 0.14);
      setTimeout(() => tone(2350, long ? 0.55 : 0.28, 'square', 0.14), long ? 650 : 340);
      if (long) setTimeout(() => tone(2350, 0.8, 'square', 0.14), 1400);
    },
    /** Crowd roar that swells after a goal. */
    cheer() {
      noise(1.8, 0.55, 900, 500);
      noise(1.2, 0.35, 1600, 700);
      tone(523, 0.5, 'triangle', 0.12, 784);
    },
    /** Little brass-ish fanfare for the final whistle winner. */
    fanfare() {
      const notes = [523, 659, 784, 1047];
      notes.forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.2), i * 140));
    },
    /** UI click for menu buttons. */
    click() {
      tone(660, 0.06, 'sine', 0.2, 520);
    },
  };
}
