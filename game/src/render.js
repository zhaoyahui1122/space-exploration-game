// Everything painted on the canvas: nebulae and the parallax starfield,
// systems and planets, rocks, drones, bolts and particles, the ship, the
// navigation arrow, and above it all the HUD — status bars, sector
// chart, discovery log, dock menu, and the title / end / pause screens.

import { WORLD, UPGRADE } from './config.js';
import { fuelCap, hullCap, scanRange } from './game.js';

const TYPEFACE = '"Segoe UI", system-ui, sans-serif';

export function draw(pen, game, viewport) {
  const { w, h } = viewport;
  pen.fillStyle = '#04060f';
  pen.fillRect(0, 0, w, h);
  const origin = viewOrigin(game, viewport);
  paintNebulae(pen, game, origin, viewport);
  paintStars(pen, game, origin, viewport);
  paintBeacon(pen, game, origin);
  paintSystems(pen, game, origin);
  paintRocks(pen, game, origin);
  paintDrones(pen, game, origin);
  paintBolts(pen, game, origin);
  paintParticles(pen, game, origin);
  if (game.mode !== 'lose') paintShip(pen, game, origin);
  paintNavArrow(pen, game, origin, viewport);
  if (game.mode === 'play' || game.mode === 'dock' || game.mode === 'win' || game.mode === 'lose') {
    paintHud(pen, game, viewport);
    paintChart(pen, game, viewport);
    paintLog(pen, game, viewport);
  }
  if (game.mode === 'title') paintTitle(pen, game, viewport);
  if (game.mode === 'dock') paintDock(pen, game, viewport);
  if (game.mode === 'win') paintEnd(pen, game, viewport, true);
  if (game.mode === 'lose') paintEnd(pen, game, viewport, false);
  if (game.paused && game.mode === 'play') paintPaused(pen, viewport);
}

function viewOrigin(game, viewport) {
  return { x: game.ship.x - viewport.w / 2, y: game.ship.y - viewport.h / 2 };
}

function project(origin, x, y) {
  return [x - origin.x, y - origin.y];
}

function paintNebulae(pen, game, origin, viewport) {
  const clouds = [
    { x: -1800, y: -1200, r: 1500, hue: 262 },
    { x: 1600, y: 900, r: 1700, hue: 205 },
    { x: 400, y: -2100, r: 1300, hue: 318 },
    { x: -900, y: 1900, r: 1400, hue: 168 },
  ];
  const driftOrigin = { x: origin.x * 0.35, y: origin.y * 0.35 };
  for (const cloud of clouds) {
    const [sx, sy] = project(driftOrigin, cloud.x, cloud.y);
    const fade = pen.createRadialGradient(sx, sy, 0, sx, sy, cloud.r);
    fade.addColorStop(0, 'hsla(' + cloud.hue + ', 70%, 32%, 0.30)');
    fade.addColorStop(1, 'hsla(' + cloud.hue + ', 70%, 20%, 0)');
    pen.fillStyle = fade;
    pen.fillRect(0, 0, viewport.w, viewport.h);
  }
}

function paintStars(pen, game, origin, viewport) {
  for (const star of game.sector.stars) {
    const depthFactor = 0.25 + star.layer * 0.3;
    let sx = (star.x - origin.x * depthFactor) % viewport.w;
    let sy = (star.y - origin.y * depthFactor) % viewport.h;
    if (sx < 0) sx += viewport.w;
    if (sy < 0) sy += viewport.h;
    const shimmer = 0.55 + 0.45 * Math.sin(game.time * 1.7 + star.twinkle);
    pen.fillStyle = 'rgba(220, 232, 255, ' + (0.25 + 0.6 * shimmer * (0.4 + star.layer * 0.3)) + ')';
    pen.fillRect(sx, sy, star.size, star.size);
  }
}

function paintBeacon(pen, game, origin) {
  const beacon = game.sector.home;
  const [cx, cy] = project(origin, beacon.x, beacon.y);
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
  pen.fillStyle = '#bff1ff';
  pen.save();
  pen.translate(cx, cy);
  pen.rotate(game.time * 0.4);
  pen.fillRect(-14, -3, 28, 6);
  pen.fillRect(-3, -14, 6, 28);
  pen.restore();
  caption(pen, cx, cy - ringRadius - 14, 'HOME BEACON', '#9fe8ff');
}

