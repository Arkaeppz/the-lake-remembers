// THE LAKE REMEMBERS — game state + mechanics.
// Law: RELEASE = +40% TOMORROW (named, same spot) · KEEP 3 = THE LAKE GOES QUIET.
'use strict';
const $id = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rand = (a, b) => a + Math.random() * (b - a);
const SAVE_KEY = 'lake-remembers-v2';
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');

let G = null;
function newFight(speciesId, kg, name, spot, returning, ledgerRef) {
  const sp = DATA.species[speciesId];
  return { speciesId, kg, cm: sp.cmK * Math.cbrt(kg), name: name || null, spot,
    returning: !!returning, ledgerRef: ledgerRef || null,
    coins: Math.max(3, Math.round(kg * sp.priceKg * (0.9 + sp.rarity * 0.06))),
    stamina: 100, dist: 12 + kg * 0.7, x: 585, y: 392, rot: -0.35, surge: 0, surgeIn: rand(3.5, 6) };
}
function ledgerEntry(name, speciesId, kg, spot, returnDay) {
  return { name, speciesId, kg, tomorrowKg: kg * 1.4, spot, returnDay };
}
function seedState() {
  const ledger = [
    ledgerEntry('OLD MOSS', 4, 3.44, 4, 5),
    ledgerEntry('PEARL', 5, 1.86, 2, 5),
    ledgerEntry('CAPTAIN', 8, 2.95, 1, 5),
  ];
  const g = {
    day: 4, clock: 18.72, coins: 586, weather: 0,
    caughtToday: 6, keptToday: 1, releasedToday: 5, earnedToday: 214, quota: 300,
    bestKg: 4.82, streak: 3, dayWorth: 0,
    spot: 0, lure: 6, rod: 2, line: 2,
    lureStock: [9, 12, 6, 4, 8, 5, 3, 4, 3, 2, 4, 2, 1, 5],
    ownedRods: [0, 1, 2], ownedLines: [0, 1, 2],
    wariness: [0.08, 0.22, 0.05, 0.31, 0.12, 0.18, 0.40],
    ledger,
    log: [
      { name: 'CAPTAIN', speciesId: 8, kg: 2.95, cm: 53, action: 'released', coins: 0 },
      { name: null, speciesId: 2, kg: 0.92, cm: 35, action: 'kept', coins: 15 },
      { name: 'PEARL', speciesId: 5, kg: 1.86, cm: 49, action: 'released', coins: 0 },
      { name: 'OLD MOSS', speciesId: 4, kg: 3.44, cm: 57, action: 'released', coins: 0 },
      { name: null, speciesId: 15, kg: 0.64, cm: 30, action: 'released', coins: 0 },
    ],
    creel: [{ coins: 92 }, { coins: 45 }],
    activeContracts: [1, 10, 14],
    contractProgress: { 1: 1, 10: 7.4, 14: 3 },
    doneContracts: [0, 6, 12],
    rivalCoins: [612, 438, 701, 529, 664, 471],
    phase: 'fighting', paused: false, holding: false, steer: 0, steerOff: 0,
    castPower: 0, castDir: 1, castT: 0, castFrom: null, castTo: null,
    lurePos: { x: 0, y: 0 }, bobber: { x: 640, y: Render.SURF - 14 },
    pending: null, biteTimer: 0, biteWindow: 0, tension: 58, breakMeter: 0,
    lastHook: 'PERFECT hook!', forecast: DATA.spots.map(() => 50),
    fight: null, weatherHour: 18, nameCursor: 3,
  };
  g.fight = newFight(30, 2.84, null, 0, false);
  g.fight.stamina = 46; g.fight.dist = 9.4;
  return g;
}
function save() {
  try {
    const { phase, fight, pending, holding, paused, ...rest } = G;
    localStorage.setItem(SAVE_KEY, JSON.stringify(rest));
  } catch (e) { /* storage unavailable: play session-only */ }
}
function load() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const g = Object.assign(seedState(), JSON.parse(raw));
    g.phase = 'idle'; g.fight = null; g.pending = null; g.holding = false; g.paused = false;
    return g;
  } catch (e) { return null; }
}

