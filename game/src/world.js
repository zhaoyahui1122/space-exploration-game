// Building a sector from a seed: the home beacon, star systems and their
// planets, the five relics, asteroid belts, drone packs and the backdrop
// stars. The beacon sits near the middle of the map and the relics are
// pushed out to the far systems, so the voyage home is always the long leg.

import { WORLD, PLANET_TYPES, SYSTEM_NAMES, RELIC_NAMES } from './config.js';

const MIN_SYSTEM_GAP = 950;

function clearOf(x, y, placed, gap) {
  return placed.every((other) => Math.hypot(other.x - x, other.y - y) >= gap);
}

export function buildSector(rng) {
  const half = WORLD.size / 2;
  const home = { x: rng.range(-300, 300), y: rng.range(-300, 300) };

  const systems = [];
  let attempts = 0;
  while (systems.length < WORLD.systems && attempts++ < 4000) {
    const sx = rng.range(-half + 500, half - 500);
    const sy = rng.range(-half + 500, half - 500);
    if (Math.hypot(sx - home.x, sy - home.y) < 700) continue;
    if (!clearOf(sx, sy, systems, MIN_SYSTEM_GAP)) continue;
    systems.push(makeSystem(rng, systems.length, sx, sy));
  }

  const planets = systems.flatMap((sys) => sys.planets);
  placeRelics(rng, planets, home);
  const asteroids = scatterAsteroids(rng, home);
  const drones = scatterDrones(rng, systems, home);
  const stars = scatterStars(rng);

  return { home, systems, planets, asteroids, drones, stars };
}

function makeSystem(rng, index, x, y) {
  const name = SYSTEM_NAMES[index % SYSTEM_NAMES.length];
  const planets = [];
  const planetCount = rng.int(2, 4);
  for (let i = 0; i < planetCount; i++) {
    const orbitAngle = rng.range(0, Math.PI * 2);
    const orbitDist = rng.range(190, 420);
    const type = rng.pick(PLANET_TYPES);
    planets.push({
      id: `${name}-${i + 1}`,
      system: name,
      x: x + Math.cos(orbitAngle) * orbitDist,
      y: y + Math.sin(orbitAngle) * orbitDist,
      radius: rng.range(26, 52),
      type,
      hue: type.hue + rng.range(-12, 12),
      ringed: rng.chance(0.22),
      spin: rng.range(0.05, 0.3),
      scanned: false,
      harvested: false,
      relic: null,
      alloys: rng.int(type.alloys[0], type.alloys[1]),
      fuel: rng.int(type.fuel[0], type.fuel[1]),
    });
  }
  return { name, x, y, starHue: rng.range(18, 55), starRadius: rng.range(34, 58), planets };
}

function placeRelics(rng, planets, home) {
  // Farthest worlds first; the relics only ever land on the outer ones.
  const byDistance = [...planets].sort(
    (a, b) => Math.hypot(b.x - home.x, b.y - home.y) - Math.hypot(a.x - home.x, a.y - home.y),
  );
  const candidates = byDistance.slice(0, Math.max(WORLD.artifacts * 2, 8));
  for (let i = 0; i < WORLD.artifacts && candidates.length > 0; i++) {
    const chosen = candidates.splice(Math.floor(rng.next() * candidates.length), 1)[0];
    chosen.relic = RELIC_NAMES[i];
    chosen.alloys += 10;
  }
}

function scatterAsteroids(rng, home) {
  const rocks = [];
  const edge = WORLD.size / 2 - 300;
  for (let belt = 0; belt < WORLD.asteroidBelts; belt++) {
    const cx = rng.range(-edge, edge);
    const cy = rng.range(-edge, edge);
    if (Math.hypot(cx - home.x, cy - home.y) < 500) continue;
    const rockCount = rng.int(5, 11);
    for (let i = 0; i < rockCount; i++) {
      rocks.push({
        x: cx + rng.range(-170, 170),
        y: cy + rng.range(-170, 170),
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

function scatterDrones(rng, systems, home) {
  const drones = [];
  // Only systems well away from home get guards; shuffle the anchor list.
  const farSystems = systems
    .filter((sys) => Math.hypot(sys.x - home.x, sys.y - home.y) > 1400)
    .sort(() => rng.next() - 0.5);
  for (let pack = 0; pack < WORLD.dronePacks && farSystems.length > 0; pack++) {
    const anchor = farSystems[pack % farSystems.length];
    const packSize = rng.int(1, 3);
    for (let i = 0; i < packSize; i++) {
      drones.push({
        x: anchor.x + rng.range(-260, 260),
        y: anchor.y + rng.range(-260, 260),
        vx: 0,
        vy: 0,
        angle: rng.range(0, Math.PI * 2),
        hp: 68,
        state: 'patrol',
        homeX: anchor.x,
        homeY: anchor.y,
        fireTimer: rng.range(0.4, 1.4),
        seed: rng.range(0, 1000),
      });
    }
  }
  return drones;
}

function scatterStars(rng) {
  const stars = [];
  for (let layer = 0; layer < 3; layer++) {
    const layerCount = 260 - layer * 60;
    for (let i = 0; i < layerCount; i++) {
      stars.push({
        x: rng.range(-WORLD.size, WORLD.size),
        y: rng.range(-WORLD.size, WORLD.size),
        layer,
        size: rng.range(0.6, 1.8) + layer * 0.5,
        twinkle: rng.range(0, Math.PI * 2),
      });
    }
  }
  return stars;
}
