// Where everything stands. North is -z. Units are metres.
export const SIZE = 400;
export const WATER_Y = 0;
export const EDGE = 168;

export const ZONES = [
  { id: 'z1', x: 0, z: 78, r: 78, topics: ['6.1', '6.2', '6.3', '6.4'], waypoint: [6, 126] },
  { id: 'z2', x: -106, z: 12, r: 52, topics: ['6.5', '6.6', '6.7'], waypoint: [-82, 36] },
  { id: 'z3', x: 106, z: 12, r: 52, topics: ['6.8', '6.9'], waypoint: [84, 34] },
  { id: 'z4', x: -76, z: -96, r: 52, topics: ['6.10'], waypoint: [-62, -64] },
  { id: 'z5', x: 72, z: -102, r: 48, topics: ['6.11'], waypoint: [72, -62] },
  { id: 'z6', x: 0, z: -100, r: 34, topics: [], waypoint: [5, -64], tag: [0, -138] }, // Ion City: a place to look at, with no lessons to finish
];
/** The town stands on one level, so its wet streets can share a single mirror. */
export const CITY = { x: 0, z: -100, r: 32 };

export const SPAWN = [0, 132];
export const LAKE = { x: 0, z: 58, r: 17 };
export const POND = { x: 124, z: 38, r: 9 };

export const PATCHES = [
  { id: 'acid', x: -38, z: 82, r: 13, pH: 2 },
  { id: 'neutral', x: 0, z: 92, r: 9, pH: 7 },
  { id: 'alkali', x: 38, z: 82, r: 13, pH: 12 },
];

export const PLACES = {
  totem: [0, 113], shrine: [24, 48], lanterns: [-27, 46],
  obelisk: [-86, 22], bench: [-101, 16], gate: [-113, 6], spill: [-130, 26], bog: [-106, -20], burette: [-122, 2],
  forge: [106, 8], ores: [-76, -98], arena: [72, -104],
};
export const VENTS = [[-54, -84], [-98, -80], [-80, -126]];

export const PATHS = [
  [[0, 134], [0, 104], [-14, 88], [-21, 62], [-20, 38], [-12, 20]],
  [[0, 104], [14, 88], [21, 62], [20, 38], [12, 20], [-12, 20]],
  [[-12, 20], [-48, 26], [-84, 28], [-101, 21], [-114, 12], [-124, 20]],
  [[12, 20], [48, 24], [84, 26], [106, 16]],
  [[-12, 20], [-30, -20], [-52, -52], [-70, -80]],
  [[12, 20], [34, -20], [66, -52], [72, -80]],
  [[-101, 21], [-104, -8]],
  [[0, 20], [-6, -14], [-8, -40], [0, -62], [0, -72]],
];

const ramp = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** 1 where rain never falls: the Anhydrous Valley has to stay dry, and Ember Field stays hot. */
export const rainShadow = (x, z) => Math.max(ramp(88, 100, z) * (1 - ramp(62, 84, Math.abs(x))), 1 - ramp(40, 54, Math.hypot(x - ZONES[3].x, z - ZONES[3].z)));

export const ENEMY_SPAWNS = [
  ['drySlime', -13, 104, 'HCl'], ['drySlime', 15, 102, 'CH3COOH'], ['drySlime', -24, 116, 'HCl'],
  ['carbonate', -52, 58, 'CaCO3'], ['carbonate', -60, 72, 'CuCO3'], ['carbonate', 26, -8, 'ZnCO3'],
  ['beetle', 48, 56, 'Mg'], ['beetle', 57, 64, 'Zn'], ['beetle', 44, 42, 'Fe'], ['beetle', 60, 48, 'Cu'],
  ['wisp', 28, 110, 'NH4'], ['wisp', 36, 116, 'NH4'], ['wisp', -30, 2, 'NH4'],
  ['ionSlime', -30, 104, 'Cu'], ['ionSlime', -48, 100, 'Fe2'], ['ionSlime', -42, 112, 'Fe3'], ['ionSlime', -20, 28, 'Zn'], ['ionSlime', 84, 50, 'Cu'],
  ['beetle', -40, -40, 'Mg'], ['carbonate', 48, -42, 'CuCO3'], ['drySlime', -60, 20, 'HCl'],
];

export const CRYSTALS = [
  ['NaCl', 46, 98], ['NaCl', 92, -14], ['NaCl', 128, 4], ['CuSO4', -66, 86], ['CuSO4', 118, -12], ['CuSO4', 90, 46],
  ['FeSO4', 62, 30], ['FeSO4', 132, 22], ['FeSO4', -46, -16], ['NH4NO3', -20, 122], ['NH4NO3', 112, 48], ['NH4NO3', -96, 42],
  ['CaSO4', 34, 6], ['CaSO4', 100, -26], ['CaSO4', -128, -4], ['NaHCO3', 18, 78], ['NaHCO3', 86, 4], ['NaHCO3', 52, -70],
];
export const ORES = ['ZnCO3', 'PbCO3', 'CuCO3', 'Na2CO3', 'Zn(NO3)2', 'Pb(NO3)2', 'Cu(NO3)2', 'KNO3', '(NH4)2CO3'];
