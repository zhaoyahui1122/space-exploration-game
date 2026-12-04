// Canvas rendering for VOIDCHART — everything is drawn, nothing is loaded.
//
// `draw` paints one frame in a fixed order: backdrop (nebulae, stars),
// then the world (beacon, systems, rocks, drones, bolts, particles, ship),
// then the screen-space layers (nav arrow, HUD, chart, log, overlays).
// The camera is centered on the ship; `project` converts world coordinates
// to screen coordinates. The context transform already accounts for
// devicePixelRatio (see main.js), so all coordinates here are CSS pixels.

import { WORLD, UPGRADE } from './config.js';
import { fuelCap, hullCap, scanRange } from './game.js';

const TYPEFACE = '"Segoe UI", system-ui, sans-serif';

export function draw(pen, game, viewport) {
  const { w, h } = viewport;
  pen.fillStyle = '#04060f';
  pen.fillRect(0, 0, w, h);

  const origin = { x: game.ship.x - w / 2, y: game.ship.y - h / 2 };

  paintNebulae(pen, game, viewport, origin);
  paintStars(pen, game, viewport, origin);
  paintBeacon(pen, game, origin);
  paintSystems(pen, game, origin);
  paintRocks(pen, game, origin);
  paintDrones(pen, game, origin);
  paintBolts(pen, game, origin);
  paintParticles(pen, game, origin);
  if (game.mode !== 'lose') paintShip(pen, game, origin);
  paintNavArrow(pen, game, viewport);

  if (['play', 'dock', 'win', 'lose'].includes(game.mode)) {
    paintHud(pen, game, viewport);
    paintChart(pen, game, viewport);
    paintLog(pen, game, viewport);
  }
  if (game.mode === 'title') paintTitle(pen, game, viewport);
  if (game.mode === 'dock') paintDock(pen, game, viewport);
  if (game.mode === 'win') paintEnd(pen, game, viewport, true);
  if (game.mode === 'lose') paintEnd(pen, game, viewport, false);
  if (game.paused && game.mode === 'play') paintPaused(pen, game, viewport);
}

function project(origin, x, y) {
  return [x - origin.x, y - origin.y];
}

// --- backdrop ---------------------------------------------------------------

const NEBULAE = [
  { x: -1800, y: -1200, r: 1500, hue: 262 },
  { x: 1600, y: 900, r: 1700, hue: 205 },
  { x: 400, y: -2100, r: 1300, hue: 318 },
  { x: -900, y: 1900, r: 1400, hue: 168 },
];

function paintNebulae(pen, game, viewport, origin) {
  const slowOrigin = { x: origin.x * 0.35, y: origin.y * 0.35 };
  for (const cloud of NEBULAE) {
    const [cx, cy] = project(slowOrigin, cloud.x, cloud.y);
    const glow = pen.createRadialGradient(cx, cy, 0, cx, cy, cloud.r);
    glow.addColorStop(0, 'hsla(' + cloud.hue + ', 70%, 32%, 0.30)');
    glow.addColorStop(1, 'hsla(' + cloud.hue + ', 70%, 20%, 0)');
    pen.fillStyle = glow;
    pen.fillRect(0, 0, viewport.w, viewport.h);
  }
}

function paintStars(pen, game, viewport, origin) {
  const { w, h } = viewport;
  for (const star of game.sector.stars) {
    const depthFactor = 0.25 + star.layer * 0.3;
    let sx = (star.x - origin.x * depthFactor) % w;
    let sy = (star.y - origin.y * depthFactor) % h;
    if (sx < 0) sx += w;
    if (sy < 0) sy += h;
    const shimmer = 0.55 + 0.45 * Math.sin(game.time * 1.7 + star.twinkle);
    pen.fillStyle = 'rgba(220, 232, 255, ' + (0.25 + 0.6 * shimmer * (0.4 + star.layer * 0.3)) + ')';
    pen.fillRect(sx, sy, star.size, star.size);
  }
}

// --- world objects --------------------------------------------------------------