// ---------- the law, as arithmetic ----------
function timeKey(h) { return h < 7.5 ? 'dawn' : h < 16.5 ? 'day' : h < 19.5 ? 'dusk' : 'night'; }
function biteRate(spotIdx) {
  const spot = DATA.spots[spotIdx], wth = DATA.weather[G.weather], lure = DATA.lures[G.lure];
  const pool = spot.species.map(id => DATA.species[id]);
  const timeFrac = pool.filter(s => s.time === timeKey(G.clock)).length / Math.max(1, pool.length);
  const lureFrac = pool.filter(s => s.lures.includes(G.lure)).length / Math.max(1, pool.length);
  let rate = spot.baseBite * wth.biteMult * (0.82 + timeFrac * 0.45);
  rate *= 1 - G.wariness[spotIdx] * 0.78;                    // kept fish make a spot wary
  if (G.keptToday >= 3) rate *= 0.22;                        // KEEP 3 = THE LAKE GOES QUIET
  rate += lure.attract * 100 * (0.35 + lureFrac) + DATA.lines[G.line].stealth * 100;
  return clamp(rate, 3, 96);
}
function refreshForecast() { G.forecast = DATA.spots.map((_, i) => biteRate(i)); }
function creelValue() { return G.creel.reduce((a, c) => a + c.coins, 0); }
function refreshWorth() {
  const growth = G.ledger.reduce((a, f) => a + (f.tomorrowKg - f.kg) * DATA.species[f.speciesId].priceKg, 0);
  G.dayWorth = Math.round(G.earnedToday + growth);
}
function pickFish(spotIdx) {
  // a named fish that returned today may be waiting at its spot
  const due = G.ledger.filter(f => f.spot === spotIdx && f.returnDay <= G.day);
  if (due.length && Math.random() < 0.5) {
    const f = due[Math.floor(Math.random() * due.length)];
    return { speciesId: f.speciesId, kg: f.kg, name: f.name, returning: true, ledgerRef: f };
  }
  const lure = DATA.lures[G.lure], tk = timeKey(G.clock);
  const pool = DATA.spots[spotIdx].species.map(id => DATA.species[id]);
  const weights = pool.map(s =>
    Math.pow(6 - s.rarity, 1.7) *
    (s.lures.includes(G.lure) ? 2.4 : 1) *
    (s.time === tk ? 1.9 : 1) *
    (1 + lure.rarityBias * s.rarity * 0.55));
  let roll = Math.random() * weights.reduce((a, b) => a + b, 0), sp = pool[0];
  for (let i = 0; i < pool.length; i++) { roll -= weights[i]; if (roll <= 0) { sp = pool[i]; break; } }
  const kg = sp.minKg + (sp.maxKg - sp.minKg) * Math.pow(Math.random(), 1.7 - lure.rarityBias * 0.8);
  return { speciesId: sp.id, kg: Math.round(kg * 100) / 100, name: null, returning: false, ledgerRef: null };
}
function unusedName() {
  const used = new Set(G.ledger.map(f => f.name));
  for (let i = 0; i < DATA.fishNames.length; i++) {
    const n = DATA.fishNames[(G.nameCursor + i) % DATA.fishNames.length];
    if (!used.has(n)) { G.nameCursor = (G.nameCursor + i + 1) % DATA.fishNames.length; return n; }
  }
  return 'OLD FRIEND';
}

