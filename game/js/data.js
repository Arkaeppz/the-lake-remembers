// THE LAKE REMEMBERS — all game data. Every table here is consumed by mechanics.
'use strict';
const DATA = (() => {
  // species: [name, minKg, maxKg, cmPerKgRoot, rarity(1-5), bodyColor, finColor, pattern, spotIdx[], bestTime, lureIdx[], coinsPerKg, shape]
  // shape: 0 deep body, 1 long, 2 round, 3 eel-like, 4 flat
  const S = [
    ['Bluegill',0.2,0.9,34,1,'#4a7ab8','#f2a541','bars',[0,1],'day',[0,1],14,2],
    ['Pumpkinseed',0.2,0.8,33,1,'#c97b2a','#3f9e4d','spots',[0,2],'day',[0,2],15,2],
    ['Yellow Perch',0.3,1.4,36,1,'#d8b83a','#2a2a2a','bars',[0,3],'dawn',[1,3],16,0],
    ['Common Carp',1.0,9.0,38,2,'#b89a4a','#8a6a2a','scales',[1,4],'dusk',[4,5],12,0],
    ['Mirror Carp',1.2,11.0,38,3,'#d8c49a','#a8843a','scales',[4],'dusk',[5,6],20,0],
    ['Rainbow Trout',0.4,3.2,40,2,'#7ab8c9','#e86a8a','spots',[2,5],'dawn',[2,7],26,1],
    ['Brown Trout',0.5,4.5,40,3,'#8a6a3a','#d8a03a','spots',[2,5],'dusk',[7,8],30,1],
    ['Brook Char',0.3,2.0,39,2,'#3a6a5a','#e8452c','spots',[5],'dawn',[2,7],28,1],
    ['Largemouth Bass',0.6,5.5,37,2,'#4a7a3a','#2a4a22','stripe',[1,3],'dusk',[3,9],24,0],
    ['Smallmouth Bass',0.5,4.0,37,2,'#8a7a3a','#5a4a22','bars',[3,6],'day',[3,10],25,0],
    ['Northern Pike',1.0,12.0,46,3,'#5a7a3a','#d8e8a8','spots',[3,6],'dawn',[9,11],22,3],
    ['Muskellunge',2.0,18.0,47,4,'#6a8a5a','#3a4a2a','bars',[6],'dusk',[11,12],38,3],
    ['Channel Catfish',0.8,10.0,42,2,'#5a6a7a','#3a4552','plain',[4,1],'night',[4,13],15,3],
    ['Flathead Catfish',1.5,22.0,43,4,'#7a6a3a','#4a3a1a','mottle',[4],'night',[13],30,4],
    ['Walleye',0.6,6.0,44,3,'#b8a86a','#e8e0b8','mottle',[3,6],'dusk',[10,3],32,1],
    ['Black Crappie',0.3,1.6,35,1,'#6a7a6a','#2a332a','mottle',[1,0],'dawn',[1,2],18,2],
    ['White Crappie',0.3,1.8,35,1,'#a8b8a8','#5a6a5a','bars',[1],'day',[1],17,2],
    ['Golden Shiner',0.1,0.5,32,1,'#e8d88a','#c9a43a','plain',[0],'day',[0],10,1],
    ['Mooneye',0.2,1.0,36,2,'#c9d4dc','#8aa0b0','plain',[6,3],'night',[2,8],21,1],
    ['Lake Sturgeon',3.0,45.0,50,5,'#7a7a6a','#4a4a3a','plates',[6],'night',[13,4],55,3],
    ['Tiger Trout',0.4,3.8,40,4,'#c98a3a','#5a3a1a','mottle',[5,2],'dawn',[8,7],42,1],
    ['Arctic Grayling',0.3,1.8,39,3,'#8aa8c9','#7a4a9a','spots',[5],'day',[7,2],34,1],
    ['Kokanee Salmon',0.4,2.6,41,3,'#c94a4a','#5a7a3a','plain',[6,2],'dawn',[12,10],36,1],
    ['Chinook Salmon',2.0,20.0,44,4,'#9ab0b8','#4a5a62','spots',[6],'dusk',[12,11],40,1],
    ['Burbot',0.8,8.0,45,3,'#6a5a3a','#3a2e1a','mottle',[6,4],'night',[13],24,3],
    ['Bowfin',0.8,7.0,40,3,'#4a6a4a','#2a3a2a','mottle',[1,4],'dusk',[9,4],23,3],
    ['Longnose Gar',1.0,9.0,52,4,'#7a8a5a','#4a5a32','spots',[1,3],'day',[11,9],33,3],
    ['American Eel',0.4,4.0,55,3,'#4a4a3a','#2a2a22','plain',[4],'night',[4,13],27,3],
    ['Koi — Ghost',0.8,8.0,38,4,'#e8e4dc','#c9b8a0','mottle',[0,4],'day',[5,6],48,0],
    ['Koi — Ember',0.8,8.5,38,4,'#e86a2a','#fff0dc','mottle',[0,4],'dusk',[6,5],48,0],
    ['Old Lantern Koi',1.5,14.0,39,5,'#f2b83a','#e8452c','mottle',[0],'night',[6],90,0],
    ['The Pale Leviathan',5.0,60.0,52,5,'#dfe8ee','#9ab8cc','plates',[6],'night',[12,13],120,3],
  ];
  const species = S.map((r, i) => ({
    id: i, name: r[0], minKg: r[1], maxKg: r[2], cmK: r[3], rarity: r[4],
    color: r[5], fin: r[6], pattern: r[7], spots: r[8], time: r[9],
    lures: r[10], priceKg: r[11], shape: r[12],
  }));

  // spots: [name, icon, depthM, baseBitePct, desc]
  const spots = [
    ['Lantern Dock', '🏮', 3, 62, 'Warm shallows by the lamps'],
    ['Reed Maze', '🌾', 2, 58, 'Bass hide in the green walls'],
    ['Trout Run', '💧', 4, 55, 'Cold inlet, fast water'],
    ['Pike Flats', '🪷', 5, 52, 'Ambush country'],
    ['Catfish Hole', '🌑', 9, 50, 'Deep mud, night feeders'],
    ['Char Falls', '⛰️', 6, 48, 'Plunge pool under the falls'],
    ['The Deep', '🌊', 18, 44, 'Old things live down there'],
  ].map((r, i) => ({ id: i, name: r[0], icon: r[1], depth: r[2], baseBite: r[3], desc: r[4],
    species: species.filter(s => s.spots.includes(i)).map(s => s.id) }));

  // lures: [name, icon, price, attract(0..1 bonus), rarityBias]
  const lures = [
    ['Bread Crust', '🍞', 2, 0.05, 0], ['Red Worm', '🪱', 3, 0.10, 0],
    ['Mayfly', '🦟', 6, 0.14, 0.1], ['Shiny Spoon', '🥄', 14, 0.16, 0.2],
    ['Corn Bait', '🌽', 4, 0.09, 0], ['Boilie', '🟤', 9, 0.15, 0.25],
    ['Golden Boilie', '🌟', 22, 0.18, 0.45], ['Caddis Fly', '🪰', 11, 0.17, 0.3],
    ['Stonefly Nymph', '🦗', 13, 0.18, 0.35], ['Frog Popper', '🐸', 18, 0.20, 0.3],
    ['Jig Head', '🎣', 15, 0.19, 0.3], ['Pike Plug', '🐟', 26, 0.21, 0.5],
    ['Salmon Spinner', '🌀', 30, 0.22, 0.55], ['Stink Bait', '🧀', 8, 0.16, 0.2],
  ].map((r, i) => ({ id: i, name: r[0], icon: r[1], price: r[2], attract: r[3], rarityBias: r[4] }));

  // rods: [name, price, power(cast), control(tension forgiveness), reelSpeed]
  const rods = [
    ['Bamboo Cane', 0, 0.7, 0.7, 0.8], ['Willow Wand', 60, 0.85, 0.85, 0.9],
    ['Dockside Rod', 140, 1.0, 1.0, 1.0], ['Carbon Pike Rod', 320, 1.15, 1.1, 1.1],
    ['Trout Whisperer', 550, 1.1, 1.35, 1.15], ['Catfish Hauler', 800, 1.3, 1.2, 1.25],
    ['Lantern Master', 1300, 1.4, 1.45, 1.35], ['Leviathan Rod', 2400, 1.6, 1.6, 1.5],
  ].map((r, i) => ({ id: i, name: r[0], price: r[1], power: r[2], control: r[3], reel: r[4] }));

  // lines: [name, price, strengthKg, stealth(bite bonus)]
  const lines = [
    ['Twine', 0, 4, 0], ['Nylon 8lb', 40, 7, 0.02], ['Fluorocarbon', 110, 10, 0.06],
    ['Braided Silk', 240, 15, 0.05], ['Ghost Line', 480, 20, 0.10], ['Leviathan Cable', 950, 34, 0.08],
  ].map((r, i) => ({ id: i, name: r[0], price: r[1], strength: r[2], stealth: r[3] }));

  // contracts: [title, kind(species|count|weight|release), speciesId|-1, target, reward]
  const contracts = [
    ['Perch for the Inn', 'species', 2, 3, 90], ['Carp Festival', 'species', 3, 2, 160],
    ['Trout Supper', 'species', 5, 3, 180], ['Bass Bragging', 'species', 8, 2, 170],
    ['Pike Problem', 'species', 10, 1, 220], ['Catfish Night', 'species', 12, 2, 210],
    ['Crappie Bucket', 'species', 15, 4, 120], ['Walleye Friday', 'species', 14, 2, 240],
    ['Gar Hunter', 'species', 26, 1, 300], ['Koi Blessing', 'release', 29, 1, 350],
    ['Heavy Haul', 'weight', -1, 12, 260], ['Monster Weigh-In', 'weight', -1, 25, 520],
    ['Full Basket', 'count', -1, 6, 200], ['Dawn Patrol', 'count', -1, 10, 380],
    ['Mercy of the Lake', 'release', -1, 4, 300], ['Old Friends', 'release', -1, 8, 650],
    ['Salmon Run', 'species', 23, 1, 460], ['Legend Chaser', 'species', 31, 1, 1500],
  ].map((r, i) => ({ id: i, title: r[0], kind: r[1], speciesId: r[2], target: r[3], reward: r[4] }));

  // rivals: [name, title, dailyCoinPace, color]
  const rivals = [
    ['Mara Voss', 'the Dawn Fisher', 150, '#e86a8a'], ['Old Henk', 'dock philosopher', 110, '#c9a45c'],
    ['Yuki Tanaka', 'fly purist', 175, '#7ad4ff'], ['Bruno Kett', 'catfish baron', 140, '#9fe8a8'],
    ['Sable Quinn', 'night angler', 165, '#b89ae8'], ['Little Pip', 'age 9, terrifying', 125, '#ffb347'],
  ].map((r, i) => ({ id: i, name: r[0], title: r[1], pace: r[2], color: r[3] }));

  // weather: [name, icon, biteMult, tint, rain(0-1), fog]
  const weather = [
    ['Golden Dusk', '🌇', 1.15, 'rgba(255,150,60,', 0, 0.25],
    ['Clear & Calm', '☀️', 1.0, 'rgba(120,180,255,', 0, 0.1],
    ['Overcast', '☁️', 1.1, 'rgba(140,150,170,', 0, 0.4],
    ['Soft Rain', '🌧️', 1.25, 'rgba(90,120,180,', 0.6, 0.55],
    ['Storm Front', '⛈️', 0.7, 'rgba(60,70,120,', 1, 0.7],
  ].map((r, i) => ({ id: i, name: r[0], icon: r[1], biteMult: r[2], tint: r[3], rain: r[4], fog: r[5] }));

  const fishNames = ['OLD MOSS','PEARL','CAPTAIN','BISCUIT','MOONLIGHT','GRANDPA','VELVET','PICKLE',
    'AURORA','BARNACLE','CINDER','DUMPLING','ECHO','FABLE','GOLDIE','HARBOR','INKY','JUNIPER',
    'KETTLE','LANTERN','MABLE','NOODLE','OPAL','PUDDING','QUARTZ','RUMBLE','SABLE','TANSY',
    'UMBER','VESPER','WILLOW','YONDER','ZEPHYR','BRAMBLE','COBALT','DUSK','EMBER','FROST'];

  return { species, spots, lures, rods, lines, contracts, rivals, weather, fishNames };
})();