function paintBeacon(pen, game, origin) {
  const home = game.sector.home;
  const [cx, cy] = project(origin, home.x, home.y);
  const ringRadius = 60 + Math.sin(game.time * 2) * 8;

  pen.lineWidth = 2;
  pen.strokeStyle = 'rgba(120, 230, 255, 0.5)';
  pen.beginPath();
  pen.arc(cx, cy, ringRadius, 0, Math.PI * 2);
  pen.stroke();
  pen.strokeStyle = 'rgba(120, 230, 255, 0.22)';
  pen.beginPath();
  pen.arc(cx, cy, ringRadius + 26, 0, Math.PI * 2);
  pen.stroke();

  pen.save();
  pen.translate(cx, cy);
  pen.rotate(game.time * 0.4);
  pen.fillStyle = '#bff1ff';
  pen.fillRect(-14, -3, 28, 6);
  pen.fillRect(-3, -14, 6, 28);
  pen.restore();

  caption(pen, cx, cy - ringRadius - 14, 'HOME BEACON', '#9fe8ff');
}

function paintSystems(pen, game, origin) {
  for (const system of game.sector.systems) {
    const [cx, cy] = project(origin, system.x, system.y);
    const glowRadius = system.starRadius * 4.2;
    const glow = pen.createRadialGradient(cx, cy, 0, cx, cy, glowRadius);
    glow.addColorStop(0, 'hsla(' + system.starHue + ', 95%, 72%, 0.85)');
    glow.addColorStop(0.25, 'hsla(' + system.starHue + ', 90%, 58%, 0.35)');
    glow.addColorStop(1, 'hsla(' + system.starHue + ', 90%, 50%, 0)');
    pen.fillStyle = glow;
    pen.beginPath();
    pen.arc(cx, cy, glowRadius, 0, Math.PI * 2);
    pen.fill();

    pen.fillStyle = 'hsl(' + system.starHue + ', 95%, 78%)';
    pen.beginPath();
    pen.arc(cx, cy, system.starRadius * 0.55, 0, Math.PI * 2);
    pen.fill();

    if (game.charted.has(system.name)) {
      caption(pen, cx, cy - system.starRadius * 0.55 - 12, system.name.toUpperCase(), 'rgba(255,240,200,0.85)');
    }
    for (const planet of system.planets) paintPlanet(pen, game, planet, origin);
  }
}

function paintPlanet(pen, game, planet, origin) {
  const [cx, cy] = project(origin, planet.x, planet.y);
  const radius = planet.radius;

  const disc = pen.createRadialGradient(
    cx - 0.4 * radius, cy - 0.4 * radius, 0.1 * radius, cx, cy, radius,
  );
  disc.addColorStop(0, 'hsl(' + planet.hue + ', 62%, 64%)');
  disc.addColorStop(0.6, 'hsl(' + planet.hue + ', 58%, 42%)');
  disc.addColorStop(1, 'hsl(' + planet.hue + ', 65%, 22%)');
  pen.fillStyle = disc;
  pen.beginPath();
  pen.arc(cx, cy, radius, 0, Math.PI * 2);
  pen.fill();

  // Drifting cloud bands, clipped to the disc.
  pen.save();
  pen.beginPath();
  pen.arc(cx, cy, radius, 0, Math.PI * 2);
  pen.clip();
  pen.fillStyle = 'hsla(' + planet.hue + ', 70%, 30%, 0.35)';
  for (let stripe = 0; stripe < 4; stripe++) {
    const stripeY = cy - radius + ((stripe * 0.27 + 0.12) % 1) * radius * 2;
    pen.fillRect(
      cx - radius,
      stripeY + Math.sin(game.time * planet.spin + stripe) * 2,
      radius * 2,
      radius * 0.14,
    );
  }
  pen.restore();

  if (planet.ringed) {
    pen.strokeStyle = 'hsla(' + planet.hue + ', 60%, 75%, 0.55)';
    pen.lineWidth = 3;
    pen.beginPath();
    pen.ellipse(cx, cy, radius * 1.7, radius * 0.42, -0.35, 0, Math.PI * 2);
    pen.stroke();
  }

  if (planet.relic && !planet.harvested && planet.scanned) {
    pen.strokeStyle = 'rgba(255, 215, 90, 0.9)';
    pen.lineWidth = 2;
    pen.beginPath();
    pen.arc(cx, cy, radius + (6 + Math.sin(game.time * 3) * 2) + 6, 0, Math.PI * 2);
    pen.stroke();
  }

  if (planet.scanned) {
    caption(
      pen, cx, cy + radius + 16,
      planet.harvested ? planet.id + ' · harvested' : planet.id,
      planet.harvested ? 'rgba(160,170,190,0.7)' : '#dfe9ff',
    );
  }

  if (game.scanTarget === planet) arcMeter(pen, cx, cy, radius + 14, game.scanProgress, '#7df0ff');
  if (game.harvestTarget === planet) arcMeter(pen, cx, cy, radius + 14, game.harvestProgress, '#ffd75a');
}