// ---------- actions ----------
function press() {
  SFX.ensure();
  if (G.paused) return;
  G.holding = true;
  if (G.phase === 'idle') {
    if (G.lureStock[G.lure] <= 0) { HUD.toast(`🪱 Out of ${DATA.lures[G.lure].name}! Buy more in the SHOP (S).`); SFX.deny(); G.holding = false; return; }
    G.phase = 'charging'; G.castPower = 0; G.castDir = 1;
  } else if (G.phase === 'bite') {
    hook();
  } else if (G.phase === 'waiting') {
    G.phase = 'idle'; G.pending = null; HUD.toast('Reeled in. The lake waits.'); SFX.ui();
  }
}
function releasePress() {
  G.holding = false;
  if (G.phase === 'charging' && !G.paused) cast();
}
function cast() {
  G.lureStock[G.lure]--;
  const rod = DATA.rods[G.rod];
  const dist = 300 + G.castPower * 4.6 * rod.power;
  G.castFrom = { x: 402, y: 292 };
  G.castTo = { x: clamp(248 + dist, 400, 905), y: Render.SURF - 14 };
  G.castT = 0; G.phase = 'casting';
  G.pending = pickFish(G.spot);
  SFX.cast();
}
function landBobber() {
  G.bobber = { x: G.castTo.x, y: Render.SURF - 14 };
  G.phase = 'waiting';
  const rate = biteRate(G.spot);
  G.biteTimer = clamp(15 - rate / 7.5, 2.0, 11) * rand(0.45, 1.35);
  SFX.splash(false);
}
function hook() {
  const react = 1.15 - G.biteWindow;
  const quality = react < 0.35 ? 'PERFECT' : react < 0.75 ? 'GREAT' : 'LATE';
  G.lastHook = quality + ' hook!';
  const p = G.pending;
  G.fight = newFight(p.speciesId, p.kg, p.name, G.spot, p.returning, p.ledgerRef);
  if (p.ledgerRef) G.ledger = G.ledger.filter(f => f !== p.ledgerRef);
  G.fight.stamina = quality === 'PERFECT' ? 78 : quality === 'GREAT' ? 90 : 100;
  G.tension = quality === 'PERFECT' ? 52 : 38;
  G.breakMeter = 0; G.phase = 'fighting'; G.pending = null;
  SFX.hook(quality === 'PERFECT'); SFX.splash(true);
  HUD.toast(`${quality} HOOK! ${p.name ? '“' + p.name + '” is back — and bigger!' : DATA.species[p.speciesId].name + ' on the line!'}`);
}
function resolveCatch(keep) {
  if (G.phase !== 'landed') return;
  const f = G.fight, sp = DATA.species[f.speciesId];
  G.caughtToday++;
  G.bestKg = Math.max(G.bestKg, f.kg);
  if (keep) {
    G.keptToday++; G.streak = 0;
    G.creel.push({ coins: f.coins });
    G.earnedToday += f.coins;
    G.wariness[f.spot] = clamp(G.wariness[f.spot] + 0.16, 0, 0.85);
    G.log.unshift({ name: f.name, speciesId: f.speciesId, kg: f.kg, cm: f.cm, action: 'kept', coins: f.coins });
    SFX.coins();
    HUD.toast(G.keptToday >= 3
      ? `🤫 Kept ${f.coins}c — that's 3. THE LAKE GOES QUIET. Bite rates crash.`
      : `💰 Kept for ${f.coins}c (in creel — SELL ALL to cash). ${DATA.spots[f.spot].name} grows wary.`);
  } else {
    G.releasedToday++; G.streak++;
    const name = f.name || unusedName();
    G.ledger.unshift(ledgerEntry(name, f.speciesId, f.kg, f.spot, G.day + 1));
    G.wariness[f.spot] = clamp(G.wariness[f.spot] - 0.12, 0, 0.85);
    const bonus = G.streak >= 2 ? G.streak * 5 : 0;
    G.coins += bonus; G.earnedToday += bonus;
    G.log.unshift({ name, speciesId: f.speciesId, kg: f.kg, cm: f.cm, action: 'released', coins: 0 });
    SFX.release();
    HUD.toast(`↩ “${name}” released at ${f.kg.toFixed(2)} kg — returns tomorrow at ${(f.kg * 1.4).toFixed(2)} kg (+40%)${bonus ? ` · streak bonus +${bonus}c` : ''}`);
  }
  progressContracts(f, keep);
  G.fight = null; G.phase = 'idle'; G.tension = 0;
  refreshForecast(); refreshWorth(); save(); HUD.update(G);
}
function progressContracts(f, keep) {
  for (const cid of [...G.activeContracts]) {
    const ct = DATA.contracts[cid];
    let add = 0;
    if (ct.kind === 'species' && ct.speciesId === f.speciesId && (keep || ct.id === 9)) add = 1;
    else if (ct.kind === 'count') add = 1;
    else if (ct.kind === 'weight' && keep) add = f.kg;
    else if (ct.kind === 'release' && !keep && (ct.speciesId < 0 || ct.speciesId === f.speciesId)) add = 1;
    if (!add) continue;
    G.contractProgress[cid] = (G.contractProgress[cid] || 0) + add;
    if (G.contractProgress[cid] >= ct.target) {
      G.coins += ct.reward; G.earnedToday += ct.reward;
      G.doneContracts.push(cid);
      G.activeContracts = G.activeContracts.filter(x => x !== cid);
      const next = DATA.contracts.find(c => !G.doneContracts.includes(c.id) && !G.activeContracts.includes(c.id));
      if (next) { G.activeContracts.push(next.id); G.contractProgress[next.id] = 0; }
      SFX.fanfare();
      HUD.toast(`📜 Contract complete: ${ct.title} — +${ct.reward}c!`, 3400);
    }
  }
}
function lineBreak() {
  const f = G.fight;
  if (f.ledgerRef) G.ledger.unshift(f.ledgerRef); // named fish escapes, still remembered
  SFX.snap();
  HUD.toast(`💥 LINE SNAPPED! The ${DATA.species[f.speciesId].name} (${f.kg.toFixed(2)} kg) escapes. Brace during surges — release to let tension fall.`, 3400);
  G.fight = null; G.phase = 'idle'; G.tension = 0; G.streak = 0;
  refreshForecast(); HUD.update(G);
}
function sellAll() {
  const v = creelValue();
  if (!v) { HUD.toast('Creel is empty — keep a fish first, or release it and meet it bigger tomorrow.'); SFX.deny(); return; }
  G.coins += v; G.creel = []; SFX.coins();
  HUD.toast(`💰 Sold the creel for ${v}c. Coins: ${G.coins}.`);
  save(); HUD.update(G);
}
function openShop() {
  if (G.paused && SHOT !== 'shop') return;
  G.paused = true; SFX.ui();
  HUD.showShop(G, buy, closeShop);
}
function closeShop() { G.paused = false; HUD.hideOverlay(); HUD.update(G); }
function buy(kind, id) {
  SFX.ensure();
  if (kind === 'rod') {
    if (G.ownedRods.includes(id)) { G.rod = id; HUD.toast(`🎣 Equipped ${DATA.rods[id].name}.`); }
    else if (G.coins >= DATA.rods[id].price) { G.coins -= DATA.rods[id].price; G.ownedRods.push(id); G.rod = id; SFX.buy(); HUD.toast(`🎣 Bought & equipped ${DATA.rods[id].name}!`); }
    else { SFX.deny(); return; }
  } else if (kind === 'line') {
    if (G.ownedLines.includes(id)) { G.line = id; HUD.toast(`🧵 Equipped ${DATA.lines[id].name}.`); }
    else if (G.coins >= DATA.lines[id].price) { G.coins -= DATA.lines[id].price; G.ownedLines.push(id); G.line = id; SFX.buy(); HUD.toast(`🧵 Bought & equipped ${DATA.lines[id].name}!`); }
    else { SFX.deny(); return; }
  } else if (kind === 'lure') {
    if (G.coins >= DATA.lures[id].price) { G.coins -= DATA.lures[id].price; G.lureStock[id] += 5; SFX.buy(); HUD.toast(`${DATA.lures[id].icon} +5 ${DATA.lures[id].name} (stock ×${G.lureStock[id]}).`); }
    else { SFX.deny(); return; }
  }
  refreshForecast(); save(); HUD.update(G); HUD.showShop(G, buy, closeShop);
}
function endDay() {
  if (G.phase === 'fighting' || G.phase === 'landed') { HUD.toast('Land this fish first — the lake is watching.'); return; }
  G.paused = true; SFX.fanfare();
  HUD.showSummary(G, nextDay);
}
function nextDay() {
  G.day++; G.clock = 6.4; G.weatherHour = 6;
  const roll = Math.random();
  G.weather = roll < 0.3 ? 0 : roll < 0.55 ? 1 : roll < 0.75 ? 2 : roll < 0.92 ? 3 : 4;
  G.rivalCoins = G.rivalCoins.map((c, i) => c + Math.round(DATA.rivals[i].pace * rand(0.7, 1.4)));
  G.wariness = G.wariness.map(w => w * 0.45);
  // THE LAW: named fish return +40% heavier, at the same spot
  for (const f of G.ledger) if (f.returnDay <= G.day) { f.kg = Math.round(f.tomorrowKg * 100) / 100; f.tomorrowKg = f.kg * 1.4; }
  G.caughtToday = 0; G.keptToday = 0; G.releasedToday = 0; G.earnedToday = 0;
  G.quota += 40; G.log = []; G.phase = 'idle'; G.fight = null; G.paused = false;
  HUD.hideOverlay();
  const due = G.ledger.filter(f => f.returnDay <= G.day);
  HUD.toast(due.length
    ? `☀️ Day ${G.day} · ${DATA.weather[G.weather].icon} ${DATA.weather[G.weather].name} — ${due.map(f => '“' + f.name + '” (' + f.kg.toFixed(2) + ' kg)').join(', ')} returned +40%!`
    : `☀️ Day ${G.day} · ${DATA.weather[G.weather].icon} ${DATA.weather[G.weather].name}. The lake is calm again.`, 4200);
  refreshForecast(); refreshWorth(); save(); HUD.update(G);
}

