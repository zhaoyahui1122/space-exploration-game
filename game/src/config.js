// VOIDCHART tuning constants — every gameplay number lives here, nowhere else.

// Sector shape: how many of each feature the generator places, and the size
// of the square playfield ([-3200, 3200] on both axes).
export const WORLD = {
  artifacts: 5,
  dronePacks: 9,
  asteroidBelts: 26,
  size: 6400,
  systems: 8,
};

// The survey ship as it leaves the factory (mark 0 everywhere).
export const SHIP = {
  radius: 14,
  drag: 0.35,
  turnRate: 3.4,
  maxSpeed: 340,
  boostMaxSpeed: 560,
  thrust: 240,
  boostThrust: 420,
  fuelMax: 100,
  hullMax: 100,
  fuelBurn: 2.6,
  boostBurn: 6.5,
  scanRange: 260,
  dockRange: 130,
  harvestTime: 2.4,
  blasterCooldown: 0.18,
  blasterSpeed: 720,
  blasterDamage: 34,
};

// Alloy cost of each upgrade mark; index 0 is the free factory fitting.
export const UPGRADE = {
  engine: [0, 30, 65, 120],
  scanner: [0, 25, 55, 100],
  shield: [0, 35, 75, 140],
  tanks: [0, 20, 45, 90],
};

// What a planet can be: draw color plus the alloy/fuel yield ranges it rolls.
export const PLANET_TYPES = [
  { kind: 'verdant', label: 'Verdant world', hue: 130, alloys: [14, 26], fuel: [10, 22] },
  { kind: 'rocky', label: 'Rocky world', hue: 28, alloys: [20, 38], fuel: [0, 8] },
  { kind: 'ice', label: 'Ice world', hue: 200, alloys: [10, 20], fuel: [18, 34] },
  { kind: 'lava', label: 'Lava world', hue: 12, alloys: [26, 46], fuel: [0, 6] },
  { kind: 'gas', label: 'Gas giant', hue: 270, alloys: [6, 14], fuel: [26, 44] },
  { kind: 'ocean', label: 'Ocean world', hue: 215, alloys: [12, 24], fuel: [14, 28] },
];

export const SYSTEM_NAMES = [
  'Kestrel', 'Vesper', 'Ondine', 'Tarn', 'Halcyon', 'Morvain', 'Sable',
  'Ithaca', 'Corvid', 'Lantern', 'Mirelle', 'Ostara', 'Fenwick', 'Alder',
  'Rook', 'Selene',
];

export const RELIC_NAMES = [
  'the Sun Dial', 'the Choir Stone', 'the First Compass', 'the Glass Seed',
  'the Iron Psalm',
];