function arcMeter(pen, x, y, radius, portion, tint) {
  pen.strokeStyle = tint;
  pen.lineWidth = 3;
  pen.beginPath();
  pen.arc(x, y, radius, -Math.PI / 2, -Math.PI / 2 + portion * Math.PI * 2);
  pen.stroke();
}

function paintRocks(pen, game, origin) {
  pen.fillStyle = '#6b6259';
  pen.strokeStyle = '#8d8272';
  for (const rock of game.sector.asteroids) {
    const [cx, cy] = project(origin, rock.x, rock.y);
    if (cx < -80 || cy < -80 || cx > 4000 || cy > 4000) continue;
    pen.save();
    pen.translate(cx, cy);
    pen.rotate(rock.angle);
    pen.beginPath();
    for (let i = 0; i < 7; i++) {
      const cornerAngle = (i / 7) * Math.PI * 2;
      const cornerRadius = rock.radius * (0.75 + 0.35 * Math.abs(Math.sin(rock.seed + i * 2.3)));
      const px = Math.cos(cornerAngle) * cornerRadius;
      const py = Math.sin(cornerAngle) * cornerRadius;
      if (i === 0) pen.moveTo(px, py);
      else pen.lineTo(px, py);
    }
    pen.closePath();
    pen.fill();
    pen.stroke();
    pen.restore();
  }
}

function paintDrones(pen, game, origin) {
  for (const drone of game.sector.drones) {
    if (drone.hp <= 0) continue;
    const [cx, cy] = project(origin, drone.x, drone.y);

    pen.save();
    pen.translate(cx, cy);
    pen.rotate(drone.angle);
    pen.fillStyle = '#ff5d5d';
    pen.beginPath();
    pen.moveTo(16, 0);
    pen.lineTo(-10, 10);
    pen.lineTo(-5, 0);
    pen.lineTo(-10, -10);
    pen.closePath();
    pen.fill();
    pen.fillStyle = '#ffd2d2';
    pen.beginPath();
    pen.arc(2, 0, 3.4, 0, Math.PI * 2);
    pen.fill();
    pen.restore();

    if (drone.state === 'hunt') {
      pen.strokeStyle = 'rgba(255, 93, 93, 0.35)';
      pen.lineWidth = 1.5;
      pen.beginPath();
      pen.arc(cx, cy, 26 + Math.sin(game.time * 6) * 3, 0, Math.PI * 2);
      pen.stroke();
    }
    if (drone.hp < 68) {
      pen.fillStyle = 'rgba(255,93,93,0.8)';
      pen.fillRect(cx - 14, cy - 24, 28 * (drone.hp / 68), 3);
    }
  }
}

function paintBolts(pen, game, origin) {
  pen.lineWidth = 2.4;
  for (const bolt of game.bolts) {
    const [x1, y1] = project(origin, bolt.x, bolt.y);
    const [x2, y2] = project(origin, bolt.x - bolt.vx * 0.02, bolt.y - bolt.vy * 0.02);
    pen.strokeStyle = bolt.friendly ? '#8ef6ff' : '#ff7a6b';
    pen.beginPath();
    pen.moveTo(x1, y1);
    pen.lineTo(x2, y2);
    pen.stroke();
  }
}

function paintParticles(pen, game, origin) {
  for (const particle of game.particles) {
    const [cx, cy] = project(origin, particle.x, particle.y);
    const fade = Math.max(0, particle.life / particle.maxLife);
    pen.fillStyle = 'hsla(' + particle.hue + ', 95%, 65%, ' + fade + ')';
    pen.beginPath();
    pen.arc(cx, cy, particle.size, 0, Math.PI * 2);
    pen.fill();
  }
}