function paintSystems(pen, game, origin) {
  for (const system of game.sector.systems) {
    const [cx, cy] = project(origin, system.x, system.y);
    const glowRadius = system.starRadius * 4.2;
    const halo = pen.createRadialGradient(cx, cy, 0, cx, cy, glowRadius);
    halo.addColorStop(0, 'hsla(' + system.starHue + ', 95%, 72%, 0.85)');
    halo.addColorStop(0.25, 'hsla(' + system.starHue + ', 90%, 58%, 0.35)');
    halo.addColorStop(1, 'hsla(' + system.starHue + ', 90%, 50%, 0)');
    pen.fillStyle = halo;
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
    for (const planet of system.planets) paintPlanet(pen, game, origin, planet);
  }
}

function paintPlanet(pen, game, origin, planet) {
  const [cx, cy] = project(origin, planet.x, planet.y);
  const radius = planet.radius;
  const disc = pen.createRadialGradient(cx - radius * 0.4, cy - radius * 0.4, radius * 0.1, cx, cy, radius);
  disc.addColorStop(0, 'hsl(' + planet.hue + ', 62%, 64%)');
  disc.addColorStop(0.6, 'hsl(' + planet.hue + ', 58%, 42%)');
  disc.addColorStop(1, 'hsl(' + planet.hue + ', 65%, 22%)');
  pen.fillStyle = disc;
  pen.beginPath();
  pen.arc(cx, cy, radius, 0, Math.PI * 2);
  pen.fill();

  // Slow cloud bands, clipped to the disc.
  pen.save();
  pen.beginPath();
  pen.arc(cx, cy, radius, 0, Math.PI * 2);
  pen.clip();
  pen.fillStyle = 'hsla(' + planet.hue + ', 70%, 30%, 0.35)';
  for (let stripe = 0; stripe < 4; stripe += 1) {
    const stripeY = cy - radius + ((stripe * 0.27 + 0.12) % 1) * radius * 2;
    pen.fillRect(cx - radius, stripeY + Math.sin(game.time * planet.spin + stripe) * 2, radius * 2, radius * 0.14);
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
    const haloPulse = 6 + Math.sin(game.time * 3) * 2;
    pen.strokeStyle = 'rgba(255, 215, 90, 0.9)';
    pen.lineWidth = 2;
    pen.beginPath();
    pen.arc(cx, cy, radius + haloPulse + 6, 0, Math.PI * 2);
    pen.stroke();
  }

  if (planet.scanned) {
    const tag = planet.harvested ? planet.id + ' · harvested' : planet.id;
    caption(pen, cx, cy + radius + 16, tag, planet.harvested ? 'rgba(160,170,190,0.7)' : '#dfe9ff');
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
  for (const asteroid of game.sector.asteroids) {
    const [cx, cy] = project(origin, asteroid.x, asteroid.y);
    if (cx < -80 || cy < -80 || cx > 4000 || cy > 4000) continue;
    pen.save();
    pen.translate(cx, cy);
    pen.rotate(asteroid.angle);
    pen.beginPath();
    for (let corner = 0; corner < 7; corner += 1) {
      const cornerAngle = (corner / 7) * Math.PI * 2;
      const cornerRadius = asteroid.radius * (0.75 + 0.35 * Math.abs(Math.sin(asteroid.seed + corner * 2.3)));
      const cornerX = Math.cos(cornerAngle) * cornerRadius;
      const cornerY = Math.sin(cornerAngle) * cornerRadius;
      if (corner === 0) pen.moveTo(cornerX, cornerY);
      else pen.lineTo(cornerX, cornerY);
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
    const [cx, cy] = project(origin, bolt.x, bolt.y);
    pen.strokeStyle = bolt.friendly ? '#8ef6ff' : '#ff7a6b';
    pen.beginPath();
    pen.moveTo(cx, cy);
    pen.lineTo(cx - bolt.vx * 0.02, cy - bolt.vy * 0.02);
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
    const flameBase = ship.boosting ? 30 : 20;
    const flameReach = flameBase + Math.sin(game.time * 40) * 4;
    const flameGrad = pen.createLinearGradient(-14, 0, -14 - flameReach, 0);
    flameGrad.addColorStop(0, ship.boosting ? 'rgba(140,220,255,0.95)' : 'rgba(255,190,90,0.95)');
    flameGrad.addColorStop(1, 'rgba(255,120,40,0)');
    pen.fillStyle = flameGrad;
    pen.beginPath();
    pen.moveTo(-13, 5);
    pen.lineTo(-13 - flameReach, 0);
    pen.lineTo(-13, -5);
    pen.closePath();
    pen.fill();
  }

  // Hull, nose stripe and canopy.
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
    const target = game.scanTarget;
    const [tx, ty] = project(origin, target.x, target.y);
    pen.strokeStyle = 'rgba(125, 240, 255, 0.35)';
    pen.setLineDash([5, 7]);
    pen.beginPath();
    pen.moveTo(cx, cy);
    pen.lineTo(tx, ty);
    pen.stroke();
    pen.setLineDash([]);
  }
}

function paintNavArrow(pen, game, origin, viewport) {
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

function pickNavTarget(game) {
  const ship = game.ship;
  if (game.relics >= WORLD.artifacts) return { ...game.sector.home, relic: false };
  let chosen = null;
  let chosenScore = Infinity;
  for (const planet of game.sector.planets) {
    if (planet.harvested) continue;
    const range = Math.hypot(planet.x - ship.x, planet.y - ship.y);
    // A charted relic world outranks anything nearer: halve its distance.
    const weighted = planet.relic && planet.scanned ? range * 0.4 : range;
    if (weighted < chosenScore) {
      chosen = planet;
      chosenScore = weighted;
    }
  }
  return chosen;
}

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
  pen.fillRect(x, y, Math.max(0, Math.min(1, portion)) * width, height);
  pen.strokeStyle = 'rgba(255,255,255,0.35)';
  pen.strokeRect(x, y, width, height);
}

function plate(pen, x, y, width, height) {
  pen.fillStyle = 'rgba(6, 14, 30, 0.72)';
  pen.fillRect(x, y, width, height);
  pen.strokeStyle = 'rgba(110, 170, 255, 0.35)';
  pen.strokeRect(x, y, width, height);
}

function paintHud(pen, game, viewport) {
  const ship = game.ship;
  plate(pen, 14, 14, 300, 118);
  pen.font = '600 13px ' + TYPEFACE;
  pen.textAlign = 'left';
  pen.fillStyle = '#e8f2ff';
  pen.fillText('VOIDCHART — DEEP SURVEY', 26, 36);
  pen.fillStyle = '#9fb6d8';
  pen.fillText('FUEL', 26, 58);
  meter(pen, 76, 48, 190, 11, ship.fuel / fuelCap(game), ship.fuel < 20 ? '#ff6b5e' : '#57c7ff', 'rgba(20,40,70,0.8)');
  pen.fillStyle = '#9fb6d8';
  pen.fillText('HULL', 26, 80);
  meter(pen, 76, 70, 190, 11, ship.hull / hullCap(game), ship.hull < 30 ? '#ff6b5e' : '#7ee787', 'rgba(20,50,30,0.8)');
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
    pen.fillRect(viewport.w / 2 - bannerWidth / 2, viewport.h - 96, bannerWidth, 34);
    pen.fillStyle = '#eaf6ff';
    pen.fillText(game.message, viewport.w / 2, viewport.h - 74);
  }

  if (ship.fuel <= 0 && game.mode === 'play') {
    pen.font = '700 16px ' + TYPEFACE;
    pen.textAlign = 'center';
    pen.fillStyle = '#ff8a7a';
    pen.fillText('OUT OF FUEL — drifting (' + Math.max(0, 6 - game.strandedTimer).toFixed(0) + 's)', viewport.w / 2, 46);
  }

  pen.font = '500 12px ' + TYPEFACE;
  pen.textAlign = 'center';
  pen.fillStyle = 'rgba(170,195,230,0.75)';
  pen.fillText('W thrust · A/D turn · S brake · Shift boost · E harvest/dock · F or click fire · P pause · R new sector', viewport.w / 2, viewport.h - 14);
}

