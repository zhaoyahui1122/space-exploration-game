// The simulation: game state, ship flight with drift, scanning and
// harvesting, drone combat, docking upgrades, and the win/lose checks.
// Drawing lives in render.js; this module only moves numbers around.

import { SHIP, UPGRADE, WORLD } from './config.js';
import { buildSector } from './world.js';
import { makeRng } from './random.js';
import { down, takePressed, mouse } from './input.js';
import { sfx } from './audio.js';

export function newGame(seed) {
  const rng = makeRng(seed);
  const sector = buildSector(rng);
  return {
    seed,
    rng,
    sector,
    mode: 'title', // title | play | dock | win | lose
    paused: false,
    time: 0,
    ship: {
      x: sector.home.x, y: sector.home.y, vx: 0, vy: 0, angle: -Math.PI / 2,
      fuel: SHIP.fuelMax, hull: SHIP.hullMax, alloys: 12,
      marks: { engine: 0, scanner: 0, shield: 0, tanks: 0 },
      fireCooldown: 0, invuln: 0, thrusting: false, boosting: false,
    },
    relics: 0,
    charted: new Set(),
    log: [],
    bolts: [],
    particles: [],
    scanTarget: null,
    scanProgress: 0,
    harvestTarget: null,
    harvestProgress: 0,
    waypoint: null,
    dockPlanet: null,
    message: '',
    messageTimer: 0,
    strandedTimer: 0,
    kills: 0,
  };
}

// Capacities and ranges grow with the fitted marks.
export function fuelCap(g) { return SHIP.fuelMax + 35 * g.ship.marks.tanks; }
export function hullCap(g) { return SHIP.hullMax + 30 * g.ship.marks.shield; }
export function scanRange(g) { return SHIP.scanRange + 110 * g.ship.marks.scanner; }

export function addLog(g, text) {
  g.log.unshift({ t: g.time, text });
  while (g.log.length > 9) g.log.pop();
}

export function say(g, text, seconds = 3.2) {
  g.message = text;
  g.messageTimer = seconds;
}

export function startRun(g) {
  g.mode = 'play';
  addLog(g, 'Survey begun. Five relics sleep in the outer systems.');
  say(g, 'Find the 5 relics, then bring them home to the beacon.');
}

export function update(g, dt) {
  g.time += dt;
  if (g.messageTimer > 0) g.messageTimer -= dt;
  updateParticles(g, dt);
  if (g.paused || g.mode !== 'play') return;

  steerShip(g, dt);
  moveShip(g, dt);
  updateScanAndHarvest(g, dt);
  updateDrones(g, dt);
  updateBolts(g, dt);
  updateAsteroids(g, dt);
  checkEndings(g, dt);
}

function steerShip(g, dt) {
  const s = g.ship;
  const turnRate = SHIP.turnRate * (1 + s.marks.engine * 0.08);
  if (down('KeyA', 'ArrowLeft')) s.angle -= turnRate * dt;
  if (down('KeyD', 'ArrowRight')) s.angle += turnRate * dt;

  s.thrusting = down('KeyW', 'ArrowUp');
  s.boosting = s.thrusting && down('ShiftLeft', 'ShiftRight');
  const braking = down('KeyS', 'ArrowDown', 'Space');

  if (s.thrusting && s.fuel > 0) {
    const engineBoost = 1 + s.marks.engine * 0.16;
    const power = (s.boosting ? SHIP.boostThrust : SHIP.thrust) * engineBoost;
    s.vx += Math.cos(s.angle) * power * dt;
    s.vy += Math.sin(s.angle) * power * dt;
    const burnRate = (s.boosting ? SHIP.boostBurn : SHIP.fuelBurn) * (1 - s.marks.engine * 0.1);
    s.fuel = Math.max(0, s.fuel - burnRate * dt);
    spawnExhaust(g);
  }
  if (braking) {
    const brakeDamp = Math.exp(-2.2 * dt);
    s.vx *= brakeDamp;
    s.vy *= brakeDamp;
  }

  const driftDamp = Math.exp(-SHIP.drag * dt);
  s.vx *= driftDamp;
  s.vy *= driftDamp;
  const speedCap = s.boosting ? SHIP.boostMaxSpeed : SHIP.maxSpeed;
  const speed = Math.hypot(s.vx, s.vy);
  if (speed > speedCap) {
    s.vx = (s.vx / speed) * speedCap;
    s.vy = (s.vy / speed) * speedCap;
  }

  s.fireCooldown = Math.max(0, s.fireCooldown - dt);
  s.invuln = Math.max(0, s.invuln - dt);
  if ((down('KeyF') || mouse.down) && s.fireCooldown === 0) fireBlaster(g);
}

