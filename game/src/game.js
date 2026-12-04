// VOIDCHART simulation core: ship physics, scanning, harvesting, drone AI,
// bolts, asteroid collisions, docking upgrades, and the win/lose endings.
//
// `update` runs a fixed pipeline every frame (pilot, advance, survey,
// drones, bolts, rocks, endings) so behavior is stable and testable. The
// seeded rng is only used while generating the sector; particles draw from
// Math.random and never touch it.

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
    mode: 'title',
    paused: false,
    time: 0,
    ship: {
      x: sector.home.x,
      y: sector.home.y,
      vx: 0,
      vy: 0,
      angle: -Math.PI / 2,
      fuel: SHIP.fuelMax,
      hull: SHIP.hullMax,
      alloys: 12,
      marks: { engine: 0, scanner: 0, shield: 0, tanks: 0 },
      fireCooldown: 0,
      invuln: 0,
      thrusting: false,
      boosting: false,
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

// Upgrade-scaled capacities.
export function fuelCap(game) {
  return SHIP.fuelMax + 35 * game.ship.marks.tanks;
}

export function hullCap(game) {
  return SHIP.hullMax + 30 * game.ship.marks.shield;
}

export function scanRange(game) {
  return SHIP.scanRange + 110 * game.ship.marks.scanner;
}

// Discovery log: newest first, capped at nine entries.
export function addLog(game, text) {
  game.log.unshift({ t: game.time, text });
  while (game.log.length > 9) game.log.pop();
}

// Transient banner text across the bottom of the screen.
export function say(game, text, seconds = 3.2) {
  game.message = text;
  game.messageTimer = seconds;
}

export function startRun(game) {
  game.mode = 'play';
  addLog(game, 'Survey begun. Five relics sleep in the outer systems.');
  say(game, 'Find the 5 relics, then bring them home to the beacon.');
}

export function update(game, step) {
  game.time += step;
  if (game.messageTimer > 0) game.messageTimer -= step;
  ageParticles(game, step);
  if (game.paused || game.mode !== 'play') return;

  pilotShip(game, step);
  advanceShip(game, step);
  surveyAndHarvest(game, step);
  driveDrones(game, step);
  flyBolts(game, step);
  driftRocks(game, step);
  judgeEndings(game, step);
}

// --- ship -----------------------------------------------------------------

function pilotShip(game, step) {
  const ship = game.ship;
  const turnRate = SHIP.turnRate * (1 + ship.marks.engine * 0.08);
  if (down('KeyA', 'ArrowLeft')) ship.angle -= turnRate * step;
  if (down('KeyD', 'ArrowRight')) ship.angle += turnRate * step;

  ship.thrusting = down('KeyW', 'ArrowUp');
  ship.boosting = ship.thrusting && down('ShiftLeft', 'ShiftRight');
  const braking = down('KeyS', 'ArrowDown', 'Space');

  if (ship.thrusting && ship.fuel > 0) {
    const engineBoost = 1 + ship.marks.engine * 0.16;
    const power = (ship.boosting ? SHIP.boostThrust : SHIP.thrust) * engineBoost;
    ship.vx += Math.cos(ship.angle) * power * step;
    ship.vy += Math.sin(ship.angle) * power * step;
    const burnRate = (ship.boosting ? SHIP.boostBurn : SHIP.fuelBurn) * (1 - ship.marks.engine * 0.1);
    ship.fuel = Math.max(0, ship.fuel - burnRate * step);
    emitExhaust(game);
  }

  if (braking) {
    const brakeDamp = Math.exp(-2.2 * step);
    ship.vx *= brakeDamp;
    ship.vy *= brakeDamp;
  }
  const dragDamp = Math.exp(-SHIP.drag * step);
  ship.vx *= dragDamp;
  ship.vy *= dragDamp;

  const cap = ship.boosting ? SHIP.boostMaxSpeed : SHIP.maxSpeed;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > cap) {
    ship.vx = (ship.vx / speed) * cap;
    ship.vy = (ship.vy / speed) * cap;
  }

  ship.fireCooldown = Math.max(0, ship.fireCooldown - step);
  ship.invuln = Math.max(0, ship.invuln - step);

  if ((down('KeyF') || mouse.down) && ship.fireCooldown === 0) {
    shootBolt(game);
  }
}

function advanceShip(game, step) {
  const ship = game.ship;
  const bound = WORLD.size / 2 - 60;
  ship.x += ship.vx * step;
  ship.y += ship.vy * step;
  ship.x = Math.max(-bound, Math.min(bound, ship.x));
  ship.y = Math.max(-bound, Math.min(bound, ship.y));
}

