'use strict';
/* THE LAKE REMEMBERS — game state and rules.
   One law runs everything: a released fish grows 40% overnight and returns
   tomorrow named, to the same spot; every kept fish makes the lake warier,
   and three keeps in a day silence it. All other systems (spots, hours,
   lures, wariness) feed the bite table that law bends. */
(() => {
  const D = window.LAKE_DATA;
  const R = window.LakeRender;
  const A = window.LakeAudio;
  const canvas = document.getElementById('lake');
  const ctx = canvas.getContext('2d');
  const fallback = document.getElementById('fallback');
  if (fallback) fallback.style.display = 'none';

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const speciesById = id => D.species.find(s => s.id === id);

  /* ---------- state ---------- */
  const S = {
    day: 1, clockMin: 6 * 60 + 20, coins: 120,
    caughtTotal: 0, releasedTotal: 0, biggestKg: 0,
    caughtToday: 0, dayCoins: 0, keepsToday: 0, releasesToday: 0,
    wariness: 12, quiet: false,
    spotIdx: 0, rodIdx: 0, lureIdx: 0, lineIdx: 0,
    ownedRods: ['willow'], ownedLures: ['worm'], ownedLines: ['twine'],
    phase: 'idle', panel: null,
    power: 0, powerDir: 1, castT: 0, lurePos: null, bobber: null,
    waitT: 0, biteIn: 0, biteWindow: 0, pendingSpecies: null, pendingNamed: null,
    tension: 0, distance: 0, surge: false, surgeT: 0, dangerT: 0, slackT: 0,
    fightFish: null, catchInfo: null, particles: [],
    logToday: [], returning: [], message: '', subMessage: '', hits: [],
    holding: false, reelClickT: 0, creakT: 0,
  };
  const SAVE_KEY = 'the-lake-remembers-v1';
  const shot = new URLSearchParams(location.search).get('shot');

  function save() {
    if (shot) return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        day: S.day, coins: S.coins, caughtTotal: S.caughtTotal, releasedTotal: S.releasedTotal,
        biggestKg: S.biggestKg, wariness: S.wariness, spotIdx: S.spotIdx,
        rodIdx: S.rodIdx, lureIdx: S.lureIdx, lineIdx: S.lineIdx,
        ownedRods: S.ownedRods, ownedLures: S.ownedLures, ownedLines: S.ownedLines,
        returning: S.returning,
      }));
    } catch (e) { /* private mode: play session-only */ }
  }
  function load() {
    if (shot) return;
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const v = JSON.parse(raw);
      ['day', 'coins', 'caughtTotal', 'releasedTotal', 'biggestKg', 'wariness', 'spotIdx',
        'rodIdx', 'lureIdx', 'lineIdx', 'ownedRods', 'ownedLures', 'ownedLines', 'returning']
        .forEach(k => { if (v[k] !== undefined) S[k] = v[k]; });
    } catch (e) { /* corrupted save: start fresh */ }
  }

  function say(msg, sub) { S.message = msg; S.subMessage = sub || ''; }
  function idleMessage() {
    const spot = D.spots[S.spotIdx];
    if (S.quiet) say('The lake has gone quiet.', 'Three kept today. Release a fish — or wait for tomorrow — to wake it.');
    else say(`Hold SPACE to cast at ${spot.name}.`, `${spot.blurb} · ${D.lures[S.lureIdx].name} on ${D.rods[S.rodIdx].name}`);
  }

  /* ---------- the bite table ---------- */
  function hourNow() { return S.clockMin / 60; }
  function speciesWeight(sp) {
    const spot = D.spots[S.spotIdx];
    if (!sp.spots.includes(spot.id)) return 0;
    const h = hourNow();
    const inHours = h >= sp.hours[0] && h <= sp.hours[1];
    let w = Math.pow(0.42, sp.rare - 1);               // rarity falloff
    if (!inHours) w *= 0.06;                            // wrong hour: a rumour
    else { // dawn/dusk edges bite hardest
      const edge = Math.min(Math.abs(h - sp.hours[0]), Math.abs(h - sp.hours[1]));
      if (edge < 1.2) w *= 1.5;
    }
    if (D.lures[S.lureIdx].fav.includes(sp.id)) w *= 2.1;
    return w;
  }
  function rollSpecies() {
    const table = D.species.map(sp => [sp, speciesWeight(sp)]).filter(([, w]) => w > 0);
    if (!table.length) return D.species[0];
    let total = table.reduce((a, [, w]) => a + w, 0);
    let roll = Math.random() * total;
    for (const [sp, w] of table) { roll -= w; if (roll <= 0) return sp; }
    return table[table.length - 1][0];
  }
  function biteDelay() {
    const spot = D.spots[S.spotIdx];
    const lure = D.lures[S.lureIdx];
    let base = rand(2.6, 6.5);
    base /= spot.bite * lure.bite;
    base *= 1 + (S.wariness / 100) * 2.4;               // a wary lake makes you wait
    if (S.quiet) base *= 4.5;                           // keep 3 = the lake goes quiet
    if (S.pendingNamed) base *= 0.55;                   // it remembers your lure
    return base;
  }

  /* ---------- casting / waiting / bite ---------- */
  function startPower() {
    if (S.phase !== 'idle' || S.panel) return;
    S.phase = 'power'; S.power = 0; S.powerDir = 1;
  }
  function releaseCast() {
    if (S.phase !== 'power') return;
    const rod = D.rods[S.rodIdx];
    const reach = clamp(S.power * rod.cast, 0.08, 1.15);
    const landX = 470 + reach * 640;                    // near reeds -> far shade
    const landY = 612 - reach * 150 + rand(-8, 8);
    S.castFrom = { x: 492, y: 330 };
    S.castTo = { x: clamp(landX, 440, 1180), y: clamp(landY, 440, 640) };
    S.castT = 0; S.phase = 'casting';
    A.cast();
    say(reach > 0.92 ? 'A long throw into the far shade…' : reach > 0.5 ? 'Out past the lily pads…' : 'A short cast to the near reeds…');
  }
  function landCast() {
    S.bobber = { x: S.castTo.x, y: S.castTo.y };
    S.lurePos = null;
    burst(S.bobber.x, S.bobber.y, 16, 0.7);
    A.splash(false);
    // a named fish back at this spot may take the lure itself
    const here = S.returning.filter(f => f.dayAvailable <= S.day && f.spotIdx === S.spotIdx);
    S.pendingNamed = here.length && Math.random() < 0.62 ? here[0] : null;
    S.pendingSpecies = S.pendingNamed ? speciesById(S.pendingNamed.speciesId) : rollSpecies();
    S.biteIn = biteDelay();
    S.waitT = 0;
    S.phase = 'waiting';
    say(S.pendingNamed ? 'Something old is circling your lure…' : 'Now we wait. Watch the bobber.',
      S.quiet ? 'the lake is quiet — bites are rare' : `wariness ${Math.round(S.wariness)}% · ${D.spots[S.spotIdx].name}`);
  }
  function startBite() {
    S.phase = 'bite';
    S.biteWindow = 0.85;                                // seconds to strike
    A.bite();
    burst(S.bobber.x, S.bobber.y, 22, 1);
  }
  function strike() {
    if (S.phase !== 'bite') return;
    const sp = S.pendingSpecies;
    const kg = S.pendingNamed ? S.pendingNamed.kg
      : sp.kg[0] + Math.pow(Math.random(), 1.6) * (sp.kg[1] - sp.kg[0]);
    const tol = D.rods[S.rodIdx].tol * D.lines[S.lineIdx].tol;
    S.fightFish = {
      species: sp, kg, named: S.pendingNamed,
      x: S.bobber.x, y: S.bobber.y + 6,
      len: clamp(190 + kg * 52, 210, 470),
      angle: -0.35, leap: 0, leapT: rand(1.2, 2.4),
      strength: sp.fight * (0.55 + kg / 6) / tol,
    };
    S.distance = clamp((S.bobber.x - 380) / 26, 9, 34);
    S.tension = 46; S.surge = false; S.surgeT = rand(1.6, 3.2);
    S.dangerT = 0; S.slackT = 0;
    S.phase = 'fight';
    A.hook(); A.splash(true);
    burst(S.bobber.x, S.bobber.y, 34, 1.2);
  }
  function missBite(early) {
    A.escape();
    S.phase = 'idle'; S.bobber = null; S.pendingNamed = null;
    say(early ? 'Too eager — you pulled it from its mouth.' : 'Too slow. The bobber settles, empty.',
      'cast again when you are ready');
  }

  /* ---------- the fight ---------- */
  function updateFight(dt) {
    const f = S.fightFish;
    S.surgeT -= dt;
    if (S.surgeT <= 0) {
      S.surge = !S.surge;
      S.surgeT = S.surge ? rand(0.8, 1.5) : rand(1.5, 3.4) / Math.max(0.5, f.strength);
      if (S.surge) { A.surge(); burst(f.x, f.y, 26, 1.1); }
    }
    const pull = (S.surge ? 30 : 11) * f.strength;
    if (S.holding) {
      S.tension += (26 + pull) * dt;
      S.distance -= (S.surge ? 0.7 : 3.4) * dt * (1.25 - clamp(S.tension / 160, 0, 0.6));
      S.reelClickT -= dt;
      if (S.reelClickT <= 0) { A.reel(); S.reelClickT = 0.11; }
    } else {
      S.tension -= 34 * dt;
      S.distance += (S.surge ? 2.6 : 0.55) * dt * f.strength;
    }
    S.tension = clamp(S.tension, 0, 100);
    if (S.tension > 88) {
      S.dangerT += dt;
      S.creakT -= dt;
      if (S.creakT <= 0) { A.creak(); S.creakT = 0.22; }
      if (S.dangerT > 0.85) return loseFish('snap');
    } else S.dangerT = Math.max(0, S.dangerT - dt * 2);
    if (S.tension < 11) {
      S.slackT += dt;
      if (S.slackT > 1.5) return loseFish('slack');
    } else S.slackT = Math.max(0, S.slackT - dt * 2);
    // fish position: distance maps to x, leaps on a timer
    f.leapT -= dt;
    if (f.leapT <= 0) { f.leapT = rand(1.4, 3); A.splash(false); burst(f.x, f.y, 20, 0.9); }
    const leapPhase = clamp(1 - Math.abs(f.leapT - 0.45) / 0.45, 0, 1);
    f.leap = S.surge ? Math.max(leapPhase, 0.55) : leapPhase * 0.8;
    f.x = clamp(360 + S.distance * 24, 430, 1130);
    f.y = 596 - clamp(S.distance, 0, 34) * 2.2;
    f.angle = -0.18 - f.leap * 0.5 + Math.sin(performance.now() / 130) * 0.05;
    if (S.distance <= 1.2) landFish();
  }
  function loseFish(how) {
    if (how === 'snap') { A.snap(); say('The line snaps!', 'ease off when it surges — red means breaking'); }
    else { A.escape(); say('Slack line — the hook shakes free.', 'keep some tension on it, always'); }
    burst(S.fightFish.x, S.fightFish.y, 30, 1.1);
    S.fightFish = null; S.bobber = null; S.pendingNamed = null;
    S.phase = 'idle';
  }
  function individualName() {
    const used = new Set(S.returning.map(f => f.name));
    for (let i = 0; i < 40; i++) {
      const n = pick(D.firstNames);
      const full = Math.random() < 0.45 ? `${n} ${pick(D.epithets)}` : n;
      if (!used.has(full) && !used.has(n)) return full;
    }
    return `${pick(D.firstNames)} the ${S.caughtTotal + 1}th`;
  }
  function landFish() {
    const f = S.fightFish, sp = f.species;
    const name = f.named ? f.named.name : individualName();
    S.catchInfo = {
      species: sp, kg: f.kg, cm: Math.round(18 + Math.cbrt(f.kg) * sp.cmPerKg),
      name, gen: f.named ? f.named.gen : 1,
      coins: Math.max(1, Math.round(f.kg * sp.price)),
      releaseKg: f.kg * 1.4,
      warDelta: Math.round(7 + sp.rare * 1.6),
      named: f.named,
    };
    f.x = 812; f.y = 548; f.angle = -0.42; f.leap = 1;
    f.len = clamp(300 + f.kg * 46, 330, 470);
    S.tension = 62; S.surge = false;
    S.phase = 'catch';
    A.caught(); A.splash(true);
    burst(f.x, f.y + 8, 44, 1.3);
  }
  function decide(keep) {
    if (S.phase !== 'catch' || !S.catchInfo) return;
    const c = S.catchInfo;
    S.caughtTotal++; S.caughtToday++;
    S.biggestKg = Math.max(S.biggestKg, c.kg);
    if (c.named) S.returning = S.returning.filter(f => f !== c.named);
    if (keep) {
      S.coins += c.coins; S.dayCoins += c.coins; S.keepsToday++;
      S.wariness = clamp(S.wariness + c.warDelta, 0, 100);
      if (S.keepsToday >= 3) S.quiet = true;
      S.logToday.push({ speciesId: c.species.id, speciesName: c.species.name, name: c.named ? c.name : null, kg: c.kg, cm: c.cm, action: 'keep', coins: c.coins });
      A.coins();
      say(`Kept: +${c.coins} coins. The lake noticed.`,
        S.quiet ? 'three kept — THE LAKE GOES QUIET until a release or tomorrow' : `wariness ${Math.round(S.wariness)}% · keeps today ${S.keepsToday}/3`);
    } else {
      S.releasesToday++; S.releasedTotal++;
      S.wariness = clamp(S.wariness - 6, 0, 100);
      if (S.quiet) S.quiet = false;
      S.returning.push({
        name: c.name, speciesId: c.species.id, kg: c.releaseKg,
        gen: c.gen + 1, spotIdx: S.spotIdx, dayAvailable: S.day + 1,
      });
      S.logToday.push({ speciesId: c.species.id, speciesName: c.species.name, name: c.name, kg: c.kg, cm: c.cm, action: 'release', releaseKg: c.releaseKg });
      A.release();
      say(`${c.name} slides back into the dark.`, `tomorrow: ${c.releaseKg.toFixed(1)} kg at ${D.spots[S.spotIdx].name} · wariness ${Math.round(S.wariness)}%`);
    }
    S.catchInfo = null; S.fightFish = null; S.bobber = null; S.pendingNamed = null;
    S.phase = 'idle';
    save();
  }

  /* ---------- day loop ---------- */
  function endDay() {
    S.phase = 'dayend'; S.panel = null;
    A.night();
  }
  function nextDay() {
    S.day++;
    S.clockMin = 6 * 60;
    S.caughtToday = 0; S.dayCoins = 0; S.keepsToday = 0; S.releasesToday = 0;
    S.logToday = [];
    S.quiet = false;
    S.wariness = clamp(S.wariness * 0.55, 4, 100);     // the lake half-forgives overnight
    S.phase = 'idle'; S.bobber = null; S.fightFish = null; S.catchInfo = null;
    const back = S.returning.filter(f => f.dayAvailable === S.day);
    say(`Day ${S.day}. Dawn on the water.`,
      back.length ? `${back.map(f => `${f.name} (${f.kg.toFixed(1)} kg)`).join(', ')} returned — hunt them at their spots`
        : 'release a fish today and tomorrow has a name in it');
    save();
  }

  /* ---------- particles ---------- */
  function burst(x, y, n, scale) {
    for (let i = 0; i < n; i++) {
      const a = -Math.PI * (0.1 + Math.random() * 0.8), v = rand(60, 300) * (scale || 1);
      S.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: rand(1.4, 3.6), life: rand(0.5, 1) });
    }
  }
  function updateParticles(dt) {
    S.particles = S.particles.filter(p => p.life > 0);
    S.particles.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 640 * dt; p.life -= dt * 1.1; });
  }

  /* ---------- shop ---------- */
  function buyOrEquip(kind, idx) {
    const table = kind === 'rod' ? D.rods : kind === 'lure' ? D.lures : D.lines;
    const owned = kind === 'rod' ? S.ownedRods : kind === 'lure' ? S.ownedLures : S.ownedLines;
    const item = table[idx];
    if (!owned.includes(item.id)) {
      if (S.coins < item.price) { A.denied(); return; }
      S.coins -= item.price; owned.push(item.id); A.buy();
    } else A.click();
    if (kind === 'rod') S.rodIdx = idx;
    if (kind === 'lure') S.lureIdx = idx;
    if (kind === 'line') S.lineIdx = idx;
    save();
  }

  /* ---------- input ---------- */
  function press() {
    A.unlock();
    if (S.panel || S.phase === 'dayend') return;
    if (S.phase === 'idle') startPower();
    else if (S.phase === 'bite') strike();
    else if (S.phase === 'waiting') missBite(true);
    S.holding = true;
  }
  function release() {
    S.holding = false;
    if (S.phase === 'power') releaseCast();
  }
  window.addEventListener('keydown', e => {
    if (e.repeat) return;
    const k = e.key.toLowerCase();
    if (k === ' ') { e.preventDefault(); press(); }
    else if (k >= '1' && k <= '6' && (S.phase === 'idle' || S.phase === 'waiting')) {
      S.spotIdx = Number(k) - 1; A.unlock(); A.click();
      if (S.phase === 'idle') idleMessage();
    }
    else if (k === 'q' || k === 'e') {
      const ownedIdx = D.lures.map((l, i) => S.ownedLures.includes(l.id) ? i : -1).filter(i => i >= 0);
      const pos = ownedIdx.indexOf(S.lureIdx);
      S.lureIdx = ownedIdx[(pos + (k === 'e' ? 1 : ownedIdx.length - 1)) % ownedIdx.length];
      A.click(); if (S.phase === 'idle') idleMessage();
    }
    else if (k === 'l') { S.panel = S.panel === 'log' ? null : 'log'; A.click(); }
    else if (k === 's') { S.panel = S.panel === 'shop' ? null : 'shop'; A.click(); }
    else if (k === 'escape') S.panel = null;
    else if (k === 'k') decide(true);
    else if (k === 'r') decide(false);
    else if (k === 'enter' && S.phase === 'dayend') nextDay();
  });
  window.addEventListener('keyup', e => { if (e.key === ' ') release(); });
  function canvasPos(e) {
    const rect = canvas.getBoundingClientRect();
    return { x: (e.clientX - rect.left) * (1280 / rect.width), y: (e.clientY - rect.top) * (800 / rect.height) };
  }
  canvas.addEventListener('pointerdown', e => {
    const p = canvasPos(e);
    A.unlock();
    const hit = [...S.hits].reverse().find(h => p.x >= h.x && p.x <= h.x + h.w && p.y >= h.y && p.y <= h.y + h.h);
    if (hit) {
      if (hit.action === 'keep') return decide(true);
      if (hit.action === 'release') return decide(false);
      if (hit.action === 'spot') { S.spotIdx = hit.data; A.click(); if (S.phase === 'idle') idleMessage(); return; }
      if (hit.action === 'log') { S.panel = S.panel === 'log' ? null : 'log'; A.click(); return; }
      if (hit.action === 'shop') { S.panel = S.panel === 'shop' ? null : 'shop'; A.click(); return; }
      if (hit.action === 'buy') return buyOrEquip(hit.data.kind, hit.data.idx);
      if (hit.action === 'nextday') return nextDay();
    }
    if (S.panel) { S.panel = null; return; }
    press();
  });
  window.addEventListener('pointerup', release);

  /* ---------- shot modes: deterministic, frozen frame ---------- */
  function setupShot(name) {
    S.day = 3; S.clockMin = 18 * 60 + 42; S.coins = 1240;
    S.caughtTotal = 23; S.releasedTotal = 9; S.biggestKg = 3.1;
    S.caughtToday = 7; S.dayCoins = 412; S.keepsToday = 2; S.releasesToday = 3;
    S.wariness = 38; S.spotIdx = 0; S.rodIdx = 2; S.lureIdx = 1; S.lineIdx = 1;
    S.ownedRods = ['willow', 'dockrod', 'pine'];
    S.ownedLures = ['worm', 'minnow', 'frog', 'spinner'];
    S.ownedLines = ['twine', 'mono'];
    const bass = speciesById('bass');
    S.logToday = [
      { speciesId: 'perch', speciesName: 'Yellow Perch', name: null, kg: 0.6, cm: 28, action: 'keep', coins: 20 },
      { speciesId: 'bass', speciesName: 'Largemouth Bass', name: 'Moss', kg: 1.5, cm: 40, action: 'release', releaseKg: 2.1 },
      { speciesId: 'rainbow', speciesName: 'Rainbow Trout', name: null, kg: 1.1, cm: 41, action: 'keep', coins: 79 },
      { speciesId: 'crappie', speciesName: 'Black Crappie', name: null, kg: 0.8, cm: 33, action: 'keep', coins: 35 },
      { speciesId: 'pike', speciesName: 'Northern Pike', name: 'Sable', kg: 3.1, cm: 76, action: 'release', releaseKg: 4.3 },
      { speciesId: 'bluegill', speciesName: 'Bluegill', name: null, kg: 0.4, cm: 24, action: 'keep', coins: 11 },
      { speciesId: 'walleye', speciesName: 'Walleye', name: null, kg: 2.2, cm: 52, action: 'keep', coins: 141 },
    ];
    S.returning = [
      { name: 'Moss', speciesId: 'bass', kg: 2.1, gen: 2, spotIdx: 0, dayAvailable: 4 },
      { name: 'Sable', speciesId: 'pike', kg: 4.3, gen: 2, spotIdx: 0, dayAvailable: 4 },
      { name: 'Old Fen', speciesId: 'catfish', kg: 5.6, gen: 3, spotIdx: 4, dayAvailable: 4 },
      { name: 'Willa', speciesId: 'koi', kg: 2.8, gen: 2, spotIdx: 5, dayAvailable: 3 },
    ];
    if (name === 'cover') {
      S.phase = 'catch'; S.tension = 62;
      S.fightFish = { species: bass, kg: 2.1, x: 812, y: 548, len: 430, angle: -0.42, leap: 1 };
      S.catchInfo = { species: bass, kg: 2.1, cm: 44, name: 'Old Bram', gen: 2, coins: 84, releaseKg: 2.9, warDelta: 12 };
    } else if (name === 'fight') {
      const pike = speciesById('pike');
      S.phase = 'fight'; S.tension = 93; S.surge = true; S.distance = 17;
      S.fightFish = { species: pike, kg: 4.3, x: 768, y: 552, len: 470, angle: -0.55, leap: 0.9 };
      say('Sable is running for the deep!', '');
    } else if (name === 'log') {
      S.phase = 'idle'; S.panel = 'log'; idleMessage();
    } else if (name === 'shop') {
      S.phase = 'idle'; S.panel = 'shop'; idleMessage();
    }
  }

  /* ---------- main loop ---------- */
  window.__lake = S; // state handle for playtests and debugging
  load();
  if (shot) setupShot(shot); else idleMessage();
  let last = performance.now();
  const frozenT = 12.34;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!shot) {
      // clock: a full day in about six real minutes, pauses in panels
      if (!S.panel && S.phase !== 'dayend') {
        S.clockMin += dt * (960 / 360);
        if (S.clockMin >= 22 * 60 && S.phase !== 'catch' && S.phase !== 'fight') endDay();
      }
      if (S.phase === 'power') {
        S.power += S.powerDir * dt * 0.85;
        if (S.power >= 1) { S.power = 1; S.powerDir = -1; }
        if (S.power <= 0) { S.power = 0; S.powerDir = 1; }
      } else if (S.phase === 'casting') {
        S.castT += dt / 0.85;
        const u = clamp(S.castT, 0, 1);
        S.lurePos = {
          x: lerp(S.castFrom.x, S.castTo.x, u),
          y: lerp(S.castFrom.y, S.castTo.y, u) - Math.sin(u * Math.PI) * 150,
        };
        if (u >= 1) landCast();
      } else if (S.phase === 'waiting') {
        S.waitT += dt;
        if (S.waitT >= S.biteIn) startBite();
      } else if (S.phase === 'bite') {
        S.biteWindow -= dt;
        if (S.biteWindow <= 0) missBite(false);
      } else if (S.phase === 'fight') {
        updateFight(dt);
      }
      updateParticles(dt);
      R.draw(ctx, S, now / 1000);
    } else {
      R.draw(ctx, S, frozenT);
    }
    requestAnimationFrame(frame);
  }
  const lerp = (a, b, t) => a + (b - a) * t;
  requestAnimationFrame(frame);
})();