function moveShip(g, dt) {
  const s = g.ship;
  s.x += s.vx * dt;
  s.y += s.vy * dt;
  const bound = WORLD.size / 2 - 60;
  s.x = Math.max(-bound, Math.min(bound, s.x));
  s.y = Math.max(-bound, Math.min(bound, s.y));
}

function fireBlaster(g) {
  const s = g.ship;
  s.fireCooldown = SHIP.blasterCooldown;
  const noseX = Math.cos(s.angle);
  const noseY = Math.sin(s.angle);
  g.bolts.push({
    x: s.x + noseX * 18,
    y: s.y + noseY * 18,
    vx: noseX * SHIP.blasterSpeed + s.vx,
    vy: noseY * SHIP.blasterSpeed + s.vy,
    life: 0.9, friendly: true,
  });
  sfx.blaster();
}

function nearestPlanet(g, range) {
  const s = g.ship;
  let closest = null;
  let closestDist = range;
  for (const p of g.sector.planets) {
    const edgeDist = Math.hypot(p.x - s.x, p.y - s.y) - p.radius;
    if (edgeDist < closestDist) { closest = p; closestDist = edgeDist; }
  }
  return closest;
}

function updateScanAndHarvest(g, dt) {
  const s = g.ship;
  const near = nearestPlanet(g, scanRange(g));

  if (near && !near.scanned) {
    if (g.scanTarget !== near) { g.scanTarget = near; g.scanProgress = 0; sfx.scanPing(); }
    g.scanProgress += dt / 1.6;
    if (g.scanProgress >= 1) {
      near.scanned = true;
      g.charted.add(near.system);
      sfx.scanDone();
      const yieldText = near.relic
        ? `${near.id} charted — a relic signal! ${near.alloys} alloys below.`
        : `${near.id} charted: ${near.alloys} alloys, ${near.fuel} fuel.`;
      addLog(g, yieldText);
      say(g, near.relic ? `Relic signal on ${near.id}! Hold close and press E.` : `${near.id} scanned. Press E to harvest.`);
    }
  } else {
    g.scanTarget = null;
    g.scanProgress = 0;
  }

  const inDockRange = near && near.scanned && !near.harvested
    && Math.hypot(near.x - s.x, near.y - s.y) - near.radius < SHIP.dockRange;
  if (inDockRange && down('KeyE')) {
    if (g.harvestTarget !== near) { g.harvestTarget = near; g.harvestProgress = 0; }
    g.harvestProgress += dt / SHIP.harvestTime;
    if (g.harvestProgress >= 1) finishHarvest(g, near);
  } else {
    g.harvestTarget = null;
    g.harvestProgress = 0;
  }

  if (near && near.scanned && takePressed('KeyE') && !inDockRange) {
    g.mode = 'dock';
    g.dockPlanet = near;
  }
}

function finishHarvest(g, planet) {
  const s = g.ship;
  planet.harvested = true;
  g.harvestTarget = null;
  g.harvestProgress = 0;
  s.alloys += planet.alloys;
  s.fuel = Math.min(fuelCap(g), s.fuel + planet.fuel);
  burst(g, planet.x, planet.y, 26, 45);
  if (planet.relic) {
    g.relics += 1;
    sfx.relic();
    addLog(g, `Recovered ${planet.relic} (${g.relics}/${WORLD.artifacts}).`);
    say(g, g.relics >= WORLD.artifacts
      ? 'All relics aboard! Return to the home beacon.'
      : `${planet.relic} recovered — ${g.relics} of ${WORLD.artifacts}.`, 4.5);
  } else {
    sfx.pickup();
    addLog(g, `Harvested ${planet.id}: +${planet.alloys} alloys, +${planet.fuel} fuel.`);
    say(g, `+${planet.alloys} alloys · +${planet.fuel} fuel`);
  }
}

