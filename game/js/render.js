// Canvas 2D scene — v3 painted thickening.
// Layered dusk lake: multi-stop sky, misted ridges, lantern/sun shimmer,
// underwater cross-section with god-rays and species-true fish, a leaping
// hero fish on a bright taut line. Pure drawing from game state G.
'use strict';
const Render = (() => {
  const W = 1280, H = 800, SURF = 478; // water surface / cross-section line

  // deterministic scenery RNG so the cover composition is stable
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  const R = rng(20261214);
  const stars = Array.from({ length: 170 }, () => ({ x: R() * W, y: R() * 320, r: 0.5 + R() * 1.7, p: R() * 6.28 }));
  const clouds = Array.from({ length: 11 }, (_, i) => ({
    x: R() * W, y: 58 + (i % 4) * 54 + R() * 22, s: 0.65 + R() * 0.85,
    v: 2.5 + R() * 4, puffs: Array.from({ length: 6 }, () => ({ ox: (R() - 0.5) * 150, oy: (R() - 0.5) * 26, r: 22 + R() * 34 })),
  }));
  const pinesFar = Array.from({ length: 52 }, (_, i) => ({ x: i * 25 + R() * 13, h: 40 + R() * 48 }));
  const pinesMid = Array.from({ length: 38 }, (_, i) => ({ x: i * 35 + R() * 17, h: 58 + R() * 58 }));
  const pinesNear = Array.from({ length: 26 }, (_, i) => ({ x: i * 51 + R() * 22, h: 78 + R() * 64 }));
  const canopy = Array.from({ length: 60 }, (_, i) => ({ x: i * 22 + R() * 12, r: 13 + R() * 20, y: R() * 10 }));
  const rocks = Array.from({ length: 30 }, () => ({ x: R() * W, y: 694 + R() * 96, r: 11 + R() * 44, s: R() }));
  const weedsBack = Array.from({ length: 46 }, () => ({ x: R() * W, h: 70 + R() * 150, p: R() * 6.28, w: 2.5 + R() * 3.5, hue: R() }));
  const weedsFront = Array.from({ length: 30 }, () => ({ x: R() * W, h: 46 + R() * 110, p: R() * 6.28, w: 3.5 + R() * 4.5, hue: R() }));
  const bubbles = Array.from({ length: 52 }, () => ({ x: R() * W, y: SURF + R() * 300, r: 1.4 + R() * 4.6, v: 11 + R() * 30 }));
  const plankton = Array.from({ length: 60 }, () => ({ x: R() * W, y: SURF + 12 + R() * 290, r: 0.7 + R() * 1.8, p: R() * 6.28 }));
  const flies = Array.from({ length: 34 }, () => ({ x: R() * W, y: 240 + R() * 240, p: R() * 6.28, v: 0.4 + R() * 0.9 }));
  const ripples = Array.from({ length: 34 }, () => ({ x: R() * W, y: 444 + R() * 30, w: 14 + R() * 74, p: R() * 6.28 }));
  const school = Array.from({ length: 34 }, (_, i) => {
    const sp = DATA.species[Math.floor(R() * DATA.species.length)];
    return {
      sp, x: R() * W, y: SURF + 36 + R() * 248, dir: R() < 0.5 ? 1 : -1,
      v: 13 + R() * 32, len: 36 + Math.min(118, Math.sqrt(sp.maxKg) * 21) * (0.5 + R() * 0.7),
      p: R() * 6.28, sil: i % 3 === 2,
    };
  });
  // curated large species holding in the visible mid-frame water, so the
  // cross-section reads alive even where panels sit: [speciesId, x, y, len, dir]
  const showcase = [
    [8, 196, SURF + 44, 148, 1],    // Largemouth Bass, left
    [5, 468, SURF + 40, 138, -1],   // Rainbow Trout, centre
    [10, 748, SURF + 46, 172, 1],   // Northern Pike, right
    [2, 128, SURF + 128, 104, -1],  // Yellow Perch, lower left
    [29, 828, SURF + 122, 126, -1], // Koi — Ember, lower right
    [14, 596, SURF + 96, 118, 1],   // Walleye, centre-low (behind dilemma edge)
  ].map(([id, x, y, len, dir], i) => ({ sp: DATA.species[id], x, y, len, dir, p: i * 1.7 }));

  // ---------- colour helpers ----------
  const lerp = (a, b, t) => a + (b - a) * t;
  function hexRgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function mix(c1, c2, t) {
    const a = hexRgb(c1), b = hexRgb(c2);
    return `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], t))).join(',')})`;
  }
  function rgba(hex, a) { const c = hexRgb(hex); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; }
  function rr(c, x, y, w, h, r) {
    c.beginPath(); c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }

  // sky keyframes: [hour, top, upper, mid, horizon, sunY(0-1), darkness]
  const SKY = [
    [5, '#141f45', '#3a2f63', '#8a4a72', '#ff9a5c', 0.94, 0.38],
    [8, '#1e4a86', '#3a74ac', '#7ab8d8', '#ffe0b0', 0.45, 0],
    [13, '#185ea8', '#2f86c4', '#8ac9e8', '#e8f4ff', 0.12, 0],
    [17, '#223e76', '#5a4a7e', '#c97a6a', '#ffb347', 0.58, 0.12],
    [18.7, '#131c44', '#372a5e', '#93385e', '#ff7a3c', 0.9, 0.32],
    [20, '#080f2a', '#161c44', '#2a2a5e', '#7a3a4a', 1.06, 0.66],
    [21.5, '#040818', '#0a1130', '#141c3e', '#2a2444', 1.12, 0.86],
  ];
  function skyAt(h) {
    h = Math.max(5, Math.min(21.5, h));
    for (let i = 0; i < SKY.length - 1; i++) {
      const a = SKY[i], b = SKY[i + 1];
      if (h >= a[0] && h <= b[0]) {
        const t = (h - a[0]) / (b[0] - a[0]);
        return {
          top: mix(a[1], b[1], t), upper: mix(a[2], b[2], t), mid: mix(a[3], b[3], t),
          hor: mix(a[4], b[4], t), sunY: lerp(a[5], b[5], t), dark: lerp(a[6], b[6], t),
        };
      }
    }
    const l = SKY[SKY.length - 1];
    return { top: l[1], upper: l[2], mid: l[3], hor: l[4], sunY: l[5], dark: l[6] };
  }

  // ================= FISH — species-true painted body =================
  // shape: 0 deep body, 1 long, 2 round, 3 eel-like, 4 flat
  function bodyPath(c, len, hgt, bend) {
    c.beginPath();
    c.moveTo(len * 0.5, hgt * 0.02);                                    // nose
    c.bezierCurveTo(len * 0.34, -hgt * 0.42, len * 0.1, -hgt * 0.56, -len * 0.14, -hgt * 0.5 + bend * 0.4);
    c.bezierCurveTo(-len * 0.3, -hgt * 0.44 + bend * 0.6, -len * 0.4, -hgt * 0.2 + bend * 0.8, -len * 0.44, bend);
    c.bezierCurveTo(-len * 0.4, hgt * 0.2 + bend * 0.8, -len * 0.3, hgt * 0.44 + bend * 0.6, -len * 0.14, hgt * 0.5 + bend * 0.4);
    c.bezierCurveTo(len * 0.1, hgt * 0.58, len * 0.34, hgt * 0.44, len * 0.5, hgt * 0.02);
    c.closePath();
  }
  function finFan(c, x, y, len, spread, dirA, colA, colB, rays) {
    // translucent layered fin: gradient membrane + ray lines
    const g = c.createLinearGradient(x, y, x + Math.cos(dirA) * len, y + Math.sin(dirA) * len);
    g.addColorStop(0, colA); g.addColorStop(1, colB);
    c.fillStyle = g; c.beginPath(); c.moveTo(x, y);
    const steps = 7;
    for (let i = 0; i <= steps; i++) {
      const a = dirA - spread / 2 + spread * i / steps;
      const r = len * (0.82 + 0.18 * Math.sin(i / steps * Math.PI));
      c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    c.closePath(); c.fill();
    c.strokeStyle = 'rgba(24,16,8,0.35)'; c.lineWidth = Math.max(0.7, len * 0.02);
    for (let i = 0; i < rays; i++) {
      const a = dirA - spread / 2 + spread * (i + 0.5) / rays;
      c.beginPath(); c.moveTo(x, y);
      c.lineTo(x + Math.cos(a) * len * 0.92, y + Math.sin(a) * len * 0.92); c.stroke();
    }
  }
  function fish(c, x, y, len, dir, sp, alpha, wig, opts) {
    const hero = !!(opts && opts.hero);
    const depthK = [0.44, 0.31, 0.57, 0.21, 0.35][sp.shape];
    const hgt = len * depthK, bend = Math.sin(wig) * len * 0.045;
    const dark = mix(sp.color, '#0d1626', 0.52), light = mix(sp.color, '#fff3d0', 0.38);
    c.save(); c.translate(x, y); c.scale(dir, opts && opts.flip ? -1 : 1); c.globalAlpha = alpha;

    // forked caudal tail, layered lobes with rays
    const tailG = c.createLinearGradient(-len * 0.4, 0, -len * 0.74, 0);
    tailG.addColorStop(0, rgba(sp.fin, 0.95)); tailG.addColorStop(1, rgba(sp.fin, 0.55));
    c.fillStyle = tailG; c.beginPath();
    c.moveTo(-len * 0.4, -hgt * 0.13 + bend * 0.8);
    c.bezierCurveTo(-len * 0.58, -hgt * 0.52 + bend, -len * 0.7, -hgt * 0.72 + bend, -len * 0.75, -hgt * 0.66 + bend);
    c.bezierCurveTo(-len * 0.66, -hgt * 0.3 + bend, -len * 0.63, -hgt * 0.1 + bend, -len * 0.62, bend);
    c.bezierCurveTo(-len * 0.63, hgt * 0.1 + bend, -len * 0.66, hgt * 0.3 + bend, -len * 0.75, hgt * 0.66 + bend);
    c.bezierCurveTo(-len * 0.7, hgt * 0.72 + bend, -len * 0.58, hgt * 0.52 + bend, -len * 0.4, hgt * 0.13 + bend * 0.8);
    c.closePath(); c.fill();
    c.strokeStyle = 'rgba(24,16,8,0.4)'; c.lineWidth = Math.max(0.8, len * 0.008); c.stroke();
    if (len > 60) { // tail rays
      c.strokeStyle = 'rgba(255,240,210,0.35)'; c.lineWidth = Math.max(0.7, len * 0.006);
      for (let i = -3; i <= 3; i++) {
        c.beginPath(); c.moveTo(-len * 0.43, bend * 0.85);
        c.quadraticCurveTo(-len * 0.58, i * hgt * 0.14 + bend, -len * 0.71, i * hgt * 0.19 + bend); c.stroke();
      }
    }
    // dorsal + anal fins tucked behind the body line
    finFan(c, -len * 0.02, -hgt * 0.42, len * 0.29, 1.0, -Math.PI / 2 - 0.5, rgba(sp.fin, 0.92), rgba(sp.fin, 0.4), 6);
    finFan(c, -len * 0.16, hgt * 0.4, len * 0.22, 0.95, Math.PI / 2 + 0.55, rgba(sp.fin, 0.85), rgba(sp.fin, 0.35), 5);

    // body: dark back → species colour → lit flank → cream belly
    const g = c.createLinearGradient(0, -hgt * 0.58, 0, hgt * 0.58);
    g.addColorStop(0, dark); g.addColorStop(0.3, sp.color);
    g.addColorStop(0.62, light); g.addColorStop(0.88, '#f0e0bc'); g.addColorStop(1, '#e2d0a8');
    bodyPath(c, len, hgt, bend); c.fillStyle = g; c.fill();

    // everything below is clipped inside the body silhouette
    c.save(); bodyPath(c, len, hgt, bend); c.clip();
    // scale rows (only where they can read)
    if (len > 78) {
      const sr = len * 0.06;
      c.lineWidth = Math.max(0.8, len * 0.007);
      for (let row = 0; row < 7; row++) {
        const yy = -hgt * 0.42 + row * hgt * 0.15;
        for (let colI = 0; colI < 11; colI++) {
          const xx = -len * 0.42 + colI * len * 0.088 + (row % 2) * len * 0.044;
          c.strokeStyle = 'rgba(30,22,10,0.13)';
          c.beginPath(); c.arc(xx, yy, sr, 0.25, Math.PI - 0.25); c.stroke();
          c.strokeStyle = 'rgba(255,248,225,0.10)';
          c.beginPath(); c.arc(xx, yy + sr * 0.16, sr, 0.35, Math.PI - 0.35); c.stroke();
        }
      }
    }
    // species pattern, from data
    c.globalAlpha = alpha;
    if (sp.pattern === 'bars') {
      c.fillStyle = rgba(sp.fin, 0.5);
      for (let i = 0; i < 6; i++) {
        const bx = -len * 0.36 + i * len * 0.145;
        c.beginPath();
        c.moveTo(bx, -hgt * 0.55); c.lineTo(bx + len * 0.05, -hgt * 0.55);
        c.lineTo(bx + len * 0.028, hgt * 0.3); c.lineTo(bx - len * 0.012, hgt * 0.3);
        c.closePath(); c.fill();
      }
    } else if (sp.pattern === 'spots') {
      for (let i = 0; i < 30; i++) {
        const px = -len * 0.42 + ((i * 37 + 13) % 86) / 100 * len;
        const py = -hgt * 0.4 + ((i * 53 + 7) % 72) / 100 * hgt;
        c.fillStyle = i % 4 === 0 ? rgba(sp.fin, 0.85) : 'rgba(26,24,18,0.55)';
        c.beginPath(); c.arc(px, py, len * (0.011 + (i % 3) * 0.005), 0, 6.29); c.fill();
      }
    } else if (sp.pattern === 'stripe') {
      const sg = c.createLinearGradient(0, -hgt * 0.16, 0, hgt * 0.16);
      sg.addColorStop(0, rgba(sp.fin, 0)); sg.addColorStop(0.5, rgba(sp.fin, 0.75)); sg.addColorStop(1, rgba(sp.fin, 0));
      c.fillStyle = sg; c.fillRect(-len * 0.5, -hgt * 0.16, len, hgt * 0.32);
    } else if (sp.pattern === 'scales' || sp.pattern === 'plates') {
      c.strokeStyle = rgba(sp.fin, 0.65); c.lineWidth = Math.max(1, len * 0.011);
      for (let i = 0; i < 7; i++) for (let j = 0; j < 4; j++) {
        c.beginPath();
        c.arc(-len * 0.38 + i * len * 0.125, -hgt * 0.36 + j * hgt * 0.25, len * 0.068, 0.3, 2.85); c.stroke();
      }
      if (sp.pattern === 'plates') {
        c.fillStyle = rgba(sp.fin, 0.8);
        for (let i = 0; i < 8; i++) {
          c.beginPath(); c.arc(-len * 0.4 + i * len * 0.11, -hgt * 0.3, len * 0.018, 0, 6.29); c.fill();
          c.beginPath(); c.arc(-len * 0.4 + i * len * 0.11, 0, len * 0.015, 0, 6.29); c.fill();
        }
      }
    } else if (sp.pattern === 'mottle') {
      // koi/catfish markings: a few soft-edged patches along back and flank
      const patches = [[-0.3, -0.22, 0.13], [-0.08, -0.3, 0.11], [0.14, -0.18, 0.1], [-0.18, 0.08, 0.09],
        [0.04, 0.02, 0.12], [0.28, -0.3, 0.07], [-0.38, 0.02, 0.08], [0.2, 0.16, 0.07]];
      for (const [px, py, pr] of patches) {
        c.fillStyle = rgba(sp.fin, 0.72);
        c.beginPath(); c.ellipse(px * len, py * hgt, pr * len, pr * hgt * 1.15, px * 2, 0, 6.29); c.fill();
        c.beginPath(); c.ellipse((px + 0.05) * len, (py + 0.1) * hgt, pr * len * 0.62, pr * hgt * 0.8, px, 0, 6.29); c.fill();
      }
    } else { // plain: iridescent sheen sweep
      const sh = c.createLinearGradient(-len * 0.4, -hgt * 0.5, len * 0.4, hgt * 0.5);
      sh.addColorStop(0, 'rgba(255,255,255,0)'); sh.addColorStop(0.45, 'rgba(210,240,255,0.28)');
      sh.addColorStop(0.62, 'rgba(255,220,180,0.18)'); sh.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = sh; c.fillRect(-len * 0.5, -hgt * 0.6, len, hgt * 1.2);
    }
    // lateral line + cheek shade + back shading
    c.strokeStyle = 'rgba(30,22,10,0.35)'; c.lineWidth = Math.max(0.8, len * 0.007);
    c.setLineDash([len * 0.03, len * 0.022]); c.beginPath();
    c.moveTo(-len * 0.42, bend * 0.7); c.quadraticCurveTo(0, -hgt * 0.04, len * 0.3, -hgt * 0.02); c.stroke();
    c.setLineDash([]);
    const cheek = c.createRadialGradient(len * 0.3, hgt * 0.05, 2, len * 0.3, hgt * 0.05, len * 0.2);
    cheek.addColorStop(0, 'rgba(255,246,220,0.30)'); cheek.addColorStop(1, 'rgba(255,246,220,0)');
    c.fillStyle = cheek; c.fillRect(len * 0.05, -hgt * 0.6, len * 0.5, hgt * 1.2);
    const back = c.createLinearGradient(0, -hgt * 0.6, 0, -hgt * 0.05);
    back.addColorStop(0, 'rgba(10,16,30,0.42)'); back.addColorStop(1, 'rgba(10,16,30,0)');
    c.fillStyle = back; c.fillRect(-len * 0.55, -hgt * 0.62, len * 1.1, hgt * 0.6);
    c.restore();

    // outline + warm sunset rim along the back
    bodyPath(c, len, hgt, bend);
    c.strokeStyle = 'rgba(22,16,8,0.55)'; c.lineWidth = Math.max(1, len * 0.009); c.stroke();
    c.strokeStyle = 'rgba(255,196,110,0.75)'; c.lineWidth = Math.max(1.2, len * 0.013); c.lineCap = 'round';
    c.beginPath();
    c.moveTo(len * 0.42, -hgt * 0.2);
    c.bezierCurveTo(len * 0.2, -hgt * 0.52, -len * 0.08, -hgt * 0.56, -len * 0.34, -hgt * 0.4 + bend * 0.6);
    c.stroke();

    // pectoral + pelvic fins over the flank
    const flap = Math.sin(wig * 1.4) * 0.25;
    finFan(c, len * 0.17, hgt * 0.14, len * 0.24, 0.85, Math.PI * 0.78 + flap, rgba(sp.fin, 0.9), rgba(sp.fin, 0.35), 5);
    finFan(c, -len * 0.04, hgt * 0.44, len * 0.16, 0.8, Math.PI * 0.62, rgba(sp.fin, 0.8), rgba(sp.fin, 0.3), 4);

    // gill plate: double curve
    c.strokeStyle = 'rgba(24,16,8,0.55)'; c.lineWidth = Math.max(1, len * 0.011);
    c.beginPath(); c.arc(len * 0.2, hgt * 0.02, hgt * 0.4, -1.15, 1.15); c.stroke();
    c.strokeStyle = 'rgba(255,240,210,0.35)'; c.lineWidth = Math.max(0.8, len * 0.007);
    c.beginPath(); c.arc(len * 0.23, hgt * 0.02, hgt * 0.4, -1.05, 1.05); c.stroke();

    // mouth: open wedge on the hero, quiet curve otherwise; koi/catfish barbels
    if (hero) {
      c.fillStyle = '#4a1408'; c.beginPath();
      c.moveTo(len * 0.5, hgt * 0.02); c.lineTo(len * 0.38, -hgt * 0.1); c.lineTo(len * 0.37, hgt * 0.14);
      c.closePath(); c.fill();
      c.strokeStyle = rgba(sp.fin, 0.9); c.lineWidth = Math.max(1.4, len * 0.012);
      c.beginPath(); c.moveTo(len * 0.5, hgt * 0.02); c.lineTo(len * 0.38, -hgt * 0.1); c.stroke();
      c.beginPath(); c.moveTo(len * 0.5, hgt * 0.02); c.lineTo(len * 0.37, hgt * 0.14); c.stroke();
    } else {
      c.strokeStyle = 'rgba(24,16,8,0.65)'; c.lineWidth = Math.max(1, len * 0.01);
      c.beginPath(); c.arc(len * 0.455, hgt * 0.06, len * 0.045, 2.5, 4.5); c.stroke();
    }
    if (/Koi|Catfish/.test(sp.name)) {
      c.strokeStyle = 'rgba(40,28,14,0.8)'; c.lineWidth = Math.max(1, len * 0.008); c.lineCap = 'round';
      for (const s of [-1, 1]) {
        c.beginPath(); c.moveTo(len * 0.47, hgt * 0.1);
        c.quadraticCurveTo(len * 0.56, hgt * (0.16 + 0.05 * s), len * 0.52, hgt * (0.3 + 0.08 * s)); c.stroke();
      }
    }
    // eye: iris, pupil, catchlight
    const er = Math.max(1.7, len * 0.03), ex = len * 0.345, ey = -hgt * 0.15;
    c.fillStyle = '#f8f2dc'; c.beginPath(); c.arc(ex, ey, er, 0, 6.29); c.fill();
    c.fillStyle = mix(sp.fin, '#1a1206', 0.35); c.beginPath(); c.arc(ex + er * 0.12, ey, er * 0.66, 0, 6.29); c.fill();
    c.fillStyle = '#0d0a06'; c.beginPath(); c.arc(ex + er * 0.18, ey, er * 0.4, 0, 6.29); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.95)'; c.beginPath(); c.arc(ex + er * 0.34, ey - er * 0.34, er * 0.24, 0, 6.29); c.fill();
    c.restore();
  }

  // ================= scenery pieces =================
  function pine(c, x, base, h, col, rim) {
    c.fillStyle = col;
    c.fillRect(x - h * 0.028, base - h * 0.16, h * 0.056, h * 0.16);
    for (let i = 0; i < 4; i++) {
      const w = h * (0.46 - i * 0.095), y = base - h * (0.1 + i * 0.22);
      c.beginPath();
      c.moveTo(x - w / 2, y);
      c.quadraticCurveTo(x - w * 0.18, y - h * 0.2, x, y - h * 0.4);
      c.quadraticCurveTo(x + w * 0.18, y - h * 0.2, x + w / 2, y);
      c.quadraticCurveTo(x, y + h * 0.045, x - w / 2, y);
      c.fill();
    }
    if (rim) { // last light catching the treetop
      c.fillStyle = rim; c.beginPath();
      c.moveTo(x - h * 0.05, base - h * 0.86); c.lineTo(x, base - h * 1.0); c.lineTo(x + h * 0.05, base - h * 0.86);
      c.closePath(); c.fill();
    }
  }
  function lantern(c, x, y, t, s) {
    const fl = 0.86 + Math.sin(t * 7 + x * 0.7) * 0.14;
    const g = c.createRadialGradient(x, y, 2, x, y, 74 * s);
    g.addColorStop(0, `rgba(255,196,96,${0.6 * fl})`);
    g.addColorStop(0.4, `rgba(255,160,60,${0.22 * fl})`);
    g.addColorStop(1, 'rgba(255,150,50,0)');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, 74 * s, 0, 6.29); c.fill();
    c.strokeStyle = '#241806'; c.lineWidth = 2 * s;
    c.beginPath(); c.moveTo(x, y - 22 * s); c.lineTo(x, y - 13 * s); c.stroke();
    c.fillStyle = '#2a1c0c';
    c.beginPath(); c.moveTo(x - 10 * s, y - 11 * s); c.lineTo(x, y - 17 * s); c.lineTo(x + 10 * s, y - 11 * s); c.closePath(); c.fill();
    c.fillRect(x - 8 * s, y + 10 * s, 16 * s, 4 * s);
    const glass = c.createLinearGradient(x, y - 11 * s, x, y + 11 * s);
    glass.addColorStop(0, '#ffe9b0'); glass.addColorStop(0.55, `rgba(255,196,96,${fl})`); glass.addColorStop(1, '#e8862a');
    c.fillStyle = glass; rr(c, x - 7 * s, y - 11 * s, 14 * s, 21 * s, 4 * s); c.fill();
    c.strokeStyle = 'rgba(42,28,12,0.85)'; c.lineWidth = 1.4 * s;
    c.beginPath(); c.moveTo(x - 7 * s, y - 4 * s); c.lineTo(x + 7 * s, y - 4 * s);
    c.moveTo(x - 7 * s, y + 4 * s); c.lineTo(x + 7 * s, y + 4 * s); c.stroke();
    c.fillStyle = '#fff8e2'; c.beginPath(); c.arc(x, y, 3.4 * s, 0, 6.29); c.fill();
  }
  function mistBand(c, y, hgt, alpha, t, phase) {
    const off = Math.sin(t * 0.1 + phase) * 70;
    const g = c.createLinearGradient(0, y - hgt, 0, y + hgt);
    g.addColorStop(0, 'rgba(238,226,240,0)');
    g.addColorStop(0.5, `rgba(238,226,240,${alpha})`);
    g.addColorStop(1, 'rgba(238,226,240,0)');
    c.fillStyle = g; c.fillRect(-90 + off, y - hgt, W + 180, hgt * 2);
  }
  function ridge(c, base, amp, colTop, colBot, seed, facets) {
    const r = rng(seed), pts = [];
    let x = -40;
    while (x < W + 40) {
      const w = 110 + r() * 170;
      pts.push([x, base - amp * r() * 0.28]);
      pts.push([x + w / 2, base - amp * (0.5 + r() * 0.72)]);
      x += w;
    }
    pts.push([W + 40, base - amp * 0.2]);
    const g = c.createLinearGradient(0, base - amp * 1.25, 0, base);
    g.addColorStop(0, colTop); g.addColorStop(1, colBot);
    c.fillStyle = g; c.beginPath(); c.moveTo(-40, base);
    for (const [px, py] of pts) c.lineTo(px, py);
    c.lineTo(W + 40, base); c.closePath(); c.fill();
    if (facets) { // sunlit / shadowed slope facets on every peak
      for (let i = 1; i < pts.length - 1; i += 2) {
        const [px, py] = pts[i], [lx, ly] = pts[i - 1], [rx, ry] = pts[i + 1];
        c.fillStyle = 'rgba(255,170,100,0.13)';
        c.beginPath(); c.moveTo(px, py); c.lineTo(rx, ry); c.lineTo(px + (rx - px) * 0.25, base); c.lineTo(px, base); c.closePath(); c.fill();
        c.fillStyle = 'rgba(6,10,26,0.20)';
        c.beginPath(); c.moveTo(px, py); c.lineTo(lx, ly); c.lineTo(px - (px - lx) * 0.25, base); c.lineTo(px, base); c.closePath(); c.fill();
        // snow / lit cap, tallest peaks only
        if (py < base - amp * 0.92) {
          c.fillStyle = 'rgba(255,236,205,0.55)';
          c.beginPath();
          c.moveTo(px - 14, py + 16); c.lineTo(px, py); c.lineTo(px + 14, py + 16);
          c.lineTo(px + 5, py + 9); c.lineTo(px, py + 14); c.lineTo(px - 6, py + 8);
          c.closePath(); c.fill();
        }
      }
    }
    return pts;
  }
  function splash(c, x, y, s, alpha, t) {
    // crown splash + droplet arcs + expanding rings + foam
    c.strokeStyle = `rgba(222,246,255,${alpha * 0.85})`; c.lineWidth = 2.2;
    for (let i = 0; i < 3; i++) {
      const r = (18 + i * 19 + Math.sin(t * 5 + i * 1.7) * 4) * s;
      c.beginPath(); c.ellipse(x, y, r, r * 0.24, 0, 0, 6.29); c.stroke();
    }
    c.fillStyle = `rgba(240,252,255,${alpha})`;
    for (let i = 0; i < 26; i++) {
      const side = i % 2 ? 1 : -1, u = ((i * 37) % 100) / 100;
      const dx = side * (8 + u * 74) * s;
      const dy = -(Math.sin(u * Math.PI) * 58 + 8) * s * (0.75 + 0.25 * Math.sin(t * 8 + i * 2.3));
      c.beginPath(); c.arc(x + dx, y + dy, (1.6 + (i % 4) * 0.7) * s, 0, 6.29); c.fill();
    }
    // rising crown sheet at the entry point
    c.strokeStyle = `rgba(235,250,255,${alpha * 0.9})`; c.lineWidth = 3 * s; c.lineCap = 'round';
    for (let i = -3; i <= 3; i++) {
      const hh = (30 - Math.abs(i) * 5 + Math.sin(t * 9 + i) * 4) * s;
      c.beginPath(); c.moveTo(x + i * 7 * s, y);
      c.quadraticCurveTo(x + i * 11 * s, y - hh * 0.7, x + i * 15 * s, y - hh); c.stroke();
    }
    c.fillStyle = `rgba(255,255,255,${alpha * 0.75})`;
    for (let i = 0; i < 12; i++) {
      c.beginPath();
      c.ellipse(x + ((i * 29) % 90 - 45) * s, y + ((i * 13) % 7) * s, (4 + (i % 3) * 2.4) * s, 2 * s, 0, 0, 6.29);
      c.fill();
    }
  }
  function banner(c, msg, sub, cx, y, fill, edge, ink) {
    c.font = 'bold 33px Georgia, serif';
    const mw = c.measureText(msg).width;
    c.font = 'italic 14px Georgia, serif';
    const sw = sub ? c.measureText(sub).width : 0;
    const pw = Math.max(mw, sw) + 52, ph = sub ? 58 : 48, px = cx - pw / 2;
    c.save();
    c.shadowColor = edge; c.shadowBlur = 22;
    const g = c.createLinearGradient(0, y, 0, y + ph);
    g.addColorStop(0, fill[0]); g.addColorStop(1, fill[1]);
    c.fillStyle = g; rr(c, px, y, pw, ph, 12); c.fill();
    c.shadowBlur = 0;
    c.strokeStyle = edge; c.lineWidth = 2.2; rr(c, px, y, pw, ph, 12); c.stroke();
    c.textAlign = 'center';
    c.font = 'bold 33px Georgia, serif'; c.fillStyle = ink;
    c.fillText(msg, cx, y + (sub ? 33 : 35));
    if (sub) { c.font = 'italic 14px Georgia, serif'; c.globalAlpha = 0.92; c.fillText(sub, cx, y + 51); }
    c.restore(); c.textAlign = 'left';
  }

  // ================= main draw =================
  function draw(c, G, t, dt) {
    const sky = skyAt(G.clock), wth = DATA.weather[G.weather];
    const sunX = 638, sunY = 96 + sky.sunY * 348;

    // ---------- SKY ----------
    let g = c.createLinearGradient(0, 0, 0, SURF);
    g.addColorStop(0, sky.top); g.addColorStop(0.34, sky.upper);
    g.addColorStop(0.62, sky.mid); g.addColorStop(0.86, sky.hor); g.addColorStop(1, '#ffb060');
    c.fillStyle = g; c.fillRect(0, 0, W, SURF + 2);
    // warm afterglow pooling at the horizon centre
    g = c.createRadialGradient(sunX, 452, 10, sunX, 452, 560);
    g.addColorStop(0, 'rgba(255,166,80,0.55)'); g.addColorStop(0.5, 'rgba(255,120,70,0.18)'); g.addColorStop(1, 'rgba(255,110,60,0)');
    c.fillStyle = g; c.fillRect(0, 60, W, SURF - 60);
    if (sky.dark > 0.1) for (const s of stars) {
      c.globalAlpha = Math.min(1, sky.dark * 1.5) * (0.35 + 0.65 * Math.abs(Math.sin(t * 1.4 + s.p)));
      c.fillStyle = '#fff8e0'; c.beginPath(); c.arc(s.x, s.y, s.r, 0, 6.29); c.fill();
    }
    c.globalAlpha = 1;
    // moon with halo + craters, upper right of the sky gap
    if (sky.dark > 0.16) {
      const mx = 896, my = 158;
      g = c.createRadialGradient(mx, my, 8, mx, my, 92);
      g.addColorStop(0, `rgba(240,238,220,${0.4 * sky.dark})`); g.addColorStop(1, 'rgba(240,238,220,0)');
      c.fillStyle = g; c.beginPath(); c.arc(mx, my, 92, 0, 6.29); c.fill();
      c.globalAlpha = Math.min(1, sky.dark * 2.2);
      const mg = c.createRadialGradient(mx - 8, my - 8, 4, mx, my, 27);
      mg.addColorStop(0, '#fffdf0'); mg.addColorStop(1, '#d8d2b8');
      c.fillStyle = mg; c.beginPath(); c.arc(mx, my, 25, 0, 6.29); c.fill();
      c.fillStyle = 'rgba(170,164,140,0.55)';
      for (const [ox, oy, r] of [[-8, 4, 5], [7, -9, 4], [10, 9, 3.4], [-3, -13, 3]]) {
        c.beginPath(); c.arc(mx + ox, my + oy, r, 0, 6.29); c.fill();
      }
      c.globalAlpha = 1;
    }
    // sun: halo, gradient disc, thin cloud bands crossing it
    g = c.createRadialGradient(sunX, sunY, 8, sunX, sunY, 320);
    g.addColorStop(0, 'rgba(255,206,120,0.9)'); g.addColorStop(0.22, 'rgba(255,146,64,0.38)'); g.addColorStop(1, 'rgba(255,120,50,0)');
    c.fillStyle = g; c.fillRect(sunX - 320, sunY - 320, 640, 640);
    const sg = c.createRadialGradient(sunX - 10, sunY - 12, 4, sunX, sunY, 40);
    sg.addColorStop(0, '#fff6d8'); sg.addColorStop(0.65, '#ffd977'); sg.addColorStop(1, '#ff9a4a');
    c.fillStyle = sg; c.beginPath(); c.arc(sunX, sunY, 38, 0, 6.29); c.fill();

    // clouds: dark violet bodies, warm underlit bellies, three depths
    for (const cl of clouds) {
      const cx = ((cl.x + t * cl.v) % (W + 380)) - 190, cy = cl.y;
      for (const pass of [0, 1]) {
        for (const p of cl.puffs) {
          const px = cx + p.ox * cl.s, py = cy + p.oy * cl.s + (pass ? p.r * cl.s * 0.34 : 0);
          const cg = c.createRadialGradient(px, py - p.r * cl.s * 0.3, 2, px, py, p.r * cl.s * 1.5);
          if (pass === 0) {
            cg.addColorStop(0, `rgba(74,58,104,${0.62 - sky.dark * 0.15})`);
            cg.addColorStop(1, 'rgba(52,40,84,0)');
          } else {
            cg.addColorStop(0, 'rgba(255,150,84,0.34)'); cg.addColorStop(1, 'rgba(255,130,70,0)');
          }
          c.fillStyle = cg;
          c.beginPath(); c.ellipse(px, py, p.r * cl.s * 1.55, p.r * cl.s * 0.55, 0, 0, 6.29); c.fill();
        }
      }
    }
    // birds heading home
    c.strokeStyle = 'rgba(18,18,38,0.85)'; c.lineWidth = 2.2; c.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      const bx = ((i * 211 + t * 24) % (W + 140)) - 70;
      const by = 118 + (i % 3) * 36 + Math.sin(t * 2 + i) * 6, f = Math.sin(t * 9 + i * 2) * 5;
      c.beginPath();
      c.moveTo(bx - 12, by + f); c.quadraticCurveTo(bx - 4, by - 5, bx, by);
      c.quadraticCurveTo(bx + 4, by - 5, bx + 12, by + f); c.stroke();
    }

    // ---------- RIDGES + TREELINE (3 layers, mist between) ----------
    ridge(c, 452, 205, mix('#5a4a86', '#1c2450', sky.dark), mix('#33295e', '#101736', sky.dark), 11, true);
    mistBand(c, 402, 20, 0.1 + wth.fog * 0.14, t, 0.5);
    ridge(c, 460, 132, mix('#37477a', '#131f42', sky.dark), mix('#1e2c52', '#0b152e', sky.dark), 23, false);
    mistBand(c, 432, 17, 0.12 + wth.fog * 0.16, t, 2.4);
    for (const p of pinesFar) pine(c, p.x, 462, p.h, mix('#263d5c', '#0d1a30', sky.dark));
    // canopy humps behind the near pines
    c.fillStyle = mix('#1a3049', '#081426', sky.dark);
    for (const cn of canopy) { c.beginPath(); c.arc(cn.x, 474 - cn.y, cn.r, Math.PI, 0); c.fill(); }
    for (const p of pinesMid) pine(c, p.x, 470, p.h, mix('#17304a', '#071222', sky.dark));
    mistBand(c, 458, 13, 0.1 + wth.fog * 0.15, t, 4.1);
    for (const p of pinesNear) pine(c, p.x, 480, p.h, mix('#0e2438', '#040d18', sky.dark), 'rgba(255,170,100,0.35)');

    // ---------- SURFACE WATER BAND ----------
    g = c.createLinearGradient(0, 438, 0, SURF + 6);
    g.addColorStop(0, mix('#8a4a6e', '#232a56', sky.dark));
    g.addColorStop(0.42, '#d8733c'); g.addColorStop(0.78, '#7a4a5e'); g.addColorStop(1, '#2a5878');
    c.fillStyle = g; c.fillRect(0, 440, W, SURF - 438);
    // sun reflection column: broken shimmer dashes widening toward viewer
    for (let i = 0; i < 30; i++) {
      const y = 443 + i * 1.25, wob = Math.sin(t * 3.2 + i * 1.7) * (4 + i * 0.8), w = 24 + i * 6;
      c.fillStyle = `rgba(255,${196 - i * 3},92,${0.55 - i * 0.016})`;
      c.fillRect(sunX - w / 2 + wob, y, w * (0.55 + 0.45 * Math.abs(Math.sin(i * 2.7 + t * 2))), 2.1);
    }
    c.lineWidth = 1.7; c.lineCap = 'round';
    for (const r of ripples) {
      c.strokeStyle = `rgba(255,222,172,${0.14 + 0.15 * Math.abs(Math.sin(t * 2 + r.p))})`;
      const rx = r.x + Math.sin(t + r.p) * 7;
      c.beginPath(); c.moveTo(rx, r.y); c.lineTo(rx + r.w, r.y); c.stroke();
    }

    // ---------- UNDERWATER CROSS-SECTION ----------
    g = c.createLinearGradient(0, SURF, 0, H);
    g.addColorStop(0, '#23707e'); g.addColorStop(0.3, '#154a63');
    g.addColorStop(0.68, '#0b2f47'); g.addColorStop(1, '#051a2c');
    c.fillStyle = g; c.fillRect(0, SURF, W, H - SURF);
    c.save(); c.beginPath(); c.rect(0, SURF, W, H - SURF); c.clip();
    // god-rays slanting from the sun side
    for (let i = 0; i < 8; i++) {
      const rx = 130 + i * 155 + Math.sin(t * 0.35 + i * 1.3) * 24;
      const rg = c.createLinearGradient(rx, SURF, rx + 110, H);
      rg.addColorStop(0, `rgba(255,208,132,${0.2 - sky.dark * 0.1})`);
      rg.addColorStop(1, 'rgba(255,208,132,0)');
      c.fillStyle = rg; c.beginPath();
      c.moveTo(rx, SURF); c.lineTo(rx + 52, SURF); c.lineTo(rx + 185, H); c.lineTo(rx + 62, H);
      c.closePath(); c.fill();
    }
    // distant silhouette fish (depth layer)
    for (let i = 0; i < 13; i++) {
      const fx = ((i * 149 + t * (9 + i % 4 * 3) * (i % 2 ? 1 : -1)) % (W + 220) + W + 220) % (W + 220) - 110;
      fish(c, fx, SURF + 58 + (i % 5) * 48, 54 + (i % 4) * 17, i % 2 ? 1 : -1,
        { name: '', color: '#0e3349', fin: '#0a283c', pattern: 'plain', shape: i % 3 }, 0.72, t * 5 + i);
    }
    // side rock formations framing the cross-section
    for (const [rx, flip] of [[-30, 1], [W + 30, -1]]) {
      const rg2 = c.createLinearGradient(rx, SURF, rx + flip * 190, H);
      rg2.addColorStop(0, '#274b5c'); rg2.addColorStop(1, '#0d2436');
      c.fillStyle = rg2; c.beginPath();
      c.moveTo(rx, SURF + 30);
      c.lineTo(rx + flip * 96, SURF + 96); c.lineTo(rx + flip * 62, SURF + 168);
      c.lineTo(rx + flip * 128, SURF + 246); c.lineTo(rx + flip * 150, H); c.lineTo(rx, H);
      c.closePath(); c.fill();
      c.fillStyle = 'rgba(150,205,190,0.16)';
      c.beginPath(); c.ellipse(rx + flip * 58, SURF + 120, 40, 13, flip * 0.5, 0, 6.29); c.fill();
    }
    // lake bed with caustic light play
    const bed = c.createLinearGradient(0, 716, 0, H);
    bed.addColorStop(0, '#4a4230'); bed.addColorStop(1, '#211d14');
    c.fillStyle = bed; c.beginPath(); c.moveTo(0, H);
    for (let x = 0; x <= W; x += 56) c.lineTo(x, 748 + Math.sin(x * 0.011 + 2) * 15);
    c.lineTo(W, H); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(255,214,150,0.20)'; c.lineWidth = 2;
    for (let i = 0; i < 26; i++) {
      const cxp = (i * 113 + Math.sin(t * 1.6 + i) * 12) % W, cyp = 752 + (i * 29) % 36;
      c.beginPath(); c.ellipse(cxp, cyp, 17 + (i % 4) * 6, 3.4, 0, 0, 6.29); c.stroke();
    }
    for (const r of rocks) {
      const rg3 = c.createLinearGradient(r.x, r.y - r.r, r.x, r.y + r.r);
      rg3.addColorStop(0, r.s > 0.5 ? '#4d5766' : '#39424e'); rg3.addColorStop(1, '#1e242e');
      c.fillStyle = rg3;
      c.beginPath(); c.ellipse(r.x, r.y, r.r, r.r * 0.62, r.s, 0, 6.29); c.fill();
      c.fillStyle = 'rgba(170,214,198,0.26)';
      c.beginPath(); c.ellipse(r.x - r.r * 0.26, r.y - r.r * 0.32, r.r * 0.5, r.r * 0.2, r.s, 0, 6.29); c.fill();
    }
    // story props on the bed: sunken boat, chest, anchor
    c.save(); c.translate(1030, 740); c.rotate(0.15);
    c.fillStyle = '#42301a'; c.beginPath();
    c.moveTo(-74, 0); c.lineTo(74, 0); c.lineTo(50, 27); c.lineTo(-50, 27); c.closePath(); c.fill();
    c.fillStyle = '#5d4426'; c.fillRect(-74, -7, 148, 9);
    c.strokeStyle = 'rgba(20,14,6,0.7)'; c.lineWidth = 2;
    for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-64 + i * 7, 6 + i * 7); c.lineTo(64 - i * 7, 6 + i * 7); c.stroke(); }
    c.restore();
    c.fillStyle = '#63400f'; rr(c, 262, 740, 54, 36, 5); c.fill();
    c.fillStyle = '#7a5226'; rr(c, 262, 740, 54, 13, 5); c.fill();
    c.fillStyle = '#e0a83e'; c.fillRect(283, 740, 12, 36); c.fillRect(262, 754, 54, 5);
    c.fillStyle = '#ffd977'; c.beginPath(); c.arc(289, 759, 4.5, 0, 6.29); c.fill();
    c.strokeStyle = '#232a30'; c.lineWidth = 6.5; c.lineCap = 'round'; c.beginPath();
    c.moveTo(706, 702); c.lineTo(706, 756);
    c.moveTo(676, 736); c.quadraticCurveTo(706, 768, 736, 736);
    c.moveTo(688, 714); c.lineTo(724, 714); c.stroke();
    c.beginPath(); c.arc(706, 696, 8, 0, 6.29); c.stroke();
    // back weeds
    for (const wd of weedsBack) {
      const sway = Math.sin(t * 1.25 + wd.p) * 13;
      c.strokeStyle = wd.hue > 0.6 ? 'rgba(58,148,102,0.75)' : 'rgba(32,102,78,0.8)';
      c.lineWidth = wd.w; c.lineCap = 'round'; c.beginPath();
      c.moveTo(wd.x, H - 14);
      c.quadraticCurveTo(wd.x + sway * 0.4, H - 14 - wd.h * 0.55, wd.x + sway, H - 14 - wd.h);
      c.stroke();
    }
    // plankton motes in the light
    c.fillStyle = 'rgba(220,245,235,0.5)';
    for (const p of plankton) {
      c.globalAlpha = 0.16 + 0.3 * Math.abs(Math.sin(t * 1.1 + p.p));
      c.beginPath();
      c.arc(p.x + Math.sin(t * 0.5 + p.p) * 9, p.y + Math.cos(t * 0.4 + p.p) * 6, p.r, 0, 6.29); c.fill();
    }
    c.globalAlpha = 1;
    // roaming school — real species, real colours
    for (const f of school) {
      f.x += f.dir * f.v * dt;
      if (f.x > W + 100) f.x = -100; if (f.x < -100) f.x = W + 100;
      const fy = f.y + Math.sin(t * 1.6 + f.p) * 7;
      if (f.sil) fish(c, f.x, fy, f.len, f.dir, { name: '', color: '#123c52', fin: '#0e2f42', pattern: 'plain', shape: f.sp.shape }, 0.82, t * 6 + f.p);
      else fish(c, f.x, fy, f.len, f.dir, f.sp, 0.96, t * 6 + f.p);
    }
    // showcase species holding station in the visible water
    for (const f of showcase) {
      const fx = f.x + Math.sin(t * 0.45 + f.p) * 16;
      const fy = f.y + Math.sin(t * 1.3 + f.p * 2) * 6;
      fish(c, fx, fy, f.len, f.dir, f.sp, 1, t * 5.2 + f.p);
    }
    // front weeds
    for (const wd of weedsFront) {
      const sway = Math.sin(t * 1.45 + wd.p) * 11;
      c.strokeStyle = wd.hue > 0.55 ? 'rgba(76,172,112,0.92)' : 'rgba(40,126,88,0.95)';
      c.lineWidth = wd.w; c.lineCap = 'round'; c.beginPath();
      c.moveTo(wd.x, H - 8);
      c.quadraticCurveTo(wd.x + sway * 0.4, H - 8 - wd.h * 0.55, wd.x + sway, H - 8 - wd.h);
      c.stroke();
      if (wd.hue > 0.82) { // seed head
        c.fillStyle = 'rgba(150,210,160,0.9)';
        c.beginPath(); c.ellipse(wd.x + sway, H - 12 - wd.h, 4, 9, sway * 0.02, 0, 6.29); c.fill();
      }
    }
    // bubbles
    c.lineWidth = 1.2;
    for (const b of bubbles) {
      b.y -= b.v * dt; if (b.y < SURF + 8) { b.y = H - 30; b.x = Math.random() * W; }
      const bx = b.x + Math.sin(t * 3 + b.y * 0.05) * 3;
      c.strokeStyle = 'rgba(200,240,255,0.6)';
      c.beginPath(); c.arc(bx, b.y, b.r, 0, 6.29); c.stroke();
      c.fillStyle = 'rgba(255,255,255,0.55)';
      c.beginPath(); c.arc(bx - b.r * 0.32, b.y - b.r * 0.32, b.r * 0.28, 0, 6.29); c.fill();
    }
    c.restore();
    // surface line: bright wavy edge of the cross-section + foam flecks
    c.strokeStyle = 'rgba(255,228,175,0.95)'; c.lineWidth = 2.6; c.beginPath();
    for (let x = 0; x <= W; x += 14) {
      const y = SURF + Math.sin(x * 0.03 + t * 2.6) * 2.4;
      x === 0 ? c.moveTo(x, y) : c.lineTo(x, y);
    }
    c.stroke();
    c.strokeStyle = 'rgba(140,222,238,0.42)'; c.lineWidth = 5.5; c.beginPath();
    for (let x = 0; x <= W; x += 14) {
      const y = SURF + 6 + Math.sin(x * 0.026 + t * 2.1) * 2.6;
      x === 0 ? c.moveTo(x, y) : c.lineTo(x, y);
    }
    c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.65)';
    for (let i = 0; i < 22; i++) {
      const fx = (i * 61 + t * 14) % W;
      c.beginPath(); c.ellipse(fx, SURF - 3 + Math.sin(i * 3.1 + t * 2) * 2, 5 + (i % 3) * 2.5, 1.6, 0, 0, 6.29); c.fill();
    }

    // ---------- ROWBOAT (right of hero) ----------
    const bx = 842, by = 460 + Math.sin(t * 1.5) * 3;
    c.fillStyle = 'rgba(8,18,34,0.5)';
    c.beginPath(); c.ellipse(bx, by + 28, 98, 10, 0, 0, 6.29); c.fill();
    for (let i = 0; i < 8; i++) { // hull reflection shimmer
      c.fillStyle = `rgba(255,176,96,${0.3 - i * 0.033})`;
      c.fillRect(bx - 60 + Math.sin(t * 3.4 + i * 1.9) * 7, by + 30 + i * 3.4, 120 - i * 9, 2);
    }
    const hull = c.createLinearGradient(0, by - 16, 0, by + 26);
    hull.addColorStop(0, '#8a5c2c'); hull.addColorStop(0.55, '#6a4420'); hull.addColorStop(1, '#452a10');
    c.fillStyle = hull; c.beginPath();
    c.moveTo(bx - 94, by - 13);
    c.quadraticCurveTo(bx - 88, by + 16, bx - 58, by + 24);
    c.lineTo(bx + 58, by + 24);
    c.quadraticCurveTo(bx + 88, by + 16, bx + 94, by - 13);
    c.closePath(); c.fill();
    c.strokeStyle = 'rgba(38,22,7,0.75)'; c.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.moveTo(bx - 86 + i * 7, by - 3 + i * 8);
      c.quadraticCurveTo(bx, by + 3 + i * 8, bx + 86 - i * 7, by - 3 + i * 8); c.stroke();
    }
    c.fillStyle = '#a06a34'; c.fillRect(bx - 98, by - 20, 196, 10); // gunwale rim
    c.fillStyle = '#c98f4a'; c.fillRect(bx - 98, by - 20, 196, 3);
    c.fillStyle = '#54360f'; c.fillRect(bx - 36, by - 28, 72, 9); // bench
    c.fillStyle = '#6a4a22'; c.fillRect(bx + 40, by - 34, 30, 16); // tackle crate
    c.strokeStyle = '#3a2812'; c.lineWidth = 2; c.strokeRect(bx + 40, by - 34, 30, 16);
    c.strokeStyle = '#7a5226'; c.lineWidth = 5; c.lineCap = 'round'; // oar
    c.beginPath(); c.moveTo(bx + 26, by - 26); c.lineTo(bx + 102, by + 6); c.stroke();
    c.fillStyle = '#8a5c2c';
    c.beginPath(); c.ellipse(bx + 110, by + 10, 16, 6, 0.5, 0, 6.29); c.fill();
    // stern lantern on a curved post
    c.strokeStyle = '#33240f'; c.lineWidth = 4;
    c.beginPath(); c.moveTo(bx - 82, by - 16);
    c.quadraticCurveTo(bx - 86, by - 52, bx - 72, by - 62); c.stroke();
    lantern(c, bx - 70, by - 52, t, 0.95);

    // ---------- DOCK + ANGLER (left) ----------
    const dockY = 452;
    c.fillStyle = 'rgba(8,18,34,0.5)';
    c.beginPath(); c.ellipse(172, dockY + 32, 196, 12, 0, 0, 6.29); c.fill();
    for (const px of [34, 128, 222, 310]) {
      const pg = c.createLinearGradient(px, dockY, px + 15, dockY);
      pg.addColorStop(0, '#4a3418'); pg.addColorStop(0.5, '#33240f'); pg.addColorStop(1, '#201606');
      c.fillStyle = pg; c.fillRect(px, dockY, 15, 92);
      c.fillStyle = 'rgba(150,224,238,0.3)'; c.fillRect(px, SURF - 5, 15, 5);
      for (let i = 0; i < 4; i++) { // post reflection
        c.fillStyle = `rgba(255,190,110,${0.2 - i * 0.045})`;
        c.fillRect(px - 3 + Math.sin(t * 3 + i * 2 + px) * 3, SURF + 4 + i * 5, 21, 2);
      }
    }
    // planks with grain, gaps, nails, lit top edge
    for (let i = 0; i < 9; i++) {
      const px = 6 + i * 38;
      const pg = c.createLinearGradient(0, dockY - 12, 0, dockY + 4);
      pg.addColorStop(0, i % 2 ? '#96683a' : '#a67440');
      pg.addColorStop(1, i % 2 ? '#6e4a24' : '#7a5228');
      c.fillStyle = pg; c.fillRect(px, dockY - 12, 36, 15);
      c.fillStyle = 'rgba(255,206,140,0.5)'; c.fillRect(px, dockY - 12, 36, 2.4);
      c.strokeStyle = 'rgba(46,29,10,0.55)'; c.lineWidth = 1.1;
      c.beginPath();
      c.moveTo(px + 4, dockY - 6 + (i % 3)); c.quadraticCurveTo(px + 18, dockY - 8 + (i % 4), px + 32, dockY - 5);
      c.moveTo(px + 5, dockY - 1); c.quadraticCurveTo(px + 18, dockY - 3, px + 31, dockY);
      c.stroke();
      c.fillStyle = '#2c1e0c';
      c.beginPath(); c.arc(px + 6, dockY - 8, 1.7, 0, 6.29); c.arc(px + 30, dockY - 8, 1.7, 0, 6.29); c.fill();
    }
    c.fillStyle = '#4a3012'; c.fillRect(4, dockY + 3, 344, 7); // front beam
    // crates, bucket of fish, rope coil, landing net
    c.fillStyle = '#77552c'; c.fillRect(48, dockY - 46, 40, 34);
    c.strokeStyle = '#3a2812'; c.lineWidth = 2.2; c.strokeRect(48, dockY - 46, 40, 34);
    c.beginPath();
    c.moveTo(48, dockY - 46); c.lineTo(88, dockY - 12);
    c.moveTo(88, dockY - 46); c.lineTo(48, dockY - 12); c.stroke();
    c.fillStyle = '#8a6534'; c.fillRect(56, dockY - 66, 30, 20); c.strokeRect(56, dockY - 66, 30, 20);
    const bucket = c.createLinearGradient(98, 0, 132, 0);
    bucket.addColorStop(0, '#5d8091'); bucket.addColorStop(0.5, '#87a9b8'); bucket.addColorStop(1, '#47636f');
    c.fillStyle = bucket; c.beginPath();
    c.moveTo(100, dockY - 38); c.lineTo(130, dockY - 38); c.lineTo(126, dockY - 12); c.lineTo(104, dockY - 12);
    c.closePath(); c.fill();
    c.fillStyle = '#b8d4de'; c.beginPath(); c.ellipse(115, dockY - 38, 15, 4, 0, 0, 6.29); c.fill();
    fish(c, 115, dockY - 44, 34, 1, DATA.species[2], 1, t * 8); // perch tail-up in the bucket
    c.strokeStyle = '#cdb287'; c.lineWidth = 3.2;
    for (let i = 0; i < 3; i++) {
      c.beginPath(); c.ellipse(288, dockY - 15 - i * 4.5, 21 - i * 4, 6.5, 0, 0, 6.29); c.stroke();
    }
    c.strokeStyle = '#5a3d1a'; c.lineWidth = 3.4; c.lineCap = 'round'; // landing net leaning on a post
    c.beginPath(); c.moveTo(318, dockY - 10); c.lineTo(298, dockY - 74); c.stroke();
    c.strokeStyle = 'rgba(220,230,220,0.75)'; c.lineWidth = 2;
    c.beginPath(); c.ellipse(292, dockY - 88, 17, 23, 0.32, 0, 6.29); c.stroke();
    c.strokeStyle = 'rgba(220,230,220,0.4)'; c.lineWidth = 1;
    for (let i = -2; i <= 2; i++) {
      c.beginPath(); c.moveTo(292 + i * 7 - 6, dockY - 108); c.lineTo(292 + i * 7 + 6, dockY - 68); c.stroke();
    }
    // lantern posts with hanging arms + string of bulbs between them
    for (const [px, ph] of [[24, 132], [324, 116]]) {
      c.fillStyle = '#2e2010'; c.fillRect(px, dockY - ph, 8, ph);
      c.fillStyle = 'rgba(255,190,110,0.35)'; c.fillRect(px + 6, dockY - ph, 2, ph);
      c.strokeStyle = '#2e2010'; c.lineWidth = 4.5;
      c.beginPath(); c.moveTo(px + 4, dockY - ph);
      c.quadraticCurveTo(px + 22, dockY - ph - 4, px + 30, dockY - ph + 12); c.stroke();
    }
    lantern(c, 56, dockY - 112, t, 1.2);
    lantern(c, 354, dockY - 96, t + 2, 1.08);
    c.strokeStyle = 'rgba(28,19,9,0.85)'; c.lineWidth = 1.7; c.beginPath();
    c.moveTo(28, dockY - 130); c.quadraticCurveTo(178, dockY - 82, 328, dockY - 114); c.stroke();
    for (let i = 1; i < 9; i++) {
      const u = i / 9;
      const lx = lerp(28, 328, u), ly = lerp(dockY - 130, dockY - 114, u) + Math.sin(u * Math.PI) * 34;
      const gg = c.createRadialGradient(lx, ly + 7, 1, lx, ly + 7, 21);
      gg.addColorStop(0, 'rgba(255,204,116,0.85)'); gg.addColorStop(1, 'rgba(255,170,70,0)');
      c.fillStyle = gg; c.beginPath(); c.arc(lx, ly + 7, 21, 0, 6.29); c.fill();
      c.fillStyle = '#ffe4a8'; c.beginPath(); c.arc(lx, ly + 7, 3.6, 0, 6.29); c.fill();
      c.strokeStyle = 'rgba(28,19,9,0.9)'; c.lineWidth = 1.4;
      c.beginPath(); c.moveTo(lx, ly); c.lineTo(lx, ly + 4); c.stroke();
    }
    // lantern reflections on the surface
    for (const lx of [56, 354, bx - 70]) for (let i = 0; i < 8; i++) {
      c.fillStyle = `rgba(255,182,92,${0.42 - i * 0.05})`;
      c.fillRect(lx - 9 + Math.sin(t * 4 + i * 2 + lx) * 5, 450 + i * 3.6, 18 - i * 1.2, 2.1);
    }

    // angler: jacket, scarf, hat, beard — leaning into the fight
    const ax = 198, ay = dockY - 12;
    const lean = G.phase === 'fighting' ? Math.sin(t * 3) * 3 - 5 : 0;
    c.save(); c.translate(ax, ay); c.rotate(lean * 0.0045);
    c.fillStyle = 'rgba(6,10,20,0.45)';
    c.beginPath(); c.ellipse(2, 2, 34, 6, 0, 0, 6.29); c.fill();
    // waders + boots
    const legG = c.createLinearGradient(-16, 0, 18, 0);
    legG.addColorStop(0, '#39415a'); legG.addColorStop(0.5, '#2a3049'); legG.addColorStop(1, '#1b2033');
    c.fillStyle = legG;
    c.beginPath(); c.moveTo(-15, -56); c.lineTo(-3, -56); c.lineTo(-4, -8); c.lineTo(-15, -8); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(3, -56); c.lineTo(15, -56); c.lineTo(17, -8); c.lineTo(5, -8); c.closePath(); c.fill();
    c.fillStyle = '#171008';
    rr(c, -18, -10, 19, 10, 3); c.fill(); rr(c, 3, -10, 20, 10, 3); c.fill();
    // jacket with shading, folds, pocket, belt
    const coat = c.createLinearGradient(-24, -122, 26, -44);
    coat.addColorStop(0, '#c2483a'); coat.addColorStop(0.55, '#9c3327'); coat.addColorStop(1, '#66201a');
    c.fillStyle = coat; c.beginPath();
    c.moveTo(-20, -44);
    c.bezierCurveTo(-26, -84, -24, -110, -13, -120);
    c.lineTo(15, -120);
    c.bezierCurveTo(26, -108, 24, -76, 21, -44);
    c.quadraticCurveTo(0, -38, -20, -44); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(60,14,10,0.55)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(2, -118); c.lineTo(3, -46); c.stroke(); // zip
    c.beginPath(); c.moveTo(-14, -96); c.quadraticCurveTo(-8, -76, -12, -58); c.stroke();
    c.beginPath(); c.moveTo(15, -98); c.quadraticCurveTo(19, -78, 15, -60); c.stroke();
    c.fillStyle = 'rgba(70,18,12,0.8)'; rr(c, -17, -66, 13, 11, 2); c.fill(); // pocket
    c.fillStyle = '#e8c98a'; c.fillRect(-20, -52, 41, 6.5); // belt
    c.fillStyle = '#8a6a2a'; c.fillRect(-3, -52, 9, 6.5);
    c.strokeStyle = 'rgba(255,196,110,0.65)'; c.lineWidth = 2.6; c.lineCap = 'round'; // sunset rim
    c.beginPath(); c.moveTo(16, -118); c.bezierCurveTo(25, -104, 23, -74, 20, -48); c.stroke();
    // arms reaching to the rod, sleeved with cuffs
    c.strokeStyle = '#a83a2c'; c.lineWidth = 12.5;
    c.beginPath(); c.moveTo(13, -108); c.quadraticCurveTo(38, -99, 53, -86); c.stroke();
    c.strokeStyle = '#8c2e22';
    c.beginPath(); c.moveTo(9, -101); c.quadraticCurveTo(29, -84, 42, -73); c.stroke();
    c.strokeStyle = '#e8c98a'; c.lineWidth = 5;
    c.beginPath(); c.moveTo(47, -90); c.lineTo(53, -86); c.stroke();
    c.fillStyle = '#ecb98c';
    c.beginPath(); c.arc(55, -85, 6.4, 0, 6.29); c.arc(44, -72, 6.2, 0, 6.29); c.fill();
    // scarf, head in profile, beard, hat with feather
    c.fillStyle = '#e8b83a';
    c.beginPath(); c.ellipse(2, -121, 15, 7, 0.1, 0, 6.29); c.fill();
    c.beginPath(); c.moveTo(-10, -118); c.quadraticCurveTo(-19, -98, -13, -84);
    c.lineTo(-5, -88); c.quadraticCurveTo(-7, -104, -3, -116); c.closePath(); c.fill();
    c.fillStyle = '#ecb98c'; c.beginPath(); c.arc(3, -134, 14.5, 0, 6.29); c.fill();
    c.beginPath(); c.moveTo(15, -136); c.lineTo(21, -130); c.lineTo(14, -128); c.closePath(); c.fill(); // nose
    c.fillStyle = '#5d4830'; c.beginPath(); // beard
    c.moveTo(4, -122); c.quadraticCurveTo(18, -124, 17, -133);
    c.quadraticCurveTo(11, -118, 2, -116); c.quadraticCurveTo(-4, -118, 4, -122); c.fill();
    c.fillStyle = '#14100a'; c.beginPath(); c.arc(10, -137, 2.1, 0, 6.29); c.fill();
    c.strokeStyle = '#4a3826'; c.lineWidth = 2.2;
    c.beginPath(); c.moveTo(6, -142); c.lineTo(14, -141); c.stroke(); // brow
    c.fillStyle = '#2e4a3a';
    c.beginPath(); c.ellipse(1, -147, 26, 6.5, -0.07, 0, 6.29); c.fill(); // brim
    const hatG = c.createLinearGradient(-14, -172, 16, -146);
    hatG.addColorStop(0, '#47755c'); hatG.addColorStop(1, '#2b4c3a');
    c.fillStyle = hatG; c.beginPath();
    c.moveTo(-14, -147); c.quadraticCurveTo(-13, -170, 2, -171);
    c.quadraticCurveTo(17, -170, 16, -147); c.closePath(); c.fill();
    c.fillStyle = '#c98f3a'; c.fillRect(-14, -152, 30, 5.5); // hat band
    c.strokeStyle = '#e86a8a'; c.lineWidth = 3; // feather
    c.beginPath(); c.moveTo(-11, -154); c.quadraticCurveTo(-22, -168, -19, -180); c.stroke();
    c.restore();

    // rod bent under load, guides, reel — then the bright taut line
    const handX = ax + 55, handY = ay - 85;
    const load = G.phase === 'fighting' ? 0.35 + G.tension / 130
      : G.phase === 'charging' ? 0.25 + G.castPower / 160 : 0.12;
    const tipX = handX + 172 - load * 54, tipY = handY - 132 + load * 68;
    const rodCurve = u => { // quadratic bezier point along the rod
      const cxp = handX + 98, cyp = handY - 112 + load * 32;
      return [(1 - u) * (1 - u) * handX + 2 * (1 - u) * u * cxp + u * u * tipX,
              (1 - u) * (1 - u) * handY + 2 * (1 - u) * u * cyp + u * u * tipY];
    };
    c.strokeStyle = '#33240f'; c.lineWidth = 6; c.lineCap = 'round';
    c.beginPath(); c.moveTo(handX - 28, handY + 22); c.lineTo(handX, handY); c.stroke();
    c.strokeStyle = '#c98f3a'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(handX - 16, handY + 13); c.lineTo(handX - 10, handY + 8); c.stroke();
    for (let i = 0; i < 6; i++) { // tapered blank segments
      const [x1, y1] = rodCurve(i / 6), [x2, y2] = rodCurve((i + 1) / 6);
      c.strokeStyle = i % 2 ? '#6a4820' : '#7a5426';
      c.lineWidth = 4.4 - i * 0.55;
      c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
    }
    c.strokeStyle = '#d8b878'; c.lineWidth = 1.6; // guide rings
    for (const u of [0.3, 0.52, 0.72, 0.88, 1]) {
      const [gx, gy] = rodCurve(u);
      c.beginPath(); c.arc(gx, gy + 3.5, 3.4 - u, 0, 6.29); c.stroke();
    }
    c.fillStyle = '#c98f3a'; c.beginPath(); c.arc(handX + 5, handY + 13, 8.5, 0, 6.29); c.fill(); // reel
    c.fillStyle = '#7a5226'; c.beginPath(); c.arc(handX + 5, handY + 13, 5, 0, 6.29); c.fill();
    c.strokeStyle = '#33240f'; c.lineWidth = 2.4;
    c.beginPath(); c.moveTo(handX + 5, handY + 13);
    c.lineTo(handX + 13 + Math.sin(t * 9) * 3, handY + 20); c.stroke();
    c.fillStyle = '#241806'; c.beginPath(); c.arc(handX + 14 + Math.sin(t * 9) * 3, handY + 21, 3, 0, 6.29); c.fill();

    const drawLineTo = (x, y, sag) => {
      // glow under-stroke, then a bright core: the line must read at thumbnail size
      c.lineCap = 'round';
      c.strokeStyle = 'rgba(255,190,90,0.4)'; c.lineWidth = 4.2; c.beginPath();
      c.moveTo(tipX, tipY);
      c.quadraticCurveTo((tipX + x) / 2, (tipY + y) / 2 + sag, x, y); c.stroke();
      c.strokeStyle = 'rgba(255,248,226,0.96)'; c.lineWidth = 2; c.beginPath();
      c.moveTo(tipX, tipY);
      c.quadraticCurveTo((tipX + x) / 2, (tipY + y) / 2 + sag, x, y); c.stroke();
    };

    // ---------- HERO FISH / BOBBER / CAST ----------
    if (G.phase === 'fighting' || G.phase === 'landed') {
      const f = G.fight, sp = DATA.species[f.speciesId];
      const fx = f.x - 14, fy = f.y, len = 168 + Math.min(142, Math.sqrt(f.kg) * 72);
      // mouth world position (fish faces the angler: dir -1, rotated by f.rot)
      const mouthX = fx - Math.cos(f.rot) * len * 0.5, mouthY = fy - Math.sin(f.rot) * len * 0.5;
      const tailX = fx + Math.cos(f.rot) * len * 0.62, tailY = fy + Math.sin(f.rot) * len * 0.62;
      splash(c, tailX - 26, SURF - 8, 1.5, 0.95, t);           // entry crown under the tail
      splash(c, fx + 6, SURF - 6, 1.05, 0.7, t + 2);           // belly spray
      // droplet trail arcing off the leaping body
      for (let i = 0; i < 22; i++) {
        const u = ((i * 41) % 100) / 100;
        const dx = lerp(mouthX, tailX, u) + Math.sin(i * 7.3) * 9;
        const dy = lerp(mouthY, tailY, u) + 24 + Math.sin(u * Math.PI) * 34 + Math.cos(i * 5.1 + t * 6) * 6;
        c.fillStyle = `rgba(238,250,255,${0.35 + (i % 4) * 0.14})`;
        c.beginPath(); c.arc(dx, dy, 1.3 + (i % 3) * 0.7, 0, 6.29); c.fill();
      }
      drawLineTo(mouthX, mouthY, 5); // taut: almost no sag under load
      c.save(); c.translate(fx, fy); c.rotate(f.rot);
      fish(c, 0, 0, len, -1, sp, 1, t * (f.surge > 0 ? 22 : 11), { hero: true });
      c.restore();
      // golden lure glinting in the jaw
      const lg = c.createRadialGradient(mouthX, mouthY, 1, mouthX, mouthY, 16);
      lg.addColorStop(0, 'rgba(255,230,150,0.95)'); lg.addColorStop(1, 'rgba(255,200,90,0)');
      c.fillStyle = lg; c.beginPath(); c.arc(mouthX, mouthY, 16, 0, 6.29); c.fill();
      c.fillStyle = '#ffd977'; c.beginPath(); c.arc(mouthX, mouthY, 5, 0, 6.29); c.fill();
      c.fillStyle = '#e8452c'; c.beginPath(); c.arc(mouthX + 6, mouthY + 5, 3.6, 0, 6.29); c.fill();
      // name plate, clamped clear of the spot-tab row
      const label = `${f.name ? f.name + ' · ' : ''}${sp.name} — ${f.kg.toFixed(2)} kg · ${Math.round(f.cm)} cm`;
      c.font = 'bold 17.5px Georgia, serif';
      const tw = c.measureText(label).width + 28;
      const lx = Math.max(336, Math.min(906 - tw, fx - tw / 2 + 26));
      const ly = Math.max(276, fy - len * 0.44 - 54);
      c.save();
      c.shadowColor = 'rgba(255,180,80,0.55)'; c.shadowBlur = 14;
      c.fillStyle = 'rgba(18,13,6,0.92)'; rr(c, lx, ly, tw, 35, 9); c.fill();
      c.shadowBlur = 0;
      c.strokeStyle = '#ffd977'; c.lineWidth = 1.7; rr(c, lx, ly, tw, 35, 9); c.stroke();
      c.fillStyle = '#ffe9b0'; c.textAlign = 'center';
      c.fillText(label, lx + tw / 2, ly + 24);
      c.restore(); c.textAlign = 'left';
      // feel banner in the sky gap between title and rail
      if (f.surge > 0) {
        const pulse = 0.5 + 0.5 * Math.sin(t * 14);
        banner(c, '⚠ SURGE — EASE OFF!', 'release to brace · let it burn itself out', 697, 62,
          ['rgba(96,18,6,0.94)', 'rgba(56,8,3,0.94)'], `rgba(255,${110 + pulse * 60},80,1)`, '#ffb59a');
      } else if (G.phase === 'landed') {
        banner(c, '🎉 LANDED!', 'keep it now — or release it into the ledger', 697, 62,
          ['rgba(24,62,34,0.94)', 'rgba(10,36,20,0.94)'], '#6fe89a', '#d8ffe2');
      } else if ((G.lastHook || '').startsWith('PERFECT')) {
        banner(c, '★ PERFECT HOOK!', 'green-zone pressure drains its stamina', 697, 62,
          ['rgba(84,52,8,0.94)', 'rgba(48,29,4,0.94)'], '#ffd977', '#ffeec2');
      }
    } else if (G.phase === 'waiting' || G.phase === 'bite') {
      const b = G.bobber;
      const dip = G.phase === 'bite' ? 9 + Math.sin(t * 26) * 4 : Math.sin(t * 2.4) * 3;
      drawLineTo(b.x, b.y + dip - 10, 24);
      splash(c, b.x, SURF - 10, G.phase === 'bite' ? 0.95 : 0.5, G.phase === 'bite' ? 0.95 : 0.5, t);
      c.fillStyle = '#e8452c'; c.beginPath(); c.arc(b.x, b.y + dip, 9.5, Math.PI, 0); c.fill();
      c.fillStyle = '#fff3d0'; c.beginPath(); c.arc(b.x, b.y + dip, 9.5, 0, Math.PI); c.fill();
      c.strokeStyle = '#2a1c0c'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(b.x, b.y + dip - 9); c.lineTo(b.x, b.y + dip - 23); c.stroke();
      c.fillStyle = '#ffd977'; c.beginPath(); c.arc(b.x, b.y + dip - 26, 4.2, 0, 6.29); c.fill();
      if (G.phase === 'bite' && G.pending) {
        fish(c, b.x - 34, SURF + 54, 118, 1, DATA.species[G.pending.speciesId], 0.6, t * 9);
        banner(c, '❗ BITE — HOOK IT!', 'SPACE now, before it feels the hook', 697, 62,
          ['rgba(84,52,8,0.94)', 'rgba(48,29,4,0.94)'], '#ffd977', '#ffeec2');
      }
    } else if (G.phase === 'casting') {
      drawLineTo(G.lurePos.x, G.lurePos.y, 4);
      c.fillStyle = '#ffd977'; c.beginPath(); c.arc(G.lurePos.x, G.lurePos.y, 6, 0, 6.29); c.fill();
      c.fillStyle = '#e8452c'; c.beginPath(); c.arc(G.lurePos.x + 7, G.lurePos.y + 4, 4, 0, 6.29); c.fill();
    } else {
      // idle: an ambient koi leaps so the lake always feels alive
      const cyc = (t % 11) / 11;
      if (cyc < 0.17) {
        const u = cyc / 0.17, jx = 628 + u * 204, jy = SURF - 18 - Math.sin(u * Math.PI) * 126;
        splash(c, 628, SURF - 10, 0.95, 0.8, t);
        splash(c, 832, SURF - 10, 0.95, 0.8 * u, t + 1);
        c.save(); c.translate(jx, jy); c.rotate(-0.72 + u * 1.44);
        fish(c, 0, 0, 132, 1, DATA.species[28 + (Math.floor(t / 11) % 2)], 1, t * 14, { hero: true });
        c.restore();
      }
      drawLineTo(tipX + 28, SURF - 22 + Math.sin(t * 2) * 3, 28);
    }

    // ---------- FOREGROUND REEDS / CATTAILS / LILIES ----------
    const reedBank = (x0, n, hBase, baseY) => {
      for (let i = 0; i < n; i++) {
        const x = x0 + i * 17 + Math.sin(i * 12.9) * 6;
        const h = hBase + ((i * 37) % 74), sway = Math.sin(t * 1.4 + i * 1.3) * 7;
        c.strokeStyle = i % 3 ? 'rgba(28,72,50,0.96)' : 'rgba(50,108,64,0.96)';
        c.lineWidth = 4.6; c.lineCap = 'round'; c.beginPath();
        c.moveTo(x, baseY);
        c.quadraticCurveTo(x + sway * 0.4, baseY - h * 0.6, x + sway, baseY - h); c.stroke();
        c.strokeStyle = 'rgba(120,190,130,0.5)'; c.lineWidth = 1.6; // lit edge
        c.beginPath(); c.moveTo(x + 2, baseY);
        c.quadraticCurveTo(x + 2 + sway * 0.4, baseY - h * 0.6, x + 2 + sway, baseY - h); c.stroke();
        if (i % 3 === 0) { // cattail head
          c.fillStyle = '#5d3c1c'; rr(c, x + sway - 4.6, baseY - h - 6, 9.2, 36, 4.6); c.fill();
          c.fillStyle = 'rgba(255,200,130,0.4)'; c.fillRect(x + sway + 1.6, baseY - h - 4, 2.4, 32);
          c.strokeStyle = '#97743e'; c.lineWidth = 2;
          c.beginPath(); c.moveTo(x + sway, baseY - h - 6); c.lineTo(x + sway, baseY - h - 24); c.stroke();
        }
        if (i % 4 === 1) { // lily pad with notch
          const px = x + 16, py = SURF + 24 + (i % 3) * 10;
          c.fillStyle = 'rgba(52,128,74,0.94)';
          c.beginPath(); c.ellipse(px, py, 18, 6.5, 0.15, 0.35, 6.29 - 0.35); c.lineTo(px, py); c.closePath(); c.fill();
          c.strokeStyle = 'rgba(150,220,160,0.55)'; c.lineWidth = 1.3;
          c.beginPath(); c.ellipse(px, py, 18, 6.5, 0.15, 0.4, 3.4); c.stroke();
        }
      }
    };
    reedBank(0, 9, 138, 672); reedBank(1138, 9, 124, 672); reedBank(886, 4, 88, 656);
    for (const [x, y] of [[172, SURF + 32], [906, SURF + 40], [118, SURF + 54]]) { // lily flowers
      for (let i = 0; i < 6; i++) {
        c.fillStyle = i % 2 ? '#f6bcd4' : '#efa3c4';
        c.beginPath();
        c.ellipse(x + Math.cos(i * 1.05) * 6.5, y + Math.sin(i * 1.05) * 3 - 3, 6.4, 4.2, i * 1.05, 0, 6.29);
        c.fill();
      }
      c.fillStyle = '#ffd977'; c.beginPath(); c.arc(x, y - 3, 3.6, 0, 6.29); c.fill();
    }

    // ---------- ATMOSPHERE ----------
    for (const f of flies) { // fireflies / drifting sparks
      const fx = f.x + Math.sin(t * f.v + f.p) * 27, fy = f.y + Math.cos(t * f.v * 0.8 + f.p) * 15;
      const a = 0.22 + 0.78 * Math.abs(Math.sin(t * 1.8 + f.p * 3));
      const fg = c.createRadialGradient(fx, fy, 0.5, fx, fy, 12);
      fg.addColorStop(0, `rgba(255,232,152,${a})`); fg.addColorStop(1, 'rgba(255,212,110,0)');
      c.fillStyle = fg; c.beginPath(); c.arc(fx, fy, 12, 0, 6.29); c.fill();
      c.fillStyle = `rgba(255,246,200,${a})`;
      c.beginPath(); c.arc(fx, fy, 1.7, 0, 6.29); c.fill();
    }
    if (wth.rain > 0) {
      c.strokeStyle = `rgba(190,220,255,${0.35 * wth.rain + 0.15})`; c.lineWidth = 1.4;
      c.beginPath();
      const n = Math.floor(160 * wth.rain);
      for (let i = 0; i < n; i++) {
        const x = ((i * 83 + t * 330) % (W + 80)) - 40, y = (i * 61 + t * 650) % H;
        c.moveTo(x, y); c.lineTo(x - 5, y + 17);
      }
      c.stroke();
    }
    c.fillStyle = wth.tint + (0.05 + wth.rain * 0.08) + ')'; c.fillRect(0, 0, W, H);
    if (G.phase === 'fighting' && G.fight.surge > 0) { // red edge pulse, not a wash
      const a = 0.1 + 0.08 * Math.sin(t * 16);
      const eg = c.createRadialGradient(640, 400, 430, 640, 400, 860);
      eg.addColorStop(0, 'rgba(232,69,44,0)'); eg.addColorStop(1, `rgba(232,69,44,${a + 0.12})`);
      c.fillStyle = eg; c.fillRect(0, 0, W, H);
    }
    const vg = c.createRadialGradient(640, 396, 430, 640, 396, 890);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(2,4,12,0.48)');
    c.fillStyle = vg; c.fillRect(0, 0, W, H);
  }
  return { draw, fish, SURF, W, H };
})();