function paintShip(pen, game, origin) {
  const ship = game.ship;
  const [cx, cy] = project(origin, ship.x, ship.y);

  pen.save();
  pen.translate(cx, cy);
  pen.rotate(ship.angle);
  if (ship.invuln > 0 && Math.floor(game.time * 14) % 2 === 0) pen.globalAlpha = 0.45;

  if (ship.thrusting) {
    const flameReach = (ship.boosting ? 30 : 20) + Math.sin(game.time * 40) * 4;
    const flame = pen.createLinearGradient(-14, 0, -14 - flameReach, 0);
    flame.addColorStop(0, ship.boosting ? 'rgba(140,220,255,0.95)' : 'rgba(255,190,90,0.95)');
    flame.addColorStop(1, 'rgba(255,120,40,0)');
    pen.fillStyle = flame;
    pen.beginPath();
    pen.moveTo(-13, 5);
    pen.lineTo(-13 - flameReach, 0);
    pen.lineTo(-13, -5);
    pen.closePath();
    pen.fill();
  }

  pen.fillStyle = '#dfe7f5';
  pen.beginPath();
  pen.moveTo(20, 0);
  pen.lineTo(-6, 7);
  pen.lineTo(-14, 13);
  pen.lineTo(-10, 0);
  pen.lineTo(-14, -13);
  pen.lineTo(-6, -7);
  pen.closePath();
  pen.fill();

  pen.fillStyle = '#3f7fbf';
  pen.beginPath();
  pen.moveTo(20, 0);
  pen.lineTo(2, 4.5);
  pen.lineTo(2, -4.5);
  pen.closePath();
  pen.fill();

  pen.fillStyle = '#9fe8ff';
  pen.beginPath();
  pen.arc(6, 0, 3.6, 0, Math.PI * 2);
  pen.fill();
  pen.restore();

  if (game.scanTarget) {
    const [tx, ty] = project(origin, game.scanTarget.x, game.scanTarget.y);
    pen.strokeStyle = 'rgba(125, 240, 255, 0.35)';
    pen.lineWidth = 1.5;
    pen.setLineDash([5, 7]);
    pen.beginPath();
    pen.moveTo(cx, cy);
    pen.lineTo(tx, ty);
    pen.stroke();
    pen.setLineDash([]);
  }
}

// --- navigation arrow ---------------------------------------------------------

function pickNavTarget(game) {
  if (game.relics >= WORLD.artifacts) {
    return { ...game.sector.home, relic: false };
  }
  const ship = game.ship;
  let best = null;
  let bestRange = Infinity;
  for (const planet of game.sector.planets) {
    if (planet.harvested) continue;
    let range = Math.hypot(planet.x - ship.x, planet.y - ship.y);
    // A scanned relic world pulls the arrow harder than plain distance.
    if (planet.relic && planet.scanned) range *= 0.4;
    if (range < bestRange) {
      bestRange = range;
      best = planet;
    }
  }
  return best;
}

function paintNavArrow(pen, game, viewport) {
  if (game.mode !== 'play') return;
  const goal = pickNavTarget(game);
  if (!goal) return;
  const ship = game.ship;
  const offX = goal.x - ship.x;
  const offY = goal.y - ship.y;
  const range = Math.hypot(offX, offY);
  if (range < 300) return;

  const bearing = Math.atan2(offY, offX);
  const arrowX = viewport.w / 2 + Math.cos(bearing) * 120;
  const arrowY = viewport.h / 2 + Math.sin(bearing) * 120;

  pen.save();
  pen.translate(arrowX, arrowY);
  pen.rotate(bearing);
  pen.fillStyle = goal.relic ? '#ffd75a' : 'rgba(159, 232, 255, 0.85)';
  pen.beginPath();
  pen.moveTo(12, 0);
  pen.lineTo(-8, 7);
  pen.lineTo(-8, -7);
  pen.closePath();
  pen.fill();
  pen.restore();

  caption(pen, arrowX, arrowY + 26, Math.round(range) + 'm', 'rgba(220,235,255,0.8)');
}

// --- screen-space helpers -------------------------------------------------------

function caption(pen, x, y, words, tint) {
  pen.font = '600 12px ' + TYPEFACE;
  pen.textAlign = 'center';
  pen.fillStyle = tint;
  pen.fillText(words, x, y);
}

function meter(pen, x, y, width, height, portion, fill, track) {
  pen.fillStyle = track;
  pen.fillRect(x, y, width, height);
  pen.fillStyle = fill;
  pen.fillRect(x, y, width * Math.max(0, Math.min(1, portion)), height);
  pen.strokeStyle = 'rgba(255,255,255,0.35)';
  pen.strokeRect(x, y, width, height);
}

