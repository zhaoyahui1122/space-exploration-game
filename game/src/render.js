// Everything drawn on the canvas: nebulae and the parallax starfield,
// systems and planets, rocks, drones, bolts and particles, the ship, the
// navigation arrow, and over it all the HUD — status bars, sector chart,
// discovery log, dock menu, and the title / end / pause screens.

import { WORLD, UPGRADE } from './config.js';
import { fuelCap, hullCap, scanRange } from './game.js';

const FONT = '"Segoe UI", system-ui, sans-serif';

export function draw(ctx, g, view) {
  const { w, h } = view;
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, w, h);
  const cam = cameraFor(g, view);
  drawNebulae(ctx, g, cam, view);
  drawStars(ctx, g, cam, view);
  drawHomeBeacon(ctx, g, cam);
  drawSystems(ctx, g, cam);
  drawAsteroids(ctx, g, cam);
  drawDrones(ctx, g, cam);
  drawBolts(ctx, g, cam);
  drawParticles(ctx, g, cam);
  if (g.mode !== 'lose') drawShip(ctx, g, cam);
  drawNavArrow(ctx, g, cam, view);
  if (g.mode === 'play' || g.mode === 'dock' || g.mode === 'win' || g.mode === 'lose') {
    drawHud(ctx, g, view);
    drawMinimap(ctx, g, view);
    drawLog(ctx, g, view);
  }
  if (g.mode === 'title') drawTitle(ctx, g, view);
  if (g.mode === 'dock') drawDock(ctx, g, view);
  if (g.mode === 'win') drawEndScreen(ctx, g, view, true);
  if (g.mode === 'lose') drawEndScreen(ctx, g, view, false);
  if (g.paused && g.mode === 'play') drawPaused(ctx, view);
}

function cameraFor(g, view) {
  return { x: g.ship.x - view.w / 2, y: g.ship.y - view.h / 2 };
}

function toScreen(cam, x, y) {
  return [x - cam.x, y - cam.y];
}

function drawNebulae(ctx, g, cam, view) {
  const clouds = [
    { x: -1800, y: -1200, r: 1500, hue: 262 },
    { x: 1600, y: 900, r: 1700, hue: 205 },
    { x: 400, y: -2100, r: 1300, hue: 318 },
    { x: -900, y: 1900, r: 1400, hue: 168 },
  ];
  const slowCam = { x: cam.x * 0.35, y: cam.y * 0.35 };
  for (const cloud of clouds) {
    const [sx, sy] = toScreen(slowCam, cloud.x, cloud.y);
    const wash = ctx.createRadialGradient(sx, sy, 0, sx, sy, cloud.r);
    wash.addColorStop(0, `hsla(${cloud.hue}, 70%, 32%, 0.30)`);
    wash.addColorStop(1, `hsla(${cloud.hue}, 70%, 20%, 0)`);
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, view.w, view.h);
  }
}

function drawStars(ctx, g, cam, view) {
  for (const star of g.sector.stars) {
    const parallax = 0.25 + star.layer * 0.3;
    let sx = (star.x - cam.x * parallax) % view.w;
    let sy = (star.y - cam.y * parallax) % view.h;
    if (sx < 0) sx += view.w;
    if (sy < 0) sy += view.h;
    const twinkle = 0.55 + 0.45 * Math.sin(g.time * 1.7 + star.twinkle);
    ctx.fillStyle = `rgba(220, 232, 255, ${0.25 + 0.6 * twinkle * (0.4 + star.layer * 0.3)})`;
    ctx.fillRect(sx, sy, star.size, star.size);
  }
}