// ---------- per-frame update ----------
function update(dt, t) {
  if (G.paused) return;
  G.clock += dt / 150; // one game hour per 150 seconds
  const hr = Math.floor(G.clock);
  if (hr !== G.weatherHour) {
    G.weatherHour = hr;
    if (Math.random() < 0.3) {
      G.weather = Math.floor(Math.random() * DATA.weather.length);
      HUD.toast(`${DATA.weather[G.weather].icon} Weather shifts: ${DATA.weather[G.weather].name} (bite ×${DATA.weather[G.weather].biteMult}).`);
    }
    refreshForecast();
  }
  if (G.clock >= 21 && G.phase !== 'fighting' && G.phase !== 'landed') { G.clock = 21; endDay(); return; }

  if (G.phase === 'charging') {
    G.castPower += G.castDir * dt * 95;
    if (G.castPower >= 100) { G.castPower = 100; G.castDir = -1; }
    if (G.castPower <= 0) { G.castPower = 0; G.castDir = 1; }
  } else if (G.phase === 'casting') {
    G.castT += dt / 0.75;
    const u = Math.min(1, G.castT);
    G.lurePos.x = G.castFrom.x + (G.castTo.x - G.castFrom.x) * u;
    G.lurePos.y = G.castFrom.y + (G.castTo.y - G.castFrom.y) * u - Math.sin(u * Math.PI) * 130;
    if (u >= 1) landBobber();
  } else if (G.phase === 'waiting') {
    G.biteTimer -= dt;
    if (G.biteTimer <= 0) {
      G.phase = 'bite'; G.biteWindow = 1.15;
      SFX.bite(); HUD.biteFlash(G.bobber.x - 12, G.bobber.y - 96);
    }
  } else if (G.phase === 'bite') {
    G.biteWindow -= dt;
    if (G.biteWindow <= 0) {
      G.phase = 'idle'; G.pending = null;
      HUD.toast('Too slow — it felt the hook and left. Watch for the ❗.');
      SFX.deny();
    }
  } else if (G.phase === 'fighting') {
    const f = G.fight, rod = DATA.rods[G.rod], line = DATA.lines[G.line];
    // surge cycle
    if (f.surge > 0) { f.surge -= dt; }
    else { f.surgeIn -= dt; if (f.surgeIn <= 0) { f.surge = rand(1.1, 1.6); f.surgeIn = rand(3.2, 6); SFX.surge(); } }
    const green = G.tension >= 38 && G.tension <= 72;
    const pull = 7 + f.kg * 1.15 * (f.stamina / 100) + (f.surge > 0 ? 30 : 0);
    if (G.holding) {
      G.tension += (30 / rod.control + pull * (f.surge > 0 ? 1.15 : 0.35)) * dt;
      f.dist -= 2.3 * rod.reel * (green ? 1.55 : 0.65) * dt;
      f.stamina -= (green ? 10.5 : 3.5) * dt;
      if (Math.random() < dt * 9) SFX.reel();
    } else {
      G.tension -= (f.surge > 0 ? 46 : 38) * dt;   // brace: let the surge burn itself out
      f.stamina = Math.min(100, f.stamina - (f.surge > 0 ? 4.5 : -1.6) * dt);
      if (f.surge > 0) f.dist += 0.55 * dt;
    }
    // steering A/D works the fish toward the dock and bleeds tension
    G.steerOff = clamp(G.steerOff + G.steer * 150 * dt, -95, 95);
    if (G.steer !== 0) G.tension -= 7 * dt;
    G.steerOff *= Math.pow(0.4, dt);
    const overload = f.kg > line.strength ? (f.kg - line.strength) * 1.6 : 0;
    G.tension = clamp(G.tension + overload * dt * (G.holding ? 1 : 0.2), 0, 112);
    if (G.tension > 92) { G.breakMeter += dt; if (G.breakMeter > 0.7) { lineBreak(); return; } }
    else G.breakMeter = Math.max(0, G.breakMeter - dt * 1.6);
    // fish motion: leaping arc, thrashing harder on surge
    f.x = 585 + Math.sin(t * 0.85) * 66 + G.steerOff;
    f.y = 404 - Math.abs(Math.sin(t * 1.65)) * 52;
    f.rot = Math.cos(t * 1.65) * 0.55 * (f.surge > 0 ? 1.5 : 1);
    if (f.stamina <= 0 || f.dist <= 0.5) {
      f.stamina = Math.max(0, f.stamina); f.dist = Math.max(0, f.dist);
      G.phase = 'landed'; G.tension = 24;
      f.x = 568; f.y = 414; f.rot = -0.18;
      SFX.land();
      HUD.toast(`🎉 Landed! Now the choice the whole lake remembers: KEEP ${f.coins}c, or RELEASE and meet it at ${(f.kg * 1.4).toFixed(2)} kg tomorrow.`, 4200);
      HUD.update(G);
    }
  } else if (G.phase === 'landed') {
    G.fight.y = 414 + Math.sin(t * 6) * 4;
    G.fight.rot = -0.18 + Math.sin(t * 6) * 0.08;
  }
}