function paintChart(pen, game, viewport) {
  const boxSize = 190;
  const left = viewport.w - boxSize - 14;
  const top = 14;
  plate(pen, left, top, boxSize, boxSize + 24);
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
    for (const planet of system.planets) {
      if (planet.relic && planet.scanned && !planet.harvested) {
        pen.fillStyle = '#ffe14d';
        pen.beginPath();
        pen.arc(toMapX(planet.x), toMapY(planet.y), 2.4, 0, Math.PI * 2);
        pen.fill();
      }
    }
  }
  pen.fillStyle = '#9fe8ff';
  pen.fillRect(toMapX(game.sector.home.x) - 3, toMapY(game.sector.home.y) - 3, 6, 6);
  pen.fillStyle = '#ffffff';
  pen.beginPath();
  pen.arc(toMapX(game.ship.x), toMapY(game.ship.y), 3.6, 0, Math.PI * 2);
  pen.fill();
  pen.strokeStyle = 'rgba(255,255,255,0.5)';
  pen.beginPath();
  pen.arc(toMapX(game.ship.x), toMapY(game.ship.y), scanRange(game) * factor, 0, Math.PI * 2);
  pen.stroke();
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
  game.log.forEach((entry, row) => {
    pen.fillStyle = row === 0 ? '#eaf6ff' : 'rgba(190,210,240,0.75)';
    flowText(pen, entry.text, left + 10, top + 38 + row * 16, boxWidth - 20, 1);
  });
}

