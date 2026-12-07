// Synthesised sound for Sunset Strikers: whistles, kicks and crowd.
// Everything is WebAudio, there are no audio files, and every call is
// guarded so a missing AudioContext can never break the game.

export function createAudio() {
  let ctx = null;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      return ctx;
    } catch {
      return null;
    }
  }

  // A short oscillator note with a quick attack and an exponential tail.
  function tone(freq, dur, type = 'sine', gain = 0.12, when = 0, slideTo = 0) {
    const c = ensure();
    if (!c) return;
    try {
      const t0 = c.currentTime + when;
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t0);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      o.connect(g);
      g.connect(c.destination);
      o.start(t0);
      o.stop(t0 + dur + 0.05);
    } catch {
      // Sound is decoration; a failure here must never reach the game.
    }
  }

  // Filtered noise that dies away: thuds, whooshes and crowd swells.
  function noiseBurst(dur, filterFreq, gain = 0.2, when = 0, type = 'bandpass') {
    const c = ensure();
    if (!c) return;
    try {
      const t0 = c.currentTime + when;
      const len = Math.max(1, Math.floor(c.sampleRate * dur));
      const buf = c.createBuffer(1, len, c.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = c.createBufferSource();
      src.buffer = buf;
      const f = c.createBiquadFilter();
      f.type = type;
      f.frequency.value = filterFreq;
      const g = c.createGain();
      g.gain.setValueAtTime(gain, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      src.connect(f);
      f.connect(g);
      g.connect(c.destination);
      src.start(t0);
    } catch {
      // Sound is decoration; a failure here must never reach the game.
    }
  }

  return {
    // Call from a user gesture so the browser lets audio start.
    unlock() {
      ensure();
    },
    click() {
      tone(740, 0.06, 'triangle', 0.08);
    },
    kick() {
      noiseBurst(0.09, 320, 0.3, 0, 'lowpass');
      tone(130, 0.1, 'sine', 0.22, 0, 55);
    },
    pass() {
      tone(520, 0.05, 'triangle', 0.07);
      noiseBurst(0.05, 900, 0.08);
    },
    shoot() {
      noiseBurst(0.18, 1400, 0.16);
      tone(300, 0.16, 'sawtooth', 0.05, 0, 90);
    },
    bounce() {
      tone(170, 0.06, 'sine', 0.1, 0, 90);
    },
    // kickoff: two short blasts; half: two medium; full: three long.
    whistle(kind = 'kickoff') {
      if (kind === 'full') {
        tone(2300, 0.5, 'square', 0.07);
        tone(2300, 0.5, 'square', 0.07, 0.65);
        tone(2300, 0.9, 'square', 0.07, 1.3);
      } else if (kind === 'half') {
        tone(2300, 0.35, 'square', 0.07);
        tone(2300, 0.35, 'square', 0.07, 0.5);
      } else {
        tone(2300, 0.3, 'square', 0.07);
        tone(2300, 0.3, 'square', 0.07, 0.45);
      }
    },
    goal() {
      noiseBurst(1.4, 800, 0.22, 0, 'bandpass');
      noiseBurst(1.0, 1600, 0.1, 0.15);
      tone(520, 0.5, 'triangle', 0.08, 0, 780);
    },
  };
}
