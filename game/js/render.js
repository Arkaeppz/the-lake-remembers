// Canvas 2D scene: layered dusk illustration + underwater cross-section.
// Pure drawing from game state G; no mechanics here.
'use strict';
const Render = (() => {
  const W = 1280, H = 800, SURF = 478; // water surface / cross-section line
  // deterministic scenery RNG so the cover composition is stable
  function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const R = rng(20261214);
  const stars = Array.from({ length: 130 }, () => ({ x: R() * W, y: R() * 330, r: 0.6 + R() * 1.6, p: R() * 6.28 }));
  const pinesFar = Array.from({ length: 46 }, (_, i) => ({ x: i * 29 + R() * 14, h: 46 + R() * 52 }));
  const pinesNear = Array.from({ length: 30 }, (_, i) => ({ x: i * 45 + R() * 20, h: 70 + R() * 66 }));
  const rocks = Array.from({ length: 26 }, () => ({ x: R() * W, y: 700 + R() * 92, r: 12 + R() * 42, s: R() }));
  const weeds = Array.from({ length: 64 }, () => ({ x: R() * W, h: 60 + R() * 170, p: R() * 6.28, w: 3 + R() * 5, hue: R() }));
  const bubbles = Array.from({ length: 46 }, () => ({ x: R() * W, y: SURF + R() * 300, r: 1.5 + R() * 4.5, v: 12 + R() * 30 }));
  const flies = Array.from({ length: 42 }, () => ({ x: R() * W, y: 250 + R() * 230, p: R() * 6.28, v: 0.4 + R() * 0.9 }));
  const school = Array.from({ length: 36 }, (_, i) => {
    const sp = DATA.species[Math.floor(R() * DATA.species.length)];
    return { sp, x: R() * W, y: SURF + 34 + R() * 250, dir: R() < 0.5 ? 1 : -1,
      v: 14 + R() * 34, len: 34 + Math.min(120, Math.sqrt(sp.maxKg) * 22) * (0.5 + R() * 0.7),
      p: R() * 6.28, sil: i % 3 === 2 };
  });
  const ripples = Array.from({ length: 22 }, () => ({ x: R() * W, y: SURF - 34 + R() * 30, w: 14 + R() * 60, p: R() * 6.28 }));

  function lerp(a, b, t) { return a + (b - a) * t; }
  function hexRgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function mix(c1, c2, t) { const a = hexRgb(c1), b = hexRgb(c2); return `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], t))).join(',')})`; }
  // sky keyframes: [hour, top, mid, horizon, sunY(0-1), darkness]
  const SKY = [
    [5, '#1c2a55', '#7a4a7a', '#ff9a5c', 0.92, 0.35], [8, '#2a5a9a', '#7ab8d8', '#ffe0b0', 0.45, 0],
    [13, '#1e6ab8', '#8ac9e8', '#e8f4ff', 0.12, 0], [17, '#2a4a8a', '#c97a6a', '#ffb347', 0.55, 0.1],
    [18.7, '#1a2450', '#8a3a5e', '#ff7a3c', 0.88, 0.3], [20, '#0a1230', '#2a2a5e', '#7a3a4a', 1.05, 0.65],
    [21.5, '#050a20', '#141c3e', '#2a2444', 1.1, 0.85],
  ];
  function skyAt(h) {
    h = Math.max(5, Math.min(21.5, h));
    for (let i = 0; i < SKY.length - 1; i++) {
      const a = SKY[i], b = SKY[i + 1];
      if (h >= a[0] && h <= b[0]) { const t = (h - a[0]) / (b[0] - a[0]);
        return { top: mix(a[1], b[1], t), mid: mix(a[2], b[2], t), hor: mix(a[3], b[3], t), sunY: lerp(a[4], b[4], t), dark: lerp(a[5], b[5], t) }; }
    }
    const l = SKY[SKY.length - 1]; return { top: l[1], mid: l[2], hor: l[3], sunY: l[4], dark: l[5] };
  }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

  // ---- fish body: shape 0 deep,1 long,2 round,3 eel,4 flat ----
  function fish(c, x, y, len, dir, sp, alpha, wig, flip) {
    const depthK = [0.42, 0.30, 0.55, 0.20, 0.34][sp.shape];
    const hgt = len * depthK, bend = Math.sin(wig) * len * 0.05;
    c.save(); c.translate(x, y); c.scale(dir, flip ? -1 : 1); c.globalAlpha = alpha;
    // tail
    c.fillStyle = sp.fin;
    c.beginPath(); c.moveTo(-len * 0.42, bend * 0.4);
    c.quadraticCurveTo(-len * 0.72, -hgt * 0.75 + bend, -len * 0.66, bend);
    c.quadraticCurveTo(-len * 0.72, hgt * 0.75 + bend, -len * 0.42, bend * 0.4); c.fill();
    // body
    const g = c.createLinearGradient(0, -hgt / 2, 0, hgt / 2);
    g.addColorStop(0, sp.color); g.addColorStop(0.55, sp.color); g.addColorStop(1, '#f4ead2');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(len * 0.5, 0);
    c.quadraticCurveTo(len * 0.18, -hgt * 0.62, -len * 0.30, -hgt * 0.34 + bend * 0.5);
    c.quadraticCurveTo(-len * 0.5, 0 + bend * 0.5, -len * 0.30, hgt * 0.34 + bend * 0.5);
    c.quadraticCurveTo(len * 0.18, hgt * 0.62, len * 0.5, 0);
    c.fill();
    c.strokeStyle = 'rgba(20,16,8,0.45)'; c.lineWidth = Math.max(1, len * 0.012); c.stroke();
    // pattern, clipped to body
    c.save(); c.clip();
    c.fillStyle = sp.fin; c.globalAlpha = alpha * 0.55;
    if (sp.pattern === 'bars') for (let i = 0; i < 5; i++) c.fillRect(-len * 0.32 + i * len * 0.16, -hgt / 2, len * 0.055, hgt);
    else if (sp.pattern === 'spots') for (let i = 0; i < 16; i++) { const px = -len * 0.4 + ((i * 37) % 80) / 100 * len, py = -hgt * 0.35 + ((i * 53) % 70) / 100 * hgt; c.beginPath(); c.arc(px, py, len * 0.022, 0, 6.29); c.fill(); }
    else if (sp.pattern === 'stripe') c.fillRect(-len * 0.48, -hgt * 0.09, len * 0.96, hgt * 0.18);
    else if (sp.pattern === 'scales' || sp.pattern === 'plates') { c.strokeStyle = sp.fin; c.lineWidth = 1.4; for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) { c.beginPath(); c.arc(-len * 0.35 + i * len * 0.14, -hgt * 0.28 + j * hgt * 0.28, len * 0.075, 0.3, 2.8); c.stroke(); } }
    else if (sp.pattern === 'mottle') for (let i = 0; i < 9; i++) { c.beginPath(); c.ellipse(-len * 0.38 + ((i * 41) % 82) / 100 * len, -hgt * 0.3 + ((i * 29) % 60) / 100 * hgt, len * 0.07, hgt * 0.16, i, 0, 6.29); c.fill(); }
    c.restore(); c.globalAlpha = alpha;
    // dorsal + pectoral fins
    c.fillStyle = sp.fin;
    c.beginPath(); c.moveTo(-len * 0.18, -hgt * 0.42); c.quadraticCurveTo(len * 0.02, -hgt * 0.95, len * 0.22, -hgt * 0.4); c.quadraticCurveTo(0, -hgt * 0.28, -len * 0.18, -hgt * 0.42); c.fill();
    c.beginPath(); c.moveTo(len * 0.16, hgt * 0.16); c.quadraticCurveTo(len * 0.02, hgt * 0.62 + bend, -len * 0.08, hgt * 0.3); c.fill();
    // gill + eye + mouth
    c.strokeStyle = 'rgba(20,16,8,0.5)'; c.lineWidth = Math.max(1, len * 0.014);
    c.beginPath(); c.arc(len * 0.24, 0, hgt * 0.34, -1.1, 1.1); c.stroke();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(len * 0.36, -hgt * 0.13, Math.max(1.6, len * 0.035), 0, 6.29); c.fill();
    c.fillStyle = '#14100a'; c.beginPath(); c.arc(len * 0.375, -hgt * 0.13, Math.max(0.9, len * 0.02), 0, 6.29); c.fill();
    c.strokeStyle = 'rgba(20,16,8,0.65)'; c.beginPath(); c.arc(len * 0.47, hgt * 0.05, len * 0.045, 2.6, 4.4); c.stroke();
    c.restore();
  }

  function pine(c, x, base, h, col) {
    c.fillStyle = col;
    c.fillRect(x - h * 0.03, base - h * 0.18, h * 0.06, h * 0.18);
    for (let i = 0; i < 3; i++) {
      const w = h * (0.42 - i * 0.1), y = base - h * (0.12 + i * 0.27);
      c.beginPath(); c.moveTo(x - w / 2, y); c.lineTo(x, y - h * 0.42); c.lineTo(x + w / 2, y); c.closePath(); c.fill();
    }
  }
  function lantern(c, x, y, t, s) {
    const fl = 0.85 + Math.sin(t * 7 + x) * 0.15;
    const g = c.createRadialGradient(x, y, 2, x, y, 62 * s);
    g.addColorStop(0, `rgba(255,190,90,${0.55 * fl})`); g.addColorStop(1, 'rgba(255,150,50,0)');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, 62 * s, 0, 6.29); c.fill();
    c.fillStyle = '#2a1c0c'; c.fillRect(x - 7 * s, y - 13 * s, 14 * s, 4 * s); c.fillRect(x - 7 * s, y + 10 * s, 14 * s, 4 * s);
    c.fillStyle = `rgba(255,214,130,${fl})`; rr(c, x - 6 * s, y - 9 * s, 12 * s, 19 * s, 4 * s); c.fill();
    c.fillStyle = '#fff3d0'; c.beginPath(); c.arc(x, y, 3.2 * s, 0, 6.29); c.fill();
  }

  function draw(c, G, t, dt) {
    const sky = skyAt(G.clock), wth = DATA.weather[G.weather];
    // ---------- SKY ----------
    let g = c.createLinearGradient(0, 0, 0, SURF);
    g.addColorStop(0, sky.top); g.addColorStop(0.55, sky.mid); g.addColorStop(1, sky.hor);
    c.fillStyle = g; c.fillRect(0, 0, W, SURF + 2);
    if (sky.dark > 0.12) for (const s of stars) {
      c.globalAlpha = Math.min(1, sky.dark) * (0.4 + 0.6 * Math.abs(Math.sin(t * 1.4 + s.p)));
      c.fillStyle = '#fff8e0'; c.beginPath(); c.arc(s.x, s.y, s.r, 0, 6.29); c.fill();
    }
    c.globalAlpha = 1;
    // sun + glow (setting over the lake, centre-left of the hero)
    const sunX = 640, sunY = 90 + sky.sunY * 360;
    g = c.createRadialGradient(sunX, sunY, 8, sunX, sunY, 300);
    g.addColorStop(0, 'rgba(255,200,110,0.85)'); g.addColorStop(0.25, 'rgba(255,140,60,0.35)'); g.addColorStop(1, 'rgba(255,120,50,0)');
    c.fillStyle = g; c.fillRect(sunX - 300, sunY - 300, 600, 600);
    c.fillStyle = '#ffe9b0'; c.beginPath(); c.arc(sunX, sunY, 34, 0, 6.29); c.fill();
    c.fillStyle = '#ffd977'; c.beginPath(); c.arc(sunX, sunY, 27, 0, 6.29); c.fill();
    // moon
    if (sky.dark > 0.25) {
      c.globalAlpha = Math.min(1, sky.dark * 1.4);
      c.fillStyle = '#f4ead2'; c.beginPath(); c.arc(1085, 105, 24, 0, 6.29); c.fill();
      c.fillStyle = sky.top; c.beginPath(); c.arc(1096, 97, 21, 0, 6.29); c.fill();
      c.globalAlpha = 1;
    }
    // clouds (layered, lit from below)
    for (let i = 0; i < 9; i++) {
      const cx = ((i * 173 + t * (4 + i)) % (W + 320)) - 160, cy = 66 + (i % 4) * 52 + Math.sin(i * 7) * 12, s = 0.7 + (i % 3) * 0.35;
      c.fillStyle = `rgba(38,34,74,${0.5 + sky.dark * 0.3})`;
      for (const [ox, oy, r] of [[0, 0, 46], [42, 6, 34], [-44, 8, 32], [14, -14, 30]]) { c.beginPath(); c.ellipse(cx + ox * s, cy + oy * s, r * s * 1.5, r * s * 0.52, 0, 0, 6.29); c.fill(); }
      c.fillStyle = 'rgba(255,150,80,0.35)';
      c.beginPath(); c.ellipse(cx, cy + 16 * s, 62 * s, 9 * s, 0, 0, 6.29); c.fill();
    }
    // birds
    c.strokeStyle = 'rgba(20,20,40,0.8)'; c.lineWidth = 2;
    for (let i = 0; i < 7; i++) {
      const bx = ((i * 211 + t * 26) % (W + 120)) - 60, by = 120 + (i % 3) * 34 + Math.sin(t * 2 + i) * 6, f = Math.sin(t * 9 + i * 2) * 5;
      c.beginPath(); c.moveTo(bx - 11, by + f); c.quadraticCurveTo(bx - 3, by - 4, bx, by); c.quadraticCurveTo(bx + 3, by - 4, bx + 11, by + f); c.stroke();
    }
    // ---------- MOUNTAINS + TREELINE ----------
    const ridge = (base, amp, col, seed) => {
      const r = rng(seed); c.fillStyle = col; c.beginPath(); c.moveTo(0, base);
      let x = 0; while (x < W) { const w = 90 + r() * 150, peak = base - amp * (0.45 + r() * 0.75); c.lineTo(x + w / 2, peak); c.lineTo(x + w, base - amp * r() * 0.25); x += w; }
      c.lineTo(W, base); c.closePath(); c.fill();
    };
    ridge(448, 190, mix('#3a3a6e', '#141c3e', sky.dark), 11);
    // snow caps glint
    c.fillStyle = 'rgba(255,230,200,0.5)';
    for (const [x, y] of [[205, 292], [512, 268], [845, 300], [1120, 282]]) { c.beginPath(); c.moveTo(x - 22, y + 20); c.lineTo(x, y); c.lineTo(x + 22, y + 20); c.lineTo(x + 7, y + 12); c.lineTo(x, y + 19); c.lineTo(x - 8, y + 11); c.closePath(); c.fill(); }
    ridge(456, 120, mix('#24365e', '#0e1830', sky.dark), 23);
    for (const p of pinesFar) pine(c, p.x, 458, p.h, mix('#1c3049', '#0a1424', sky.dark));
    for (const p of pinesNear) pine(c, p.x, 472, p.h, mix('#12263a', '#060f1c', sky.dark));
    // fog bands
    for (let i = 0; i < 3; i++) {
      const fy = 408 + i * 26, off = Math.sin(t * 0.12 + i * 2.1) * 60;
      const fg = c.createLinearGradient(0, fy - 16, 0, fy + 16);
      fg.addColorStop(0, 'rgba(230,220,235,0)'); fg.addColorStop(0.5, `rgba(230,220,235,${0.10 + wth.fog * 0.16})`); fg.addColorStop(1, 'rgba(230,220,235,0)');
      c.fillStyle = fg; c.fillRect(-80 + off, fy - 16, W + 160, 32);
    }
    // ---------- SURFACE WATER BAND ----------
    g = c.createLinearGradient(0, 438, 0, SURF + 6);
    g.addColorStop(0, mix('#7a4a6e', '#1a2450', sky.dark)); g.addColorStop(0.5, '#c96a3a'); g.addColorStop(1, '#2a4a6e');
    c.globalAlpha = 0.92; c.fillStyle = g; c.fillRect(0, 440, W, SURF - 438); c.globalAlpha = 1;
    // sun reflection column + shimmer
    for (let i = 0; i < 26; i++) {
      const y = 444 + i * 1.5, wob = Math.sin(t * 3 + i * 1.7) * (4 + i * 0.7), w = 26 + i * 5.5;
      c.fillStyle = `rgba(255,${190 - i * 3},90,${0.5 - i * 0.016})`;
      c.fillRect(sunX - w / 2 + wob, y, w, 2.2);
    }
    c.lineWidth = 1.6;
    for (const r of ripples) {
      c.strokeStyle = `rgba(255,220,170,${0.16 + 0.14 * Math.sin(t * 2 + r.p)})`;
      c.beginPath(); c.moveTo(r.x + Math.sin(t + r.p) * 6, r.y); c.lineTo(r.x + r.w, r.y); c.stroke();
    }
    // ---------- UNDERWATER CROSS-SECTION ----------
    g = c.createLinearGradient(0, SURF, 0, H);
    g.addColorStop(0, '#1e5a6e'); g.addColorStop(0.35, '#123f57'); g.addColorStop(0.75, '#0a2a42'); g.addColorStop(1, '#051a2c');
    c.fillStyle = g; c.fillRect(0, SURF, W, H - SURF);
    c.save(); c.beginPath(); c.rect(0, SURF, W, H - SURF); c.clip();
    // light rays
    for (let i = 0; i < 7; i++) {
      const rx = 180 + i * 165 + Math.sin(t * 0.4 + i) * 22;
      const rg = c.createLinearGradient(rx, SURF, rx + 90, H);
      rg.addColorStop(0, `rgba(255,205,130,${0.16 - sky.dark * 0.09})`); rg.addColorStop(1, 'rgba(255,205,130,0)');
      c.fillStyle = rg; c.beginPath();
      c.moveTo(rx, SURF); c.lineTo(rx + 44, SURF); c.lineTo(rx + 150, H); c.lineTo(rx + 40, H); c.closePath(); c.fill();
    }
    // distant silhouette fish (depth layer)
    for (let i = 0; i < 12; i++) {
      const fx = ((i * 149 + t * (9 + i % 4 * 3) * (i % 2 ? 1 : -1)) % (W + 200) + W + 200) % (W + 200) - 100;
      fish(c, fx, SURF + 60 + (i % 5) * 46, 52 + (i % 4) * 16, i % 2 ? 1 : -1,
        { color: '#0d3049', fin: '#0a2639', pattern: 'plain', shape: i % 3 }, 0.75, t * 5 + i);
    }
    // lake bed
    c.fillStyle = '#2e2a1e'; c.beginPath(); c.moveTo(0, H);
    for (let x = 0; x <= W; x += 64) c.lineTo(x, 752 + Math.sin(x * 0.011 + 2) * 16);
    c.lineTo(W, H); c.closePath(); c.fill();
    c.fillStyle = 'rgba(201,164,92,0.20)';
    for (let i = 0; i < 40; i++) c.fillRect((i * 97) % W, 758 + (i * 31) % 34, 14, 3);
    for (const r of rocks) {
      c.fillStyle = r.s > 0.5 ? '#3d4450' : '#2c333e';
      c.beginPath(); c.ellipse(r.x, r.y, r.r, r.r * 0.62, r.s, 0, 6.29); c.fill();
      c.fillStyle = 'rgba(160,200,190,0.22)';
      c.beginPath(); c.ellipse(r.x - r.r * 0.25, r.y - r.r * 0.3, r.r * 0.5, r.r * 0.22, r.s, 0, 6.29); c.fill();
    }
    // sunken rowboat + chest + anchor (story props on the bed)
    c.save(); c.translate(1020, 742); c.rotate(0.16);
    c.fillStyle = '#3a2a18'; c.beginPath(); c.moveTo(-70, 0); c.lineTo(70, 0); c.lineTo(48, 26); c.lineTo(-48, 26); c.closePath(); c.fill();
    c.fillStyle = '#543e22'; c.fillRect(-70, -6, 140, 8); c.restore();
    c.fillStyle = '#5a3a16'; rr(c, 268, 742, 52, 34, 5); c.fill();
    c.fillStyle = '#c98f3a'; c.fillRect(288, 742, 12, 34); c.fillRect(268, 754, 52, 5);
    c.strokeStyle = '#22282e'; c.lineWidth = 6; c.beginPath();
    c.moveTo(700, 706); c.lineTo(700, 756); c.moveTo(672, 738); c.quadraticCurveTo(700, 766, 728, 738); c.stroke();
    // weeds
    for (const wd of weeds) {
      const sway = Math.sin(t * 1.3 + wd.p) * 13;
      c.strokeStyle = wd.hue > 0.6 ? 'rgba(64,160,110,0.85)' : 'rgba(36,110,84,0.9)';
      c.lineWidth = wd.w; c.lineCap = 'round'; c.beginPath();
      c.moveTo(wd.x, H - 18);
      c.quadraticCurveTo(wd.x + sway * 0.4, H - 18 - wd.h * 0.55, wd.x + sway, H - 18 - wd.h);
      c.stroke();
    }
    // main school — real species, real colours
    for (const f of school) {
      f.x += f.dir * f.v * dt;
      if (f.x > W + 90) f.x = -90; if (f.x < -90) f.x = W + 90;
      const fy = f.y + Math.sin(t * 1.6 + f.p) * 7;
      if (f.sil) fish(c, f.x, fy, f.len, f.dir, { color: '#10394f', fin: '#0c2c3f', pattern: 'plain', shape: f.sp.shape }, 0.8, t * 6 + f.p);
      else fish(c, f.x, fy, f.len, f.dir, f.sp, 0.96, t * 6 + f.p);
    }
    // bubbles
    c.strokeStyle = 'rgba(200,240,255,0.65)'; c.lineWidth = 1.2;
    for (const b of bubbles) {
      b.y -= b.v * dt; if (b.y < SURF + 8) { b.y = H - 30; b.x = Math.random() * W; }
      c.beginPath(); c.arc(b.x + Math.sin(t * 3 + b.y * 0.05) * 3, b.y, b.r, 0, 6.29); c.stroke();
      c.fillStyle = 'rgba(255,255,255,0.5)'; c.beginPath(); c.arc(b.x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.28, 0, 6.29); c.fill();
    }
    c.restore();
    // surface line: bright wavy edge of the cross-section
    c.strokeStyle = 'rgba(255,225,170,0.9)'; c.lineWidth = 2.4; c.beginPath();
    for (let x = 0; x <= W; x += 16) { const y = SURF + Math.sin(x * 0.03 + t * 2.6) * 2.4; x === 0 ? c.moveTo(x, y) : c.lineTo(x, y); }
    c.stroke();
    c.strokeStyle = 'rgba(140,220,235,0.4)'; c.lineWidth = 5; c.beginPath();
    for (let x = 0; x <= W; x += 16) { const y = SURF + 5 + Math.sin(x * 0.026 + t * 2.1) * 2.6; x === 0 ? c.moveTo(x, y) : c.lineTo(x, y); }
    c.stroke();

    // ---------- ROWBOAT (right of hero) ----------
    const bx = 800, by = 462 + Math.sin(t * 1.5) * 3;
    c.fillStyle = 'rgba(10,20,36,0.45)'; c.beginPath(); c.ellipse(bx, by + 26, 96, 10, 0, 0, 6.29); c.fill();
    c.fillStyle = '#6a4420'; c.beginPath();
    c.moveTo(bx - 92, by - 12); c.lineTo(bx + 92, by - 12); c.lineTo(bx + 64, by + 22); c.lineTo(bx - 64, by + 22); c.closePath(); c.fill();
    c.fillStyle = '#8a5c2c'; c.fillRect(bx - 96, by - 19, 192, 10);
    c.strokeStyle = 'rgba(40,24,8,0.7)'; c.lineWidth = 2;
    for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(bx - 84 + i * 8, by - 2 + i * 8); c.lineTo(bx + 84 - i * 8, by - 2 + i * 8); c.stroke(); }
    c.fillStyle = '#54360f'; c.fillRect(bx - 34, by - 26, 68, 8); // bench
    c.strokeStyle = '#7a5226'; c.lineWidth = 5; c.lineCap = 'round';
    c.beginPath(); c.moveTo(bx + 30, by - 24); c.lineTo(bx + 104, by + 8); c.stroke(); // oar
    c.fillStyle = '#8a5c2c'; c.beginPath(); c.ellipse(bx + 112, by + 12, 16, 6, 0.5, 0, 6.29); c.fill();
    c.strokeStyle = '#3a2a14'; c.lineWidth = 3; c.beginPath(); c.moveTo(bx - 78, by - 16); c.lineTo(bx - 78, by - 58); c.stroke();
    lantern(c, bx - 78, by - 66, t, 0.9);

    // ---------- DOCK + ANGLER (left) ----------
    const dockY = 452;
    c.fillStyle = 'rgba(10,20,36,0.5)'; c.beginPath(); c.ellipse(170, dockY + 30, 190, 12, 0, 0, 6.29); c.fill();
    for (const px of [36, 130, 224, 312]) { c.fillStyle = '#3a2812'; c.fillRect(px, dockY, 14, 86); c.fillStyle = 'rgba(140,220,235,0.25)'; c.fillRect(px, SURF - 4, 14, 5); }
    for (let i = 0; i < 9; i++) {
      c.fillStyle = i % 2 ? '#7a5226' : '#8a5f30';
      c.fillRect(8 + i * 38, dockY - 10, 36, 13);
      c.fillStyle = 'rgba(40,24,8,0.55)'; c.fillRect(8 + i * 38, dockY + 1, 36, 2);
    }
    // crates, bucket, rope coil, spare rod
    c.fillStyle = '#6a4a22'; c.fillRect(52, dockY - 42, 38, 32); c.strokeStyle = '#3a2812'; c.lineWidth = 2; c.strokeRect(52, dockY - 42, 38, 32);
    c.beginPath(); c.moveTo(52, dockY - 42); c.lineTo(90, dockY - 10); c.moveTo(90, dockY - 42); c.lineTo(52, dockY - 10); c.stroke();
    c.fillStyle = '#4a6a7a'; c.beginPath(); c.moveTo(102, dockY - 34); c.lineTo(128, dockY - 34); c.lineTo(124, dockY - 10); c.lineTo(106, dockY - 10); c.closePath(); c.fill();
    c.strokeStyle = '#c9b083'; c.lineWidth = 3;
    for (let i = 0; i < 3; i++) { c.beginPath(); c.ellipse(286, dockY - 13 - i * 4, 20 - i * 4, 6, 0, 0, 6.29); c.stroke(); }
    // lantern posts + string of bulbs to the boat
    c.fillStyle = '#2e2010'; c.fillRect(24, dockY - 128, 7, 120); c.fillRect(322, dockY - 112, 7, 104);
    lantern(c, 27, dockY - 140, t, 1.15); lantern(c, 325, dockY - 124, t + 2, 1.05);
    c.strokeStyle = 'rgba(30,20,10,0.8)'; c.lineWidth = 1.6; c.beginPath();
    c.moveTo(27, dockY - 146); c.quadraticCurveTo(176, dockY - 96, 325, dockY - 130); c.stroke();
    for (let i = 1; i < 8; i++) {
      const u = i / 8, lx = lerp(27, 325, u), ly = lerp(dockY - 146, dockY - 130, u) + Math.sin(u * Math.PI) * 30;
      const gg = c.createRadialGradient(lx, ly + 6, 1, lx, ly + 6, 20);
      gg.addColorStop(0, 'rgba(255,200,110,0.8)'); gg.addColorStop(1, 'rgba(255,170,70,0)');
      c.fillStyle = gg; c.beginPath(); c.arc(lx, ly + 6, 20, 0, 6.29); c.fill();
      c.fillStyle = '#ffe0a0'; c.beginPath(); c.arc(lx, ly + 6, 3.4, 0, 6.29); c.fill();
    }
    // lantern reflections
    for (const lx of [27, 325, bx - 78]) for (let i = 0; i < 7; i++) {
      c.fillStyle = `rgba(255,180,90,${0.4 - i * 0.05})`;
      c.fillRect(lx - 8 + Math.sin(t * 4 + i * 2 + lx) * 5, 452 + i * 4, 16 - i, 2);
    }
    // angler
    const ax = 196, ay = dockY - 10, lean = G.phase === 'fighting' ? Math.sin(t * 3) * 3 - 4 : 0;
    c.save(); c.translate(ax, ay); c.rotate(lean * 0.004);
    c.fillStyle = '#2a2e3e'; c.fillRect(-13, -52, 11, 44); c.fillRect(3, -52, 11, 44); // legs
    c.fillStyle = '#1c1408'; c.fillRect(-16, -10, 17, 10); c.fillRect(2, -10, 17, 10); // boots
    const coat = c.createLinearGradient(0, -118, 0, -46);
    coat.addColorStop(0, '#a83a2e'); coat.addColorStop(1, '#6e241c');
    c.fillStyle = coat; c.beginPath();
    c.moveTo(-19, -46); c.quadraticCurveTo(-24, -104, -13, -116); c.lineTo(15, -116);
    c.quadraticCurveTo(25, -100, 20, -46); c.closePath(); c.fill();
    c.fillStyle = '#f2d8a0'; c.fillRect(-19, -58, 40, 6); // belt/sash
    c.fillStyle = '#e8b88a'; c.beginPath(); c.arc(2, -130, 14, 0, 6.29); c.fill(); // head
    c.fillStyle = '#5a4632'; c.beginPath(); c.arc(6, -121, 10, 0.15, 2.6); c.fill(); // beard
    c.fillStyle = '#14100a'; c.beginPath(); c.arc(9, -132, 2, 0, 6.29); c.fill(); // eye
    c.fillStyle = '#2e4a3a'; c.beginPath(); c.ellipse(1, -143, 25, 6, -0.06, 0, 6.29); c.fill(); // hat brim
    c.fillStyle = '#3a5f4a'; c.beginPath(); c.moveTo(-14, -143); c.quadraticCurveTo(-12, -166, 2, -167); c.quadraticCurveTo(16, -166, 15, -143); c.closePath(); c.fill();
    c.fillStyle = '#c98f3a'; c.fillRect(-14, -148, 29, 5); // hat band
    c.strokeStyle = '#8a2e24'; c.lineWidth = 11; c.lineCap = 'round';
    c.beginPath(); c.moveTo(12, -106); c.quadraticCurveTo(38, -96, 52, -84); c.stroke(); // front arm
    c.beginPath(); c.moveTo(8, -100); c.quadraticCurveTo(30, -82, 42, -72); c.stroke(); // rear arm
    c.fillStyle = '#e8b88a'; c.beginPath(); c.arc(52, -84, 6, 0, 6.29); c.arc(42, -72, 6, 0, 6.29); c.fill();
    c.restore();
    // rod (bent under load) + line
    const handX = ax + 52, handY = ay - 84;
    const load = G.phase === 'fighting' ? 0.35 + G.tension / 130 : G.phase === 'charging' ? 0.25 + G.castPower / 160 : 0.12;
    const tipX = handX + 168 - load * 52, tipY = handY - 128 + load * 66;
    c.strokeStyle = '#3a2812'; c.lineWidth = 5; c.lineCap = 'round';
    c.beginPath(); c.moveTo(handX - 26, handY + 20); c.lineTo(handX, handY); c.stroke();
    c.strokeStyle = '#5a3d1a'; c.lineWidth = 3.4; c.beginPath(); c.moveTo(handX, handY);
    c.quadraticCurveTo(handX + 96, handY - 108 + load * 30, tipX, tipY); c.stroke();
    c.fillStyle = '#c98f3a'; c.beginPath(); c.arc(handX + 4, handY + 12, 8, 0, 6.29); c.fill();
    c.fillStyle = '#2a1c0c'; c.beginPath(); c.arc(handX + 4, handY + 12, 3.5, 0, 6.29); c.fill();

    // ---------- HERO FISH / BOBBER / CAST ----------
    const drawLineTo = (x, y, sag) => {
      c.strokeStyle = 'rgba(255,246,220,0.85)'; c.lineWidth = 1.6; c.beginPath();
      c.moveTo(tipX, tipY);
      c.quadraticCurveTo((tipX + x) / 2, (tipY + y) / 2 + sag, x, y); c.stroke();
    };
    const splash = (x, y, s, alpha) => {
      c.strokeStyle = `rgba(220,245,255,${alpha})`; c.lineWidth = 2.2;
      for (let i = 0; i < 3; i++) {
        const r = (16 + i * 17 + Math.sin(t * 5 + i) * 4) * s;
        c.beginPath(); c.ellipse(x, y, r, r * 0.26, 0, 0, 6.29); c.stroke();
      }
      c.fillStyle = `rgba(235,250,255,${alpha})`;
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI, d = (20 + ((i * 29) % 34)) * s, hh = Math.sin(a) * 44 * s * (0.6 + 0.4 * Math.sin(t * 9 + i));
        c.beginPath(); c.arc(x + Math.cos(a) * d * 1.5, y - hh, 2.4 * s, 0, 6.29); c.fill();
      }
    };
    if (G.phase === 'fighting' || G.phase === 'landed') {
      const f = G.fight, sp = DATA.species[f.speciesId];
      const fx = f.x, fy = f.y, len = 120 + Math.min(150, Math.sqrt(f.kg) * 62);
      splash(fx - len * 0.1, SURF - 14, 1.15, 0.85);
      drawLineTo(fx - len * 0.46, fy - 4, 6);
      c.save(); c.translate(fx, fy); c.rotate(f.rot);
      fish(c, 0, 0, len, -1, sp, 1, t * (f.surge > 0 ? 22 : 11));
      c.restore();
      // lure in mouth
      c.fillStyle = '#ffd977'; c.beginPath(); c.arc(fx - len * 0.47, fy + Math.sin(f.rot) * 8, 5, 0, 6.29); c.fill();
      // name plate — clamped below the spot-tab row (DOM #spots: top 196, ~71px
      // tall, so it ends ~y267) so the tabs never cover it, however high the
      // fish leaps; it then sits just above the hero fish.
      const label = `${f.name ? f.name + ' · ' : ''}${sp.name} — ${f.kg.toFixed(2)} kg · ${Math.round(f.cm)} cm`;
      c.font = 'bold 17px Georgia, serif';
      const tw = c.measureText(label).width + 26;
      const lx = Math.max(330, Math.min(900 - tw, fx - tw / 2));
      const ly = Math.max(278, fy - len * 0.42 - 52);
      c.fillStyle = 'rgba(16,12,6,0.88)'; rr(c, lx, ly, tw, 34, 8); c.fill();
      c.strokeStyle = '#ffd977'; c.lineWidth = 1.6; rr(c, lx, ly, tw, 34, 8); c.stroke();
      c.fillStyle = '#ffe9b0'; c.textAlign = 'center'; c.fillText(label, lx + tw / 2, ly + 23); c.textAlign = 'left';
      if (f.surge > 0) {
        // Anchored in the clear band just above the dilemma card (DOM #dilemma:
        // left 300, top 452, width 430, so centred at x515), NOT tied to the
        // fish — fy + 92 put the text inside/behind that card. The dark pill
        // (y404–444, 8px clear of the card) keeps it readable over fish/splash.
        const msg = '⚠ SURGE — BRACE! (release)';
        c.font = 'bold 30px Georgia, serif';
        const mw = c.measureText(msg).width, pw = mw + 36, px = 515 - pw / 2;
        c.fillStyle = 'rgba(70,12,4,0.9)'; rr(c, px, 404, pw, 40, 10); c.fill();
        c.strokeStyle = '#ff7a5c'; c.lineWidth = 2; rr(c, px, 404, pw, 40, 10); c.stroke();
        c.fillStyle = '#ff9a7a'; c.textAlign = 'center';
        c.fillText(msg, 515, 432); c.textAlign = 'left';
      }
    } else if (G.phase === 'waiting' || G.phase === 'bite') {
      const b = G.bobber, dip = G.phase === 'bite' ? 9 + Math.sin(t * 26) * 4 : Math.sin(t * 2.4) * 3;
      drawLineTo(b.x, b.y + dip - 8, 26);
      splash(b.x, SURF - 12, G.phase === 'bite' ? 0.85 : 0.45, G.phase === 'bite' ? 0.95 : 0.5);
      c.fillStyle = '#e8452c'; c.beginPath(); c.arc(b.x, b.y + dip, 9, Math.PI, 0); c.fill();
      c.fillStyle = '#fff3d0'; c.beginPath(); c.arc(b.x, b.y + dip, 9, 0, Math.PI); c.fill();
      c.strokeStyle = '#2a1c0c'; c.lineWidth = 2; c.beginPath(); c.moveTo(b.x, b.y + dip - 9); c.lineTo(b.x, b.y + dip - 22); c.stroke();
      c.fillStyle = '#ffd977'; c.beginPath(); c.arc(b.x, b.y + dip - 25, 4, 0, 6.29); c.fill();
      if (G.phase === 'bite') { // shadow of the fish under the bobber
        fish(c, b.x - 30, SURF + 52, 110, 1, DATA.species[G.pending.speciesId], 0.55, t * 9);
      }
    } else if (G.phase === 'casting') {
      drawLineTo(G.lurePos.x, G.lurePos.y, 4);
      c.fillStyle = '#ffd977'; c.beginPath(); c.arc(G.lurePos.x, G.lurePos.y, 6, 0, 6.29); c.fill();
      c.fillStyle = '#e8452c'; c.beginPath(); c.arc(G.lurePos.x + 7, G.lurePos.y + 4, 4, 0, 6.29); c.fill();
    } else {
      // idle: ambient jumper keeps the lake alive
      const cyc = (t % 11) / 11;
      if (cyc < 0.16) {
        const u = cyc / 0.16, jx = 640 + u * 190, jy = SURF - 16 - Math.sin(u * Math.PI) * 118;
        splash(640, SURF - 14, 0.8, 0.7); splash(830, SURF - 14, 0.8, 0.7 * u);
        c.save(); c.translate(jx, jy); c.rotate(-0.7 + u * 1.4);
        fish(c, 0, 0, 118, 1, DATA.species[28 + (Math.floor(t / 11) % 2)], 1, t * 14);
        c.restore();
      }
      drawLineTo(tipX + 26, SURF - 20 + Math.sin(t * 2) * 3, 30);
    }

    // ---------- FOREGROUND REEDS / CATTAILS ----------
    const reedBank = (x0, n, hBase) => {
      for (let i = 0; i < n; i++) {
        const x = x0 + i * 17 + Math.sin(i * 12.9) * 6, h = hBase + ((i * 37) % 70), sway = Math.sin(t * 1.4 + i) * 7;
        c.strokeStyle = i % 3 ? 'rgba(30,74,52,0.95)' : 'rgba(52,110,66,0.95)';
        c.lineWidth = 4.5; c.lineCap = 'round'; c.beginPath();
        c.moveTo(x, 668); c.quadraticCurveTo(x + sway * 0.4, 668 - h * 0.6, x + sway, 668 - h); c.stroke();
        if (i % 3 === 0) { // cattail head
          c.fillStyle = '#5a3a1a'; rr(c, x + sway - 4.5, 668 - h - 4, 9, 34, 4.5); c.fill();
          c.strokeStyle = '#8a6a3a'; c.lineWidth = 2; c.beginPath(); c.moveTo(x + sway, 668 - h - 4); c.lineTo(x + sway, 668 - h - 22); c.stroke();
        }
        if (i % 4 === 1) { c.fillStyle = 'rgba(70,140,80,0.9)'; c.beginPath(); c.ellipse(x + 14, SURF + 26 + (i % 3) * 9, 17, 6, 0.2, 0, 6.29); c.fill(); } // lily pad
      }
    };
    reedBank(2, 9, 130); reedBank(1136, 9, 118); reedBank(884, 4, 84);
    // lily flowers
    for (const [x, y] of [[168, SURF + 30], [902, SURF + 38], [116, SURF + 52]]) {
      c.fillStyle = '#f2a8c9';
      for (let i = 0; i < 5; i++) { c.beginPath(); c.ellipse(x + Math.cos(i * 1.26) * 6, y + Math.sin(i * 1.26) * 3 - 3, 6, 4, i, 0, 6.29); c.fill(); }
      c.fillStyle = '#ffd977'; c.beginPath(); c.arc(x, y - 3, 3.4, 0, 6.29); c.fill();
    }
    // ---------- ATMOSPHERE ----------
    for (const f of flies) { // fireflies / drifting sparks
      const fx = f.x + Math.sin(t * f.v + f.p) * 26, fy = f.y + Math.cos(t * f.v * 0.8 + f.p) * 15;
      const a = 0.25 + 0.75 * Math.abs(Math.sin(t * 1.8 + f.p * 3));
      const fg2 = c.createRadialGradient(fx, fy, 0.5, fx, fy, 11);
      fg2.addColorStop(0, `rgba(255,230,150,${a})`); fg2.addColorStop(1, 'rgba(255,210,110,0)');
      c.fillStyle = fg2; c.beginPath(); c.arc(fx, fy, 11, 0, 6.29); c.fill();
    }
    if (wth.rain > 0) {
      c.strokeStyle = `rgba(190,220,255,${0.35 * wth.rain + 0.15})`; c.lineWidth = 1.4;
      c.beginPath();
      const n = Math.floor(150 * wth.rain);
      for (let i = 0; i < n; i++) {
        const x = ((i * 83 + t * 320) % (W + 80)) - 40, y = (i * 61 + t * 640) % H;
        c.moveTo(x, y); c.lineTo(x - 5, y + 17);
      }
      c.stroke();
    }
    // weather tint + vignette + surge pulse
    c.fillStyle = wth.tint + (0.05 + wth.rain * 0.08) + ')'; c.fillRect(0, 0, W, H);
    if (G.phase === 'fighting' && G.fight.surge > 0) {
      c.fillStyle = `rgba(232,69,44,${0.05 + 0.05 * Math.sin(t * 16)})`; c.fillRect(0, 0, W, H);
    }
    const vg = c.createRadialGradient(640, 400, 420, 640, 400, 880);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(2,4,12,0.5)');
    c.fillStyle = vg; c.fillRect(0, 0, W, H);
  }
  return { draw, fish, SURF, W, H };
})();
