// Sector construction from one seed: the home beacon near the middle of
// the map, eight star systems with their planets, the five relics pushed
// out to the farthest worlds, asteroid belts, drone packs and the
// parallax backdrop. Because the relics sit on the rim, the flight home
// is always the long leg of the survey.

import { WORLD, PLANET_TYPES, SYSTEM_NAMES, RELIC_NAMES } from './config.js';

const SYSTEM_SPACING = 950;

function gapBetween(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function hasRoom(x, y, placed, gap) {
  for (const other of placed) {
    if (gapBetween(other.x, other.y, x, y) < gap) return false;
  }
  return true;
}

export function buildSector(rng) {
  const halfSpan = WORLD.size / 2;
  const beacon = { x: rng.range(-300, 300), y: rng.range(-300, 300) };

  const starSystems = [];
  for (let tries = 0; starSystems.length < WORLD.systems && tries < 4000; tries += 1) {
    const candX = rng.range(-halfSpan + 500, halfSpan - 500);
    const candY = rng.range(-halfSpan + 500, halfSpan - 500);
    if (gapBetween(candX, candY, beacon.x, beacon.y) < 700) continue;
    if (!hasRoom(candX, candY, starSystems, SYSTEM_SPACING)) continue;
    starSystems.push(buildSystem(rng, starSystems.length, candX, candY));
  }

  const allPlanets = starSystems.flatMap((system) => system.planets);
  hideRelics(rng, allPlanets, beacon);
  const beltRocks = seedAsteroidBelts(rng, beacon);
  const hunters = seedDronePacks(rng, starSystems, beacon);
  const backdrop = seedStarfield(rng);

  return {
    home: beacon,
    systems: starSystems,
    planets: allPlanets,
    asteroids: beltRocks,
    drones: hunters,
    stars: backdrop,
  };
}

function buildSystem(rng, index, x, y) {
  const systemName = SYSTEM_NAMES[index % SYSTEM_NAMES.length];
  const worlds = [];
  const worldCount = rng.int(2, 4);
  for (let slot = 0; slot < worldCount; slot += 1) {
    const bearing = rng.range(0, Math.PI * 2);
    const orbitRadius = rng.range(190, 420);
    const kind = rng.pick(PLANET_TYPES);
    worlds.push({
      id: systemName + '-' + (slot + 1),
      system: systemName,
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
    name: systemName,
    x,
    y,
    starHue: rng.range(18, 55),
    starRadius: rng.range(34, 58),
    planets: worlds,
  };
}

function hideRelics(rng, planets, home) {
  // Sorted with the farthest worlds first; relics never land near home.
  const farthestFirst = [...planets].sort(
    (a, b) => gapBetween(b.x, b.y, home.x, home.y) - gapBetween(a.x, a.y, home.x, home.y),
  );
  const pool = farthestFirst.slice(0, Math.max(WORLD.artifacts * 2, 8));
  for (let slot = 0; slot < WORLD.artifacts && pool.length > 0; slot += 1) {
    const picked = pool.splice(Math.floor(rng.next() * pool.length), 1)[0];
    picked.relic = RELIC_NAMES[slot];
    picked.alloys += 10;
  }
}

function seedAsteroidBelts(rng, home) {
  const beltRocks = [];
  const limit = WORLD.size / 2 - 300;
  for (let beltIndex = 0; beltIndex < WORLD.asteroidBelts; beltIndex += 1) {
    const centerX = rng.range(-limit, limit);
    const centerY = rng.range(-limit, limit);
    if (gapBetween(centerX, centerY, home.x, home.y) < 500) continue;
    const perBelt = rng.int(5, 11);
    for (let n = 0; n < perBelt; n += 1) {
      beltRocks.push({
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
  return beltRocks;
}

function seedDronePacks(rng, systems, home) {
  const hunters = [];
  // Guards only post around systems well away from home; anchors shuffled.
  const remoteSystems = systems
    .filter((system) => gapBetween(system.x, system.y, home.x, home.y) > 1400)
    .sort(() => rng.next() - 0.5);
  for (let packIndex = 0; packIndex < WORLD.dronePacks && remoteSystems.length > 0; packIndex += 1) {
    const post = remoteSystems[packIndex % remoteSystems.length];
    const members = rng.int(1, 3);
    for (let n = 0; n < members; n += 1) {
      hunters.push({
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
  return hunters;
}

function seedStarfield(rng) {
  const field = [];
  for (let depth = 0; depth < 3; depth += 1) {
    const perLayer = 260 - depth * 60;
    for (let n = 0; n < perLayer; n += 1) {
      field.push({
        x: rng.range(-WORLD.size, WORLD.size),
        y: rng.range(-WORLD.size, WORLD.size),
        layer: depth,
        size: rng.range(0.6, 1.8) + depth * 0.5,
        twinkle: rng.range(0, Math.PI * 2),
      });
    }
  }
  return field;
}
