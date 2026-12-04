// Fixed scenes for screenshots. Loading the game with ?shot=<name>&seed=<n>
// stages the run into one frozen moment — the title, a mid-flight pass by a
// planet, a relic harvest, the win screen — so the entry's screenshots are
// genuine renders of this code and come out identical every time.

import { WORLD } from './config.js';
import { startRun, addLog } from './game.js';

export function shotFromUrl() {
  return new URLSearchParams(location.search).get('shot');
}

export function stageShot(g, name) {
  const s = g.ship;
  if (name === 'start') {
    g.mode = 'title';
    s.x = g.sector.home.x + 240;
    s.y = g.sector.home.y - 120;
    s.angle = -0.6;
    return;
  }

  startRun(g);
  const relicWorld = g.sector.planets.find((p) => p.relic) || g.sector.planets[0];

  if (name === 'play') {
    // Mid-flight: two systems charted, one relic in the hold, closing on a
    // planet while the discovery log fills up.
    const firstSystem = g.sector.systems[0];
    g.charted.add(firstSystem.name);
    g.charted.add(g.sector.systems[1].name);
    g.relics = 1;
    s.alloys = 64;
    s.fuel = 62;
    s.hull = 84;
    const target = firstSystem.planets[0];
    target.scanned = true;
    s.x = target.x - target.radius - 190;
    s.y = target.y + 60;
    s.angle = -0.25;
    s.vx = 120;
    s.vy = -30;
    s.thrusting = true;
    g.scanTarget = firstSystem.planets[1] || target;
    g.scanProgress = 0.55;
    addLog(g, `${firstSystem.planets[1] ? firstSystem.planets[1].id : target.id} charted: 24 alloys, 12 fuel.`);
    addLog(g, 'Recovered the Sun Dial (1/5).');
    addLog(g, 'Drone destroyed. +9 alloys salvaged.');
    addLog(g, `Harvested ${target.id}: +18 alloys, +9 fuel.`);
    return;
  }

  if (name === 'relic') {
    // The harvest moment: parked over the relic world, ring nearly closed.
    relicWorld.scanned = true;
    g.charted.add(relicWorld.system);
    s.x = relicWorld.x - relicWorld.radius - 60;
    s.y = relicWorld.y + 30;
    s.angle = 0.1;
    s.fuel = 48;
    s.hull = 71;
    s.alloys = 37;
    g.relics = 2;
    g.harvestTarget = relicWorld;
    g.harvestProgress = 0.72;
    addLog(g, `${relicWorld.id} charted — a relic signal! ${relicWorld.alloys} alloys below.`);
    addLog(g, 'Recovered the Choir Stone (2/5).');
    return;
  }

  if (name === 'win') {
    g.relics = WORLD.artifacts;
    g.mode = 'win';
    g.time = 754;
    g.kills = 6;
    for (const sys of g.sector.systems) g.charted.add(sys.name);
    s.x = g.sector.home.x + 40;
    s.y = g.sector.home.y;
    s.fuel = 23;
    s.hull = 58;
    addLog(g, 'All five relics delivered to the beacon.');
    addLog(g, 'Recovered the Iron Psalm (5/5).');
  }
}
