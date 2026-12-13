'use strict';
/* THE LAKE REMEMBERS — content tables.
   18 species, 6 spots, 5 rods, 9 lures, 4 lines. Every number the HUD and
   the footer print comes from these tables, so the breadth strip is real.
   Species fields: shape drives the painted body in render.js; cols are
   [back, flank, belly, accent]; spots/hours are where and when it bites;
   price is coins per kilogram when kept. */
window.LAKE_DATA = (() => {
  const spots = [
    { id: 'pine',    name: 'Pine Shadow',  depth: 'deep shade',  bite: 1.00, blurb: 'bass under the fallen pines' },
    { id: 'reed',    name: 'Reed Mouth',   depth: 'shallow',     bite: 1.15, blurb: 'perch and sunfish in the reeds' },
    { id: 'dock',    name: 'Old Dock',     depth: 'mid',         bite: 0.95, blurb: 'crappie around the pilings' },
    { id: 'falls',   name: 'Falls Pool',   depth: 'cold run',    bite: 0.90, blurb: 'trout in the cold inflow' },
    { id: 'mud',     name: 'Mud Flats',    depth: 'bottom',      bite: 0.85, blurb: 'catfish and eel after dark' },
    { id: 'shrine',  name: 'Shrine Deep',  depth: 'the deep',    bite: 0.70, blurb: 'koi, sturgeon, old names' },
  ];

  // shape: bass pike catfish koi trout perch eel sturgeon sunfish walleye
  //        crappie tench char carp zander mooneye
  const species = [
    { id: 'bass',     name: 'Largemouth Bass', shape: 'bass',     cols: ['#1e3a24', '#43663a', '#a9b47e', '#142a18'], kg: [0.6, 3.4],  cmPerKg: 21, price: 40,  rare: 1, spots: ['pine', 'dock', 'reed'],   hours: [6, 21],  fight: 0.8 },
    { id: 'pike',     name: 'Northern Pike',   shape: 'pike',     cols: ['#33473a', '#5f7a5a', '#cfd3ae', '#e8e4b8'], kg: [0.8, 6.5],  cmPerKg: 24, price: 46,  rare: 2, spots: ['pine', 'reed'],           hours: [6, 19],  fight: 1.1 },
    { id: 'catfish',  name: 'Channel Catfish', shape: 'catfish',  cols: ['#2e3a4a', '#54677c', '#b9c4c9', '#22303e'], kg: [0.7, 7.0],  cmPerKg: 22, price: 38,  rare: 2, spots: ['mud', 'dock'],            hours: [17, 22], fight: 1.0 },
    { id: 'koi',      name: 'Ember Koi',       shape: 'koi',      cols: ['#7a2e1c', '#c85a2e', '#f2e3c2', '#f6f0dd'], kg: [0.5, 4.2],  cmPerKg: 20, price: 120, rare: 4, spots: ['shrine'],                 hours: [7, 20],  fight: 0.7 },
    { id: 'rainbow',  name: 'Rainbow Trout',   shape: 'trout',    cols: ['#2e4a52', '#6d8f8a', '#e6e2c8', '#c96a7a'], kg: [0.3, 2.2],  cmPerKg: 26, price: 72,  rare: 2, spots: ['falls'],                  hours: [6, 18],  fight: 0.9 },
    { id: 'perch',    name: 'Yellow Perch',    shape: 'perch',    cols: ['#4a4a24', '#a89a3e', '#e8dd9e', '#2e2e18'], kg: [0.15, 0.9], cmPerKg: 30, price: 34,  rare: 1, spots: ['reed', 'dock'],           hours: [6, 20],  fight: 0.4 },
    { id: 'eel',      name: 'American Eel',    shape: 'eel',      cols: ['#26332a', '#4a5d4c', '#a9b39a', '#1a261e'], kg: [0.4, 2.6],  cmPerKg: 34, price: 66,  rare: 3, spots: ['mud'],                    hours: [19, 22], fight: 0.9 },
    { id: 'sturgeon', name: 'Lake Sturgeon',   shape: 'sturgeon', cols: ['#3a3f42', '#6a7072', '#c9c9bc', '#e3ddc4'], kg: [2.0, 14.0], cmPerKg: 17, price: 95,  rare: 5, spots: ['shrine', 'mud'],          hours: [6, 22],  fight: 1.4 },
    { id: 'bluegill', name: 'Bluegill',        shape: 'sunfish',  cols: ['#274b5c', '#4a7d8f', '#d9c98a', '#e08a3c'], kg: [0.1, 0.6],  cmPerKg: 32, price: 28,  rare: 1, spots: ['reed', 'dock'],           hours: [7, 20],  fight: 0.35 },
    { id: 'walleye',  name: 'Walleye',         shape: 'walleye',  cols: ['#3d4426', '#77804c', '#ddd9ae', '#f2e9b8'], kg: [0.5, 4.0],  cmPerKg: 23, price: 64,  rare: 3, spots: ['pine', 'shrine'],         hours: [17, 22], fight: 0.85 },
    { id: 'muskie',   name: 'Muskellunge',     shape: 'pike',     cols: ['#3c3a2a', '#6d6a4c', '#d5cf9e', '#4a4630'], kg: [1.5, 9.0],  cmPerKg: 20, price: 88,  rare: 4, spots: ['pine', 'shrine'],         hours: [6, 20],  fight: 1.3 },
    { id: 'crappie',  name: 'Black Crappie',   shape: 'crappie',  cols: ['#33413a', '#6d8272', '#d8dcc2', '#22302a'], kg: [0.2, 1.1],  cmPerKg: 28, price: 44,  rare: 1, spots: ['dock', 'reed'],           hours: [6, 21],  fight: 0.45 },
    { id: 'tench',    name: 'Golden Tench',    shape: 'tench',    cols: ['#3f3a1e', '#7d7434', '#e0d194', '#a33b2a'], kg: [0.4, 2.4],  cmPerKg: 22, price: 58,  rare: 3, spots: ['reed', 'mud'],            hours: [6, 12],  fight: 0.6 },
    { id: 'char',     name: 'Arctic Char',     shape: 'trout',    cols: ['#2c3e4a', '#5d7484', '#e8c9a8', '#d96a4a'], kg: [0.4, 3.0],  cmPerKg: 24, price: 84,  rare: 3, spots: ['falls', 'shrine'],        hours: [6, 17],  fight: 0.95 },
    { id: 'carp',     name: 'Mirror Carp',     shape: 'carp',     cols: ['#4a3a24', '#8a6d3e', '#e3d3a0', '#5d4a2a'], kg: [0.8, 8.0],  cmPerKg: 19, price: 42,  rare: 2, spots: ['mud', 'reed', 'dock'],     hours: [6, 21],  fight: 1.05 },
    { id: 'zander',   name: 'Zander',          shape: 'walleye',  cols: ['#37402e', '#6a7a52', '#dcd8b2', '#2a3322'], kg: [0.5, 4.5],  cmPerKg: 23, price: 62,  rare: 3, spots: ['dock', 'pine'],           hours: [18, 22], fight: 0.9 },
    { id: 'brook',    name: 'Brook Trout',     shape: 'trout',    cols: ['#2e4034', '#5d7a5c', '#e8d9ae', '#c94a3a'], kg: [0.2, 1.4],  cmPerKg: 27, price: 78,  rare: 3, spots: ['falls'],                  hours: [6, 16],  fight: 0.7 },
    { id: 'ghost',    name: 'Ghost Koi',       shape: 'koi',      cols: ['#8a9296', '#d9dee0', '#f6f4ea', '#e8b05c'], kg: [0.6, 5.0],  cmPerKg: 20, price: 220, rare: 5, spots: ['shrine'],                 hours: [19, 22], fight: 0.8 },
  ];

  const rods = [
    { id: 'willow',  name: 'Willow Switch',  price: 0,    cast: 0.80, tol: 0.85, blurb: 'a bent branch and hope' },
    { id: 'dockrod', name: 'Dock Rod',       price: 180,  cast: 0.95, tol: 1.00, blurb: 'honest fibreglass' },
    { id: 'pine',    name: 'Pine Shadow Rod', price: 450, cast: 1.10, tol: 1.15, blurb: 'long reach into the shade' },
    { id: 'ember',   name: 'Ember Carbon',   price: 950,  cast: 1.25, tol: 1.30, blurb: 'feather-light, forgiving tip' },
    { id: 'keeper',  name: 'Lake Keeper',    price: 1800, cast: 1.45, tol: 1.50, blurb: 'built for fish with names' },
  ];

  const lures = [
    { id: 'worm',    name: 'Garden Worm',    price: 0,   bite: 1.00, fav: ['perch', 'bluegill', 'crappie', 'tench'], blurb: 'everything eats a worm' },
    { id: 'minnow',  name: 'Silver Minnow',  price: 60,  bite: 1.10, fav: ['bass', 'pike', 'walleye', 'zander'],    blurb: 'flashes like a fleeing baitfish' },
    { id: 'frog',    name: 'Reed Frog',      price: 90,  bite: 1.05, fav: ['bass', 'pike'],                         blurb: 'plops along the reed edge' },
    { id: 'spinner', name: 'Amber Spinner',  price: 140, bite: 1.18, fav: ['rainbow', 'brook', 'char', 'perch'],    blurb: 'cold-water trout cannot resist' },
    { id: 'jig',     name: 'Mud Jig',        price: 160, bite: 1.12, fav: ['catfish', 'eel', 'carp'],               blurb: 'drags the bottom, wakes the mud' },
    { id: 'spoon',   name: 'Moon Spoon',     price: 260, bite: 1.22, fav: ['muskie', 'pike', 'walleye'],            blurb: 'a slow silver wobble at dusk' },
    { id: 'pellet',  name: 'Shrine Pellet',  price: 320, bite: 1.15, fav: ['koi', 'ghost', 'carp', 'tench'],        blurb: 'what the shrine keepers feed them' },
    { id: 'leech',   name: 'Night Leech',    price: 420, bite: 1.28, fav: ['catfish', 'eel', 'zander', 'sturgeon'], blurb: 'only brave after dark' },
    { id: 'memory',  name: 'Memory Lure',    price: 800, bite: 1.40, fav: ['sturgeon', 'ghost', 'muskie', 'koi'],   blurb: 'smells like being let go' },
  ];

  const lines = [
    { id: 'twine',  name: 'Hemp Twine',    price: 0,   tol: 0.85, blurb: 'snaps if you bully it' },
    { id: 'mono',   name: 'Mono 8lb',      price: 120, tol: 1.00, blurb: 'the dock standard' },
    { id: 'braid',  name: 'Braid 20lb',    price: 380, tol: 1.25, blurb: 'feel every head-shake' },
    { id: 'silk',   name: 'Spider Silk',   price: 900, tol: 1.55, blurb: 'holds a legend, barely' },
  ];

  // Individual names for released fish — the lake keeps a register.
  const firstNames = ['Bram', 'Moss', 'Willa', 'Old Fen', 'Sable', 'Junip', 'Tarn', 'Hazel',
    'Rook', 'Maren', 'Bodhi', 'Slate', 'Ivo', 'Petra', 'Lowen', 'Mira', 'Cass', 'Odell',
    'Fern', 'Basil', 'Noor', 'Ember', 'Vesna', 'Alder'];
  const epithets = ['the Patient', 'the Twice-Let-Go', 'of the Deep', 'the Quiet', 'the Scarred',
    'the Returning', 'of Pine Shadow', 'the Heavy', 'the Old', 'the Lucky'];

  return { spots, species, rods, lures, lines, firstNames, epithets };
})();