function shootBolt(game) {
  const ship = game.ship;
  ship.fireCooldown = SHIP.blasterCooldown;
  const noseX = Math.cos(ship.angle);
  const noseY = Math.sin(ship.angle);
  game.bolts.push({
    x: ship.x + noseX * 18,
    y: ship.y + noseY * 18,
    vx: noseX * SHIP.blasterSpeed + ship.vx,
    vy: noseY * SHIP.blasterSpeed + ship.vy,
    life: 0.9,
    friendly: true,
  });
  sfx.blaster();
}

// --- scanning, harvesting, docking ----------------------------------------

// Nearest planet whose surface (not center) is within `reach` of the ship.
function closestWorld(game, reach) {
  const ship = game.ship;
  let best = null;
  let closestGap = reach;
  for (const planet of game.sector.planets) {
    const edgeGap = Math.hypot(planet.x - ship.x, planet.y - ship.y) - planet.radius;
    if (edgeGap < closestGap) {
      closestGap = edgeGap;
      best = planet;
    }
  }
  return best;
}

function surveyAndHarvest(game, step) {
  const ship = game.ship;
  const closest = closestWorld(game, scanRange(game));

  // Scanning runs automatically while an unscanned planet is in range.
  if (closest && !closest.scanned) {
    if (game.scanTarget !== closest) {
      game.scanTarget = closest;
      game.scanProgress = 0;
      sfx.scanPing();
    }
    game.scanProgress += step / 1.6;
    if (game.scanProgress >= 1) {
      closest.scanned = true;
      game.charted.add(closest.system);
      sfx.scanDone();
      if (closest.relic) {
        addLog(game, closest.id + ' charted — a relic signal! ' + closest.alloys + ' alloys below.');
        say(game, 'Relic signal on ' + closest.id + '! Hold close and press E.');
      } else {
        addLog(game, closest.id + ' charted: ' + closest.alloys + ' alloys, ' + closest.fuel + ' fuel.');
        say(game, closest.id + ' scanned. Press E to harvest.');
      }
    }
  } else {
    game.scanTarget = null;
    game.scanProgress = 0;
  }

  // Harvesting needs a held E close to the surface.
  const closeEnough = Boolean(closest) && closest.scanned && !closest.harvested
    && Math.hypot(closest.x - ship.x, closest.y - ship.y) - closest.radius < SHIP.dockRange;
  if (closeEnough && down('KeyE')) {
    if (game.harvestTarget !== closest) {
      game.harvestTarget = closest;
      game.harvestProgress = 0;
    }
    game.harvestProgress += step / SHIP.harvestTime;
    if (game.harvestProgress >= 1) completeHarvest(game, closest);
  } else {
    game.harvestTarget = null;
    game.harvestProgress = 0;
  }

  // A fresh E press while scanned but out of harvest range opens the dock.
  if (closest && closest.scanned && takePressed('KeyE') && !closeEnough) {
    game.mode = 'dock';
    game.dockPlanet = closest;
  }
}

function completeHarvest(game, planet) {
  const ship = game.ship;
  planet.harvested = true;
  game.harvestTarget = null;
  game.harvestProgress = 0;
  ship.alloys += planet.alloys;
  ship.fuel = Math.min(fuelCap(game), ship.fuel + planet.fuel);
  burst(game, planet.x, planet.y, 26, 45);

  if (planet.relic) {
    game.relics += 1;
    sfx.relic();
    addLog(game, 'Recovered ' + planet.relic + ' (' + game.relics + '/' + WORLD.artifacts + ').');
    say(
      game,
      game.relics >= WORLD.artifacts
        ? 'All relics aboard! Return to the home beacon.'
        : planet.relic + ' recovered — ' + game.relics + ' of ' + WORLD.artifacts + '.',
      4.5,
    );
  } else {
    sfx.pickup();
    addLog(game, 'Harvested ' + planet.id + ': +' + planet.alloys + ' alloys, +' + planet.fuel + ' fuel.');
    say(game, '+' + planet.alloys + ' alloys · +' + planet.fuel + ' fuel');
  }
}

// --- dock services ----------------------------------------------------------

const ROMAN = ['I', 'II', 'III'];