function plate(pen, x, y, width, height) {
  pen.fillStyle = 'rgba(6, 14, 30, 0.72)';
  pen.fillRect(x, y, width, height);
  pen.strokeStyle = 'rgba(110, 170, 255, 0.35)';
  pen.strokeRect(x, y, width, height);
}

// --- HUD ----------------------------------------------------------------------

function paintHud(pen, game, viewport) {
  const ship = game.ship;
  const { w, h } = viewport;

  plate(pen, 14, 14, 300, 118);
  pen.font = '600 13px ' + TYPEFACE;
  pen.textAlign = 'left';
  pen.fillStyle = '#e8f2ff';
  pen.fillText('VOIDCHART — DEEP SURVEY', 26, 36);

  pen.fillStyle = '#9fb6d8';
  pen.fillText('FUEL', 26, 58);
  meter(pen, 76, 48, 190, 11, ship.fuel / fuelCap(game),
    ship.fuel < 20 ? '#ff6b5e' : '#57c7ff', 'rgba(20,40,70,0.8)');
  pen.fillStyle = '#9fb6d8';
  pen.fillText('HULL', 26, 80);
  meter(pen, 76, 70, 190, 11, ship.hull / hullCap(game),
    ship.hull < 30 ? '#ff6b5e' : '#7ee787', 'rgba(20,50,30,0.8)');

  pen.fillStyle = '#ffd75a';
  pen.fillText('ALLOYS ' + ship.alloys, 26, 104);
  pen.fillStyle = '#ffe9a8';
  pen.fillText('RELICS ' + game.relics + '/' + WORLD.artifacts, 150, 104);
  pen.fillStyle = '#9fb6d8';
  pen.fillText('CHARTED ' + game.charted.size + '/' + WORLD.systems, 26, 122);

  if (game.messageTimer > 0) {
    pen.font = '600 17px ' + TYPEFACE;
    pen.textAlign = 'center';
    const bannerWidth = pen.measureText(game.message).width + 36;
    pen.fillStyle = 'rgba(4, 10, 24, 0.65)';
    pen.fillRect(w / 2 - bannerWidth / 2, h - 96, bannerWidth, 34);
    pen.fillStyle = '#eaf6ff';
    pen.fillText(game.message, w / 2, h - 74);
  }

  if (ship.fuel <= 0 && game.mode === 'play') {
    pen.font = '700 16px ' + TYPEFACE;
    pen.textAlign = 'center';
    pen.fillStyle = '#ff8a7a';
    pen.fillText(
      'OUT OF FUEL — drifting (' + Math.max(0, 6 - game.strandedTimer).toFixed(0) + 's)',
      w / 2, 46,
    );
  }

  pen.font = '500 12px ' + TYPEFACE;
  pen.textAlign = 'center';
  pen.fillStyle = 'rgba(170,195,230,0.75)';
  pen.fillText(
    'W thrust · A/D turn · S brake · Shift boost · E harvest/dock · F or click fire · P pause · R new sector',
    w / 2, h - 14,
  );
}

function paintChart(pen, game, viewport) {
  const boxSize = 190;
  const left = viewport.w - boxSize - 14;
  const top = 14;
  plate(pen, left, top, boxSize, 214);
  pen.font = '600 11px ' + TYPEFACE;
  pen.textAlign = 'left';
  pen.fillStyle = '#9fb6d8';
  pen.fillText('SECTOR CHART', left + 10, top + 16);

  const factor = boxSize / WORLD.size;
  const toMapX = (wx) => left + (wx + WORLD.size / 2) * factor;
  const toMapY = (wy) => top + 24 + (wy + WORLD.size / 2) * factor;

  for (const system of game.sector.systems) {
    pen.fillStyle = game.charted.has(system.name) ? '#ffd75a' : 'rgba(150,170,210,0.55)';
    pen.beginPath();
    pen.arc(toMapX(system.x), toMapY(system.y), 3.2, 0, Math.PI * 2);
    pen.fill();
  }
  for (const planet of game.sector.planets) {
    if (planet.relic && planet.scanned && !planet.harvested) {
      pen.fillStyle = '#ffe14d';
      pen.beginPath();
      pen.arc(toMapX(planet.x), toMapY(planet.y), 2.4, 0, Math.PI * 2);
      pen.fill();
    }
  }
  pen.fillStyle = '#9fe8ff';
  pen.fillRect(toMapX(game.sector.home.x) - 3, toMapY(game.sector.home.y) - 3, 6, 6);

  const shipX = toMapX(game.ship.x);
  const shipY = toMapY(game.ship.y);
  pen.strokeStyle = 'rgba(255,255,255,0.5)';
  pen.lineWidth = 1;
  pen.beginPath();
  pen.arc(shipX, shipY, scanRange(game) * factor, 0, Math.PI * 2);
  pen.stroke();
  pen.fillStyle = '#ffffff';
  pen.beginPath();
  pen.arc(shipX, shipY, 3.6, 0, Math.PI * 2);
  pen.fill();
}

