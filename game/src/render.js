// Everything the player sees: the grass and beds, each crop drawn at every
// growth stage, the watering can in hand, the season calendar, the seed and
// harvest inventory, and the title, pause and final panels. One canvas,
// fixed 1280x720 logical pixels, scaled to the window.

import {
  BEDS, CALENDAR, CROPS, CROP_ORDER, DAYS_PER_SEASON, FIELD, FONT,
  PALETTE, PANEL, SEASONS, TOTAL_DAYS,
} from './config.js';
import { endDayRect, plotRect, seedSlotRects } from './input.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** Fixed grass speckles, the same every run. */
function grassDots() {
  const dots = [];
  let s = 1234567;
  const next = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 130; i += 1) {
    dots.push({ x: next() * FIELD.width, y: next() * FIELD.height, r: 2 + next() * 5 });
  }
  return dots;
}
const DOTS = grassDots();

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function leaf(ctx, x, y, angle, len, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(len / 2, 0, len / 2, len / 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** One crop plant at growth stage 0..3, rooted at (x, y), size s. */
function drawPlant(ctx, cropKey, stage, x, y, s) {
  const crop = CROPS[cropKey];
  if (stage === 0) {
    // Seeds in a little mound.
    ctx.fillStyle = '#6b4a2f';
    ellipse(ctx, x, y, 18 * s, 6 * s);
    ctx.fillStyle = crop.fruit;
    ellipse(ctx, x - 9 * s, y - 4 * s, 3.5 * s, 3.5 * s);
    ellipse(ctx, x + 2 * s, y - 5 * s, 3.5 * s, 3.5 * s);
    ellipse(ctx, x + 10 * s, y - 3 * s, 3.5 * s, 3.5 * s);
    return;
  }
  // Stem.
  ctx.strokeStyle = crop.leaf;
  ctx.lineWidth = 3.5 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  const top = y - (stage === 1 ? 16 : stage === 2 ? 30 : 38) * s;
  ctx.quadraticCurveTo(x + 4 * s, y - 14 * s, x, top);
  ctx.stroke();
  if (stage === 1) {
    leaf(ctx, x, top + 4 * s, -0.7, 16 * s, crop.leaf);
    leaf(ctx, x, top + 6 * s, 0.7, 16 * s, crop.leaf);
    return;
  }
  leaf(ctx, x, top + 10 * s, -0.9, 22 * s, crop.leaf);
  leaf(ctx, x, top + 14 * s, 0.9, 22 * s, crop.leaf);
  leaf(ctx, x, top + 2 * s, -0.4, 18 * s, crop.leaf);
  leaf(ctx, x, top + 4 * s, 0.5, 18 * s, crop.leaf);
  if (stage === 2) {
    // A small unripe fruit.
    ctx.fillStyle = crop.fruit;
    ellipse(ctx, x + 10 * s, top + 16 * s, 7 * s, 7 * s);
    return;
  }
  // Ripe: the crop's fruit, big and glowing.
  ctx.save();
  ctx.shadowColor = PALETTE.ripeGlow;
  ctx.shadowBlur = 16 * s;
  ctx.fillStyle = crop.ripe;
  if (cropKey === 'bean') {
    ctx.rotate(0.3);
    roundRect(ctx, x - 4 * s, top + 2 * s, 9 * s, 26 * s, 4 * s);
    ctx.fill();
    ctx.rotate(-0.7);
    roundRect(ctx, x - 12 * s, top + 6 * s, 9 * s, 24 * s, 4 * s);
    ctx.fill();
  } else if (cropKey === 'melon') {
    ellipse(ctx, x + 2 * s, top + 16 * s, 16 * s, 14 * s);
    ctx.fillStyle = '#2f8f4e';
    ctx.fillRect(x - 4 * s, top + 2 * s, 12 * s, 2.5 * s);
  } else {
    ellipse(ctx, x + 2 * s, top + 18 * s, 17 * s, 14 * s);
    ctx.fillStyle = '#7a4a12';
    ctx.fillRect(x - 1 * s, top + 2 * s, 5 * s, 8 * s);
    ctx.strokeStyle = '#d96f0e';
    ctx.lineWidth = 1.5 * s;
    ctx.beginPath();
    ctx.moveTo(x - 8 * s, top + 10 * s);
    ctx.quadraticCurveTo(x - 2 * s, top + 18 * s, x - 8 * s, top + 28 * s);
    ctx.moveTo(x + 12 * s, top + 10 * s);
    ctx.quadraticCurveTo(x + 6 * s, top + 18 * s, x + 12 * s, top + 28 * s);
    ctx.stroke();
  }
  ctx.restore();
}

function drawWeed(ctx, x, y, s) {
  ctx.strokeStyle = PALETTE.weed;
  ctx.lineWidth = 3 * s;
  ctx.lineCap = 'round';
  for (const [dx, tilt] of [[-12, -0.5], [0, 0], [12, 0.5]]) {
    ctx.beginPath();
    ctx.moveTo(x + dx * s, y);
    ctx.quadraticCurveTo(x + (dx + tilt * 20) * s, y - 18 * s, x + (dx + tilt * 34) * s, y - 30 * s);
    ctx.stroke();
  }
  ctx.fillStyle = '#2f6b2f';
  ellipse(ctx, x, y - 26 * s, 4 * s, 4 * s);
}

/** The watering can, drawn at (x, y); tilted with droplets while watering. */
function drawWateringCan(ctx, x, y, s, watering) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(watering ? -0.35 : -0.08);
  ctx.fillStyle = '#3f7fb5';
  roundRect(ctx, -26 * s, -18 * s, 44 * s, 30 * s, 7 * s);
  ctx.fill();
  ctx.fillStyle = '#356b99';
  roundRect(ctx, -26 * s, -18 * s, 44 * s, 8 * s, 7 * s);
  ctx.fill();
  // Spout.
  ctx.strokeStyle = '#3f7fb5';
  ctx.lineWidth = 7 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(16 * s, -8 * s);
  ctx.lineTo(34 * s, 2 * s);
  ctx.stroke();
  ctx.fillStyle = '#7fb8dd';
  ellipse(ctx, 36 * s, 4 * s, 6 * s, 5 * s);
  // Handle.
  ctx.strokeStyle = '#2c5a80';
  ctx.lineWidth = 4 * s;
  ctx.beginPath();
  ctx.arc(-26 * s, -3 * s, 10 * s, Math.PI / 2, Math.PI * 1.5);
  ctx.stroke();
  ctx.restore();
  if (watering) {
    ctx.fillStyle = PALETTE.water;
    for (let i = 0; i < 3; i += 1) {
      ellipse(ctx, x + 38 * s + i * 4 * s, y + 14 * s + i * 9 * s, 2.5 * s, 3.5 * s);
    }
  }
}

/** A tiny crop icon for the inventory rows. */
function drawCropIcon(ctx, cropKey, x, y, s) {
  const crop = CROPS[cropKey];
  ctx.fillStyle = crop.leaf;
  ellipse(ctx, x, y, 9 * s, 5 * s);
  ctx.fillStyle = crop.ripe;
  if (cropKey === 'bean') {
    roundRect(ctx, x - 3 * s, y - 12 * s, 6 * s, 14 * s, 3 * s);
    ctx.fill();
  } else {
    ellipse(ctx, x, y - 8 * s, 8 * s, 7 * s);
  }
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fitCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = FIELD.width * dpr;
    canvas.height = FIELD.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  fitCanvas();
  window.addEventListener('resize', fitCanvas);

  function drawHud(view) {
    const { state } = view;
    ctx.fillStyle = PALETTE.hud;
    ctx.fillRect(0, 0, FIELD.width, 52);
    ctx.fillStyle = PALETTE.hudEdge;
    ctx.fillRect(0, 52, FIELD.width, 3);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '700 24px ' + FONT;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('🌱 Sunpatch Garden', 18, 27);
    ctx.font = '600 17px ' + FONT;
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText(`🪙 ${state.coins} coins`, 300, 27);
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`Score ${state.score}`, 470, 27);
    const season = SEASONS[view.seasonIndex];
    ctx.fillText(`Day ${state.day} of ${TOTAL_DAYS} · ${season.name}`, 620, 27);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`Best ${view.best}`, FIELD.width - 18, 27);
    ctx.textAlign = 'left';
  }

  function drawCalendar(view) {
    const { state } = view;
    const season = SEASONS[view.seasonIndex];
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, CALENDAR.x, CALENDAR.y, CALENDAR.w, CALENDAR.h, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = PALETTE.panelInk;
    ctx.font = '700 13px ' + FONT;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${season.name} — 7 days`, CALENDAR.x + 12, CALENDAR.y + 14);
    ctx.font = '600 12px ' + FONT;
    ctx.fillStyle = '#7a5a1d';
    ctx.fillText(`★ Star crop: ${CROPS[season.star].name} pays double`, CALENDAR.x + 12, CALENDAR.y + 47);
    const dayInSeason = view.dayInSeason;
    const cellW = 30;
    const startX = CALENDAR.x + CALENDAR.w - 7 * cellW - 12;
    for (let d = 1; d <= DAYS_PER_SEASON; d += 1) {
      const x = startX + (d - 1) * cellW;
      const y = CALENDAR.y + 8;
      const current = d === dayInSeason;
      const past = d < dayInSeason;
      ctx.fillStyle = current ? PALETTE.gold : past ? '#e8dcc0' : '#ffffff';
      roundRect(ctx, x, y, 26, 26, 6);
      ctx.fill();
      ctx.strokeStyle = current ? '#b8860b' : PALETTE.panelEdge;
      ctx.lineWidth = current ? 2.5 : 1.5;
      ctx.stroke();
      ctx.fillStyle = PALETTE.panelInk;
      ctx.font = '700 13px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillText(String(d), x + 13, y + 14);
      if (state.rainToday && d === dayInSeason) {
        ctx.fillStyle = PALETTE.water;
        ctx.font = '11px ' + FONT;
        ctx.fillText('☂', x + 13, y + 34);
      }
    }
    ctx.textAlign = 'left';
  }

  function drawBeds(view) {
    const { state } = view;
    for (let i = 0; i < 12; i += 1) {
      const plot = state.plots[i];
      const r = plotRect(i);
      const wet = plot.moisture / 100;
      ctx.fillStyle = PALETTE.bedEdge;
      roundRect(ctx, r.x - 4, r.y - 4, r.w + 8, r.h + 8, 12);
      ctx.fill();
      // Soil: darker and glossier the wetter it is.
      const soil = plot.moisture >= 60 ? PALETTE.soilWet : PALETTE.soilDry;
      ctx.fillStyle = soil;
      roundRect(ctx, r.x, r.y, r.w, r.h, 9);
      ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.12)';
      for (let row = 0; row < 3; row += 1) {
        ctx.fillRect(r.x + 12, r.y + 26 + row * 44, r.w - 24, 5);
      }
      // Moisture bar along the bottom of the bed.
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      roundRect(ctx, r.x + 12, r.y + r.h - 18, r.w - 24, 8, 4);
      ctx.fill();
      ctx.fillStyle = wet > 0.5 ? '#4db2e8' : wet > 0.25 ? '#7fb8dd' : '#c98f4e';
      roundRect(ctx, r.x + 12, r.y + r.h - 18, (r.w - 24) * wet, 8, 4);
      ctx.fill();
      const cx = r.x + r.w / 2;
      const cy = r.y + r.h / 2 + 6;
      if (plot.crop !== null) {
        const stage = view.stageOf(plot);
        if (stage === 3) {
          ctx.save();
          ctx.globalAlpha = 0.28 + 0.1 * Math.sin(view.time * 3 + i);
          ctx.fillStyle = PALETTE.ripeGlow;
          ellipse(ctx, cx, cy - 10, 34, 22);
          ctx.restore();
        }
        drawPlant(ctx, plot.crop, stage, cx, cy, 1.5);
        if (stage === 3) {
          ctx.fillStyle = '#3d2f1d';
          ctx.font = '700 13px ' + FONT;
          ctx.textAlign = 'center';
          ctx.fillText('RIPE — click to harvest', cx, r.y + r.h - 26);
          ctx.textAlign = 'left';
        }
      }
      if (plot.weed) {
        drawWeed(ctx, cx - 18, cy + 18, 1);
        drawWeed(ctx, cx + 22, cy + 22, 0.85);
        ctx.fillStyle = '#fff';
        ctx.font = '700 12px ' + FONT;
        ctx.textAlign = 'center';
        ctx.fillText('WEED — click to pull', cx, r.y + r.h - 26);
        ctx.textAlign = 'left';
      }
      if (plot.crop === null && !plot.weed) {
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.font = '600 13px ' + FONT;
        ctx.textAlign = 'center';
        ctx.fillText('empty bed', cx, cy - 6);
        ctx.textAlign = 'left';
      }
      // Cursor / hover highlight.
      const hovered = view.hoverPlot === i;
      const cursored = view.cursorPlot === i;
      if (hovered || cursored) {
        ctx.strokeStyle = hovered ? '#ffffff' : PALETTE.gold;
        ctx.lineWidth = hovered ? 3 : 2.5;
        roundRect(ctx, r.x - 1, r.y - 1, r.w + 2, r.h + 2, 10);
        ctx.stroke();
      }
    }
    // Water droplets falling on the watered plot.
    ctx.fillStyle = PALETTE.water;
    for (const drop of state.droplets) {
      ellipse(ctx, drop.x, drop.y, 3, 4.5);
    }
    // Harvest sparkles.
    ctx.fillStyle = PALETTE.ripeGlow;
    for (const spark of state.sparkles) {
      const a = 1 - spark.age / spark.life;
      ctx.globalAlpha = a;
      ellipse(ctx, spark.x, spark.y, 3, 3);
    }
    ctx.globalAlpha = 1;
  }

  function drawPanel(view) {
    const { state } = view;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = PALETTE.panelInk;
    ctx.font = '700 16px ' + FONT;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('🌾 Seed shop — click to buy, 1/2/3 to pick', PANEL.x + 16, PANEL.y + 26);
    const slots = seedSlotRects();
    CROP_ORDER.forEach((key, i) => {
      const crop = CROPS[key];
      const s = slots[i];
      const selected = state.selectedSeed === key;
      ctx.fillStyle = selected ? '#fff3c4' : '#ffffff';
      roundRect(ctx, s.x, s.y, s.w, s.h, 8);
      ctx.fill();
      ctx.strokeStyle = selected ? '#b8860b' : PALETTE.panelEdge;
      ctx.lineWidth = selected ? 2.5 : 1.5;
      ctx.stroke();
      drawCropIcon(ctx, key, s.x + 26, s.y + 30, 1.4);
      ctx.fillStyle = PALETTE.panelInk;
      ctx.font = '700 15px ' + FONT;
      ctx.fillText(`${crop.name}  [${crop.key}]`, s.x + 52, s.y + 16);
      ctx.font = '600 12px ' + FONT;
      ctx.fillStyle = '#7a6a4a';
      ctx.fillText(`${crop.blurb} · ripe in ${crop.daysToRipe} days · sells ${crop.sell}🪙`, s.x + 52, s.y + 38);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#3d2f1d';
      ctx.font = '700 14px ' + FONT;
      ctx.fillText(`×${state.seeds[key]}  ·  ${crop.cost}🪙`, s.x + s.w - 12, s.y + 16);
      ctx.textAlign = 'left';
    });

    const hy = PANEL.y + 58 + 3 * 64 + 10;
    ctx.fillStyle = PALETTE.panelInk;
    ctx.font = '700 16px ' + FONT;
    ctx.fillText('🧺 Harvest basket', PANEL.x + 16, hy);
    ctx.font = '600 14px ' + FONT;
    let hx = PANEL.x + 16;
    CROP_ORDER.forEach((key) => {
      const crop = CROPS[key];
      drawCropIcon(ctx, key, hx + 12, hy + 28, 1.1);
      ctx.fillStyle = PALETTE.panelInk;
      ctx.fillText(`×${state.harvest[key]}`, hx + 26, hy + 28);
      hx += 118;
    });

    const ty = hy + 58;
    ctx.fillStyle = PALETTE.panelInk;
    ctx.font = '700 16px ' + FONT;
    ctx.fillText('🪣 In hand: the watering can', PANEL.x + 16, ty);
    drawWateringCan(ctx, PANEL.x + 330, ty + 22, 0.8, view.watering);
    ctx.font = '600 12px ' + FONT;
    ctx.fillStyle = '#7a6a4a';
    ctx.fillText('Hold mouse / Space over a bed to water it.', PANEL.x + 16, ty + 22);
    ctx.fillText('Wet soil grows crops overnight.', PANEL.x + 16, ty + 40);

    // End Day button.
    const end = endDayRect();
    ctx.fillStyle = PALETTE.button;
    roundRect(ctx, end.x, end.y, end.w, end.h, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.buttonEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = '700 18px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(state.gameOver ? 'Season over' : '🌙 End day  (E)', end.x + end.w / 2, end.y + end.h / 2 + 1);
    ctx.textAlign = 'left';
  }

  function drawHints(view) {
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    roundRect(ctx, 40, 636, 1200, 40, 10);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = '600 14px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const season = SEASONS[view.seasonIndex];
    const rain = view.state.rainToday ? '  ☂ Rain today — every bed is soaked!' : '';
    ctx.fillText(
      `Click a bed to plant ${CROPS[view.state.selectedSeed].name} · hold mouse / Space to water · click ripe crops to harvest · ${season.name}'s star crop pays double${rain}`,
      640, 657,
    );
    ctx.textAlign = 'left';
  }

  function drawDayBanner(view) {
    if (view.state.dayBanner <= 0 || view.screen !== SCREEN_PLAY) return;
    const alpha = Math.min(1, view.state.dayBanner);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(44,70,48,0.92)';
    roundRect(ctx, 380, 300, 520, 90, 14);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = '700 30px ' + FONT;
    ctx.textAlign = 'center';
    const season = SEASONS[view.seasonIndex];
    ctx.fillText(`Day ${view.state.day} — ${season.name}`, 640, 332);
    ctx.font = '600 16px ' + FONT;
    ctx.fillStyle = view.state.rainToday ? '#9fd4f5' : PALETTE.muted;
    ctx.fillText(
      view.state.rainToday ? '☂ A rainy day — the soil is soaked' : `Star crop: ${CROPS[season.star].name} pays double today`,
      640, 366,
    );
    ctx.restore();
    ctx.textAlign = 'left';
  }

  function drawPanelOverlay(title, lines, footnote) {
    ctx.fillStyle = 'rgba(20,30,20,0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const w = 620;
    const h = 130 + lines.length * 30;
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - h) / 2;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, y, w, h, 16);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = PALETTE.panelInk;
    ctx.font = '700 34px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(title, FIELD.width / 2, y + 52);
    ctx.font = '600 16px ' + FONT;
    lines.forEach((line, i) => {
      ctx.fillText(line, FIELD.width / 2, y + 96 + i * 30);
    });
    if (footnote) {
      ctx.fillStyle = '#7a6a4a';
      ctx.font = '600 14px ' + FONT;
      ctx.fillText(footnote, FIELD.width / 2, y + h - 24);
    }
    ctx.textAlign = 'left';
  }

  function draw(view) {
    const { state } = view;
    const season = SEASONS[view.seasonIndex];
    // Grass.
    ctx.fillStyle = season.sky === '#cfe4f2' ? '#a8c8a0' : PALETTE.grass;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = 'rgba(0,0,0,0.06)';
    for (const dot of DOTS) ellipse(ctx, dot.x, dot.y, dot.r, dot.r * 0.6);
    // A soft sun in the corner.
    ctx.fillStyle = '#ffe9a8';
    ellipse(ctx, 1180, 96, 34, 34);
    ctx.fillStyle = 'rgba(255,233,168,0.35)';
    ellipse(ctx, 1180, 96, 52, 52);

    drawHud(view);
    drawCalendar(view);
    drawBeds(view);
    drawPanel(view);
    drawHints(view);
    drawDayBanner(view);

    // The watering can follows the mouse over the garden while playing, or
    // hovers over its staged plot in a screenshot scene.
    if (view.screen === SCREEN_PLAY) {
      if (view.shotCanPlot >= 0) {
        const r = plotRect(view.shotCanPlot);
        drawWateringCan(ctx, r.x + r.w - 30, r.y + 26, 0.9, true);
      } else if (view.mouse.inside) {
        const plot = view.hoverPlot;
        if (plot >= 0) {
          const r = plotRect(plot);
          drawWateringCan(ctx, r.x + r.w - 30, r.y + 26, 0.9, view.watering);
        }
      }
    }

    if (view.screen === SCREEN_TITLE) {
      drawPanelOverlay('🌱 Sunpatch Garden', [
        'Twelve beds, four seasons, one watering can.',
        'Plant seeds, keep the soil wet, harvest when ripe.',
        'Each season has a star crop that pays double.',
        'Click a bed to plant · hold mouse or Space to water',
        'E ends the day · P pauses · M mutes',
      ], 'Press Space, Enter or click to start');
    } else if (view.screen === SCREEN_PAUSED) {
      drawPanelOverlay('Paused', [
        'The garden waits for you.',
        'Your crops will not grow while paused.',
      ], 'Press P or Space to keep gardening');
    } else if (view.screen === SCREEN_OVER) {
      const best = Math.max(view.best, state.score);
      drawPanelOverlay('🌻 The season is over', [
        `Final score ${state.score}  ·  Best ${best}`,
        `You harvested ${state.harvests} crops and earned ${state.earned} coins`,
        `Beans ${state.harvest.bean} · Melons ${state.harvest.melon} · Pumpkins ${state.harvest.pumpkin}`,
      ], 'Press Space, Enter or click to plant again');
    }
  }

  return { draw };
}
