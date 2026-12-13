// WebAudio bleeps — no assets, created lazily on first user gesture.
'use strict';
const SFX = (() => {
  let ctx = null, master = null;
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = 0.16; master.connect(ctx.destination);
      return true;
    } catch (e) { return false; }
  }
  function tone(freq, dur, type, vol, slideTo, delay) {
    if (!ctx) return;
    const t0 = ctx.currentTime + (delay || 0);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    g.gain.setValueAtTime(vol || 0.5, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.02);
  }
  function noise(dur, vol, freq) {
    if (!ctx) return;
    const n = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq || 900;
    const g = ctx.createGain(); g.gain.value = vol || 0.4;
    src.connect(f); f.connect(g); g.connect(master); src.start();
  }
  return {
    ensure,
    cast() { tone(500, 0.28, 'sine', 0.25, 1100); },
    splash(big) { noise(big ? 0.5 : 0.25, big ? 0.7 : 0.35, big ? 700 : 1200); },
    bite() { tone(880, 0.09, 'square', 0.3); tone(1320, 0.12, 'square', 0.3, null, 0.09); },
    hook(perfect) { tone(perfect ? 1560 : 1040, 0.18, 'triangle', 0.5, perfect ? 2090 : 780); noise(0.2, 0.3, 800); },
    surge() { tone(180, 0.35, 'sawtooth', 0.28, 90); },
    reel() { tone(1400 + Math.random() * 400, 0.03, 'square', 0.06); },
    land() { noise(0.45, 0.6, 650); [523, 659, 784].forEach((f, i) => tone(f, 0.22, 'triangle', 0.4, null, i * 0.09)); },
    coins() { [988, 1319, 1568].forEach((f, i) => tone(f, 0.16, 'square', 0.22, null, i * 0.07)); },
    release() { tone(660, 0.4, 'sine', 0.35, 990); noise(0.3, 0.25, 1000); },
    snap() { noise(0.12, 0.7, 3000); tone(220, 0.3, 'sawtooth', 0.3, 60, 0.03); },
    buy() { tone(784, 0.12, 'square', 0.25); tone(1175, 0.2, 'square', 0.25, null, 0.09); },
    deny() { tone(196, 0.2, 'square', 0.3, 147); },
    fanfare() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.32, 'triangle', 0.45, null, i * 0.13)); },
    ui() { tone(700, 0.05, 'sine', 0.15); },
  };
})();
