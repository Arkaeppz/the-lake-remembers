'use strict';
/* THE LAKE REMEMBERS — painted renderer.
   Dark dusk class throughout: layered sky/ridges/fog, glow reflection on
   the water, a big rim-lit angler, species-true fish drawn large, and HUD
   kept in the top and bottom bands so the water stays a scene, not a UI.
   Static layers are pre-rendered offscreen per half-hour of game clock;
   ripples, fireflies, line, fish and splashes animate on top. */
window.LakeRender = (() => {
  const W = 1280, H = 800, TOP = 126, BOT = 688, HORIZON = 378;
  const D = window.LAKE_DATA;

  /* ---------- small helpers ---------- */
  function rng(seed) { // mulberry32 — deterministic scenery
    let a = seed >>> 0;
    return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  function hexRgb(h) {
    if (h.startsWith('rgb')) return h.match(/\d+/g).slice(0, 3).map(Number);
    return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  }
  function mix(h1, h2, t) {
    const a = hexRgb(h1), b = hexRgb(h2);
    return `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], t))).join(',')})`;
  }
  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function txt(ctx, s, x, y, size, color, align, weight, font) {
    ctx.font = `${weight || 600} ${size}px ${font || "'Segoe UI', system-ui, sans-serif"}`;
    ctx.fillStyle = color; ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(s, x, y);
  }
  const SERIF = "Georgia, 'Times New Roman', serif";
  const CREAM = '#f3e9d2', AMBER = '#e8b05c', TEAL = '#7fd4c1', MUT = '#9fc3c9', RED = '#e86a5c';

  /* ---------- sky palettes by clock ---------- */
  // keyframes: [minute, skyTop, skyMid, skyLow, glow, waterTop, waterDeep, dark 0..1]
  const SKY = [
    [360,  '#274b5c', '#7d8a7a', '#e8b07a', '#ffd9a0', '#3d6a72', '#122e38', 0.25],
    [600,  '#2e6a8a', '#7db3b8', '#d9e2c2', '#fff2cf', '#4a8a94', '#17404c', 0.0],
    [1020, '#2a5a72', '#6d9a9a', '#e8c98a', '#ffe3ae', '#3d7a82', '#123640', 0.12],
    [1140, '#14283e', '#2e5a66', '#e08a4e', '#ffb35c', '#26525e', '#0a242e', 0.55],
    [1260, '#081826', '#16303e', '#7a4a3a', '#e8a05c', '#122e3a', '#06161e', 0.9],
    [1320, '#050f18', '#0e2432', '#3a3a44', '#d9d9c9', '#0c2430', '#040f16', 1.0],
  ];
  function palette(min) {
    let a = SKY[0], b = SKY[SKY.length - 1];
    for (let i = 0; i < SKY.length - 1; i++) if (min >= SKY[i][0] && min <= SKY[i + 1][0]) { a = SKY[i]; b = SKY[i + 1]; break; }
    const t = clamp((min - a[0]) / Math.max(1, b[0] - a[0]), 0, 1);
    const out = { dark: lerp(a[7], b[7], t) };
    ['top', 'mid', 'low', 'glow', 'wTop', 'wDeep'].forEach((k, i) => { out[k] = mix(a[i + 1], b[i + 1], t); });
    return out;
  }

  /* ---------- pre-rendered background ---------- */
  let bgCache = { key: '', canvas: null };
  function pine(ctx, x, y, h, color, r) {
    ctx.fillStyle = color;
    ctx.fillRect(x - h * 0.02, y - h * 0.18, h * 0.04, h * 0.18);
    for (let i = 0; i < 4; i++) {
      const wdt = h * (0.42 - i * 0.085), yy = y - h * (0.12 + i * 0.22);
      ctx.beginPath();
      ctx.moveTo(x - wdt / 2, yy); ctx.lineTo(x + (r() - 0.5) * 4, yy - h * 0.34); ctx.lineTo(x + wdt / 2, yy);
      ctx.closePath(); ctx.fill();
    }
  }
  function ridge(ctx, baseY, amp, color, seed, treeH, treeCol) {
    const r = rng(seed);
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(-20, HORIZON + 4);
    let x = -20;
    while (x < W + 40) { const step = 60 + r() * 110; ctx.lineTo(x + step / 2, baseY - r() * amp); ctx.lineTo(x + step, baseY - r() * amp * 0.4); x += step; }
    ctx.lineTo(W + 20, HORIZON + 4); ctx.closePath(); ctx.fill();
    if (treeH) { const r2 = rng(seed + 7); for (let tx = -10; tx < W + 10; tx += 9 + r2() * 16) pine(ctx, tx, baseY + 6 + r2() * 16, treeH * (0.7 + r2() * 0.7), treeCol, r2); }
  }
  function fogBand(ctx, y, h, alpha) {
    const g = ctx.createLinearGradient(0, y - h, 0, y + h);
    g.addColorStop(0, 'rgba(190,220,214,0)'); g.addColorStop(0.5, `rgba(190,220,214,${alpha})`); g.addColorStop(1, 'rgba(190,220,214,0)');
    ctx.fillStyle = g; ctx.fillRect(0, y - h, W, h * 2);
  }
  function buildBackground(S) {
    const key = `${Math.floor(S.clockMin / 30)}|${S.spotIdx}`;
    if (bgCache.key === key && bgCache.canvas) return bgCache.canvas;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    const P = palette(S.clockMin);
    const r = rng(1234);
    // sky, four stops
    let g = ctx.createLinearGradient(0, TOP, 0, HORIZON);
    g.addColorStop(0, P.top); g.addColorStop(0.45, P.mid); g.addColorStop(0.8, P.low); g.addColorStop(1, P.glow);
    ctx.fillStyle = g; ctx.fillRect(0, TOP, W, HORIZON - TOP);
    // stars
    if (P.dark > 0.15) {
      for (let i = 0; i < 170; i++) {
        const sx = r() * W, sy = TOP + r() * (HORIZON - TOP - 90);
        ctx.globalAlpha = P.dark * (0.25 + r() * 0.75) * clamp(1 - (sy - TOP) / 260, 0, 1);
        ctx.fillStyle = '#eef4e8'; ctx.fillRect(sx, sy, r() < 0.12 ? 2.4 : 1.4, r() < 0.12 ? 2.4 : 1.4);
      }
      ctx.globalAlpha = 1;
    }
    // low sun / moon, off-centre right, with halo
    const gx = 902, gy = HORIZON - 34 - (1 - P.dark) * 70;
    let halo = ctx.createRadialGradient(gx, gy, 4, gx, gy, 300);
    halo.addColorStop(0, P.glow); halo.addColorStop(0.18, 'rgba(255,190,110,0.55)'); halo.addColorStop(1, 'rgba(255,170,90,0)');
    ctx.globalAlpha = 0.35 + P.dark * 0.5; ctx.fillStyle = halo; ctx.fillRect(gx - 320, gy - 320, 640, 640); ctx.globalAlpha = 1;
    ctx.beginPath(); ctx.arc(gx, gy, P.dark > 0.75 ? 30 : 40, 0, Math.PI * 2);
    ctx.fillStyle = P.dark > 0.75 ? '#e9ead6' : '#ffd9a0'; ctx.fill();
    if (P.dark > 0.75) { ctx.beginPath(); ctx.arc(gx - 13, gy - 8, 26, 0, Math.PI * 2); ctx.fillStyle = P.mid; ctx.globalAlpha = 0.55; ctx.fill(); ctx.globalAlpha = 1; }
    // cloud bands
    for (let i = 0; i < 7; i++) {
      const cy = TOP + 26 + r() * 150, cw = 260 + r() * 480, cx = r() * W;
      const cg = ctx.createRadialGradient(cx, cy, 6, cx, cy, cw / 2);
      cg.addColorStop(0, `rgba(16,34,44,${0.16 + P.dark * 0.2})`); cg.addColorStop(1, 'rgba(16,34,44,0)');
      ctx.save(); ctx.translate(cx, cy); ctx.scale(1, 0.16); ctx.translate(-cx, -cy);
      ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(cx, cy, cw / 2, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    // returning birds, small against the dusk
    ctx.strokeStyle = 'rgba(8,20,28,0.8)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    [[300, 196, 13], [348, 178, 10], [402, 204, 12], [452, 186, 9], [196, 222, 11]].forEach(([bx, by, bs]) => {
      ctx.beginPath();
      ctx.moveTo(bx - bs, by); ctx.quadraticCurveTo(bx - bs * 0.4, by - bs * 0.55, bx, by);
      ctx.quadraticCurveTo(bx + bs * 0.4, by - bs * 0.55, bx + bs, by);
      ctx.stroke();
    });
    // ridges + pine layers + fog between
    ridge(ctx, HORIZON - 92, 66, mix(P.top, '#0c2230', 0.45), 41, 0);
    fogBand(ctx, HORIZON - 78, 26, 0.20);
    ridge(ctx, HORIZON - 48, 44, mix(P.top, '#081a26', 0.65), 97, 44, mix(P.top, '#06141e', 0.7));
    fogBand(ctx, HORIZON - 34, 20, 0.26);
    ridge(ctx, HORIZON - 6, 22, '#06141d', 173, 72, '#04101a');
    // spot landmark, right shore
    drawLandmark(ctx, S.spotIdx, P);
    // water
    g = ctx.createLinearGradient(0, HORIZON, 0, BOT);
    g.addColorStop(0, P.wTop); g.addColorStop(0.35, mix(P.wTop, P.wDeep, 0.55)); g.addColorStop(1, P.wDeep);
    ctx.fillStyle = g; ctx.fillRect(0, HORIZON, W, BOT - HORIZON);
    // glow reflection column — broken sine strips
    const rr2 = rng(555);
    for (let i = 0; i < 64; i++) {
      const yy = HORIZON + 4 + (i / 64) * (BOT - HORIZON - 14);
      const spread = 22 + (yy - HORIZON) * 0.42;
      const xx = gx + Math.sin(yy * 0.055) * 16 + (rr2() - 0.5) * spread;
      const len = 10 + rr2() * (20 + (yy - HORIZON) * 0.22);
      ctx.globalAlpha = (0.06 + rr2() * 0.26) * (1 - (yy - HORIZON) / (BOT - HORIZON) * 0.55);
      ctx.fillStyle = P.glow; ctx.fillRect(xx - len / 2, yy, len, 2.2);
    }
    ctx.globalAlpha = 1;
    // ambient ripple specks + lily pads
    for (let i = 0; i < 240; i++) {
      const xx = r() * W, yy = HORIZON + 6 + Math.pow(r(), 1.4) * (BOT - HORIZON - 20);
      ctx.globalAlpha = 0.05 + r() * 0.16; ctx.fillStyle = '#cfe8de';
      ctx.fillRect(xx, yy, 6 + r() * 26, 1.6);
    }
    ctx.globalAlpha = 1;
    const pads = [[470, 620, 34], [540, 648, 26], [1010, 632, 40], [1108, 606, 28], [700, 660, 24], [1180, 656, 34], [420, 578, 20]];
    pads.forEach(([x, y, rad], i) => {
      ctx.beginPath(); ctx.ellipse(x, y, rad, rad * 0.32, 0, 0.5, Math.PI * 2 - 0.4); ctx.lineTo(x, y); ctx.closePath();
      ctx.fillStyle = i % 2 ? '#1d4234' : '#26503e'; ctx.fill();
      ctx.strokeStyle = 'rgba(140,210,170,0.35)'; ctx.lineWidth = 1.6; ctx.stroke();
      if (i % 3 === 0) { ctx.beginPath(); ctx.arc(x + rad * 0.3, y - 4, 5, 0, Math.PI * 2); ctx.fillStyle = '#e8a0b4'; ctx.fill(); }
    });
    drawDock(ctx, P);
    // foreground reeds, both corners
    drawReeds(ctx, 0, 46, 7); drawReeds(ctx, W - 70, 52, 19);
    // vignette + grain
    const vg = ctx.createRadialGradient(W / 2, 400, 340, W / 2, 400, 860);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(2,8,12,0.5)');
    ctx.fillStyle = vg; ctx.fillRect(0, TOP, W, BOT - TOP);
    const gr = rng(99);
    ctx.fillStyle = 'rgba(255,246,220,0.05)';
    for (let i = 0; i < 900; i++) ctx.fillRect(gr() * W, TOP + gr() * (BOT - TOP), 1.3, 1.3);
    bgCache = { key, canvas: c };
    return c;
  }
  function drawLandmark(ctx, spotIdx, P) {
    ctx.save();
    const dark = '#050f16';
    if (spotIdx === 0) { // Pine Shadow — leaning pines right
      const r = rng(31); for (let i = 0; i < 6; i++) pine(ctx, 1130 + i * 26, HORIZON + 2, 150 + r() * 90, dark, r);
    } else if (spotIdx === 1) { // Reed Mouth — tall reed wall
      drawReeds(ctx, 1040, 90, 23, HORIZON + 26);
    } else if (spotIdx === 2) { // Old Dock — broken pilings
      ctx.fillStyle = dark;
      [1020, 1085, 1150, 1215].forEach((x, i) => ctx.fillRect(x, HORIZON - 34 - i * 6, 13, 70 + i * 6));
      ctx.fillRect(1006, HORIZON - 52, 250, 9);
    } else if (spotIdx === 3) { // Falls Pool — waterfall thread
      const g = ctx.createLinearGradient(0, HORIZON - 150, 0, HORIZON);
      g.addColorStop(0, 'rgba(220,240,238,0.0)'); g.addColorStop(1, 'rgba(220,240,238,0.75)');
      ctx.fillStyle = g; ctx.fillRect(1146, HORIZON - 150, 26, 152);
      ctx.fillStyle = dark; ctx.beginPath(); ctx.moveTo(1100, HORIZON); ctx.lineTo(1158, HORIZON - 168); ctx.lineTo(1240, HORIZON); ctx.closePath(); ctx.fill();
      ctx.fillStyle = g; ctx.fillRect(1150, HORIZON - 140, 17, 142);
    } else if (spotIdx === 4) { // Mud Flats — low bank + dead tree
      ctx.fillStyle = dark; ctx.beginPath(); ctx.ellipse(1140, HORIZON + 4, 190, 26, 0, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = dark; ctx.lineWidth = 7; ctx.beginPath();
      ctx.moveTo(1160, HORIZON); ctx.lineTo(1152, HORIZON - 92); ctx.moveTo(1154, HORIZON - 66); ctx.lineTo(1108, HORIZON - 108);
      ctx.moveTo(1153, HORIZON - 80); ctx.lineTo(1204, HORIZON - 122); ctx.stroke();
    } else { // Shrine Deep — torii gate silhouette with lantern glow
      ctx.fillStyle = '#1a0f14';
      ctx.fillRect(1086, HORIZON - 118, 14, 122); ctx.fillRect(1196, HORIZON - 118, 14, 122);
      ctx.beginPath(); ctx.moveTo(1052, HORIZON - 128); ctx.quadraticCurveTo(1148, HORIZON - 146, 1244, HORIZON - 128);
      ctx.lineTo(1244, HORIZON - 112); ctx.quadraticCurveTo(1148, HORIZON - 128, 1052, HORIZON - 112); ctx.closePath(); ctx.fill();
      ctx.fillRect(1078, HORIZON - 92, 140, 10);
      const lg = ctx.createRadialGradient(1148, HORIZON - 66, 2, 1148, HORIZON - 66, 54);
      lg.addColorStop(0, 'rgba(255,190,100,0.9)'); lg.addColorStop(1, 'rgba(255,190,100,0)');
      ctx.fillStyle = lg; ctx.fillRect(1090, HORIZON - 124, 116, 116);
      ctx.fillStyle = '#ffcf8a'; ctx.fillRect(1141, HORIZON - 74, 14, 17);
    }
    ctx.restore();
  }
  function drawDock(ctx, P) {
    // wooden dock from the left, planks in perspective, posts into water
    ctx.save();
    const y = 566;
    ctx.fillStyle = 'rgba(4,12,16,0.55)';
    ctx.beginPath(); ctx.ellipse(180, y + 66, 230, 20, 0, 0, Math.PI * 2); ctx.fill(); // dock shadow on water
    ctx.fillStyle = '#20140d';
    ctx.beginPath(); ctx.moveTo(-14, y + 14); ctx.lineTo(392, y + 6); ctx.lineTo(386, y + 40); ctx.lineTo(-14, y + 42); ctx.closePath(); ctx.fill();
    for (let i = 0; i < 9; i++) {
      const x = -10 + i * 44, wdt = 40;
      const g = ctx.createLinearGradient(x, y, x, y + 30);
      g.addColorStop(0, i % 2 ? '#4a3626' : '#553f2c'); g.addColorStop(1, '#241811');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(x, y + 12); ctx.lineTo(x + wdt, y + 8); ctx.lineTo(x + wdt - 4, y + 34); ctx.lineTo(x - 4, y + 38); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(232,176,92,0.28)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(x, y + 12); ctx.lineTo(x + wdt, y + 8); ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath(); ctx.moveTo(x + 8, y + 18); ctx.lineTo(x + wdt - 8, y + 15); ctx.stroke();
    }
    ctx.fillStyle = '#1c120c';
    [26, 150, 268, 356].forEach(x => ctx.fillRect(x, y + 30, 15, 74));
    ctx.fillStyle = 'rgba(200,230,220,0.20)';
    [26, 150, 268, 356].forEach(x => ctx.fillRect(x - 8, y + 100, 31, 3));
    // bucket, tackle box, coiled rope, lantern post
    ctx.fillStyle = '#31424c'; ctx.beginPath(); ctx.moveTo(96, y + 10); ctx.lineTo(132, y + 10); ctx.lineTo(127, y - 24); ctx.lineTo(101, y - 24); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(232,176,92,0.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(114, y - 24, 15, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#5c3a24'; rr(ctx, 300, y - 16, 56, 28, 4); ctx.fill();
    ctx.fillStyle = '#e8b05c'; ctx.fillRect(300, y - 4, 56, 4); ctx.fillRect(322, y - 10, 12, 8);
    ctx.strokeStyle = '#8a6d42'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(262, y + 8, 24, 8, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(262, y + 5, 16, 5.5, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#160f0a'; ctx.fillRect(38, y - 128, 8, 140);
    ctx.fillRect(38, y - 128, 34, 7);
    const lg = ctx.createRadialGradient(66, y - 104, 2, 66, y - 104, 92);
    lg.addColorStop(0, 'rgba(255,196,102,0.85)'); lg.addColorStop(0.35, 'rgba(255,170,80,0.28)'); lg.addColorStop(1, 'rgba(255,170,80,0)');
    ctx.fillStyle = lg; ctx.fillRect(-30, y - 200, 192, 192);
    ctx.fillStyle = '#241811'; rr(ctx, 54, y - 120, 24, 32, 3); ctx.fill();
    ctx.fillStyle = '#ffcf8a'; rr(ctx, 59, y - 114, 14, 20, 2); ctx.fill();
    ctx.restore();
  }
  function drawReeds(ctx, x0, count, seed, baseY) {
    const r = rng(seed * 131 + 7);
    const by = baseY || BOT + 6;
    for (let i = 0; i < count; i++) {
      const x = x0 + r() * 90, h = 90 + r() * 130, lean = (r() - 0.5) * 26;
      ctx.strokeStyle = r() < 0.3 ? '#2c5a44' : '#173d2e';
      ctx.lineWidth = 2.6 + r() * 2;
      ctx.beginPath(); ctx.moveTo(x, by); ctx.quadraticCurveTo(x + lean * 0.3, by - h * 0.6, x + lean, by - h); ctx.stroke();
      if (r() < 0.4) { ctx.fillStyle = '#4a3220'; rr(ctx, x + lean - 3.5, by - h - 4, 7, 26, 3.5); ctx.fill(); }
    }
  }

  /* ---------- the fish ---------- */
  const SHAPES = {
    bass:     { h: 0.34, tail: 'fork',  snout: 0.5 },
    pike:     { h: 0.20, tail: 'fork',  snout: 0.9 },
    catfish:  { h: 0.30, tail: 'fork',  snout: 0.35 },
    koi:      { h: 0.32, tail: 'flow',  snout: 0.4 },
    trout:    { h: 0.27, tail: 'fork',  snout: 0.55 },
    perch:    { h: 0.38, tail: 'fork',  snout: 0.45 },
    eel:      { h: 0.13, tail: 'point', snout: 0.6 },
    sturgeon: { h: 0.24, tail: 'shark', snout: 0.85 },
    sunfish:  { h: 0.52, tail: 'round', snout: 0.3 },
    walleye:  { h: 0.26, tail: 'fork',  snout: 0.6 },
    crappie:  { h: 0.44, tail: 'round', snout: 0.4 },
    tench:    { h: 0.34, tail: 'round', snout: 0.35 },
    carp:     { h: 0.36, tail: 'fork',  snout: 0.35 },
    mooneye:  { h: 0.30, tail: 'fork',  snout: 0.45 },
  };
  function bodyPath(ctx, L, Hh, sh) {
    const nose = L * 0.5, ped = -L * 0.36;
    ctx.beginPath();
    ctx.moveTo(nose, Hh * 0.06);
    ctx.bezierCurveTo(nose - L * 0.10, -Hh * (0.42 + sh.snout * 0.1), L * 0.12, -Hh * 0.56, ped, -Hh * 0.13);
    ctx.lineTo(ped, Hh * 0.13);
    ctx.bezierCurveTo(L * 0.10, Hh * 0.58, nose - L * 0.14, Hh * 0.46, nose, Hh * 0.06);
    ctx.closePath();
  }
  function drawFish(ctx, x, y, L, angle, sp, opts) {
    const o = opts || {};
    const sh = SHAPES[sp.shape] || SHAPES.bass;
    const Hh = L * sh.h;
    const [back, flank, belly, accent] = sp.cols;
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle || 0);
    if (o.flip) ctx.scale(-1, 1);
    // tail fin
    ctx.fillStyle = mix(flank, back, 0.35);
    ctx.globalAlpha = 0.92;
    ctx.beginPath();
    const tx = -L * 0.36;
    if (sh.tail === 'fork') {
      ctx.moveTo(tx, 0); ctx.quadraticCurveTo(tx - L * 0.13, -Hh * 0.52, tx - L * 0.16, -Hh * 0.66);
      ctx.quadraticCurveTo(tx - L * 0.10, -Hh * 0.12, tx - L * 0.085, 0);
      ctx.quadraticCurveTo(tx - L * 0.10, Hh * 0.12, tx - L * 0.16, Hh * 0.66);
      ctx.quadraticCurveTo(tx - L * 0.13, Hh * 0.52, tx, 0);
    } else if (sh.tail === 'shark') {
      ctx.moveTo(tx, -Hh * 0.1); ctx.quadraticCurveTo(tx - L * 0.18, -Hh * 0.85, tx - L * 0.24, -Hh * 0.95);
      ctx.quadraticCurveTo(tx - L * 0.10, -Hh * 0.1, tx - L * 0.06, Hh * 0.18);
      ctx.quadraticCurveTo(tx - L * 0.14, Hh * 0.55, tx - L * 0.12, Hh * 0.6);
      ctx.quadraticCurveTo(tx - L * 0.04, Hh * 0.3, tx, Hh * 0.12);
    } else if (sh.tail === 'point') {
      ctx.moveTo(tx, -Hh * 0.16); ctx.quadraticCurveTo(tx - L * 0.22, 0, tx, Hh * 0.16); ctx.closePath();
    } else { // round / flow
      const ext = sh.tail === 'flow' ? 0.24 : 0.17;
      ctx.moveTo(tx, -Hh * 0.14);
      ctx.quadraticCurveTo(tx - L * ext, -Hh * 0.55, tx - L * (ext + 0.03), 0);
      ctx.quadraticCurveTo(tx - L * ext, Hh * 0.55, tx, Hh * 0.14); ctx.closePath();
    }
    ctx.fill(); ctx.globalAlpha = 1;
    // dorsal + anal fins (behind body top edge)
    ctx.fillStyle = mix(back, accent, 0.25); ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.moveTo(L * 0.16, -Hh * 0.44);
    ctx.quadraticCurveTo(-L * 0.02, -Hh * (sp.shape === 'perch' ? 0.82 : 0.62), -L * 0.24, -Hh * 0.30);
    ctx.quadraticCurveTo(-L * 0.04, -Hh * 0.40, L * 0.16, -Hh * 0.44); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-L * 0.08, Hh * 0.44);
    ctx.quadraticCurveTo(-L * 0.20, Hh * 0.72, -L * 0.30, Hh * 0.26);
    ctx.quadraticCurveTo(-L * 0.18, Hh * 0.38, -L * 0.08, Hh * 0.44); ctx.fill();
    ctx.globalAlpha = 1;
    // body, 4-tone vertical gradient
    bodyPath(ctx, L, Hh, sh);
    const g = ctx.createLinearGradient(0, -Hh * 0.6, 0, Hh * 0.6);
    g.addColorStop(0, back); g.addColorStop(0.42, flank); g.addColorStop(0.78, mix(flank, belly, 0.65)); g.addColorStop(1, belly);
    ctx.fillStyle = g; ctx.fill();
    ctx.save(); bodyPath(ctx, L, Hh, sh); ctx.clip();
    // scale arcs
    ctx.strokeStyle = 'rgba(255,250,230,0.08)'; ctx.lineWidth = Math.max(1, L * 0.004);
    const sr = L * 0.045;
    for (let row = -3; row <= 3; row++) for (let col = 0; col < 12; col++) {
      const sx = L * 0.34 - col * sr * 1.35 + (row % 2) * sr * 0.6, sy = row * sr * 0.95;
      ctx.beginPath(); ctx.arc(sx, sy, sr, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
    }
    // pattern by species
    const pr = rng(sp.id.length * 977 + sp.name.length * 131);
    if (sp.shape === 'trout' || sp.id === 'muskie' || sp.shape === 'crappie') {
      for (let i = 0; i < 46; i++) {
        const sx = (pr() - 0.42) * L * 0.85, sy = (pr() - 0.5) * Hh * 0.95;
        ctx.beginPath(); ctx.arc(sx, sy, L * (0.008 + pr() * 0.014), 0, Math.PI * 2);
        ctx.fillStyle = sp.shape === 'trout' ? accent : 'rgba(18,28,22,0.5)'; ctx.globalAlpha = 0.75; ctx.fill(); ctx.globalAlpha = 1;
      }
    }
    if (sp.shape === 'pike' && sp.id === 'pike') {
      ctx.fillStyle = 'rgba(232,228,184,0.34)';
      for (let i = 0; i < 34; i++) { ctx.beginPath(); ctx.ellipse((pr() - 0.45) * L * 0.9, (pr() - 0.5) * Hh * 0.8, L * 0.013, Hh * 0.05, 0.4, 0, Math.PI * 2); ctx.fill(); }
    }
    if (sp.shape === 'perch' || sp.id === 'zander') {
      ctx.fillStyle = 'rgba(24,30,18,0.5)';
      for (let i = 0; i < 6; i++) { const sx = L * 0.30 - i * L * 0.115; ctx.beginPath(); ctx.moveTo(sx, -Hh * 0.55); ctx.lineTo(sx - L * 0.035, Hh * 0.55); ctx.lineTo(sx - L * 0.075, Hh * 0.55); ctx.lineTo(sx - L * 0.04, -Hh * 0.55); ctx.closePath(); ctx.fill(); }
    }
    if (sp.shape === 'bass' || sp.shape === 'walleye') { // lateral stripe
      ctx.strokeStyle = 'rgba(20,34,22,0.55)'; ctx.lineWidth = Hh * 0.085; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(L * 0.36, Hh * 0.02); ctx.quadraticCurveTo(0, Hh * 0.10, -L * 0.34, 0); ctx.stroke();
    }
    if (sp.shape === 'koi') { // patches
      for (let i = 0; i < 7; i++) {
        ctx.beginPath();
        ctx.ellipse((pr() - 0.4) * L * 0.8, (pr() - 0.5) * Hh * 0.8, L * (0.05 + pr() * 0.07), Hh * (0.18 + pr() * 0.2), pr() * 3, 0, Math.PI * 2);
        ctx.fillStyle = i % 2 ? accent : back; ctx.globalAlpha = 0.85; ctx.fill(); ctx.globalAlpha = 1;
      }
    }
    if (sp.shape === 'sturgeon') { // scute rows
      ctx.fillStyle = accent;
      for (let i = 0; i < 9; i++) { const sx = L * 0.34 - i * L * 0.085; ctx.beginPath(); ctx.moveTo(sx, -Hh * 0.34); ctx.lineTo(sx - L * 0.03, -Hh * 0.12); ctx.lineTo(sx + L * 0.03, -Hh * 0.12); ctx.closePath(); ctx.fill(); }
      ctx.globalAlpha = 0.7;
      for (let i = 0; i < 9; i++) { const sx = L * 0.34 - i * L * 0.085; ctx.beginPath(); ctx.arc(sx, Hh * 0.05, L * 0.016, 0, Math.PI * 2); ctx.fill(); }
      ctx.globalAlpha = 1;
    }
    if (sp.shape === 'sunfish') { // ear flap + breast glow
      ctx.beginPath(); ctx.ellipse(L * 0.26, -Hh * 0.06, L * 0.07, Hh * 0.20, 0.3, 0, Math.PI * 2);
      ctx.fillStyle = '#16222a'; ctx.fill();
      ctx.beginPath(); ctx.ellipse(L * 0.30, Hh * 0.30, L * 0.14, Hh * 0.24, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(224,138,60,0.55)'; ctx.fill();
    }
    // wet sheen band
    const sheen = ctx.createLinearGradient(0, -Hh * 0.55, 0, Hh * 0.1);
    sheen.addColorStop(0, 'rgba(255,214,150,0.20)'); sheen.addColorStop(1, 'rgba(255,214,150,0)');
    ctx.fillStyle = sheen; ctx.fillRect(-L * 0.55, -Hh * 0.6, L * 1.1, Hh * 0.75);
    ctx.restore();
    // gill curve, pectoral fin, eye, mouth
    ctx.strokeStyle = 'rgba(12,22,18,0.55)'; ctx.lineWidth = Math.max(1.6, L * 0.008);
    ctx.beginPath(); ctx.arc(L * 0.30, 0, Hh * 0.40, -1.15, 1.15); ctx.stroke();
    ctx.fillStyle = mix(flank, accent, 0.4); ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.moveTo(L * 0.24, Hh * 0.16);
    ctx.quadraticCurveTo(L * 0.05, Hh * 0.52, -L * 0.06, Hh * 0.58);
    ctx.quadraticCurveTo(L * 0.08, Hh * 0.30, L * 0.24, Hh * 0.16); ctx.fill(); ctx.globalAlpha = 1;
    const eyeX = L * 0.385, eyeY = -Hh * 0.14, eyeR = Math.max(2.6, L * 0.020);
    ctx.beginPath(); ctx.arc(eyeX, eyeY, eyeR * 1.5, 0, Math.PI * 2); ctx.fillStyle = mix(belly, accent, 0.4); ctx.fill();
    ctx.beginPath(); ctx.arc(eyeX, eyeY, eyeR, 0, Math.PI * 2); ctx.fillStyle = '#0c1410'; ctx.fill();
    ctx.beginPath(); ctx.arc(eyeX + eyeR * 0.35, eyeY - eyeR * 0.4, eyeR * 0.36, 0, Math.PI * 2); ctx.fillStyle = '#fff6dd'; ctx.fill();
    ctx.strokeStyle = 'rgba(12,22,18,0.7)'; ctx.lineWidth = Math.max(1.8, L * 0.009); ctx.lineCap = 'round';
    ctx.beginPath();
    if (sp.shape === 'pike') { ctx.moveTo(L * 0.50, Hh * 0.10); ctx.quadraticCurveTo(L * 0.38, Hh * 0.16, L * 0.30, Hh * 0.08); }
    else if (sp.shape === 'bass') { ctx.moveTo(L * 0.50, Hh * 0.02); ctx.quadraticCurveTo(L * 0.42, Hh * 0.22, L * 0.34, Hh * 0.14); }
    else { ctx.moveTo(L * 0.50, Hh * 0.08); ctx.quadraticCurveTo(L * 0.43, Hh * 0.16, L * 0.37, Hh * 0.10); }
    ctx.stroke();
    if (sp.shape === 'catfish') { // whiskers
      ctx.strokeStyle = 'rgba(220,228,220,0.85)'; ctx.lineWidth = Math.max(1.6, L * 0.007);
      [[0.30, -0.5], [0.42, -0.2], [0.44, 0.25], [0.30, 0.55]].forEach(([dx, dy]) => {
        ctx.beginPath(); ctx.moveTo(L * 0.47, Hh * 0.10);
        ctx.quadraticCurveTo(L * (0.47 + dx * 0.6), Hh * (0.10 + dy * 0.7), L * (0.47 + dx), Hh * (0.10 + dy)); ctx.stroke();
      });
    }
    if (sp.shape === 'carp' || sp.shape === 'tench' || sp.shape === 'koi') { // barbels
      ctx.strokeStyle = 'rgba(230,220,190,0.8)'; ctx.lineWidth = Math.max(1.4, L * 0.006);
      ctx.beginPath(); ctx.moveTo(L * 0.48, Hh * 0.14); ctx.quadraticCurveTo(L * 0.56, Hh * 0.30, L * 0.52, Hh * 0.44); ctx.stroke();
    }
    // amber rim light along the back
    ctx.strokeStyle = 'rgba(255,196,110,0.75)'; ctx.lineWidth = Math.max(2, L * 0.010);
    ctx.beginPath();
    ctx.moveTo(L * 0.48, -Hh * 0.05);
    ctx.bezierCurveTo(L * 0.36, -Hh * 0.48, L * 0.10, -Hh * 0.56, -L * 0.34, -Hh * 0.14);
    ctx.stroke();
    ctx.restore();
  }

  /* ---------- angler + rod + line ---------- */
  function rodTip(S) {
    // returns {hand, tip, ctrl} by phase/pose
    const hand = { x: 262, y: 452 };
    if (S.phase === 'power') { const p = S.power; return { hand, tip: { x: 300 - p * 130, y: 300 - p * 60 }, ctrl: { x: 300, y: 360 } }; }
    if (S.phase === 'fight' || S.phase === 'catch') {
      const bend = 0.35 + (S.tension || 50) / 130;
      return { hand, tip: { x: 470, y: 318 - bend * 40 }, ctrl: { x: 420, y: 330 + bend * 70 } };
    }
    if (S.phase === 'casting') return { hand, tip: { x: 492, y: 330 }, ctrl: { x: 420, y: 350 } };
    return { hand, tip: { x: 452, y: 336 }, ctrl: { x: 392, y: 368 } };
  }
  function drawAngler(ctx, S, t) {
    const lean = (S.phase === 'fight' || S.phase === 'catch') ? -0.06 : (S.phase === 'power' ? 0.05 : 0);
    const bob = Math.sin(t * 1.4) * 1.6;
    ctx.save(); ctx.translate(212, 566 + bob * 0.3); ctx.rotate(lean);
    const ink = '#0a161d', ink2 = '#12242e';
    // legs + boots
    ctx.fillStyle = ink;
    ctx.beginPath(); ctx.moveTo(-16, -108); ctx.lineTo(2, -108); ctx.lineTo(10, -6); ctx.lineTo(-4, -6); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(10, -108); ctx.lineTo(28, -104); ctx.lineTo(46, -8); ctx.lineTo(30, -4); ctx.closePath(); ctx.fill();
    ctx.fillRect(-8, -10, 26, 10); ctx.fillRect(28, -12, 28, 10); // boots
    // coat, flared, with fold lines
    const cg = ctx.createLinearGradient(-34, -210, 44, -90);
    cg.addColorStop(0, ink2); cg.addColorStop(0.6, ink); cg.addColorStop(1, '#060f14');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.moveTo(-26, -206); ctx.quadraticCurveTo(6, -220, 34, -204);
    ctx.quadraticCurveTo(44, -150, 40, -96); ctx.quadraticCurveTo(6, -84, -34, -94);
    ctx.quadraticCurveTo(-38, -152, -26, -206); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(140,190,190,0.13)'; ctx.lineWidth = 2;
    [-14, 2, 18].forEach(x => { ctx.beginPath(); ctx.moveTo(x, -196); ctx.quadraticCurveTo(x + 4, -146, x - 2, -100); ctx.stroke(); });
    // amber scarf + belt
    ctx.fillStyle = '#b45a2e';
    ctx.beginPath(); ctx.moveTo(-16, -212); ctx.quadraticCurveTo(8, -222, 30, -210); ctx.lineTo(26, -196); ctx.quadraticCurveTo(4, -204, -12, -198); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-14, -202); ctx.quadraticCurveTo(-28, -176, -22, -152); ctx.lineTo(-10, -156); ctx.quadraticCurveTo(-14, -172, -6, -198); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3a2818'; ctx.fillRect(-34, -122, 74, 9);
    ctx.fillStyle = AMBER; ctx.fillRect(0, -122, 13, 9);
    // head + wide hat
    ctx.beginPath(); ctx.arc(8, -228, 19, 0, Math.PI * 2); ctx.fillStyle = '#6d5138'; ctx.fill();
    ctx.beginPath(); ctx.arc(14, -224, 15, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,196,130,0.35)'; ctx.fill();
    // beard shadow + nose profile, facing the water
    ctx.beginPath(); ctx.moveTo(16, -216); ctx.quadraticCurveTo(28, -210, 24, -198);
    ctx.quadraticCurveTo(12, -192, 4, -200); ctx.quadraticCurveTo(8, -210, 16, -216); ctx.closePath();
    ctx.fillStyle = 'rgba(24,18,14,0.85)'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(25, -230); ctx.lineTo(31, -222); ctx.lineTo(24, -220); ctx.closePath();
    ctx.fillStyle = '#7d5c40'; ctx.fill();
    ctx.fillStyle = ink;
    ctx.beginPath(); ctx.ellipse(8, -242, 38, 8.5, -0.05, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-16, -242); ctx.quadraticCurveTo(-12, -268, 8, -270); ctx.quadraticCurveTo(28, -268, 32, -242); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8a4a2a'; ctx.fillRect(-15, -248, 46, 4);
    // arms reaching to the rod handle (hand at 262,452 => local 50,-114)
    ctx.strokeStyle = ink; ctx.lineCap = 'round';
    ctx.lineWidth = 17;
    ctx.beginPath(); ctx.moveTo(26, -196); ctx.quadraticCurveTo(58, -168, 52, -118); ctx.stroke();
    ctx.lineWidth = 15;
    ctx.beginPath(); ctx.moveTo(14, -188); ctx.quadraticCurveTo(44, -152, 34, -104); ctx.stroke();
    ctx.fillStyle = '#8a6a52';
    ctx.beginPath(); ctx.arc(52, -114, 9, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(34, -102, 8, 0, Math.PI * 2); ctx.fill();
    // rim light: hat edge, shoulder, coat back
    ctx.strokeStyle = 'rgba(255,196,110,0.85)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(8, -242, 38, 8.5, -0.05, Math.PI * 1.05, Math.PI * 1.75); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(34, -204); ctx.quadraticCurveTo(44, -150, 40, -98); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,196,110,0.4)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(30, -192); ctx.quadraticCurveTo(60, -166, 54, -120); ctx.stroke();
    ctx.restore();
    // rod
    const { hand, tip, ctrl } = rodTip(S);
    ctx.save(); ctx.lineCap = 'round';
    ctx.strokeStyle = '#1c120c'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(hand.x - 34, hand.y + 26); ctx.lineTo(hand.x + 8, hand.y - 4); ctx.stroke(); // handle
    const rg = ctx.createLinearGradient(hand.x, hand.y, tip.x, tip.y);
    rg.addColorStop(0, '#5c3a24'); rg.addColorStop(1, '#2a1c12');
    ctx.strokeStyle = rg; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(hand.x, hand.y); ctx.quadraticCurveTo(ctrl.x, ctrl.y, tip.x, tip.y); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,205,130,0.55)'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(hand.x, hand.y - 2); ctx.quadraticCurveTo(ctrl.x, ctrl.y - 3, tip.x, tip.y - 2); ctx.stroke();
    // reel
    ctx.beginPath(); ctx.arc(hand.x - 6, hand.y + 16, 13, 0, Math.PI * 2); ctx.fillStyle = '#31424c'; ctx.fill();
    ctx.strokeStyle = AMBER; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.beginPath(); ctx.arc(hand.x - 6, hand.y + 16, 5, 0, Math.PI * 2); ctx.fillStyle = AMBER; ctx.fill();
    // guides
    ctx.fillStyle = '#c9d4d2';
    [0.35, 0.6, 0.85].forEach(u => {
      const x = (1 - u) * (1 - u) * hand.x + 2 * (1 - u) * u * ctrl.x + u * u * tip.x;
      const y = (1 - u) * (1 - u) * hand.y + 2 * (1 - u) * u * ctrl.y + u * u * tip.y;
      ctx.beginPath(); ctx.arc(x, y + 5, 3.4, 0, Math.PI * 2); ctx.fill();
    });
    ctx.restore();
    return tip;
  }
  function drawLine(ctx, tip, target, tension) {
    if (!target) return;
    const sag = clamp(90 - (tension || 0) * 0.95, 2, 90);
    const mx = (tip.x + target.x) / 2, my = Math.max(tip.y, target.y) + sag * 0.4 + Math.abs(target.x - tip.x) * 0.04;
    ctx.save();
    ctx.strokeStyle = 'rgba(240,244,230,0.85)'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(tip.x, tip.y); ctx.quadraticCurveTo(mx, my, target.x, target.y); ctx.stroke();
    ctx.strokeStyle = 'rgba(20,40,48,0.35)'; ctx.lineWidth = 3.4;
    ctx.globalCompositeOperation = 'destination-over';
    ctx.beginPath(); ctx.moveTo(tip.x, tip.y + 2); ctx.quadraticCurveTo(mx, my + 2, target.x, target.y + 2); ctx.stroke();
    ctx.restore();
  }
  function drawBobber(ctx, x, y, t, sinking) {
    const bobY = y + Math.sin(t * 2.2) * 2.4 + (sinking ? 7 : 0);
    ctx.save();
    ctx.strokeStyle = 'rgba(210,238,228,0.5)'; ctx.lineWidth = 2;
    [16, 30].forEach((r, i) => {
      ctx.globalAlpha = 0.55 - i * 0.22;
      ctx.beginPath(); ctx.ellipse(x, y + 4, r + Math.sin(t * 2.6 + i) * 3, (r + 4) * 0.30, 0, 0, Math.PI * 2); ctx.stroke();
    });
    ctx.globalAlpha = 1;
    ctx.beginPath(); ctx.arc(x, bobY, 10, Math.PI, 0); ctx.fillStyle = '#d94f3a'; ctx.fill();
    ctx.beginPath(); ctx.arc(x, bobY, 10, 0, Math.PI); ctx.fillStyle = '#f3ead2'; ctx.fill();
    ctx.strokeStyle = 'rgba(10,20,26,0.6)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(x, bobY, 10, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#f3ead2'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(x, bobY - 9); ctx.lineTo(x, bobY - 22); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, bobY - 25, 4, 0, Math.PI * 2); ctx.fillStyle = AMBER; ctx.fill();
    ctx.restore();
    return { x, y: bobY - 20 };
  }
  function splash(ctx, x, y, scale, t, seed) {
    const r = rng(seed || 42);
    ctx.save();
    ctx.strokeStyle = 'rgba(220,244,236,0.75)'; ctx.lineWidth = 2.4;
    [0.5, 0.85, 1.25].forEach((k, i) => {
      ctx.globalAlpha = 0.8 - i * 0.24;
      ctx.beginPath(); ctx.ellipse(x, y, 58 * scale * k, 15 * scale * k, 0, 0, Math.PI * 2); ctx.stroke();
    });
    ctx.globalAlpha = 1;
    for (let i = 0; i < 46; i++) {
      const a = -Math.PI * (0.08 + r() * 0.84), d = (26 + r() * 120) * scale;
      const dx = Math.cos(a) * d, dy = Math.sin(a) * d * 0.85 + (r() * 22 - 6) * scale;
      ctx.beginPath(); ctx.arc(x + dx, y + dy, (1.6 + r() * 3.4) * Math.min(1.4, scale), 0, Math.PI * 2);
      ctx.fillStyle = r() < 0.3 ? 'rgba(255,220,170,0.9)' : 'rgba(225,246,240,0.9)'; ctx.fill();
    }
    // foam crown
    ctx.fillStyle = 'rgba(235,248,242,0.85)';
    for (let i = 0; i < 12; i++) {
      const fx = x + (r() - 0.5) * 130 * scale;
      ctx.beginPath(); ctx.ellipse(fx, y - r() * 12 * scale, (7 + r() * 13) * scale, 4.5 * scale, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  /* ---------- HUD ---------- */
  function fmtClock(min) {
    const h = Math.floor(min / 60), m = Math.floor(min % 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }
  function chip(ctx, x, y, label, value, color) {
    txt(ctx, label, x, y, 13, MUT, 'left', 700);
    txt(ctx, value, x, y + 21, 24, color || CREAM, 'left', 800);
  }
  function drawTop(ctx, S) {
    const g = ctx.createLinearGradient(0, 0, 0, TOP);
    g.addColorStop(0, '#08161f'); g.addColorStop(1, '#0c222d');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, TOP);
    ctx.fillStyle = AMBER; ctx.fillRect(0, TOP - 3, W, 3);
    // row 1: title + run stats left, spot + wariness right
    txt(ctx, 'THE LAKE REMEMBERS', 26, 26, 24, CREAM, 'left', 800, SERIF);
    txt(ctx, `DAY ${S.day}  ·  ${fmtClock(S.clockMin)}  ·  ${S.coins} coins  ·  ${S.caughtTotal} caught`,
      26, 56, 19, MUT, 'left', 700);
    const spot = D.spots[S.spotIdx];
    txt(ctx, spot.name.toUpperCase(), W - 26, 26, 24, CREAM, 'right', 800, SERIF);
    const mw = 300, mx = W - 26 - mw, my = 46;
    txt(ctx, S.quiet ? 'LAKE QUIET!' : 'WARINESS', mx, my + 8, 14, S.quiet ? RED : MUT, 'left', 800);
    rr(ctx, mx + 92, my, mw - 150, 15, 7); ctx.fillStyle = '#122e38'; ctx.fill();
    const wf = clamp(S.wariness / 100, 0, 1);
    if (wf > 0.01) {
      rr(ctx, mx + 92, my, (mw - 150) * wf, 15, 7);
      ctx.fillStyle = S.quiet ? RED : (wf > 0.62 ? '#e08a4e' : TEAL); ctx.fill();
    }
    txt(ctx, `${Math.round(S.wariness)}%`, W - 26, my + 8, 17, CREAM, 'right', 800);
    // row 2: the law, full-width arithmetic
    txt(ctx, 'RELEASE = +40% TOMORROW  ·  KEEP 3 = THE LAKE GOES QUIET', W / 2, 98, 32, AMBER, 'center', 800, SERIF);
  }
  function meter(ctx, x, y, w, label, frac, zones) {
    txt(ctx, label, x, y - 16, 15, MUT, 'left', 800);
    rr(ctx, x, y, w, 22, 8); ctx.fillStyle = '#0a1e28'; ctx.fill();
    ctx.save(); rr(ctx, x, y, w, 22, 8); ctx.clip();
    zones.forEach(([a, b, col]) => { ctx.fillStyle = col; ctx.fillRect(x + w * a, y, w * (b - a), 22); });
    ctx.fillStyle = 'rgba(6,14,18,0.45)'; ctx.fillRect(x + w * clamp(frac, 0, 1), y, w, 22);
    ctx.restore();
    const nx = x + w * clamp(frac, 0, 1);
    ctx.fillStyle = '#fff6dd'; ctx.fillRect(nx - 2.5, y - 5, 5, 32);
    ctx.strokeStyle = 'rgba(232,176,92,0.6)'; ctx.lineWidth = 1.6; rr(ctx, x, y, w, 22, 8); ctx.stroke();
  }
  function drawBottom(ctx, S, t) {
    const g = ctx.createLinearGradient(0, BOT, 0, H);
    g.addColorStop(0, '#0c222d'); g.addColorStop(1, '#060f16');
    ctx.fillStyle = g; ctx.fillRect(0, BOT, W, H - BOT);
    ctx.fillStyle = AMBER; ctx.fillRect(0, BOT, W, 3);
    const cy = BOT + 34;
    if (S.phase === 'catch' && S.catchInfo) {
      const c = S.catchInfo;
      // KEEP card
      const kw = 606;
      rr(ctx, 22, BOT + 12, kw, 62, 10); ctx.fillStyle = 'rgba(92,52,24,0.55)'; ctx.fill();
      ctx.strokeStyle = AMBER; ctx.lineWidth = 2.4; ctx.stroke();
      txt(ctx, `KEEP  [K]`, 44, cy - 8, 21, AMBER, 'left', 800, SERIF);
      txt(ctx, `+${c.coins} coins`, 44, cy + 20, 29, '#ffd9a0', 'left', 800);
      txt(ctx, `now — warier +${c.warDelta}%${S.keepsToday >= 2 ? ' · 3rd keep = QUIET' : ''}`, 248, cy + 20, 19, CREAM, 'left', 600);
      txt(ctx, `${c.kg.toFixed(1)} kg ${c.species.name.toLowerCase()}`, 606, cy - 8, 17, MUT, 'right', 600);
      S.hits.push({ x: 22, y: BOT + 12, w: kw, h: 62, action: 'keep' });
      // RELEASE card
      const rx = 652;
      rr(ctx, rx, BOT + 12, kw, 62, 10); ctx.fillStyle = 'rgba(18,66,60,0.6)'; ctx.fill();
      ctx.strokeStyle = TEAL; ctx.lineWidth = 2.4; ctx.stroke();
      txt(ctx, `RELEASE  [R]`, rx + 22, cy - 8, 21, TEAL, 'left', 800, SERIF);
      txt(ctx, `hunt ${c.releaseKg.toFixed(1)} kg`, rx + 22, cy + 20, 29, '#b8f0dd', 'left', 800);
      txt(ctx, `tomorrow — ${c.name} returns · −6%`, rx + 242, cy + 20, 19, CREAM, 'left', 600);
      txt(ctx, `+40% overnight`, rx + kw - 22, cy - 8, 17, MUT, 'right', 600);
      S.hits.push({ x: rx, y: BOT + 12, w: kw, h: 62, action: 'release' });
    } else if (S.phase === 'fight') {
      meter(ctx, 300, BOT + 40, 680, 'LINE TENSION — hold SPACE to reel, ease off in the red', S.tension / 100,
        [[0, 0.14, '#3a5a72'], [0.14, 0.35, '#7d9a4c'], [0.35, 0.75, '#3f9a6a'], [0.75, 0.88, '#e0a04e'], [0.88, 1, '#c94a3a']]);
      txt(ctx, `${Math.max(0, S.distance).toFixed(0)} m`, 1010, BOT + 51, 30, CREAM, 'left', 800);
      txt(ctx, 'to the dock', 1010, BOT + 24, 14, MUT, 'left', 700);
      if (S.surge) txt(ctx, 'EASE OFF!', 148, BOT + 40, 32, RED, 'center', 900, SERIF);
      else txt(ctx, 'hold to reel', 148, BOT + 40, 18, MUT, 'center', 600, SERIF);
    } else if (S.phase === 'power') {
      meter(ctx, 300, BOT + 40, 680, 'CAST POWER — release to throw', S.power,
        [[0, 0.55, '#3f9a6a'], [0.55, 0.85, '#e0a04e'], [0.85, 1, '#c94a3a']]);
      txt(ctx, S.power > 0.85 ? 'too hot — deep water, spooked fish' : S.power > 0.55 ? 'the far shade' : 'the near reeds', 640, BOT + 22, 19, MUT, 'center', 600, SERIF);
    } else if (S.phase === 'bite') {
      txt(ctx, 'STRIKE!  press SPACE now', W / 2, cy + 6, 36, '#ffd9a0', 'center', 900, SERIF);
    } else {
      // idle / waiting / casting: message + spot selector chips
      txt(ctx, S.message || '', 26, cy - 4, 22, CREAM, 'left', 700, SERIF);
      if (S.subMessage) txt(ctx, S.subMessage, 26, cy + 24, 16, MUT, 'left', 600);
      const chipW = 112;
      D.spots.forEach((sp, i) => {
        const x = 536 + i * (chipW + 6);
        rr(ctx, x, BOT + 14, chipW, 40, 8);
        ctx.fillStyle = i === S.spotIdx ? 'rgba(232,176,92,0.30)' : 'rgba(20,48,60,0.8)'; ctx.fill();
        ctx.strokeStyle = i === S.spotIdx ? AMBER : 'rgba(127,212,193,0.35)'; ctx.lineWidth = 1.8; ctx.stroke();
        txt(ctx, `${i + 1} ${sp.name}`, x + chipW / 2, BOT + 34, 15.5, i === S.spotIdx ? '#ffd9a0' : MUT, 'center', 700);
        S.hits.push({ x, y: BOT + 14, w: chipW, h: 40, action: 'spot', data: i });
      });
    }
    // footer: log strip · breadth from real data · keys
    const fy = H - 17;
    txt(ctx, `Today: ${S.caughtToday} caught · ${S.dayCoins} coins  [L] log`, 26, fy, 16, TEAL, 'left', 700);
    S.hits.push({ x: 20, y: fy - 13, w: 330, h: 26, action: 'log' });
    txt(ctx, `${D.species.length} species · ${D.spots.length} spots · ${D.lures.length} lures · ${D.rods.length} rods · ${D.lines.length} lines`, W / 2 + 40, fy, 16, MUT, 'center', 600);
    txt(ctx, `[S] shop · ${D.lures[S.lureIdx].name} [Q/E]`, W - 26, fy, 16, AMBER, 'right', 700);
    S.hits.push({ x: W - 360, y: fy - 13, w: 340, h: 26, action: 'shop' });
  }

  /* ---------- panels ---------- */
  function panelShell(ctx, title, sub) {
    ctx.fillStyle = 'rgba(3,10,14,0.62)'; ctx.fillRect(0, TOP, W, BOT - TOP);
    const x = 190, y = TOP + 26, w = 900, h = BOT - TOP - 52;
    rr(ctx, x, y, w, h, 16);
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, '#102a36'); g.addColorStop(1, '#081a24');
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = AMBER; ctx.lineWidth = 2.4; ctx.stroke();
    txt(ctx, title, x + 34, y + 40, 32, CREAM, 'left', 800, SERIF);
    txt(ctx, sub, x + 34, y + 74, 17, MUT, 'left', 600);
    txt(ctx, '[Esc] close', x + w - 34, y + 40, 16, MUT, 'right', 700);
    return { x, y, w, h };
  }
  function drawLog(ctx, S) {
    const { x, y, w, h } = panelShell(ctx, `CATCH LOG — DAY ${S.day}`,
      `today ${S.caughtToday} caught · ${S.dayCoins} coins earned · ${S.coins} coins in pocket · wariness ${Math.round(S.wariness)}%`);
    const colW = (w - 90) / 2;
    txt(ctx, 'TODAY ON THE DOCK', x + 34, y + 112, 16, AMBER, 'left', 800);
    if (!S.logToday.length) txt(ctx, 'Nothing yet. The lake is waiting.', x + 34, y + 146, 18, MUT, 'left', 600, SERIF);
    S.logToday.slice(-8).forEach((e, i) => {
      const ly = y + 148 + i * 46;
      const sp = D.species.find(s => s.id === e.speciesId);
      if (sp) drawFish(ctx, x + 78, ly, 74, 0, sp, {});
      txt(ctx, `${e.name ? e.name + ' · ' : ''}${e.speciesName}`, x + 130, ly - 8, 17.5, CREAM, 'left', 700);
      txt(ctx, `${e.kg.toFixed(1)} kg · ${e.cm} cm · ${e.action === 'keep' ? `kept +${e.coins} coins` : `released → ${e.releaseKg.toFixed(1)} kg tomorrow`}`,
        x + 130, ly + 13, 15, e.action === 'keep' ? AMBER : TEAL, 'left', 600);
    });
    const rx = x + 56 + colW;
    txt(ctx, 'WHO RETURNS TOMORROW (+40%)', rx, y + 112, 16, TEAL, 'left', 800);
    const upcoming = S.returning.filter(f => f.dayAvailable > S.day);
    const today = S.returning.filter(f => f.dayAvailable <= S.day);
    let ly = y + 148;
    if (!upcoming.length && !today.length) txt(ctx, 'No names in the register yet.\nRelease a fish and the lake\nwill remember it.', rx, ly + 22, 18, MUT, 'left', 600, SERIF);
    today.forEach(f => {
      const sp = D.species.find(s => s.id === f.speciesId);
      if (sp) drawFish(ctx, rx + 44, ly, 74, 0, sp, {});
      txt(ctx, `${f.name} — HERE TODAY`, rx + 96, ly - 8, 17.5, '#ffd9a0', 'left', 800);
      txt(ctx, `${f.kg.toFixed(1)} kg ${sp ? sp.name.toLowerCase() : ''} · ${D.spots[f.spotIdx].name} · gen ${f.gen}`, rx + 96, ly + 13, 15, MUT, 'left', 600);
      ly += 48;
    });
    upcoming.slice(0, 8).forEach(f => {
      const sp = D.species.find(s => s.id === f.speciesId);
      if (sp) drawFish(ctx, rx + 44, ly, 74, 0, sp, {});
      txt(ctx, f.name, rx + 96, ly - 8, 17.5, CREAM, 'left', 700);
      txt(ctx, `${f.kg.toFixed(1)} kg ${sp ? sp.name.toLowerCase() : ''} · ${D.spots[f.spotIdx].name} · day ${f.dayAvailable} · gen ${f.gen}`, rx + 96, ly + 13, 15, TEAL, 'left', 600);
      ly += 48;
    });
    txt(ctx, `all-time: ${S.caughtTotal} caught · ${S.releasedTotal} released · biggest ${S.biggestKg ? S.biggestKg.toFixed(1) + ' kg' : '—'}`,
      x + w / 2, y + h - 26, 16.5, MUT, 'center', 600);
  }
  function drawShop(ctx, S) {
    const { x, y, w, h } = panelShell(ctx, 'THE TACKLE SHOP',
      `${S.coins} coins · gear changes cast distance, bite rate and how much tension your line forgives`);
    const cols = [
      { title: 'RODS — cast + tolerance', items: D.rods, owned: S.ownedRods, eq: S.rodIdx, kind: 'rod',
        stat: it => `cast ×${it.cast.toFixed(2)} · tol ×${it.tol.toFixed(2)}` },
      { title: 'LURES — bite rate', items: D.lures, owned: S.ownedLures, eq: S.lureIdx, kind: 'lure',
        stat: it => `bite ×${it.bite.toFixed(2)}` },
      { title: 'LINES — tension tolerance', items: D.lines, owned: S.ownedLines, eq: S.lineIdx, kind: 'line',
        stat: it => `tol ×${it.tol.toFixed(2)}` },
    ];
    const colW = (w - 90) / 3;
    cols.forEach((col, ci) => {
      const cx = x + 34 + ci * (colW + 11);
      txt(ctx, col.title, cx, y + 112, 15, AMBER, 'left', 800);
      col.items.forEach((it, i) => {
        const iy = y + 146 + i * 39;
        const owned = col.owned.includes(it.id), equipped = col.eq === i;
        rr(ctx, cx - 6, iy - 17, colW, 36, 8);
        ctx.fillStyle = equipped ? 'rgba(232,176,92,0.22)' : 'rgba(18,44,56,0.75)'; ctx.fill();
        ctx.strokeStyle = equipped ? AMBER : 'rgba(127,212,193,0.25)'; ctx.lineWidth = 1.6; ctx.stroke();
        txt(ctx, it.name, cx + 4, iy - 5, 16.5, equipped ? '#ffd9a0' : CREAM, 'left', 700);
        txt(ctx, col.stat(it), cx + 4, iy + 11, 13, MUT, 'left', 600);
        txt(ctx, equipped ? 'EQUIPPED' : owned ? 'equip' : `${it.price}c`,
          cx + colW - 14, iy + 2, equipped ? 13 : 17, equipped ? AMBER : (owned ? TEAL : (S.coins >= it.price ? '#ffd9a0' : RED)), 'right', 800);
        S.hits.push({ x: cx - 6, y: iy - 17, w: colW, h: 36, action: 'buy', data: { kind: col.kind, idx: i } });
      });
    });
    txt(ctx, 'click a row to buy / equip — the Memory Lure smells like being let go', x + w / 2, y + h - 24, 16, MUT, 'center', 600, SERIF);
  }
  function drawDayEnd(ctx, S) {
    const { x, y, w, h } = panelShell(ctx, `DAY ${S.day} — THE LAKE SETTLES`,
      'what you kept, what you let go, and who is coming back heavier');
    const lines = [
      [`caught today`, `${S.caughtToday}`],
      [`coins earned`, `${S.dayCoins}`],
      [`kept / released`, `${S.keepsToday} / ${S.releasesToday}`],
      [`wariness at dusk`, `${Math.round(S.wariness)}%${S.quiet ? ' — the lake went quiet' : ''}`],
      [`returning tomorrow`, S.returning.filter(f => f.dayAvailable === S.day + 1).map(f => `${f.name} ${f.kg.toFixed(1)}kg`).join(' · ') || 'no one — release a fish to start a legend'],
    ];
    lines.forEach(([k, v], i) => {
      const ly = y + 150 + i * 52;
      txt(ctx, k, x + 70, ly, 20, MUT, 'left', 600);
      txt(ctx, v, x + w - 70, ly, 23, CREAM, 'right', 800);
    });
    rr(ctx, x + w / 2 - 170, y + h - 92, 340, 56, 12);
    ctx.fillStyle = 'rgba(232,176,92,0.28)'; ctx.fill();
    ctx.strokeStyle = AMBER; ctx.lineWidth = 2.4; ctx.stroke();
    txt(ctx, `BEGIN DAY ${S.day + 1}  [Enter]`, x + w / 2, y + h - 64, 24, '#ffd9a0', 'center', 800, SERIF);
    S.hits.push({ x: x + w / 2 - 170, y: y + h - 92, w: 340, h: 56, action: 'nextday' });
  }

  /* ---------- main draw ---------- */
  function draw(ctx, S, t) {
    S.hits = [];
    ctx.drawImage(buildBackground(S), 0, 0);
    const P = palette(S.clockMin);
    // water shimmer
    const sr = rng(777);
    ctx.fillStyle = 'rgba(210,240,230,0.5)';
    for (let i = 0; i < 60; i++) {
      const yy = HORIZON + 10 + sr() * (BOT - HORIZON - 30);
      const xx = (sr() * W + t * (6 + sr() * 14)) % W;
      ctx.globalAlpha = 0.04 + sr() * 0.10;
      ctx.fillRect(xx, yy, 10 + sr() * 34, 1.7);
    }
    ctx.globalAlpha = 1;
    // underwater shadow of a waiting / fighting fish
    if ((S.phase === 'waiting' || S.phase === 'bite') && S.bobber) {
      const sp = S.pendingSpecies;
      if (sp) {
        ctx.save(); ctx.globalAlpha = 0.30;
        drawFish(ctx, S.bobber.x + Math.sin(t * 0.9) * 26, S.bobber.y + 34, 150, Math.sin(t * 0.9) * 0.14, sp, { flip: Math.cos(t * 0.9) < 0 });
        ctx.restore();
      }
    }
    // fireflies, three depths
    if (P.dark > 0.3) {
      const fr = rng(2024);
      for (let i = 0; i < 42; i++) {
        const depth = i % 3, baseX = fr() * W, baseY = 400 + fr() * 260;
        const fx = baseX + Math.sin(t * (0.4 + depth * 0.25) + i * 1.7) * (18 + depth * 14);
        const fy = baseY + Math.cos(t * (0.55 + depth * 0.2) + i * 2.3) * 12;
        const glow = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.3 + i * 2.9));
        ctx.beginPath(); ctx.arc(fx, fy, 1.6 + depth * 1.3, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255,214,130,${(P.dark * glow * 0.85).toFixed(3)})`; ctx.fill();
      }
    }
    const tip = drawAngler(ctx, S, t);
    // line target + fish/bobber by phase
    let lineTarget = null;
    if (S.phase === 'casting' && S.lurePos) {
      lineTarget = S.lurePos;
      ctx.beginPath(); ctx.arc(S.lurePos.x, S.lurePos.y, 6, 0, Math.PI * 2); ctx.fillStyle = AMBER; ctx.fill();
      ctx.strokeStyle = 'rgba(255,220,170,0.5)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(S.lurePos.x, S.lurePos.y, 12, 0, Math.PI * 2); ctx.stroke();
    } else if ((S.phase === 'waiting' || S.phase === 'bite') && S.bobber) {
      lineTarget = drawBobber(ctx, S.bobber.x, S.bobber.y, t, S.phase === 'bite');
      if (S.phase === 'bite') {
        const pulse = 1 + Math.sin(t * 14) * 0.08;
        txt(ctx, '!', S.bobber.x + 34, S.bobber.y - 74, 74 * pulse, '#ffd9a0', 'center', 900, SERIF);
        splash(ctx, S.bobber.x, S.bobber.y + 6, 0.55, t, 7);
      }
    } else if ((S.phase === 'fight' || S.phase === 'catch') && S.fightFish) {
      const f = S.fightFish;
      const leap = S.phase === 'catch' ? 1 : clamp(f.leap || 0, 0, 1);
      const fx = f.x, fy = f.y - leap * 86;
      // shadow + splash at waterline
      ctx.save(); ctx.globalAlpha = 0.35;
      ctx.beginPath(); ctx.ellipse(fx, f.y + 16, f.len * 0.42, 13, 0, 0, Math.PI * 2); ctx.fillStyle = '#04121a'; ctx.fill();
      ctx.restore();
      splash(ctx, fx, f.y + 12, (S.surge ? 1.25 : 0.8) + leap * 0.45, t, S.phase === 'catch' ? 11 : 5);
      drawFish(ctx, fx, fy, f.len, f.angle, f.species, { flip: true });
      lineTarget = { x: fx - Math.cos(f.angle) * f.len * 0.48, y: fy - Math.sin(f.angle) * f.len * 0.48 };
      if (S.phase === 'catch' && S.catchInfo) {
        const c = S.catchInfo;
        const label = `${c.name} · ${c.species.name} · ${c.kg.toFixed(1)} kg · ${c.cm} cm`;
        ctx.font = `800 27px ${SERIF}`;
        const tw = ctx.measureText(label).width;
        rr(ctx, fx - tw / 2 - 20, fy - f.len * 0.34 - 34, tw + 40, 46, 10);
        ctx.fillStyle = 'rgba(6,18,24,0.82)'; ctx.fill();
        ctx.strokeStyle = AMBER; ctx.lineWidth = 2; ctx.stroke();
        txt(ctx, label, fx, fy - f.len * 0.34 - 11, 27, '#ffd9a0', 'center', 800, SERIF);
        if (c.gen > 1) txt(ctx, `generation ${c.gen} — caught and released before`, fx, fy - f.len * 0.34 + 24, 16, TEAL, 'center', 700);
      }
    }
    drawLine(ctx, tip, lineTarget, S.phase === 'fight' || S.phase === 'catch' ? S.tension : 12);
    // splash particles
    if (S.particles) S.particles.forEach(p => {
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(230,248,242,${clamp(p.life, 0, 1)})`; ctx.fill();
    });
    // returning-fish marker while waiting at its spot
    if (S.phase === 'idle' || S.phase === 'waiting') {
      const here = S.returning.filter(f => f.dayAvailable <= S.day && f.spotIdx === S.spotIdx);
      if (here.length) {
        const f = here[0];
        txt(ctx, `${f.name} (${f.kg.toFixed(1)} kg) is back in this water`, W - 26, TOP + 30, 19, '#ffd9a0', 'right', 700, SERIF);
      }
    }
    if (S.phase === 'fight' || S.phase === 'catch') {
      const gx2 = W - 54, gy2 = 430, gh = 210;
      rr(ctx, gx2 - 13, gy2 - 34, 34, gh + 52, 10);
      ctx.fillStyle = 'rgba(6,18,24,0.82)'; ctx.fill();
      ctx.strokeStyle = 'rgba(232,176,92,0.55)'; ctx.lineWidth = 1.6; ctx.stroke();
      txt(ctx, 'TENSION', gx2 + 4, gy2 - 18, 12, MUT, 'center', 800);
      const zones = [[0, 0.14, '#3a5a72'], [0.14, 0.35, '#7d9a4c'], [0.35, 0.75, '#3f9a6a'], [0.75, 0.88, '#e0a04e'], [0.88, 1, '#c94a3a']];
      zones.forEach(([a, b, col]) => { ctx.fillStyle = col; ctx.fillRect(gx2 - 5, gy2 + gh * (1 - b), 18, gh * (b - a)); });
      const ny = gy2 + gh * (1 - clamp(S.tension / 100, 0, 1));
      ctx.fillStyle = '#fff6dd'; ctx.fillRect(gx2 - 11, ny - 2.5, 30, 5);
      txt(ctx, `${Math.round(S.tension)}`, gx2 + 4, gy2 + gh + 14, 15, CREAM, 'center', 800);
    }
    drawTop(ctx, S);
    drawBottom(ctx, S, t);
    if (S.panel === 'log') drawLog(ctx, S);
    else if (S.panel === 'shop') drawShop(ctx, S);
    else if (S.phase === 'dayend') drawDayEnd(ctx, S);
  }

  return { draw, drawFish, fmtClock, W, H };
})();