function drawHomeBeacon(ctx, g, cam) {
  const home = g.sector.home;
  const [x, y] = toScreen(cam, home.x, home.y);
  const pulse = 60 + Math.sin(g.time * 2) * 8;
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(120, 230, 255, 0.5)';
  ctx.beginPath();
  ctx.arc(x, y, pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(120, 230, 255, 0.22)';
  ctx.beginPath();
  ctx.arc(x, y, pulse + 26, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#bff1ff';
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(g.time * 0.4);
  ctx.fillRect(-14, -3, 28, 6);
  ctx.fillRect(-3, -14, 6, 28);
  ctx.restore();
  label(ctx, x, y - pulse - 14, 'HOME BEACON', '#9fe8ff');
}

function drawSystems(ctx, g, cam) {
  for (const sys of g.sector.systems) {
    const [sx, sy] = toScreen(cam, sys.x, sys.y);
    const haloRadius = sys.starRadius * 4.2;
    const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, haloRadius);
    glow.addColorStop(0, `hsla(${sys.starHue}, 95%, 72%, 0.85)`);
    glow.addColorStop(0.25, `hsla(${sys.starHue}, 90%, 58%, 0.35)`);
    glow.addColorStop(1, `hsla(${sys.starHue}, 90%, 50%, 0)`);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sx, sy, haloRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `hsl(${sys.starHue}, 95%, 78%)`;
    ctx.beginPath();
    ctx.arc(sx, sy, sys.starRadius * 0.55, 0, Math.PI * 2);
    ctx.fill();
    if (g.charted.has(sys.name)) {
      label(ctx, sx, sy - sys.starRadius * 0.55 - 12, sys.name.toUpperCase(), 'rgba(255,240,200,0.85)');
    }
    for (const planet of sys.planets) drawPlanet(ctx, g, cam, planet);
  }
}

function drawPlanet(ctx, g, cam, p) {
  const [x, y] = toScreen(cam, p.x, p.y);
  const r = p.radius;
  const shading = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.1, x, y, r);
  shading.addColorStop(0, `hsl(${p.hue}, 62%, 64%)`);
  shading.addColorStop(0.6, `hsl(${p.hue}, 58%, 42%)`);
  shading.addColorStop(1, `hsl(${p.hue}, 65%, 22%)`);
  ctx.fillStyle = shading;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  // Slow cloud bands, clipped to the disc.
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = `hsla(${p.hue}, 70%, 30%, 0.35)`;
  for (let i = 0; i < 4; i++) {
    const bandY = y - r + ((i * 0.27 + 0.12) % 1) * r * 2;
    ctx.fillRect(x - r, bandY + Math.sin(g.time * p.spin + i) * 2, r * 2, r * 0.14);
  }
  ctx.restore();

  if (p.ringed) {
    ctx.strokeStyle = `hsla(${p.hue}, 60%, 75%, 0.55)`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.7, r * 0.42, -0.35, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (p.relic && !p.harvested && p.scanned) {
    const ringPulse = 6 + Math.sin(g.time * 3) * 2;
    ctx.strokeStyle = 'rgba(255, 215, 90, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, r + ringPulse + 6, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (p.scanned) {
    const caption = p.harvested ? `${p.id} · harvested` : p.id;
    label(ctx, x, y + r + 16, caption, p.harvested ? 'rgba(160,170,190,0.7)' : '#dfe9ff');
  }

  if (g.scanTarget === p) progressRing(ctx, x, y, r + 14, g.scanProgress, '#7df0ff');
  if (g.harvestTarget === p) progressRing(ctx, x, y, r + 14, g.harvestProgress, '#ffd75a');
}

function progressRing(ctx, x, y, r, frac, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
  ctx.stroke();
}

function drawAsteroids(ctx, g, cam) {
  ctx.fillStyle = '#6b6259';
  ctx.strokeStyle = '#8d8272';
  for (const rock of g.sector.asteroids) {
    const [x, y] = toScreen(cam, rock.x, rock.y);
    if (x < -80 || y < -80 || x > 4000 || y > 4000) continue;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rock.angle);
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const vertexAngle = (i / 7) * Math.PI * 2;
      const vertexRadius = rock.radius * (0.75 + 0.35 * Math.abs(Math.sin(rock.seed + i * 2.3)));
      const px = Math.cos(vertexAngle) * vertexRadius;
      const py = Math.sin(vertexAngle) * vertexRadius;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function drawDrones(ctx, g, cam) {
  for (const d of g.sector.drones) {
    if (d.hp <= 0) continue;
    const [x, y] = toScreen(cam, d.x, d.y);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(d.angle);
    ctx.fillStyle = '#ff5d5d';
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-10, 10);
    ctx.lineTo(-5, 0);
    ctx.lineTo(-10, -10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd2d2';
    ctx.beginPath();
    ctx.arc(2, 0, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    if (d.state === 'hunt') {
      ctx.strokeStyle = 'rgba(255, 93, 93, 0.35)';
      ctx.beginPath();
      ctx.arc(x, y, 26 + Math.sin(g.time * 6) * 3, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (d.hp < 68) {
      ctx.fillStyle = 'rgba(255,93,93,0.8)';
      ctx.fillRect(x - 14, y - 24, 28 * (d.hp / 68), 3);
    }
  }
}

function drawBolts(ctx, g, cam) {
  ctx.lineWidth = 2.4;
  for (const b of g.bolts) {
    const [x, y] = toScreen(cam, b.x, b.y);
    ctx.strokeStyle = b.friendly ? '#8ef6ff' : '#ff7a6b';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - b.vx * 0.02, y - b.vy * 0.02);
    ctx.stroke();
  }
}

function drawParticles(ctx, g, cam) {
  for (const p of g.particles) {
    const [x, y] = toScreen(cam, p.x, p.y);
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = `hsla(${p.hue}, 95%, 65%, ${alpha})`;
    ctx.beginPath();
    ctx.arc(x, y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawShip(ctx, g, cam) {
  const s = g.ship;
  const [x, y] = toScreen(cam, s.x, s.y);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(s.angle);
  if (s.invuln > 0 && Math.floor(g.time * 14) % 2 === 0) ctx.globalAlpha = 0.45;

  if (s.thrusting) {
    const flameLength = s.boosting ? 30 : 20;
    const flicker = flameLength + Math.sin(g.time * 40) * 4;
    const flame = ctx.createLinearGradient(-14, 0, -14 - flicker, 0);
    flame.addColorStop(0, s.boosting ? 'rgba(140,220,255,0.95)' : 'rgba(255,190,90,0.95)');
    flame.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-13, 5);
    ctx.lineTo(-13 - flicker, 0);
    ctx.lineTo(-13, -5);
    ctx.closePath();
    ctx.fill();
  }

  // Hull, nose stripe and canopy.
  ctx.fillStyle = '#dfe7f5';
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-6, 7);
  ctx.lineTo(-14, 13);
  ctx.lineTo(-10, 0);
  ctx.lineTo(-14, -13);
  ctx.lineTo(-6, -7);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3f7fbf';
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(2, 4.5);
  ctx.lineTo(2, -4.5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#9fe8ff';
  ctx.beginPath();
  ctx.arc(6, 0, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (g.scanTarget) {
    const p = g.scanTarget;
    const [px, py] = toScreen(cam, p.x, p.y);
    ctx.strokeStyle = 'rgba(125, 240, 255, 0.35)';
    ctx.setLineDash([5, 7]);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(px, py);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawNavArrow(ctx, g, cam, view) {
  if (g.mode !== 'play') return;
  const target = navTarget(g);
  if (!target) return;
  const s = g.ship;
  const dx = target.x - s.x;
  const dy = target.y - s.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 300) return;
  const heading = Math.atan2(dy, dx);
  const ax = view.w / 2 + Math.cos(heading) * 120;
  const ay = view.h / 2 + Math.sin(heading) * 120;
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(heading);
  ctx.fillStyle = target.relic ? '#ffd75a' : 'rgba(159, 232, 255, 0.85)';
  ctx.beginPath();
  ctx.moveTo(12, 0);
  ctx.lineTo(-8, 7);
  ctx.lineTo(-8, -7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  label(ctx, ax, ay + 26, `${Math.round(dist)}m`, 'rgba(220,235,255,0.8)');
}

function navTarget(g) {
  const s = g.ship;
  if (g.relics >= WORLD.artifacts) return { ...g.sector.home, relic: false };
  let best = null;
  let bestScore = Infinity;
  for (const p of g.sector.planets) {
    if (p.harvested) continue;
    const d = Math.hypot(p.x - s.x, p.y - s.y);
    // A scanned relic world outranks anything nearer: halve its distance.
    const score = p.relic && p.scanned ? d * 0.4 : d;
    if (score < bestScore) { best = p; bestScore = score; }
  }
  return best;
}

function label(ctx, x, y, text, color) {
  ctx.font = `600 12px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function bar(ctx, x, y, w, h, frac, color, back) {
  ctx.fillStyle = back;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.strokeRect(x, y, w, h);
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(6, 14, 30, 0.72)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(110, 170, 255, 0.35)';
  ctx.strokeRect(x, y, w, h);
}

function drawHud(ctx, g, view) {
  const s = g.ship;
  panel(ctx, 14, 14, 300, 118);
  ctx.font = `600 13px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#e8f2ff';
  ctx.fillText('VOIDCHART — DEEP SURVEY', 26, 36);
  ctx.fillStyle = '#9fb6d8';
  ctx.fillText('FUEL', 26, 58);
  bar(ctx, 76, 48, 190, 11, s.fuel / fuelCap(g), s.fuel < 20 ? '#ff6b5e' : '#57c7ff', 'rgba(20,40,70,0.8)');
  ctx.fillStyle = '#9fb6d8';
  ctx.fillText('HULL', 26, 80);
  bar(ctx, 76, 70, 190, 11, s.hull / hullCap(g), s.hull < 30 ? '#ff6b5e' : '#7ee787', 'rgba(20,50,30,0.8)');
  ctx.fillStyle = '#ffd75a';
  ctx.fillText(`ALLOYS ${s.alloys}`, 26, 104);
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(`RELICS ${g.relics}/${WORLD.artifacts}`, 150, 104);
  ctx.fillStyle = '#9fb6d8';
  ctx.fillText(`CHARTED ${g.charted.size}/${WORLD.systems}`, 26, 122);

  if (g.messageTimer > 0) {
    ctx.font = `600 17px ${FONT}`;
    ctx.textAlign = 'center';
    const boxWidth = ctx.measureText(g.message).width + 36;
    ctx.fillStyle = 'rgba(4, 10, 24, 0.65)';
    ctx.fillRect(view.w / 2 - boxWidth / 2, view.h - 96, boxWidth, 34);
    ctx.fillStyle = '#eaf6ff';
    ctx.fillText(g.message, view.w / 2, view.h - 74);
  }

  if (s.fuel <= 0 && g.mode === 'play') {
    ctx.font = `700 16px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff8a7a';
    ctx.fillText(`OUT OF FUEL — drifting (${Math.max(0, 6 - g.strandedTimer).toFixed(0)}s)`, view.w / 2, 46);
  }

  ctx.font = `500 12px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(170,195,230,0.75)';
  ctx.fillText('W thrust · A/D turn · S brake · Shift boost · E harvest/dock · F or click fire · P pause · R new sector', view.w / 2, view.h - 14);
}

function drawMinimap(ctx, g, view) {
  const size = 190;
  const x0 = view.w - size - 14;
  const y0 = 14;
  panel(ctx, x0, y0, size, size + 24);
  ctx.font = `600 11px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9fb6d8';
  ctx.fillText('SECTOR CHART', x0 + 10, y0 + 16);
  const scale = size / WORLD.size;
  const mapX = (wx) => x0 + (wx + WORLD.size / 2) * scale;
  const mapY = (wy) => y0 + 24 + (wy + WORLD.size / 2) * scale;

  for (const sys of g.sector.systems) {
    ctx.fillStyle = g.charted.has(sys.name) ? '#ffd75a' : 'rgba(150,170,210,0.55)';
    ctx.beginPath();
    ctx.arc(mapX(sys.x), mapY(sys.y), 3.2, 0, Math.PI * 2);
    ctx.fill();
    for (const p of sys.planets) {
      if (p.relic && p.scanned && !p.harvested) {
        ctx.fillStyle = '#ffe14d';
        ctx.beginPath();
        ctx.arc(mapX(p.x), mapY(p.y), 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.fillStyle = '#9fe8ff';
  ctx.fillRect(mapX(g.sector.home.x) - 3, mapY(g.sector.home.y) - 3, 6, 6);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(mapX(g.ship.x), mapY(g.ship.y), 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.arc(mapX(g.ship.x), mapY(g.ship.y), scanRange(g) * scale, 0, Math.PI * 2);
  ctx.stroke();
}

function drawLog(ctx, g, view) {
  const w = 340;
  const x0 = view.w - w - 14;
  const y0 = 252;
  panel(ctx, x0, y0, w, 168);
  ctx.font = `600 11px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9fb6d8';
  ctx.fillText('DISCOVERY LOG', x0 + 10, y0 + 16);
  ctx.font = `500 12px ${FONT}`;
  g.log.forEach((entry, i) => {
    ctx.fillStyle = i === 0 ? '#eaf6ff' : 'rgba(190,210,240,0.75)';
    wrapText(ctx, entry.text, x0 + 10, y0 + 38 + i * 16, w - 20, 1);
  });
}

function wrapText(ctx, text, x, y, maxWidth, maxLines) {
  const words = text.split(' ');
  let line = '';
  let linesDrawn = 0;
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width > maxWidth && line) {
      ctx.fillText(line, x, y + linesDrawn * 15);
      linesDrawn++;
      if (linesDrawn >= maxLines) return;
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line && linesDrawn < maxLines) ctx.fillText(line, x, y + linesDrawn * 15);
}

function drawTitle(ctx, g, view) {
  ctx.fillStyle = 'rgba(3, 6, 16, 0.55)';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#eaf6ff';
  ctx.font = `800 64px ${FONT}`;
  ctx.fillText('VOIDCHART', view.w / 2, view.h * 0.3);
  ctx.font = `600 20px ${FONT}`;
  ctx.fillStyle = '#9fe8ff';
  ctx.fillText('D E E P   S U R V E Y', view.w / 2, view.h * 0.3 + 36);
  ctx.font = `500 16px ${FONT}`;
  ctx.fillStyle = '#c9dcf5';
  const briefing = [
    'Five ancient relics sleep on worlds in the outer systems.',
    'Chart planets, harvest alloys and fuel, dodge the rocks,',
    'outgun the drones — then bring every relic home.',
    '',
    'W / ↑ thrust · A D / ← → turn · S / ↓ brake · Shift boost',
    'Fly close to scan a planet · hold E to harvest · E again to dock & upgrade',
    'F or mouse click to fire · P pause · R new sector',
  ];
  briefing.forEach((line, i) => ctx.fillText(line, view.w / 2, view.h * 0.44 + i * 24));
  ctx.font = `700 20px ${FONT}`;
  ctx.fillStyle = '#ffd75a';
  ctx.fillText('PRESS ENTER OR CLICK TO LAUNCH', view.w / 2, view.h * 0.44 + briefing.length * 24 + 30);
}

function drawDock(ctx, g, view) {
  ctx.fillStyle = 'rgba(3, 6, 16, 0.6)';
  ctx.fillRect(0, 0, view.w, view.h);
  const w = 520;
  const h = 330;
  const x = view.w / 2 - w / 2;
  const y = view.h / 2 - h / 2;
  panel(ctx, x, y, w, h);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#eaf6ff';
  ctx.font = `700 20px ${FONT}`;
  ctx.fillText(`DOCKED — ${g.dockPlanet ? g.dockPlanet.id : ''}`, x + 24, y + 38);
  ctx.font = `500 14px ${FONT}`;
  ctx.fillStyle = '#9fb6d8';
  ctx.fillText(`Alloys aboard: ${g.ship.alloys}`, x + 24, y + 62);

  const rows = [
    ['1', 'Engine', 'engine', 'more thrust, less burn'],
    ['2', 'Scanner', 'scanner', 'chart planets from further off'],
    ['3', 'Shield plating', 'shield', '+30 hull per mark'],
    ['4', 'Fuel tanks', 'tanks', '+35 fuel per mark'],
  ];
  rows.forEach(([key, name, part, note], i) => {
    const mark = g.ship.marks[part];
    const price = mark >= 3 ? 'MAX' : `${UPGRADE[part][mark + 1]} alloys`;
    ctx.fillStyle = '#dfe9ff';
    ctx.font = `600 15px ${FONT}`;
    ctx.fillText(`[${key}] ${name} — Mk ${mark} → ${mark >= 3 ? 'III' : ['I', 'II', 'III'][mark]}`, x + 24, y + 104 + i * 34);
    ctx.fillStyle = '#8fa8cc';
    ctx.font = `500 12px ${FONT}`;
    ctx.fillText(`${note} · ${price}`, x + 44, y + 120 + i * 34);
  });

  ctx.fillStyle = '#dfe9ff';
  ctx.font = `600 15px ${FONT}`;
  ctx.fillText('[F] Refit: fill tanks, patch hull', x + 24, y + 252);
  ctx.fillStyle = '#8fa8cc';
  ctx.font = `500 12px ${FONT}`;
  ctx.fillText('costs alloys by what is missing', x + 44, y + 268);
  ctx.fillStyle = '#ffd75a';
  ctx.font = `700 15px ${FONT}`;
  ctx.fillText('ESC / E — undock', x + 24, y + 302);
  if (g.dockNote) {
    ctx.fillStyle = '#9fe8ff';
    ctx.font = `600 14px ${FONT}`;
    ctx.fillText(g.dockNote, x + 24, y + h - 12);
  }
}

function drawEndScreen(ctx, g, view, won) {
  ctx.fillStyle = 'rgba(3, 6, 16, 0.62)';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.textAlign = 'center';
  ctx.font = `800 52px ${FONT}`;
  ctx.fillStyle = won ? '#ffe14d' : '#ff8a7a';
  ctx.fillText(won ? 'SURVEY COMPLETE' : 'SHIP LOST', view.w / 2, view.h * 0.36);
  ctx.font = `500 17px ${FONT}`;
  ctx.fillStyle = '#c9dcf5';
  const mins = Math.floor(g.time / 60);
  const secs = Math.floor(g.time % 60);
  const summary = won
    ? [
        'All five relics are home. The chart is yours.',
        `Time ${mins}:${String(secs).padStart(2, '0')} · systems charted ${g.charted.size}/${WORLD.systems} · drones down ${g.kills}`,
      ]
    : [
        g.ship.hull <= 0 ? 'The hull gave out among the stars.' : 'Out of fuel, drifting in the dark.',
        `Relics recovered ${g.relics}/${WORLD.artifacts} · systems charted ${g.charted.size}/${WORLD.systems}`,
      ];
  summary.forEach((line, i) => ctx.fillText(line, view.w / 2, view.h * 0.36 + 44 + i * 26));
  ctx.font = `700 19px ${FONT}`;
  ctx.fillStyle = '#ffd75a';
  ctx.fillText('PRESS R FOR A NEW SECTOR', view.w / 2, view.h * 0.36 + 44 + summary.length * 26 + 34);
}

function drawPaused(ctx, view) {
  ctx.fillStyle = 'rgba(3, 6, 16, 0.5)';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.font = `800 40px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#eaf6ff';
  ctx.fillText('PAUSED', view.w / 2, view.h / 2);
  ctx.font = `500 15px ${FONT}`;
  ctx.fillStyle = '#9fb6d8';
  ctx.fillText('P or Esc to resume', view.w / 2, view.h / 2 + 30);
}