function paintLog(pen, game, viewport) {
  const boxWidth = 340;
  const left = viewport.w - boxWidth - 14;
  const top = 252;
  plate(pen, left, top, boxWidth, 168);
  pen.font = '600 11px ' + TYPEFACE;
  pen.textAlign = 'left';
  pen.fillStyle = '#9fb6d8';
  pen.fillText('DISCOVERY LOG', left + 10, top + 16);
  pen.font = '500 12px ' + TYPEFACE;
  game.log.forEach((entry, i) => {
    pen.fillStyle = i === 0 ? '#eaf6ff' : 'rgba(190,210,240,0.75)';
    flowText(pen, entry.text, left + 10, top + 38 + i * 16, 320, 1);
  });
}

// Greedy word wrap on spaces; draws at most maxLines lines, 15px apart.
function flowText(pen, text, x, y, maxWidth, maxLines) {
  const words = text.split(' ');
  let line = '';
  let drawn = 0;
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    if (line && pen.measureText(trial).width > maxWidth) {
      pen.fillText(line, x, y + drawn * 15);
      drawn += 1;
      if (drawn >= maxLines) return;
      line = word;
    } else {
      line = trial;
    }
  }
  if (line && drawn < maxLines) pen.fillText(line, x, y + drawn * 15);
}

// --- overlays -------------------------------------------------------------------

function paintTitle(pen, game, viewport) {
  const { w, h } = viewport;
  pen.fillStyle = 'rgba(3, 6, 16, 0.55)';
  pen.fillRect(0, 0, w, h);
  pen.textAlign = 'center';

  pen.font = '800 64px ' + TYPEFACE;
  pen.fillStyle = '#eaf6ff';
  pen.fillText('VOIDCHART', w / 2, h * 0.3);
  pen.font = '600 20px ' + TYPEFACE;
  pen.fillStyle = '#9fe8ff';
  pen.fillText('D E E P   S U R V E Y', w / 2, h * 0.3 + 36);

  pen.font = '500 16px ' + TYPEFACE;
  pen.fillStyle = '#c9dcf5';
  const lines = [
    'Five ancient relics sleep on worlds in the outer systems.',
    'Chart planets, harvest alloys and fuel, dodge the rocks,',
    'outgun the drones — then bring every relic home.',
    '',
    'W / ↑ thrust · A D / ← → turn · S / ↓ brake · Shift boost',
    'Fly close to scan a planet · hold E to harvest · E again to dock & upgrade',
    'F or mouse click to fire · P pause · R new sector',
  ];
  lines.forEach((line, row) => {
    pen.fillText(line, w / 2, h * 0.44 + row * 24);
  });

  pen.font = '700 20px ' + TYPEFACE;
  pen.fillStyle = '#ffd75a';
  pen.fillText('PRESS ENTER OR CLICK TO LAUNCH', w / 2, h * 0.44 + 7 * 24 + 30);
}

const DOCK_OPTIONS = [
  ['1', 'Engine', 'engine', 'more thrust, less burn'],
  ['2', 'Scanner', 'scanner', 'chart planets from further off'],
  ['3', 'Shield plating', 'shield', '+30 hull per mark'],
  ['4', 'Fuel tanks', 'tanks', '+35 fuel per mark'],
];