export function buyUpgrade(g, part) {
  const s = g.ship;
  const currentMark = s.marks[part];
  if (currentMark >= 3) { sfx.deny(); return 'Already at Mk III.'; }
  const price = UPGRADE[part][currentMark + 1];
  if (s.alloys < price) { sfx.deny(); return `Needs ${price} alloys.`; }
  s.alloys -= price;
  s.marks[part] = currentMark + 1;
  if (part === 'tanks') s.fuel = Math.min(fuelCap(g), s.fuel + 35);
  if (part === 'shield') s.hull = Math.min(hullCap(g), s.hull + 30);
  sfx.upgrade();
  const markName = ['I', 'II', 'III'][currentMark];
  addLog(g, `${part} upgraded to Mk ${markName}.`);
  return `${part} now Mk ${markName}.`;
}

export function refuelAndRepair(g) {
  const s = g.ship;
  const fuelShort = fuelCap(g) - s.fuel;
  const hullShort = hullCap(g) - s.hull;
  const price = Math.ceil(fuelShort / 6) + Math.ceil(hullShort / 5);
  if (price <= 0) return 'Tanks full, hull sound.';
  if (s.alloys < price) { sfx.deny(); return `Refit needs ${price} alloys.`; }
  s.alloys -= price;
  s.fuel = fuelCap(g);
  s.hull = hullCap(g);
  sfx.upgrade();
  addLog(g, `Refitted at ${g.dockPlanet ? g.dockPlanet.id : 'dock'} for ${price} alloys.`);
  return `Refitted for ${price} alloys.`;
}

function updateDrones(g, dt) {
  const s = g.ship;
  for (const d of g.sector.drones) {
    if (d.hp <= 0) continue;
    const dist = Math.hypot(s.x - d.x, s.y - d.y);
    const speedBefore = Math.hypot(d.vx, d.vy);
    if (dist < 620) d.state = 'hunt';
    else if (dist > 900) d.state = 'patrol';

    let targetX = d.homeX + Math.cos(g.time * 0.3 + d.seed) * 180;
    let targetY = d.homeY + Math.sin(g.time * 0.23 + d.seed) * 180;
    if (d.state === 'hunt') {
      // Park on a firing orbit 190 units out: the point along the line from
      // the ship through the drone, at exactly that range.
      const keepOff = 190;
      targetX = s.x + (d.x - s.x) * (keepOff / (dist || 1));
      targetY = s.y + (d.y - s.y) * (keepOff / (dist || 1));
    }
    const accel = d.state === 'hunt' ? 150 : 60;
    d.vx += ((targetX - d.x) / 240) * accel * dt;
    d.vy += ((targetY - d.y) / 240) * accel * dt;
    const damp = Math.exp(-1.1 * dt);
    d.vx *= damp;
    d.vy *= damp;
    if (speedBefore > 230) { d.vx *= 230 / speedBefore; d.vy *= 230 / speedBefore; }
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.angle = Math.atan2(d.vy, d.vx);

    d.fireTimer -= dt;
    if (d.state === 'hunt' && dist < 520 && d.fireTimer <= 0) {
      d.fireTimer = 1.15 + (d.seed % 0.5);
      const aim = Math.atan2(s.y - d.y, s.x - d.x) + Math.sin(d.seed * 7 + g.time) * 0.06;
      g.bolts.push({
        x: d.x, y: d.y,
        vx: Math.cos(aim) * 430, vy: Math.sin(aim) * 430,
        life: 1.6, friendly: false,
      });
    }
  }
}

