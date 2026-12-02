// Sprout & Spade — synthesized sound effects (WebAudio, no audio files).
// Every sound is a tiny oscillator/noise envelope; nothing is fetched.
export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type = 'sine', vol = 0.12, slideTo = null) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    try {
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, c.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
      gain.gain.setValueAtTime(vol, c.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
      osc.connect(gain).connect(c.destination);
      osc.start();
      osc.stop(c.currentTime + dur);
    } catch {
      // Audio is decoration: never let it break the game.
    }
  }

  function noise(dur, vol = 0.08) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    try {
      const len = Math.floor(c.sampleRate * dur);
      const buffer = c.createBuffer(1, len, c.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = c.createBufferSource();
      const gain = c.createGain();
      gain.gain.setValueAtTime(vol, c.currentTime);
      src.buffer = buffer;
      src.connect(gain).connect(c.destination);
      src.start();
    } catch {
      // Audio is decoration: never let it break the game.
    }
  }

  return {
    get muted() { return muted; },
    toggleMute() { muted = !muted; return muted; },
    unlock() { ensure(); },
    click() { tone(660, 0.06, 'square', 0.05); },
    plant() { tone(320, 0.09, 'sine', 0.12, 520); },
    water() { noise(0.25, 0.07); tone(900, 0.15, 'sine', 0.04, 500); },
    harvest() { tone(523, 0.1, 'triangle', 0.12); setTimeout(() => tone(784, 0.14, 'triangle', 0.12), 70); },
    squish() { tone(180, 0.12, 'sawtooth', 0.1, 60); noise(0.08, 0.06); },
    heart() { tone(220, 0.25, 'sawtooth', 0.12, 110); },
    coin() { tone(988, 0.08, 'triangle', 0.1); setTimeout(() => tone(1319, 0.12, 'triangle', 0.1), 60); },
    dayEnd() { tone(392, 0.12, 'triangle', 0.1); setTimeout(() => tone(523, 0.18, 'triangle', 0.1), 100); },
    gameOver() { tone(392, 0.2, 'triangle', 0.12); setTimeout(() => tone(330, 0.2, 'triangle', 0.12), 180); setTimeout(() => tone(262, 0.35, 'triangle', 0.12), 360); },
  };
}
