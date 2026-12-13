'use strict';
/* THE LAKE REMEMBERS — synthesized sound, no audio files.
   A tiny WebAudio kit: every effect is oscillators + filtered noise,
   created lazily on the first user gesture so browsers allow it. */
window.LakeAudio = (() => {
  let ctx = null;
  let master = null;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    return true;
  }

  function tone(freq, dur, type, vol, slideTo, delay) {
    if (!ensure()) return;
    const t0 = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol || 0.2, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain); gain.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  // Filtered noise burst — splashes, line hiss, reel clicks.
  function noise(dur, vol, lowpass, delay, sweepTo) {
    if (!ensure()) return;
    const t0 = ctx.currentTime + (delay || 0);
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(lowpass || 900, t0);
    if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, t0 + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol || 0.25, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter); filter.connect(gain); gain.connect(master);
    src.start(t0);
  }

  return {
    unlock() { ensure(); },
    cast()   { noise(0.35, 0.12, 2400, 0, 500); tone(620, 0.3, 'sine', 0.05, 240); },
    splash(big) {
      noise(big ? 0.7 : 0.4, big ? 0.4 : 0.22, 1100, 0, 300);
      tone(big ? 160 : 220, 0.35, 'sine', 0.14, 70);
      noise(0.25, 0.1, 2600, 0.08, 900);
    },
    bite()   { tone(880, 0.12, 'triangle', 0.22); tone(1174, 0.18, 'triangle', 0.22, null, 0.1); noise(0.2, 0.18, 1400); },
    hook()   { tone(300, 0.2, 'square', 0.08, 520); noise(0.3, 0.2, 1800, 0, 600); },
    reel()   { noise(0.06, 0.05, 3400); },
    surge()  { noise(0.5, 0.28, 900, 0, 2400); tone(120, 0.45, 'sawtooth', 0.05, 190); },
    creak()  { tone(90 + Math.random() * 60, 0.16, 'sawtooth', 0.045, 60); },
    caught() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.32, 'triangle', 0.16, null, i * 0.09)); },
    coins()  { [1318, 1568, 2093].forEach((f, i) => tone(f, 0.22, 'sine', 0.14, null, i * 0.06)); },
    release(){ tone(392, 0.5, 'sine', 0.14, 587); noise(0.6, 0.16, 800, 0.15, 300); },
    snap()   { noise(0.12, 0.35, 4200); tone(1400, 0.25, 'square', 0.07, 300); },
    escape() { tone(440, 0.4, 'sine', 0.12, 196); noise(0.4, 0.14, 1000, 0, 350); },
    click()  { tone(740, 0.07, 'triangle', 0.1); },
    buy()    { tone(987, 0.14, 'triangle', 0.14); tone(1318, 0.24, 'triangle', 0.14, null, 0.08); },
    denied() { tone(196, 0.25, 'square', 0.07, 147); },
    night()  { [330, 262, 220].forEach((f, i) => tone(f, 0.7, 'sine', 0.1, null, i * 0.22)); },
  };
})();