function updateBolts(g, dt) {
  const s = g.ship;
  for (const b of g.bolts) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.life <= 0) continue;
    if (b.friendly) {
      for (const d of g.sector.drones) {
        if (d.hp > 0 && Math.hypot(d.x - b.x, d.y - b.y) < 20) {
          d.hp -= SHIP.blasterDamage;
          b.life = 0;
          burst(g, d.x, d.y, 8, 25);
          if (d.hp <= 0) {
            g.kills += 1;
            s.alloys += 9;
            burst(g, d.x, d.y, 34, 20);
            sfx.explosion();
            addLog(g, 'Drone destroyed. +9 alloys salvaged.');
          } else {
            sfx.droneHit();
          }
          break;
        }
      }
    } else if (s.invuln === 0 && Math.hypot(s.x - b.x, s.y - b.y) < SHIP.radius + 4) {
      b.life = 0;
      damageShip(g, 7, 'Drone fire rakes the hull!');
    }
  }
  g.bolts = g.bolts.filter((b) => b.life > 0);
}

function updateAsteroids(g, dt) {
  const s = g.ship;
  for (const rock of g.sector.asteroids) {
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    rock.angle += rock.spin * dt;
    const dist = Math.hypot(s.x - rock.x, s.y - rock.y);
    if (dist < rock.radius + SHIP.radius) {
      const nx = (s.x - rock.x) / (dist || 1);
      const ny = (s.y - rock.y) / (dist || 1);
      s.x = rock.x + nx * (rock.radius + SHIP.radius + 1);
      s.y = rock.y + ny * (rock.radius + SHIP.radius + 1);
      const closingSpeed = -(s.vx * nx + s.vy * ny);
      s.vx += nx * (closingSpeed * 1.4 + 40);
      s.vy += ny * (closingSpeed * 1.4 + 40);
      if (s.invuln === 0 && closingSpeed > 60) damageShip(g, Math.min(16, closingSpeed / 14), 'Asteroid impact!');
      else if (s.invuln === 0) s.invuln = 0.4;
    }
  }
}

function damageShip(g, amount, why) {
  const s = g.ship;
  s.hull = Math.max(0, s.hull - amount);
  s.invuln = 0.6;
  burst(g, s.x, s.y, 12, 15);
  sfx.hullHit();
  if (why) say(g, why, 1.8);
}

function checkEndings(g, dt) {
  const s = g.ship;
  if (s.hull <= 0) {
    g.mode = 'lose';
    burst(g, s.x, s.y, 60, 30);
    sfx.explosion();
    sfx.lose();
    addLog(g, 'Hull breach. The survey ends in silence.');
    return;
  }
  if (s.fuel <= 0 && Math.hypot(s.vx, s.vy) < 14) {
    g.strandedTimer += dt;
    if (g.strandedTimer > 6) {
      g.mode = 'lose';
      sfx.lose();
      addLog(g, 'Tanks dry and drifting. No one is coming.');
      return;
    }
  } else {
    g.strandedTimer = 0;
  }
  if (g.relics >= WORLD.artifacts) {
    const home = g.sector.home;
    if (Math.hypot(s.x - home.x, s.y - home.y) < 120) {
      g.mode = 'win';
      sfx.win();
      addLog(g, 'All five relics delivered to the beacon.');
    }
  }
}

function spawnExhaust(g) {
  const s = g.ship;
  const backwards = s.angle + Math.PI;
  g.particles.push({
    x: s.x + Math.cos(backwards) * 16,
    y: s.y + Math.sin(backwards) * 16,
    vx: Math.cos(backwards) * 90 + s.vx * 0.4 + (Math.random() - 0.5) * 30,
    vy: Math.sin(backwards) * 90 + s.vy * 0.4 + (Math.random() - 0.5) * 30,
    life: 0.5, maxLife: 0.5, hue: s.boosting ? 200 : 35, size: s.boosting ? 3.4 : 2.4,
  });
}

export function burst(g, x, y, count, hue) {
  for (let i = 0; i < count; i++) {
    const dir = Math.random() * Math.PI * 2;
    const speed = 40 + Math.random() * 220;
    g.particles.push({
      x, y, vx: Math.cos(dir) * speed, vy: Math.sin(dir) * speed,
      life: 0.6 + Math.random() * 0.7, maxLife: 1.3, hue, size: 1.6 + Math.random() * 2.4,
    });
  }
}

function updateParticles(g, dt) {
  const damp = Math.exp(-1.6 * dt);
  for (const p of g.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= damp;
    p.vy *= damp;
    p.life -= dt;
  }
  g.particles = g.particles.filter((p) => p.life > 0);
}
