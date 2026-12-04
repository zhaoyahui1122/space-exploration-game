// Sector generation for VOIDCHART: one seed in, one sector out.
//
// Everything here draws from the seeded rng in a fixed order — including
// draws spent on candidates that get rejected — so one seed always builds
// exactly one sector.

import { WORLD, PLANET_TYPES, SYSTEM_NAMES, RELIC_NAMES } from './config.js';

const SYSTEM_SPACING = 950;

function gapBetween(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function hasRoom(x, y, placed, gap) {
  return placed.every((point) => gapBetween(x, y, point.x, point.y) >= gap);
}

export function buildSector(rng) {
  const halfSpan = WORLD.size / 2;

  // The home beacon sits somewhere near the middle of the playfield.
  const beacon = { x: rng.range(-300, 300), y: rng.range(-300, 300) };

  // Star systems by rejection sampling: stay clear of the beacon and of
  // each other. Rejected candidates still burn their two draws.
  const systems = [];
  for (let tries = 0; systems.length < WORLD.systems && tries < 4000; tries++) {
    const candX = rng.range(-halfSpan + 500, halfSpan - 500);
    const candY = rng.range(-halfSpan + 500, halfSpan - 500);
    if (gapBetween(candX, candY, beacon.x, beacon.y) < 700) continue;
    if (!hasRoom(candX, candY, systems, SYSTEM_SPACING)) continue;
    systems.push(buildSystem(rng, systems.length, candX, candY));
  }

  const allPlanets = systems.flatMap((system) => system.planets);
  hideRelics(rng, allPlanets, beacon);

  return {
    home: beacon,
    systems,
    planets: allPlanets,
    asteroids: seedAsteroidBelts(rng, beacon),
    drones: seedDronePacks(rng, systems, beacon),
    stars: seedStarfield(rng),
  };
}

function buildSystem(rng, index, x, y) {
  const name = SYSTEM_NAMES[index % SYSTEM_NAMES.length];
  const worldCount = rng.int(2, 4);
  const planets = [];

  for (let slot = 0; slot < worldCount; slot++) {
    const bearing = rng.range(0, Math.PI * 2);
    const orbitRadius = rng.range(190, 420);
    const kind = rng.pick(PLANET_TYPES);
    planets.push({
      id: name + '-' + (slot + 1),
      system: name,
      x: x + Math.cos(bearing) * orbitRadius,
      y: y + Math.sin(bearing) * orbitRadius,
      radius: rng.range(26, 52),
      type: kind,
      hue: kind.hue + rng.range(-12, 12),
      ringed: rng.chance(0.22),
      spin: rng.range(0.05, 0.3),
      scanned: false,
      harvested: false,
      relic: null,
      alloys: rng.int(kind.alloys[0], kind.alloys[1]),
      fuel: rng.int(kind.fuel[0], kind.fuel[1]),
    });
  }

  return {
    name,
    x,
    y,
    starHue: rng.range(18, 55),
    starRadius: rng.range(34, 58),
    planets,
  };
}

// Relics go on the farthest worlds: take the ten most distant planets from
// home and hand one relic to five of them, picked at random.
function hideRelics(rng, planets, home) {
  const farthestFirst = [...planets].sort(
    (a, b) => gapBetween(b.x, b.y, home.x, home.y) - gapBetween(a.x, a.y, home.x, home.y),
  );
  const pool = farthestFirst.slice(0, Math.max(WORLD.artifacts * 2, 8));
  for (let slot = 0; slot < WORLD.artifacts && pool.length > 0; slot++) {
    const picked = pool.splice(Math.floor(rng.next() * pool.length), 1)[0];
    picked.relic = RELIC_NAMES[slot];
    picked.alloys += 10;
  }
}

function seedAsteroidBelts(rng, home) {
  const limit = WORLD.size / 2 - 300;
  const rocks = [];
  for (let beltIndex = 0; beltIndex < WORLD.asteroidBelts; beltIndex++) {
    const centerX = rng.range(-limit, limit);
    const centerY = rng.range(-limit, limit);
    if (gapBetween(centerX, centerY, home.x, home.y) < 500) continue;
    const perBelt = rng.int(5, 11);
    for (let n = 0; n < perBelt; n++) {
      rocks.push({
        x: centerX + rng.range(-170, 170),
        y: centerY + rng.range(-170, 170),
        vx: rng.range(-9, 9),
        vy: rng.range(-9, 9),
        radius: rng.range(10, 30),
        spin: rng.range(-0.8, 0.8),
        angle: rng.range(0, Math.PI * 2),
        seed: rng.range(0, 1000),
      });
    }
  }
  return rocks;
}

// Drone packs guard the systems far from home.
function seedDronePacks(rng, systems, home) {
  const remoteSystems = systems
    .filter((system) => gapBetween(system.x, system.y, home.x, home.y) > 1400)
    .sort(() => rng.next() - 0.5);
  const drones = [];
  for (let packIndex = 0; packIndex < WORLD.dronePacks && remoteSystems.length > 0; packIndex++) {
    const post = remoteSystems[packIndex % remoteSystems.length];
    const members = rng.int(1, 3);
    for (let n = 0; n < members; n++) {
      drones.push({
        x: post.x + rng.range(-260, 260),
        y: post.y + rng.range(-260, 260),
        vx: 0,
        vy: 0,
        angle: rng.range(0, Math.PI * 2),
        hp: 68,
        state: 'patrol',
        homeX: post.x,
        homeY: post.y,
        fireTimer: rng.range(0.4, 1.4),
        seed: rng.range(0, 1000),
      });
    }
  }
  return drones;
}

// Three parallax layers of background stars, 600 in total.
function seedStarfield(rng) {
  const stars = [];
  for (let depth = 0; depth < 3; depth++) {
    const perLayer = 260 - depth * 60;
    for (let n = 0; n < perLayer; n++) {
      stars.push({
        x: rng.range(-WORLD.size, WORLD.size),
        y: rng.range(-WORLD.size, WORLD.size),
        layer: depth,
        size: rng.range(0.6, 1.8) + depth * 0.5,
        twinkle: rng.range(0, Math.PI * 2),
      });
    }
  }
  return stars;
}