function flowText(pen, text, x, y, maxWidth, maxLines) {
  const tokens = text.split(' ');
  let current = '';
  let drawn = 0;
  for (const token of tokens) {
    const trial = current ? current + ' ' + token : token;
    if (pen.measureText(trial).width > maxWidth && current) {
      pen.fillText(current, x, y + drawn * 15);
      drawn += 1;
      if (drawn >= maxLines) return;
      current = token;
    } else {
      current = trial;
    }
  }
  if (current && drawn < maxLines) pen.fillText(current, x, y + drawn * 15);
}

function paintTitle(pen, game, viewport) {
  pen.fillStyle = 'rgba(3, 6, 16, 0.55)';
  pen.fillRect(0, 0, viewport.w, viewport.h);
  pen.textAlign = 'center';
  pen.fillStyle = '#eaf6ff';
  pen.font = '800 64px ' + TYPEFACE;
  pen.fillText('VOIDCHART', viewport.w / 2, viewport.h * 0.3);
  pen.font = '600 20px ' + TYPEFACE;
  pen.fillStyle = '#9fe8ff';
  pen.fillText('D E E P   S U R V E Y', viewport.w / 2, viewport.h * 0.3 + 36);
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
  lines.forEach((text, row) => pen.fillText(text, viewport.w / 2, viewport.h * 0.44 + row * 24));
  pen.font = '700 20px ' + TYPEFACE;
  pen.fillStyle = '#ffd75a';
  pen.fillText('PRESS ENTER OR CLICK TO LAUNCH', viewport.w / 2, viewport.h * 0.44 + lines.length * 24 + 30);
}