function paintDock(pen, game, viewport) {
  const { w, h } = viewport;
  pen.fillStyle = 'rgba(3, 6, 16, 0.6)';
  pen.fillRect(0, 0, w, h);
  const boxWidth = 520;
  const boxHeight = 330;
  const left = w / 2 - boxWidth / 2;
  const top = h / 2 - boxHeight / 2;
  plate(pen, left, top, boxWidth, boxHeight);
  pen.textAlign = 'left';

  pen.font = '700 20px ' + TYPEFACE;
  pen.fillStyle = '#eaf6ff';
  pen.fillText('DOCKED — ' + (game.dockPlanet ? game.dockPlanet.id : ''), left + 24, top + 38);
  pen.font = '500 14px ' + TYPEFACE;
  pen.fillStyle = '#9fb6d8';
  pen.fillText('Alloys aboard: ' + game.ship.alloys, left + 24, top + 62);

  DOCK_OPTIONS.forEach(([hotkey, title, part, blurb], i) => {
    const fitted = game.ship.marks[part];
    const costText = fitted >= 3 ? 'MAX' : UPGRADE[part][fitted + 1] + ' alloys';
    pen.font = '600 15px ' + TYPEFACE;
    pen.fillStyle = '#dfe9ff';
    pen.fillText(
      '[' + hotkey + '] ' + title + ' — Mk ' + fitted + ' → ' + (fitted >= 3 ? 'III' : ['I', 'II', 'III'][fitted]),
      left + 24, top + 104 + i * 34,
    );
    pen.font = '500 12px ' + TYPEFACE;
    pen.fillStyle = '#8fa8cc';
    pen.fillText(blurb + ' · ' + costText, left + 44, top + 120 + i * 34);
  });

  pen.font = '600 15px ' + TYPEFACE;
  pen.fillStyle = '#dfe9ff';
  pen.fillText('[F] Refit: fill tanks, patch hull', left + 24, top + 252);
  pen.font = '500 12px ' + TYPEFACE;
  pen.fillStyle = '#8fa8cc';
  pen.fillText('costs alloys by what is missing', left + 44, top + 268);
  pen.font = '700 15px ' + TYPEFACE;
  pen.fillStyle = '#ffd75a';
  pen.fillText('ESC / E — undock', left + 24, top + 302);
  if (game.dockNote) {
    pen.font = '600 14px ' + TYPEFACE;
    pen.fillStyle = '#9fe8ff';
    pen.fillText(game.dockNote, left + 24, top + 330 - 12);
  }
}

function paintEnd(pen, game, viewport, victory) {
  const { w, h } = viewport;
  pen.fillStyle = 'rgba(3, 6, 16, 0.62)';
  pen.fillRect(0, 0, w, h);
  pen.textAlign = 'center';

  pen.font = '800 52px ' + TYPEFACE;
  pen.fillStyle = victory ? '#ffe14d' : '#ff8a7a';
  pen.fillText(victory ? 'SURVEY COMPLETE' : 'SHIP LOST', w / 2, h * 0.36);

  const minutes = Math.floor(game.time / 60);
  const seconds = Math.floor(game.time % 60);
  const lines = victory
    ? [
        'All five relics are home. The chart is yours.',
        'Time ' + minutes + ':' + String(seconds).padStart(2, '0')
          + ' · systems charted ' + game.charted.size + '/' + WORLD.systems
          + ' · drones down ' + game.kills,
      ]
    : [
        game.ship.hull <= 0 ? 'The hull gave out among the stars.' : 'Out of fuel, drifting in the dark.',
        'Relics recovered ' + game.relics + '/' + WORLD.artifacts
          + ' · systems charted ' + game.charted.size + '/' + WORLD.systems,
      ];

  pen.font = '500 17px ' + TYPEFACE;
  pen.fillStyle = '#c9dcf5';
  lines.forEach((line, row) => {
    pen.fillText(line, w / 2, h * 0.36 + 44 + row * 26);
  });

  pen.font = '700 19px ' + TYPEFACE;
  pen.fillStyle = '#ffd75a';
  pen.fillText('PRESS R FOR A NEW SECTOR', w / 2, h * 0.36 + 44 + lines.length * 26 + 34);
}

function paintPaused(pen, game, viewport) {
  const { w, h } = viewport;
  pen.fillStyle = 'rgba(3, 6, 16, 0.5)';
  pen.fillRect(0, 0, w, h);
  pen.textAlign = 'center';
  pen.font = '800 40px ' + TYPEFACE;
  pen.fillStyle = '#eaf6ff';
  pen.fillText('PAUSED', w / 2, h / 2);
  pen.font = '500 15px ' + TYPEFACE;
  pen.fillStyle = '#9fb6d8';
  pen.fillText('P or Esc to resume', w / 2, h / 2 + 30);
}
