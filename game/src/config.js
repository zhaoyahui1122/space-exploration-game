// VOIDCHART — Deep Survey tuning table. Every number the world builder,
// the ship physics and the renderer need is gathered in this one module,
// so all three always agree on the figures.

export const WORLD = {
  size: 6400,            // edge length of the square sector, in world units
  systems: 8,            // how many star systems are scattered about
  artifacts: 5,          // ancient relics to recover before heading home
  asteroidBelts: 26,     // drifting clusters of rock
  dronePacks: 9,         // hostile drone groups in the far systems
};

export const SHIP = {
  thrust: 240,           // acceleration at full burn, units/s^2
  boostThrust: 420,
  turnRate: 3.4,         // radians turned per second
  drag: 0.35,            // velocity decays by exp(-drag * dt) each step
  maxSpeed: 340,
  boostMaxSpeed: 560,
  radius: 14,
  fuelMax: 100,
  hullMax: 100,
  fuelBurn: 2.6,         // fuel spent per second under thrust
  boostBurn: 6.5,
  scanRange: 260,        // a planet must be this close to be scanned
  dockRange: 130,        // closer than this and harvesting can start
  harvestTime: 2.4,      // seconds spent holding position per harvest
  blasterCooldown: 0.18,
  blasterSpeed: 720,
  blasterDamage: 34,
};

export const UPGRADE = {
  // Alloy price of each mark; index 0 is the part the ship starts with.
  engine: [0, 30, 65, 120],
  scanner: [0, 25, 55, 100],
  shield: [0, 35, 75, 140],
  tanks: [0, 20, 45, 90],
};

export const PLANET_TYPES = [
  { kind: 'verdant', label: 'Verdant world', hue: 130, alloys: [14, 26], fuel: [10, 22] },
  { kind: 'rocky', label: 'Rocky world', hue: 28, alloys: [20, 38], fuel: [0, 8] },
  { kind: 'ice', label: 'Ice world', hue: 200, alloys: [10, 20], fuel: [18, 34] },
  { kind: 'lava', label: 'Lava world', hue: 12, alloys: [26, 46], fuel: [0, 6] },
  { kind: 'gas', label: 'Gas giant', hue: 270, alloys: [6, 14], fuel: [26, 44] },
  { kind: 'ocean', label: 'Ocean world', hue: 215, alloys: [12, 24], fuel: [14, 28] },
];

export const SYSTEM_NAMES = [
  'Kestrel', 'Vesper', 'Ondine', 'Tarn', 'Halcyon', 'Morvain', 'Sable', 'Ithaca',
  'Corvid', 'Lantern', 'Mirelle', 'Ostara', 'Fenwick', 'Alder', 'Rook', 'Selene',
];

export const RELIC_NAMES = [
  'the Sun Dial', 'the Choir Stone', 'the First Compass', 'the Glass Seed', 'the Iron Psalm',
];