function paintDock(pen, game, viewport) {
  pen.fillStyle = 'rgba(3, 6, 16, 0.6)';
  pen.fillRect(0, 0, viewport.w, viewport.h);
  const boxW = 520;
  const boxH = 330;
  const left = viewport.w / 2 - boxW / 2;
  const top = viewport.h / 2 - boxH / 2;
  plate(pen, left, top, boxW, boxH);
  pen.textAlign = 'left';
  pen.fillStyle = '#eaf6ff';
  pen.font = '700 20px ' + TYPEFACE;
  pen.fillText('DOCKED — ' + (game.dockPlanet ? game.dockPlanet.id : ''), left + 24, top + 38);
  pen.font = '500 14px ' + TYPEFACE;
  pen.fillStyle = '#9fb6d8';
  pen.fillText('Alloys aboard: ' + game.ship.alloys, left + 24, top + 62);

  const options = [
    ['1', 'Engine', 'engine', 'more thrust, less burn'],
    ['2', 'Scanner', 'scanner', 'chart planets from further off'],
    ['3', 'Shield plating', 'shield', '+30 hull per mark'],
    ['4', 'Fuel tanks', 'tanks', '+35 fuel per mark'],
  ];
  options.forEach(([hotkey, title, partId, blurb], row) => {
    const fitted = game.ship.marks[partId];
    const costText = fitted >= 3 ? 'MAX' : UPGRADE[partId][fitted + 1] + ' alloys';
    pen.fillStyle = '#dfe9ff';
    pen.font = '600 15px ' + TYPEFACE;
    pen.fillText('[' + hotkey + '] ' + title + ' — Mk ' + fitted + ' → ' + (fitted >= 3 ? 'III' : ['I', 'II', 'III'][fitted]), left + 24, top + 104 + row * 34);
    pen.fillStyle = '#8fa8cc';
    pen.font = '500 12px ' + TYPEFACE;
    pen.fillText(blurb + ' · ' + costText, left + 44, top + 120 + row * 34);
  });

  pen.fillStyle = '#dfe9ff';
  pen.font = '600 15px ' + TYPEFACE;
  pen.fillText('[F] Refit: fill tanks, patch hull', left + 24, top + 252);
  pen.fillStyle = '#8fa8cc';
  pen.font = '500 12px ' + TYPEFACE;
  pen.fillText('costs alloys by what is missing', left + 44, top + 268);
  pen.fillStyle = '#ffd75a';
  pen.font = '700 15px ' + TYPEFACE;
  pen.fillText('ESC / E — undock', left + 24, top + 302);
  if (game.dockNote) {
    pen.fillStyle = '#9fe8ff';
    pen.font = '600 14px ' + TYPEFACE;
    pen.fillText(game.dockNote, left + 24, top + boxH - 12);
  }
}

function paintEnd(pen, game, viewport, victory) {
  pen.fillStyle = 'rgba(3, 6, 16, 0.62)';
  pen.fillRect(0, 0, viewport.w, viewport.h);
  pen.textAlign = 'center';
  pen.font = '800 52px ' + TYPEFACE;
  pen.fillStyle = victory ? '#ffe14d' : '#ff8a7a';
  pen.fillText(victory ? 'SURVEY COMPLETE' : 'SHIP LOST', viewport.w / 2, viewport.h * 0.36);
  pen.font = '500 17px ' + TYPEFACE;
  pen.fillStyle = '#c9dcf5';
  const minutes = Math.floor(game.time / 60);
  const seconds = Math.floor(game.time % 60);
  const lines = victory
    ? [
        'All five relics are home. The chart is yours.',
        'Time ' + minutes + ':' + String(seconds).padStart(2, '0') + ' · systems charted ' + game.charted.size + '/' + WORLD.systems + ' · drones down ' + game.kills,
      ]
    : [
        game.ship.hull <= 0 ? 'The hull gave out among the stars.' : 'Out of fuel, drifting in the dark.',
        'Relics recovered ' + game.relics + '/' + WORLD.artifacts + ' · systems charted ' + game.charted.size + '/' + WORLD.systems,
      ];
  lines.forEach((text, row) => pen.fillText(text, viewport.w / 2, viewport.h * 0.36 + 44 + row * 26));
  pen.font = '700 19px ' + TYPEFACE;
  pen.fillStyle = '#ffd75a';
  pen.fillText('PRESS R FOR A NEW SECTOR', viewport.w / 2, viewport.h * 0.36 + 44 + lines.length * 26 + 34);
}

function paintPaused(pen, viewport) {
  pen.fillStyle = 'rgba(3, 6, 16, 0.5)';
  pen.fillRect(0, 0, viewport.w, viewport.h);
  pen.font = '800 40px ' + TYPEFACE;
  pen.textAlign = 'center';
  pen.fillStyle = '#eaf6ff';
  pen.fillText('PAUSED', viewport.w / 2, viewport.h / 2);
  pen.font = '500 15px ' + TYPEFACE;
  pen.fillStyle = '#9fb6d8';
  pen.fillText('P or Esc to resume', viewport.w / 2, viewport.h / 2 + 30);
}
