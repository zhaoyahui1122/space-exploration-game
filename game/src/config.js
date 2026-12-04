// The single tuning sheet for VOIDCHART — Deep Survey. World generation,
// ship handling and rendering all read their numbers from here, so the
// three can never disagree about a figure.

export const WORLD = {
  artifacts: 5,          // relics that must come home before the run ends
  dronePacks: 9,         // guard groups posted around the outer systems
  asteroidBelts: 26,     // drifting rock clusters scattered through the sector
  size: 6400,            // side length of the square playfield, in world units
  systems: 8,            // star systems seeded into each sector
};

export const SHIP = {
  radius: 14,
  drag: 0.35,            // speed bleeds off as exp(-drag * dt) every step
  turnRate: 3.4,         // heading change, radians per second
  maxSpeed: 340,
  boostMaxSpeed: 560,
  thrust: 240,           // acceleration under full burn, units per second squared
  boostThrust: 420,
  fuelMax: 100,
  hullMax: 100,
  fuelBurn: 2.6,         // fuel used each second while thrusting
  boostBurn: 6.5,
  scanRange: 260,        // closest approach at which a planet can be charted
  dockRange: 130,        // inside this range a harvest can begin
  harvestTime: 2.4,      // seconds of holding position for one harvest
  blasterCooldown: 0.18,
  blasterSpeed: 720,
  blasterDamage: 34,
};

export const UPGRADE = {
  // What each mark costs in alloys; entry 0 is the factory fitting.
  engine: [0, 30, 65, 120],
  scanner: [0, 25, 55, 100],
  shield: [0, 35, 75, 140],
  tanks: [0, 20, 45, 90],
};

export const PLANET_TYPES = [
  {
    kind: 'verdant',
    label: 'Verdant world',
    hue: 130,
    alloys: [14, 26],
    fuel: [10, 22],
  },
  {
    kind: 'rocky',
    label: 'Rocky world',
    hue: 28,
    alloys: [20, 38],
    fuel: [0, 8],
  },
  {
    kind: 'ice',
    label: 'Ice world',
    hue: 200,
    alloys: [10, 20],
    fuel: [18, 34],
  },
  {
    kind: 'lava',
    label: 'Lava world',
    hue: 12,
    alloys: [26, 46],
    fuel: [0, 6],
  },
  {
    kind: 'gas',
    label: 'Gas giant',
    hue: 270,
    alloys: [6, 14],
    fuel: [26, 44],
  },
  {
    kind: 'ocean',
    label: 'Ocean world',
    hue: 215,
    alloys: [12, 24],
    fuel: [14, 28],
  },
];

export const SYSTEM_NAMES = [
  'Kestrel',
  'Vesper',
  'Ondine',
  'Tarn',
  'Halcyon',
  'Morvain',
  'Sable',
  'Ithaca',
  'Corvid',
  'Lantern',
  'Mirelle',
  'Ostara',
  'Fenwick',
  'Alder',
  'Rook',
  'Selene',
];

export const RELIC_NAMES = [
  'the Sun Dial',
  'the Choir Stone',
  'the First Compass',
  'the Glass Seed',
  'the Iron Psalm',
];