export function buyUpgrade(game, part) {
  const ship = game.ship;
  const fittedMark = ship.marks[part];
  if (fittedMark >= 3) {
    sfx.deny();
    return 'Already at Mk III.';
  }
  const cost = UPGRADE[part][fittedMark + 1];
  if (ship.alloys < cost) {
    sfx.deny();
    return 'Needs ' + cost + ' alloys.';
  }
  ship.alloys -= cost;
  ship.marks[part] = fittedMark + 1;
  // The bigger tank/plating arrives partly filled: +35 fuel / +30 hull,
  // capped at the new (already raised) capacity.
  if (part === 'tanks') ship.fuel = Math.min(fuelCap(game), ship.fuel + 35);
  if (part === 'shield') ship.hull = Math.min(hullCap(game), ship.hull + 30);
  sfx.upgrade();
  const roman = ROMAN[fittedMark];
  addLog(game, part + ' upgraded to Mk ' + roman + '.');
  return part + ' now Mk ' + roman + '.';
}

export function refuelAndRepair(game) {
  const ship = game.ship;
  const fuelGap = fuelCap(game) - ship.fuel;
  const hullGap = hullCap(game) - ship.hull;
  const cost = Math.ceil(fuelGap / 6) + Math.ceil(hullGap / 5);
  if (cost <= 0) return 'Tanks full, hull sound.';
  if (ship.alloys < cost) {
    sfx.deny();
    return 'Refit needs ' + cost + ' alloys.';
  }
  ship.alloys -= cost;
  ship.fuel = fuelCap(game);
  ship.hull = hullCap(game);
  sfx.upgrade();
  addLog(game, 'Refitted at ' + (game.dockPlanet ? game.dockPlanet.id : 'dock') + ' for ' + cost + ' alloys.');
  return 'Refitted for ' + cost + ' alloys.';
}

// --- drones -----------------------------------------------------------------

function driveDrones(game, step) {
  const ship = game.ship;
  for (const drone of game.sector.drones) {
    if (drone.hp <= 0) continue;
    const range = Math.hypot(ship.x - drone.x, ship.y - drone.y);
    const entrySpeed = Math.hypot(drone.vx, drone.vy);

    if (range < 620) drone.state = 'hunt';
    else if (range > 900) drone.state = 'patrol';

    let goalX;
    let goalY;
    if (drone.state === 'hunt') {
      // Hold an orbit 190 units out from the ship.
      const hold = 190 / (range || 1);
      goalX = ship.x + (drone.x - ship.x) * hold;
      goalY = ship.y + (drone.y - ship.y) * hold;
    } else {
      // Lazy patrol ellipse around the home system.
      goalX = drone.homeX + Math.cos(game.time * 0.3 + drone.seed) * 180;
      goalY = drone.homeY + Math.sin(game.time * 0.23 + drone.seed) * 180;
    }

    const pull = drone.state === 'hunt' ? 150 : 60;
    drone.vx += ((goalX - drone.x) / 240) * pull * step;
    drone.vy += ((goalY - drone.y) / 240) * pull * step;
    const dragFactor = Math.exp(-1.1 * step);
    drone.vx *= dragFactor;
    drone.vy *= dragFactor;
    if (entrySpeed > 230) {
      drone.vx *= 230 / entrySpeed;
      drone.vy *= 230 / entrySpeed;
    }

    drone.x += drone.vx * step;
    drone.y += drone.vy * step;
    drone.angle = Math.atan2(drone.vy, drone.vx);

    drone.fireTimer -= step;
    if (drone.state === 'hunt' && range < 520 && drone.fireTimer <= 0) {
      drone.fireTimer = 1.15 + (drone.seed % 0.5);
      const bearing = Math.atan2(ship.y - drone.y, ship.x - drone.x) + Math.sin(drone.seed * 7 + game.time) * 0.06;
      game.bolts.push({
        x: drone.x,
        y: drone.y,
        vx: Math.cos(bearing) * 430,
        vy: Math.sin(bearing) * 430,
        life: 1.6,
        friendly: false,
      });
    }
  }
}

// --- bolts --------------------------------------------------------------------

function flyBolts(game, step) {
  const ship = game.ship;
  for (const bolt of game.bolts) {
    bolt.x += bolt.vx * step;
    bolt.y += bolt.vy * step;
    bolt.life -= step;
    if (bolt.life <= 0) continue;

    if (bolt.friendly) {
      for (const drone of game.sector.drones) {
        if (drone.hp <= 0) continue;
        if (Math.hypot(drone.x - bolt.x, drone.y - bolt.y) >= 20) continue;
        drone.hp -= SHIP.blasterDamage;
        bolt.life = 0;
        burst(game, drone.x, drone.y, 8, 25);
        if (drone.hp <= 0) {
          game.kills += 1;
          ship.alloys += 9;
          burst(game, drone.x, drone.y, 34, 20);
          sfx.explosion();
          addLog(game, 'Drone destroyed. +9 alloys salvaged.');
        } else {
          sfx.droneHit();
        }
        break;
      }
    } else if (ship.invuln === 0 && Math.hypot(ship.x - bolt.x, ship.y - bolt.y) < SHIP.radius + 4) {
      bolt.life = 0;
      hurtShip(game, 7, 'Drone fire rakes the hull!');
    }
  }
  game.bolts = game.bolts.filter((bolt) => bolt.life > 0);
}

