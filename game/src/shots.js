// Frozen scenes for the entry screenshots. Opening the game with
// ?shot=<name>&seed=<n> parks the run in one staged moment — the title,
// a mid-flight pass by a planet, a relic harvest, the win screen — so
// every screenshot is a genuine render of this code and repeats exactly.

import { WORLD } from './config.js';
import { startRun, addLog } from './game.js';

export function shotFromUrl() {
  return new URLSearchParams(location.search).get('shot');
}

export function stageShot(run, name) {
  const ship = run.ship;
  if (name === 'start') {
    run.mode = 'title';
    ship.x = run.sector.home.x + 240;
    ship.y = run.sector.home.y - 120;
    ship.angle = -0.6;
    return;
  }

  startRun(run);
  const relicPlanet = run.sector.planets.find((planet) => planet.relic) || run.sector.planets[0];

  if (name === 'play') {
    // Mid-flight: two systems charted, one relic aboard, closing on a
    // planet while the discovery log fills.
    const leadSystem = run.sector.systems[0];
    run.charted.add(leadSystem.name);
    run.charted.add(run.sector.systems[1].name);
    run.relics = 1;
    ship.alloys = 64;
    ship.fuel = 62;
    ship.hull = 84;
    const focus = leadSystem.planets[0];
    focus.scanned = true;
    ship.x = focus.x - focus.radius - 190;
    ship.y = focus.y + 60;
    ship.angle = -0.25;
    ship.vx = 120;
    ship.vy = -30;
    ship.thrusting = true;
    run.scanTarget = leadSystem.planets[1] || focus;
    run.scanProgress = 0.55;
    const second = leadSystem.planets[1];
    addLog(run, (second ? second.id : focus.id) + ' charted: 24 alloys, 12 fuel.');
    addLog(run, 'Recovered the Sun Dial (1/5).');
    addLog(run, 'Drone destroyed. +9 alloys salvaged.');
    addLog(run, 'Harvested ' + focus.id + ': +18 alloys, +9 fuel.');
    return;
  }

  if (name === 'relic') {
    // The harvest moment: parked over the relic world, ring nearly closed.
    relicPlanet.scanned = true;
    run.charted.add(relicPlanet.system);
    ship.x = relicPlanet.x - relicPlanet.radius - 60;
    ship.y = relicPlanet.y + 30;
    ship.angle = 0.1;
    ship.fuel = 48;
    ship.hull = 71;
    ship.alloys = 37;
    run.relics = 2;
    run.harvestTarget = relicPlanet;
    run.harvestProgress = 0.72;
    addLog(run, relicPlanet.id + ' charted — a relic signal! ' + relicPlanet.alloys + ' alloys below.');
    addLog(run, 'Recovered the Choir Stone (2/5).');
    return;
  }

  if (name === 'win') {
    run.relics = WORLD.artifacts;
    run.mode = 'win';
    run.time = 754;
    run.kills = 6;
    for (const system of run.sector.systems) run.charted.add(system.name);
    ship.x = run.sector.home.x + 40;
    ship.y = run.sector.home.y;
    ship.fuel = 23;
    ship.hull = 58;
    addLog(run, 'All five relics delivered to the beacon.');
    addLog(run, 'Recovered the Iron Psalm (5/5).');
  }
}
