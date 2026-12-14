// DOM HUD: every number shown is computed from live game state.
'use strict';
const HUD = (() => {
  const $ = id => document.getElementById(id);
  let H = {}; // handlers from main
  const cache = {};
  function setHTML(id, html) {
    if (cache[id] === html) return;
    cache[id] = html; $(id).innerHTML = html;
  }
  function fmtClock(h) {
    const hh = Math.floor(h), mm = Math.floor((h - hh) * 60);
    return String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0');
  }
  function phaseName(h) { return h < 7 ? '🌅 dawn' : h < 11 ? '☀️ morning' : h < 16 ? '🌤️ afternoon' : h < 19.5 ? '🌇 dusk' : '🌙 night'; }
  const rarityStars = r => '★'.repeat(r) + '☆'.repeat(5 - r);

  function init(handlers) {
    H = handlers;
    $('shopBtn').onclick = () => H.onShop();
    $('sellBtn').onclick = () => H.onSellAll();
    $('dayBtn').onclick = () => H.onEndDay();
    $('footer').innerHTML =
      `<span><b>${DATA.species.length}</b> species</span>·<span><b>${DATA.spots.length}</b> spots</span>·` +
      `<span><b>${DATA.lures.length}</b> lures</span>·<span><b>${DATA.rods.length}</b> rods</span>·` +
      `<span><b>${DATA.lines.length}</b> lines</span>·<span><b>${DATA.contracts.length}</b> contracts</span>·` +
      `<span><b>${DATA.rivals.length}</b> rivals</span>·<span><b>${DATA.weather.length}</b> weather</span>·` +
      `<span>release today, meet them <b>+40%</b> tomorrow</span>`;
  }

  function update(G) {
    const wth = DATA.weather[G.weather];
    const quiet = G.keptToday >= 3;
    const stat = (k, v, cls) => `<div class="stat"><span class="k">${k}</span><span class="v ${cls || ''}">${v}</span></div>`;
    setHTML('topbar',
      stat('DAY', G.day) +
      stat('CLOCK', fmtClock(G.clock) + ' ' + phaseName(G.clock).split(' ')[0]) +
      stat('COINS', '🪙 ' + G.coins, 'good') +
      stat('CAUGHT TODAY', G.caughtToday) +
      stat('KEPT / QUIET AT 3', G.keptToday + ' / 3', quiet ? 'warn' : '') +
      stat('BEST FISH', G.bestKg.toFixed(2) + ' kg') +
      stat('RELEASE STREAK', '×' + G.streak, G.streak >= 3 ? 'good' : '') +
      stat('WEATHER', wth.icon + ' ' + wth.name) +
      stat('DAY QUOTA', G.earnedToday + ' / ' + G.quota + 'c', G.earnedToday >= G.quota ? 'good' : '') +
      stat('DAY WORTH', '🪙 ' + G.dayWorth, 'good'));

    // spot tabs with live bite forecast (wariness made visible)
    setHTML('spots', DATA.spots.map((s, i) => {
      const b = Math.round(G.forecast[i]);
      const cls = b >= 55 ? 'hi' : b >= 38 ? 'mid' : 'lo';
      const wary = Math.round(G.wariness[i] * 100);
      return `<button class="spot ${i === G.spot ? 'sel' : ''}" data-spot="${i}" title="${s.desc} — ${s.depth}m deep">
        <div class="si">${s.icon}</div><div class="sn">${s.name}</div>
        <div class="sb ${cls}">${b}% bite</div>
        <div class="sw">${quiet ? '🤫 QUIET' : wary > 4 ? 'wary ' + wary + '%' : s.depth + 'm · calm'}</div></button>`;
    }).join(''));
    document.querySelectorAll('[data-spot]').forEach(el => el.onclick = () => H.onSpot(+el.dataset.spot));

    // memory ledger
    $('ledgerCount').textContent = G.ledger.length + ' named fish remember you';
    setHTML('ledger', G.ledger.length ? G.ledger.slice(0, 4).map(f => {
      const sp = DATA.species[f.speciesId];
      const due = f.returnDay <= G.day;
      return `<div class="row"><div><span class="nm">“${f.name}”</span> <span class="sub">${sp.name} · ${DATA.spots[f.spot].name}${due ? ' · <b style="color:#9fe8a8">RETURNED TODAY</b>' : ''}</span></div>
        <span class="amt">${due ? f.kg.toFixed(2) + ' kg · catch it!' : f.kg.toFixed(2) + ' → ' + f.tomorrowKg.toFixed(2) + ' kg'}</span></div>`;
    }).join('') : '<div class="row"><span class="sub">Release a fish and it will be remembered here.</span></div>');

    // catch log
    $('logWorth').textContent = 'worth 🪙 ' + G.log.reduce((a, e) => a + (e.coins || 0), 0);
    setHTML('log', G.log.length ? G.log.slice(0, 4).map(e => {
      const sp = DATA.species[e.speciesId];
      return `<div class="row"><div><span class="nm">${e.name ? '“' + e.name + '” ' : ''}${sp.name}</span>
        <span class="sub">${e.kg.toFixed(2)} kg · ${rarityStars(sp.rarity)}</span></div>
        <span class="amt ${e.action === 'kept' ? 'gold' : ''}">${e.action === 'kept' ? '+' + e.coins + 'c' : 'released ↩'}</span></div>`;
    }).join('') : '<div class="row"><span class="sub">No catches yet today.</span></div>');

    // contracts
    setHTML('contracts', G.activeContracts.map(cid => {
      const ct = DATA.contracts[cid], prog = Math.min(ct.target, G.contractProgress[cid] || 0);
      const what = ct.kind === 'species' ? DATA.species[ct.speciesId].name + (ct.target > 1 ? ' ×' + ct.target : '')
        : ct.kind === 'weight' ? ct.target + ' kg kept' : ct.kind === 'release' ? 'release ' + ct.target + ' fish' : 'catch ' + ct.target + ' fish';
      return `<div class="row"><div><span class="nm">${ct.title}</span> <span class="sub">${what}</span></div>
        <div class="prog"><i style="width:${Math.round(prog / ct.target * 100)}%"></i></div>
        <span class="amt gold">${prog}/${ct.target} · ${ct.reward}c</span></div>`;
    }).join(''));

    // rival league (player included, sorted by coins)
    const table = DATA.rivals.map((r, i) => ({ name: r.name, sub: r.title, coins: G.rivalCoins[i], me: false }))
      .concat([{ name: 'YOU', sub: 'the one who releases', coins: G.coins, me: true }])
      .sort((a, b) => b.coins - a.coins);
    $('leagueDay').textContent = 'day ' + G.day + ' standings';
    const shown = table.slice(0, 5);
    if (!shown.some(r => r.me)) shown[4] = table.find(r => r.me);
    setHTML('league', shown.map(r => { const i = table.indexOf(r); return `<div class="row leagueRow ${r.me ? 'me' : ''}"><div><span class="nm">${i + 1}. ${r.name}</span> <span class="sub">${r.sub}</span></div>
       <span class="amt ${r.me ? 'gold' : 'dim'}">🪙 ${r.coins}</span></div>`; }).join(''));

    // lure slots: 7-slot window over the 14 lures, follows selection
    const start = Math.max(0, Math.min(DATA.lures.length - 7, G.lure - 3));
    setHTML('lures', DATA.lures.slice(start, start + 7).map((l, k) => {
      const i = start + k, stock = G.lureStock[i];
      return `<button class="lure ${i === G.lure ? 'sel' : ''} ${stock <= 0 ? 'out' : ''}" data-lure="${i}" title="${l.name} — attract +${Math.round(l.attract * 100)}%">
        <div class="li">${l.icon}</div><div class="ln">${l.name.split(' ').pop()}</div><div class="lc">×${stock}</div></button>`;
    }).join(''));
    document.querySelectorAll('[data-lure]').forEach(el => el.onclick = () => H.onLure(+el.dataset.lure));

    const rod = DATA.rods[G.rod], line = DATA.lines[G.line], lure = DATA.lures[G.lure], spot = DATA.spots[G.spot];
    setHTML('rodRead', `🎣 <b>${rod.name}</b> · 🧵 <b>${line.name}</b> (${line.strength} kg) · ${lure.icon} <b>${lure.name}</b> at <b>${spot.name}</b> (${spot.depth} m) — forecast <b>${Math.round(G.forecast[G.spot])}%</b>${quiet ? ' · <b style="color:#ff9a7a">🤫 LAKE QUIET: keep 3 and bites crash</b>' : ''}`);

    updateDilemma(G);
    bars(G);
  }

  function updateDilemma(G) {
    const el = $('dilemma');
    if (G.phase !== 'fighting' && G.phase !== 'landed') { el.className = 'panel hidden'; cache.dilemma = ''; return; }
    const f = G.fight, sp = DATA.species[f.speciesId];
    const landed = G.phase === 'landed';
    const tomorrow = f.kg * 1.4, tomorrowCoins = Math.round(tomorrow * sp.priceKg);
    const sig = [G.phase, f.name, f.kg.toFixed(2), f.coins].join('|');
    el.className = 'panel';
    if (cache.dilemma === sig) return;
    cache.dilemma = sig;
    el.innerHTML =
      `<div class="dhead"><span class="dn">${f.name ? '“' + f.name + '” · ' : ''}${sp.name}</span>
       <span class="dk">${landed ? '🎉 LANDED — CHOOSE' : '⚔️ ON THE LINE — CHOOSE'} · ${rarityStars(sp.rarity)}</span></div>
       <div class="dm">${f.kg.toFixed(2)} kg · ${Math.round(f.cm)} cm · ${DATA.spots[f.spot].name}${f.returning ? ' · <b style="color:#9fe8a8">returned +40% as promised</b>' : ''} · if you land it, the lake remembers either way</div>
       <div class="dbtns">
         <button class="dbtn keep" id="keepBtn" ${landed ? '' : 'disabled'}>KEEP · +${f.coins}c now<small>${DATA.spots[f.spot].name} grows wary · kept ${G.keptToday}/3${G.keptToday >= 2 ? ' · ⚠ next keep = quiet' : ''}</small></button>
         <button class="dbtn rel" id="relBtn" ${landed ? '' : 'disabled'}>RELEASE · returns ${tomorrow.toFixed(2)} kg<small>named in ledger · ~${tomorrowCoins}c tomorrow · streak ×${G.streak + 1}</small></button>
       </div>`;
    if (landed) { $('keepBtn').onclick = () => H.onKeep(); $('relBtn').onclick = () => H.onRelease(); }
  }

  function bars(G) {
    const f = G.fight;
    const tension = G.phase === 'fighting' ? G.tension : 0;
    $('tensionFill').style.width = tension + '%';
    $('tensionNeedle').style.left = `calc(${tension}% - 1px)`;
    const ts = $('tensionState');
    if (G.phase === 'fighting' && f.surge > 0) { ts.textContent = '⚠ SURGE — EASE OFF!'; ts.className = 'fstate surge'; }
    else if (G.phase === 'fighting') {
      ts.className = 'fstate';
      ts.textContent = tension > 82 ? '🔴 DANGER — line about to snap' : tension >= 38 && tension <= 72 ? '🟢 GREEN — perfect pressure' : tension < 20 ? '⚪ SLACK — reel!' : '🟡 holding';
    } else { ts.className = 'fstate'; ts.textContent = G.phase === 'bite' ? '❗ BITE — SPACE NOW!' : G.phase === 'waiting' ? '…waiting for a bite' : 'cast to begin'; }
    $('staminaFill').style.width = (G.phase === 'fighting' || G.phase === 'landed' ? Math.max(0, f.stamina) : 100) + '%';
    $('staminaState').textContent = G.phase === 'fighting' ? Math.round(Math.max(0, f.stamina)) + '% · ' + f.dist.toFixed(1) + ' m out' : '';
    $('distRead').textContent = G.phase === 'fighting' ? `🎣 ${DATA.species[f.speciesId].name} · ${f.kg.toFixed(2)} kg · line ${DATA.lines[G.line].strength} kg` : `📍 ${DATA.spots[G.spot].name} — ${DATA.spots[G.spot].desc}`;
    $('hookRead').textContent = G.lastHook ? 'hook: ' + G.lastHook : '';
    $('castFill').style.width = (G.phase === 'charging' ? G.castPower : G.phase === 'casting' ? G.castPower : 0) + '%';
    $('castState').textContent = G.phase === 'charging' ? Math.round(G.castPower) + '% — release!' : G.phase === 'waiting' || G.phase === 'bite' ? 'bobber out' : 'hold SPACE';
  }

  let toastTimer = null;
  function toast(msg, ms) {
    const el = $('toast');
    el.innerHTML = msg; el.className = 'panel';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.className = 'hidden'; }, ms || 2600);
  }

  function showShop(G, onBuy, onClose) {
    const item = (kind, it, sub, owned, afford) =>
      `<div class="shopItem"><div><span class="snm">${it.icon ? it.icon + ' ' : ''}${it.name}</span><div class="sst">${sub}</div></div>
       ${owned ? '<span class="ownTag">✓ equipped</span>' :
         `<button class="buyBtn" data-buy="${kind}:${it.id}" ${afford ? '' : 'disabled'}>${it.price}c</button>`}</div>`;
    const html = `<div class="sheet panel">
      <h2>🛒 THE TACKLE SHOP</h2>
      <div class="sub">You have 🪙 ${G.coins} · better gear lands bigger memories. Lures come in packs of 5.</div>
      <div class="shopGrid">
        <div class="shopCol"><h3>🎣 RODS</h3>${DATA.rods.map(r => item('rod', r, `power ${r.power} · control ${r.control} · reel ${r.reel}`, G.rod === r.id, G.coins >= r.price)).join('')}</div>
        <div class="shopCol"><h3>🧵 LINES</h3>${DATA.lines.map(l => item('line', l, `holds ${l.strength} kg · stealth +${Math.round(l.stealth * 100)}%`, G.line === l.id, G.coins >= l.price)).join('')}
          <h3 style="margin-top:12px">🌙 THE LAW</h3>
          <div class="sst" style="font-size:12px;line-height:1.55;color:#d8c49a">Release = the fish is named, enters the Memory Ledger, and returns <b style="color:#ffd977">tomorrow +40% heavier</b> at the same spot.<br>Keep = coins now, but that spot grows wary. <b style="color:#ff9a7a">Keep 3 in a day and the whole lake goes quiet.</b></div></div>
        <div class="shopCol"><h3>🪱 LURES / BAIT (×5)</h3>${DATA.lures.map(l => item('lure', l, `attract +${Math.round(l.attract * 100)}% · stock ×${G.lureStock[l.id]}`, false, G.coins >= l.price)).join('')}</div>
      </div>
      <div class="closeRow"><button class="bigbtn gold" id="shopClose" style="padding:10px 42px">BACK TO THE LAKE</button></div>
    </div>`;
    const ov = $('overlay'); ov.innerHTML = html; ov.className = '';
    ov.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => { const [k, id] = b.dataset.buy.split(':'); onBuy(k, +id); });
    $('shopClose').onclick = onClose;
  }

  function showSummary(G, onNext) {
    const returns = G.ledger.map(f =>
      `<div class="sumRow"><span>“${f.name}” the ${DATA.species[f.speciesId].name} returns to ${DATA.spots[f.spot].name}</span><b>${f.tomorrowKg.toFixed(2)} kg (+40%)</b></div>`).join('');
    const ov = $('overlay');
    ov.innerHTML = `<div class="sheet panel" style="width:640px">
      <h2>🌙 DAY ${G.day} — THE LAKE REMEMBERS</h2>
      <div class="sub">${G.keptToday >= 3 ? 'You kept three. The lake went quiet — it noticed.' : 'The lanterns dim. Under the surface, names are being written.'}</div>
      <div class="sumRow"><span>Caught today</span><b>${G.caughtToday} fish (${G.keptToday} kept · ${G.releasedToday} released)</b></div>
      <div class="sumRow"><span>Earned today</span><b>🪙 ${G.earnedToday} / quota ${G.quota}${G.earnedToday >= G.quota ? ' ✓' : ''}</b></div>
      <div class="sumRow"><span>Best fish</span><b>${G.bestKg.toFixed(2)} kg</b></div>
      <div class="sumRow"><span>Release streak</span><b>×${G.streak}</b></div>
      <div class="sumRow"><span>Coins</span><b>🪙 ${G.coins}</b></div>
      ${returns || '<div class="sumRow"><span>No named fish return tomorrow.</span><b>release one!</b></div>'}
      <div class="closeRow"><button class="bigbtn gold" id="nextDayBtn" style="padding:12px 46px;font-size:16px">☀️ BEGIN DAY ${G.day + 1}</button></div>
    </div>`;
    ov.className = '';
    $('nextDayBtn').onclick = onNext;
  }
  function hideOverlay() { const ov = $('overlay'); ov.className = 'hidden'; ov.innerHTML = ''; }
  function biteFlash(x, y) {
    const el = $('biteFlash');
    el.style.left = x + 'px'; el.style.top = y + 'px'; el.className = '';
    setTimeout(() => { el.className = 'hidden'; }, 900);
  }
  return { init, update, bars, toast, showShop, showSummary, hideOverlay, biteFlash, fmtClock };
})();