// --- asteroids ------------------------------------------------------------------

function driftRocks(game, step) {
  const ship = game.ship;
  for (const rock of game.sector.asteroids) {
    rock.x += rock.vx * step;
    rock.y += rock.vy * step;
    rock.angle += rock.spin * step;

    const range = Math.hypot(ship.x - rock.x, ship.y - rock.y);
    if (range >= rock.radius + SHIP.radius) continue;

    // Push the ship out along the surface normal and bounce it off.
    const normalX = (ship.x - rock.x) / (range || 1);
    const normalY = (ship.y - rock.y) / (range || 1);
    ship.x = rock.x + normalX * (rock.radius + SHIP.radius + 1);
    ship.y = rock.y + normalY * (rock.radius + SHIP.radius + 1);
    const approach = -(ship.vx * normalX + ship.vy * normalY);
    ship.vx += normalX * (approach * 1.4 + 40);
    ship.vy += normalY * (approach * 1.4 + 40);

    if (ship.invuln === 0 && approach > 60) {
      hurtShip(game, Math.min(16, approach / 14), 'Asteroid impact!');
    } else if (ship.invuln === 0) {
      ship.invuln = 0.4;
    }
  }
}

function hurtShip(game, hit, reason) {
  const ship = game.ship;
  ship.hull = Math.max(0, ship.hull - hit);
  ship.invuln = 0.6;
  burst(game, ship.x, ship.y, 12, 15);
  sfx.hullHit();
  if (reason) say(game, reason, 1.8);
}

// --- endings ----------------------------------------------------------------------

function judgeEndings(game, step) {
  const ship = game.ship;

  if (ship.hull <= 0) {
    game.mode = 'lose';
    burst(game, ship.x, ship.y, 60, 30);
    sfx.explosion();
    sfx.lose();
    addLog(game, 'Hull breach. The survey ends in silence.');
    return;
  }

  if (ship.fuel <= 0 && Math.hypot(ship.vx, ship.vy) < 14) {
    game.strandedTimer += step;
    if (game.strandedTimer > 6) {
      game.mode = 'lose';
      sfx.lose();
      addLog(game, 'Tanks dry and drifting. No one is coming.');
      return;
    }
  } else {
    game.strandedTimer = 0;
  }

  const home = game.sector.home;
  if (game.relics >= WORLD.artifacts && Math.hypot(ship.x - home.x, ship.y - home.y) < 120) {
    game.mode = 'win';
    sfx.win();
    addLog(game, 'All five relics delivered to the beacon.');
  }
}

// --- particles ----------------------------------------------------------------------

function emitExhaust(game) {
  const ship = game.ship;
  const tailAngle = ship.angle + Math.PI;
  game.particles.push({
    x: ship.x + Math.cos(tailAngle) * 16,
    y: ship.y + Math.sin(tailAngle) * 16,
    vx: Math.cos(tailAngle) * 90 + ship.vx * 0.4 + (Math.random() - 0.5) * 30,
    vy: Math.sin(tailAngle) * 90 + ship.vy * 0.4 + (Math.random() - 0.5) * 30,
    life: 0.5,
    maxLife: 0.5,
    hue: ship.boosting ? 200 : 35,
    size: ship.boosting ? 3.4 : 2.4,
  });
}

export function burst(game, x, y, count, hue) {
  for (let i = 0; i < count; i++) {
    const heading = Math.random() * Math.PI * 2;
    const velocity = 40 + Math.random() * 220;
    game.particles.push({
      x,
      y,
      vx: Math.cos(heading) * velocity,
      vy: Math.sin(heading) * velocity,
      life: 0.6 + Math.random() * 0.7,
      maxLife: 1.3,
      hue,
      size: 1.6 + Math.random() * 2.4,
    });
  }
}

function ageParticles(game, step) {
  const dragFactor = Math.exp(-1.6 * step);
  for (const particle of game.particles) {
    particle.x += particle.vx * step;
    particle.y += particle.vy * step;
    particle.vx *= dragFactor;
    particle.vy *= dragFactor;
    particle.life -= step;
  }
  game.particles = game.particles.filter((particle) => particle.life > 0);
}