// ---------- boot ----------
function boot() {
  G = (!SHOT && !params.has('reset')) ? (load() || seedState()) : seedState();
  if (SHOT === 'fight') {
    G.tension = 79; G.fight.stamina = 33; G.fight.surge = 99; G.fight.dist = 6.8;
  }
  HUD.init({
    onSpot: i => { SFX.ensure(); SFX.ui(); G.spot = i; refreshForecast(); HUD.update(G); },
    onLure: i => { SFX.ensure(); SFX.ui(); G.lure = i; refreshForecast(); HUD.update(G); },
    onKeep: () => resolveCatch(true),
    onRelease: () => resolveCatch(false),
    onShop: openShop, onSellAll: sellAll, onEndDay: endDay,
  });
  refreshForecast(); refreshWorth(); HUD.update(G);
  if (SHOT === 'log') { $id('ledgerPanel').classList.add('expanded'); $id('logPanel').classList.add('expanded'); }
  if (SHOT === 'shop') openShop();
  if (SHOT) G.paused = true; // screenshot poses hold still (render still animates)
  if (!SHOT) HUD.toast('🏮 “Old Lantern Koi” on the line! Hold SPACE to reel in the green zone — release to brace when it surges.', 4600);

  const cv = $id('cv'), ctx = cv.getContext('2d');
  const fit = () => {
    const s = Math.min(innerWidth / 1280, innerHeight / 800);
    $id('stage').style.transform = `scale(${s})`;
  };
  addEventListener('resize', fit); fit();

  addEventListener('keydown', e => {
    if (e.repeat) { if (e.code === 'Space') e.preventDefault(); return; }
    SFX.ensure();
    if (e.code === 'Space') { e.preventDefault(); press(); }
    else if (e.code === 'KeyA' || e.code === 'ArrowLeft') G.steer = -1;
    else if (e.code === 'KeyD' || e.code === 'ArrowRight') G.steer = 1;
    else if (e.code === 'KeyK') resolveCatch(true);
    else if (e.code === 'KeyR') resolveCatch(false);
    else if (e.code === 'KeyS') G.paused ? closeShop() : openShop();
    else if (e.code === 'KeyN') endDay();
    else if (e.code === 'KeyQ') { G.lure = (G.lure + 1) % DATA.lures.length; refreshForecast(); HUD.update(G); SFX.ui(); }
    else if (e.code === 'Escape' && G.paused) closeShop();
    else if (/^Digit[1-7]$/.test(e.code)) { G.spot = +e.code.slice(5) - 1; refreshForecast(); HUD.update(G); }
  });
  addEventListener('keyup', e => {
    if (e.code === 'Space') releasePress();
    if ((e.code === 'KeyA' || e.code === 'ArrowLeft') && G.steer < 0) G.steer = 0;
    if ((e.code === 'KeyD' || e.code === 'ArrowRight') && G.steer > 0) G.steer = 0;
  });
  $id('stage').addEventListener('pointerdown', e => {
    if (e.target === cv) { e.preventDefault(); press(); }
  });
  addEventListener('pointerup', () => releasePress());

  let last = performance.now(), t = 0, hudAt = 0;
  const frame = now => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
    update(dt, t);
    Render.draw(ctx, G, t, dt);
    HUD.bars(G);
    const sellBtn = $id('sellBtn'), sellLabel = `💰 SELL ALL${creelValue() ? ' · ' + creelValue() + 'c' : ''}`;
    if (sellBtn.textContent !== sellLabel) sellBtn.textContent = sellLabel;
    if (now - hudAt > 140) { hudAt = now; refreshForecast(); refreshWorth(); HUD.update(G); }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
boot();
