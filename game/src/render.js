// Sprout & Spade — every pixel, no assets: the garden, the crops, the HUD and the
// screens are all drawn on one canvas. Palette is the garden itself: dark soil,
// leaf green, sun gold, cream sky. The beds are the hero; the UI stays quiet.
import { COLS, ROWS, CROPS, CROP_ORDER, SEASON_NAMES, SEASON_COLORS, WEATHER_NAMES, DAY_SECONDS, WATER_MAX, seasonFor, stageFor } from './config.js';

export const W = 1280;
export const H = 720;

const HUD_BG = '#1b4332';
const CREAM = '#f7f3e8';
const INK = '#1d1d1f';
const GOLD = '#ffd60a';
const PANEL = '#fffdf6';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawHeart(ctx, x, y, s, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s / 16, s / 16);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(8, 14);
  ctx.bezierCurveTo(0, 8, 0, 3, 4, 3);
  ctx.bezierCurveTo(6, 3, 8, 5, 8, 6);
  ctx.bezierCurveTo(8, 5, 10, 3, 12, 3);
  ctx.bezierCurveTo(16, 3, 16, 8, 8, 14);
  ctx.fill();
  ctx.restore();
}

function drawCoin(ctx, x, y, r) {
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#b8860b';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#b8860b';
  ctx.font = `bold ${Math.round(r)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('¢', x, y + 1);
}

/** Where a pest is on screen: it crawls in from the left/right edge toward its
 * plot. One formula shared by the renderer, hit-testing (main.js) and the
 * play-test driver, so the three cannot drift apart when the layout changes. */
export function pestScreenPos(plotRect, progress) {
  const fromLeft = plotRect.cx < W / 2;
  const startX = fromLeft ? -50 : W + 50;
  return { x: startX + (plotRect.cx - startX) * progress, y: plotRect.cy + 10 };
}
function drawCrop(ctx, type, stage, x, y, s, wilt, time) {
  const def = CROPS[type];
  const sway = Math.sin(time * 2 + x * 0.05) * 2;
  const tilt = wilt >= 2 ? 0.5 : wilt === 1 ? 0.15 : 0;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.translate(sway, 0);
  const leafColor = wilt >= 2 ? '#8d6e63' : def.leaf;
  const fruitColor = wilt >= 2 ? '#a1887f' : def.color;
  if (stage === 0) {
    ctx.fillStyle = '#3e2723';
    for (const dx of [-8, 0, 8]) {
      ctx.beginPath();
      ctx.arc(dx, 0, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (stage === 1) {
    ctx.strokeStyle = leafColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -s * 0.35);
    ctx.stroke();
    ctx.fillStyle = leafColor;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(dir * 6, -s * 0.32, 7, 4, dir * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Stem + leaves, then the fruit by crop kind.
    ctx.strokeStyle = leafColor;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -s * 0.7);
    ctx.stroke();
    ctx.fillStyle = leafColor;
    for (const [lx, ly, lr] of [[-9, -s * 0.35, 0.7], [9, -s * 0.5, -0.7], [0, -s * 0.62, 0]]) {
      ctx.beginPath();
      ctx.ellipse(lx, ly, 9, 5, lr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = fruitColor;
    if (type === 'radish') {
      ctx.beginPath();
      ctx.arc(0, -2, s * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = leafColor;
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.5);
      ctx.lineTo(-6, -s * 0.85);
      ctx.lineTo(6, -s * 0.85);
      ctx.closePath();
      ctx.fill();
    } else if (type === 'lettuce') {
      ctx.beginPath();
      ctx.arc(0, -s * 0.35, s * 0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.arc(-4, -s * 0.42, s * 0.14, 0, Math.PI * 2);
      ctx.fill();
    } else if (type === 'tomato') {
      for (const [fx, fy] of [[-8, -s * 0.45], [8, -s * 0.55], [0, -s * 0.75]]) {
        ctx.beginPath();
        ctx.arc(fx, fy, s * 0.16, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (type === 'pumpkin') {
      ctx.beginPath();
      ctx.ellipse(0, -s * 0.25, s * 0.34, s * 0.26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 2;
      for (const dx of [-8, 0, 8]) {
        ctx.beginPath();
        ctx.moveTo(dx, -s * 0.48);
        ctx.quadraticCurveTo(dx * 1.4, -s * 0.25, dx, -s * 0.02);
        ctx.stroke();
      }
    } else if (type === 'carrot') {
      ctx.beginPath();
      ctx.moveTo(-7, -s * 0.5);
      ctx.lineTo(7, -s * 0.5);
      ctx.lineTo(0, -s * 0.05);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = leafColor;
      for (const dx of [-5, 0, 5]) {
        ctx.beginPath();
        ctx.moveTo(dx, -s * 0.5);
        ctx.lineTo(dx - 3, -s * 0.8);
        ctx.lineTo(dx + 3, -s * 0.8);
        ctx.closePath();
        ctx.fill();
      }
    }
    if (stage === 3) {
      // Ripe: a gold ring at the base plus sparkles, so ripe reads at a glance
      // (stage 2 and 3 used to differ only by two dots, and every tomato in
      // the cover shot read as ripe).
      ctx.strokeStyle = '#ffb300';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 2, s * 0.55, s * 0.16, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      const tw = 0.6 + 0.4 * Math.sin(time * 5);
      ctx.beginPath();
      ctx.arc(-s * 0.4, -s * 0.7, 3 * tw, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(s * 0.42, -s * 0.35, 2.5 * tw, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawPest(ctx, pest, x, y, time) {
  const bob = Math.sin(time * 8 + pest.id) * 2;
  ctx.save();
  ctx.translate(x, y + bob);
  if (pest.kind === 'snail') {
    ctx.fillStyle = '#8d6e63';
    ctx.beginPath();
    ctx.ellipse(0, 0, 14, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a1887f';
    ctx.beginPath();
    ctx.arc(-2, -6, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5d4037';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-2, -6, 5, 0, Math.PI * 1.5);
    ctx.stroke();
    ctx.fillStyle = '#3e2723';
    ctx.beginPath();
    ctx.arc(12, -4, 2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#558b2f';
    ctx.beginPath();
    ctx.ellipse(0, 0, 8, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#33691e';
    ctx.lineWidth = 1.5;
    for (const [lx, ly] of [[-6, -4], [-6, 4], [0, -5], [0, 5], [6, -4], [6, 4]]) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(lx, ly);
      ctx.stroke();
    }
    ctx.fillStyle = '#1b5e20';
    ctx.beginPath();
    ctx.arc(7, -2, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCan(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#1976d2';
  roundRect(ctx, -s * 0.5, -s * 0.4, s, s * 0.8, 4);
  ctx.fill();
  ctx.strokeStyle = '#0d47a1';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(s * 0.5, -s * 0.2);
  ctx.lineTo(s * 0.95, -s * 0.35);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-s * 0.5, -s * 0.1);
  ctx.arc(-s * 0.62, -s * 0.1, s * 0.22, Math.PI / 2, Math.PI * 1.5);
  ctx.stroke();
  ctx.fillStyle = '#64b5f6';
  ctx.beginPath();
  ctx.arc(s * 0.95, -s * 0.35, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function createRenderer(canvas) {
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Fixed layout in logical pixels; main.js hit-tests against these rects.
  const bedX = 40;
  const bedY = 104;
  const bedW = 1200;
  const bedH = 444;
  const gapX = 14;
  const gapY = 12;
  const plotW = (bedW - gapX * (COLS - 1)) / COLS;
  const plotH = (bedH - gapY * (ROWS - 1)) / ROWS;
  const plots = [];
  for (let r = 0; r < ROWS; r += 1) {
    for (let c = 0; c < COLS; c += 1) {
      const x = bedX + c * (plotW + gapX);
      const y = bedY + r * (plotH + gapY);
      plots.push({ x, y, w: plotW, h: plotH, cx: x + plotW / 2, cy: y + plotH * 0.62 });
    }
  }
  const seeds = CROP_ORDER.map((id, i) => {
    const x = 40 + i * (150 + 12);
    return { id, x, y: 580, w: 150, h: 96, buy: { x: x + 150 - 26, y: 580 + 70, r: 13 } };
  });
  const layout = {
    plots,
    seeds,
    basket: { x: 850, y: 580, w: 150, h: 96 },
    well: { x: 1012, y: 580, w: 98, h: 96 },
    endDay: { x: 1122, y: 600, w: 118, h: 76 },
    mute: { x: 1222, y: 12, w: 34, h: 32 },
  };

  function drawBackground(time) {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#dff3fa');
    sky.addColorStop(0.7, '#f7f3e8');
    sky.addColorStop(1, '#f7f3e8');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    // Drifting clouds (ambient layer).
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 3; i += 1) {
      const cx = ((time * 6 + i * 420) % 1400) - 100;
      const cy = 30 + i * 18;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 46, 14, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 30, cy + 4, 34, 11, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Lawn behind the beds.
    ctx.fillStyle = '#9ed07a';
    roundRect(ctx, 24, 100, 1232, 456, 18);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.06)';
    for (let i = 0; i < 8; i += 1) {
      ctx.fillRect(24, 100 + i * 58, 1232, 3);
    }
  }

  function drawHud(state, ui) {
    ctx.fillStyle = HUD_BG;
    ctx.fillRect(0, 0, W, 56);
    ctx.fillStyle = CREAM;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '800 20px system-ui, sans-serif';
    ctx.fillText('SPROUT & SPADE', 20, 29);
    // Coins, centred and big: the score is the top of the screen.
    drawCoin(ctx, 560, 28, 13);
    ctx.fillStyle = GOLD;
    ctx.font = '800 28px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(String(state.coins), 580, 29);
    ctx.fillStyle = '#a7d7b5';
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.fillText('COINS', 580, 48);
    // Day sun-dial: the sun travels as the day runs out.
    const sx = 760 + ui.dayFrac * 110;
    ctx.strokeStyle = '#a7d7b5';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(815, 40, 14, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.arc(sx, 40 - Math.sin(ui.dayFrac * Math.PI) * 14, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = CREAM;
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.max(0, Math.ceil((1 - ui.dayFrac) * DAY_SECONDS))}s`, 815, 50);
    // Hearts in the corner.
    for (let i = 0; i < 3; i += 1) {
      drawHeart(ctx, 940 + i * 26, 28, 20, i < state.hearts ? '#ff5a5a' : 'rgba(255,255,255,0.25)');
    }
    // Day and season.
    ctx.fillStyle = CREAM;
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`DAY ${state.day}`, 1020, 22);
    ctx.fillStyle = SEASON_COLORS[state.season];
    ctx.beginPath();
    ctx.arc(1028, 40, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = CREAM;
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText(`${SEASON_NAMES[state.season]} · ${WEATHER_NAMES[state.weather]}`, 1040, 41);
    // Mute.
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    roundRect(ctx, layout.mute.x, layout.mute.y, layout.mute.w, layout.mute.h, 8);
    ctx.fill();
    ctx.fillStyle = CREAM;
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(ui.muted ? '✕' : '♪', layout.mute.x + 17, layout.mute.y + 17);
  }

  function drawCalendar(state) {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = INK;
    ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillText('SEASON', 40, 73);
    const cellW = 34;
    const cellH = 22;
    const x0 = 150;
    // Past day 30 the season runs on as endless Autumn; keep the last cell lit.
    const ed = Math.min(state.day, 30);
    for (let d = 1; d <= 30; d += 1) {
      const season = seasonFor(d);
      const x = x0 + (d - 1) * (cellW + 2);
      ctx.fillStyle = d < ed ? '#d8d2c0' : SEASON_COLORS[season];
      ctx.globalAlpha = d < ed ? 0.55 : d === ed ? 1 : 0.75;
      roundRect(ctx, x, 62, cellW, cellH, 5);
      ctx.fill();
      ctx.globalAlpha = 1;
      if (d === ed) {
        ctx.strokeStyle = GOLD;
        ctx.lineWidth = 3;
        roundRect(ctx, x - 1, 61, cellW + 2, cellH + 2, 6);
        ctx.stroke();
      }
      ctx.fillStyle = d < ed ? '#8a8371' : '#1d1d1f';
      ctx.font = '700 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(d === 30 && state.day > 30 ? '30+' : String(d), x + cellW / 2, 74);
    }
    ctx.fillStyle = '#6e6e73';
    ctx.font = '600 10px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Spring 1–10   Summer 11–20   Autumn 21–30', 150, 92);
  }

  function drawBeds(state, ui, screen) {
    for (let i = 0; i < plots.length; i += 1) {
      const plot = state.plots[i];
      const rect = plots[i];
      const hovered = ui.hoverPlot === i;
      ctx.fillStyle = plot.moisture > 0 ? '#5b3520' : '#7a4a2b';
      roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 12);
      ctx.fill();
      if (plot.compost) {
        ctx.fillStyle = 'rgba(255,214,10,0.25)';
        roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 12);
        ctx.fill();
      }
      // Furrows.
      ctx.strokeStyle = 'rgba(0,0,0,0.18)';
      ctx.lineWidth = 2;
      for (const fy of [rect.y + 30, rect.y + 62, rect.y + 88]) {
        ctx.beginPath();
        ctx.moveTo(rect.x + 10, fy);
        ctx.lineTo(rect.x + rect.w - 10, fy);
        ctx.stroke();
      }
      if (hovered) {
        ctx.strokeStyle = GOLD;
        ctx.lineWidth = 3;
        roundRect(ctx, rect.x - 2, rect.y - 2, rect.w + 4, rect.h + 4, 14);
        ctx.stroke();
      }
      if (plot.crop) {
        const def = CROPS[plot.crop.type];
        const stage = stageFor(plot.crop.growth, def.days);
        drawCrop(ctx, plot.crop.type, stage, rect.cx, rect.cy + 18, 34, plot.crop.wilt, ui.time);
        if (plot.crop.wilt >= 2) {
          ctx.fillStyle = '#ff5a5a';
          ctx.font = '800 13px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('THIRSTY!', rect.cx, rect.y + 16);
        }
      }
      if (plot.crop && plot.moisture === 2) {
        ctx.fillStyle = '#64b5f6';
        ctx.beginPath();
        ctx.arc(rect.x + rect.w - 14, rect.y + 14, 6, 0, Math.PI * 2);
        ctx.fill();
      } else if (plot.crop && plot.moisture === 1) {
        ctx.fillStyle = 'rgba(100,181,246,0.6)';
        ctx.beginPath();
        ctx.arc(rect.x + rect.w - 14, rect.y + 14, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // Pests crawl across the lawn toward their plot.
    for (const pest of state.pests) {
      const rect = plots[pest.plot];
      const { x, y } = pestScreenPos(rect, pest.progress);
      drawPest(ctx, pest, x, y, ui.time);
    }
    // Watering can in hand: it follows the mouse over the beds, play screen only.
    if (screen === 'play' && ui.mouseInside && ui.hoverPlot !== -1) {
      drawCan(ctx, ui.mouseX, ui.mouseY - 26, 30);
    }
  }

  function drawBottomBar(state, ui) {
    ctx.fillStyle = PANEL;
    roundRect(ctx, 24, 564, 1232, 140, 16);
    ctx.fill();
    ctx.strokeStyle = '#e5ddc8';
    ctx.lineWidth = 1;
    roundRect(ctx, 24, 564, 1232, 140, 16);
    ctx.stroke();
    // Seed inventory: five slots, each with count, price and a buy button.
    for (const slot of layout.seeds) {
      const def = CROPS[slot.id];
      const selected = ui.selectedSeed === slot.id;
      ctx.fillStyle = selected ? '#fff8d6' : '#ffffff';
      roundRect(ctx, slot.x, slot.y, slot.w, slot.h, 12);
      ctx.fill();
      ctx.strokeStyle = selected ? GOLD : '#e5ddc8';
      ctx.lineWidth = selected ? 3 : 1;
      roundRect(ctx, slot.x, slot.y, slot.w, slot.h, 12);
      ctx.stroke();
      ctx.fillStyle = def.color;
      ctx.beginPath();
      ctx.arc(slot.x + 22, slot.y + 24, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = INK;
      ctx.font = '700 13px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(def.name, slot.x + 40, slot.y + 20);
      ctx.fillStyle = '#6e6e73';
      ctx.font = '600 12px system-ui, sans-serif';
      ctx.fillText(`${def.days}d · sells ${def.sell}`, slot.x + 40, slot.y + 40);
      ctx.fillStyle = INK;
      ctx.font = '800 15px system-ui, sans-serif';
      ctx.fillText(`seeds ×${state.seeds[slot.id]}`, slot.x + 14, slot.y + 70);
      ctx.fillStyle = '#b64400';
      ctx.font = '700 12px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`${def.price}¢`, slot.x + slot.w - 40, slot.y + 70);
      // Buy button.
      ctx.fillStyle = state.coins >= def.price ? GOLD : '#d8d2c0';
      ctx.beginPath();
      ctx.arc(slot.buy.x, slot.buy.y, slot.buy.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = INK;
      ctx.font = '800 16px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('+', slot.buy.x, slot.buy.y + 1);
      ctx.textAlign = 'left';
    }
    // Harvest basket.
    const b = layout.basket;
    ctx.fillStyle = '#f5f5f7';
    roundRect(ctx, b.x, b.y, b.w, b.h, 12);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillText('BASKET', b.x + 12, b.y + 18);
    let bx = b.x + 12;
    for (const id of CROP_ORDER) {
      ctx.fillStyle = CROPS[id].color;
      ctx.beginPath();
      ctx.arc(bx + 6, b.y + 48, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = INK;
      ctx.font = '700 13px system-ui, sans-serif';
      ctx.fillText(`×${state.harvest[id]}`, bx + 16, b.y + 48);
      bx += 28;
    }
    ctx.fillStyle = '#6e6e73';
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.fillText('harvested', b.x + 12, b.y + 74);
    // Well + water can.
    const wl = layout.well;
    ctx.fillStyle = '#e3f2fd';
    roundRect(ctx, wl.x, wl.y, wl.w, wl.h, 12);
    ctx.fill();
    drawCan(ctx, wl.x + wl.w / 2, wl.y + 30, 34);
    ctx.fillStyle = INK;
    ctx.font = '800 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`WATER ${state.water}/${WATER_MAX}`, wl.x + wl.w / 2, wl.y + 66);
    ctx.fillStyle = '#6e6e73';
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.fillText('click well to refill', wl.x + wl.w / 2, wl.y + 84);
    ctx.textAlign = 'left';
    // End Day button.
    const e = layout.endDay;
    ctx.fillStyle = '#2f7d32';
    roundRect(ctx, e.x, e.y, e.w, e.h, 38);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('END DAY', e.x + e.w / 2, e.y + 30);
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.fillText('(E)', e.x + e.w / 2, e.y + 54);
    ctx.textAlign = 'left';
  }

  function drawFx(ui) {
    // Toast first: it sits over the top beds, and floats/particles draw over it
    // so a rising "+coins" stays readable instead of hiding behind the pill.
    if (ui.toast && ui.time - ui.toast.t0 < 2.5) {
      ctx.globalAlpha = Math.min(1, (2.5 - (ui.time - ui.toast.t0)) / 0.5);
      ctx.fillStyle = 'rgba(27,67,50,0.92)';
      const tw = ctx.measureText(ui.toast.text).width + 32;
      roundRect(ctx, W / 2 - tw / 2, 100, tw, 34, 17);
      ctx.fill();
      ctx.fillStyle = CREAM;
      ctx.font = '600 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(ui.toast.text, W / 2, 118);
      ctx.textAlign = 'left';
    }
    ctx.globalAlpha = 1;
    for (const p of ui.particles) {
      const age = ui.time - p.t0;
      if (age < 0 || age > p.life) continue;
      const k = 1 - age / p.life;
      ctx.globalAlpha = k;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x + p.vx * age, p.y + p.vy * age + 30 * age * age, p.size * k + 1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const f of ui.floats) {
      const age = ui.time - f.t0;
      if (age < 0 || age > 1.1) continue;
      ctx.globalAlpha = 1 - age / 1.1;
      ctx.fillStyle = f.color;
      ctx.font = '800 20px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(f.text, f.x, f.y - age * 34);
    }
    ctx.globalAlpha = 1;
  }

  function drawTitle(state, ui) {
    ctx.fillStyle = 'rgba(247,243,232,0.88)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = PANEL;
    roundRect(ctx, 240, 120, 800, 460, 24);
    ctx.fill();
    ctx.strokeStyle = '#e5ddc8';
    ctx.lineWidth = 1;
    roundRect(ctx, 240, 120, 800, 460, 24);
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = '800 64px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SPROUT & SPADE', W / 2, 210);
    ctx.fillStyle = '#2f7d32';
    ctx.font = '600 22px system-ui, sans-serif';
    ctx.fillText('A garden-defence planting game', W / 2, 252);
    // A row of crops as the signature visual.
    for (let i = 0; i < 5; i += 1) {
      drawCrop(ctx, CROP_ORDER[i], 3, 430 + i * 105, 350, 40, 0, ui.time);
    }
    ctx.fillStyle = INK;
    ctx.font = '600 18px system-ui, sans-serif';
    ctx.fillText('Click a plot to plant · click again to water · harvest when ripe', W / 2, 410);
    ctx.fillText('Squish snails and aphids before they eat your crops!', W / 2, 442);
    ctx.fillStyle = '#6e6e73';
    ctx.font = '600 15px system-ui, sans-serif';
    ctx.fillText('Keys: 1–5 seeds · B buy seed · E end day · P pause · M mute · R restart', W / 2, 486);
    if (ui.best > 0) {
      ctx.fillStyle = '#b64400';
      ctx.font = '800 18px system-ui, sans-serif';
      ctx.fillText(`Best: ${ui.best} coins`, W / 2, 522);
    }
    ctx.fillStyle = '#2f7d32';
    ctx.font = '800 20px system-ui, sans-serif';
    ctx.fillText('Click or press Space to start', W / 2, 556);
    ctx.textAlign = 'left';
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(27,67,50,0.72)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = CREAM;
    ctx.font = '800 48px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', W / 2, 340);
    ctx.font = '600 20px system-ui, sans-serif';
    ctx.fillText('Press P to keep gardening', W / 2, 384);
    ctx.textAlign = 'left';
  }

  function drawOver(state, ui) {
    ctx.fillStyle = 'rgba(27,67,50,0.82)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = PANEL;
    roundRect(ctx, 340, 150, 600, 420, 24);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.font = '800 52px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GAME OVER', W / 2, 230);
    ctx.fillStyle = '#b64400';
    ctx.font = '800 30px system-ui, sans-serif';
    ctx.fillText(`Final score: ${state.coins} coins`, W / 2, 292);
    ctx.fillStyle = INK;
    ctx.font = '600 18px system-ui, sans-serif';
    ctx.fillText(`Best: ${ui.best} coins · Reached Day ${state.day} (${SEASON_NAMES[state.season]})`, W / 2, 330);
    let bx = W / 2 - 130;
    for (const id of CROP_ORDER) {
      ctx.fillStyle = CROPS[id].color;
      ctx.beginPath();
      ctx.arc(bx + 8, 372, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = INK;
      ctx.font = '700 15px system-ui, sans-serif';
      ctx.fillText(`×${state.harvest[id]}`, bx + 22, 372);
      bx += 54;
    }
    if (ui.lastLoss) {
      ctx.fillStyle = '#6e6e73';
      ctx.font = '600 15px system-ui, sans-serif';
      ctx.fillText(ui.lastLoss, W / 2, 404);
    }
    ctx.fillStyle = '#2f7d32';
    ctx.font = '800 20px system-ui, sans-serif';
    ctx.fillText('Press R to play again', W / 2, 440);
    ctx.textAlign = 'left';
  }

  function draw(state, screen, ui) {
    drawBackground(ui.time);
    drawHud(state, ui);
    drawCalendar(state);
    drawBeds(state, ui, screen);
    drawBottomBar(state, ui);
    drawFx(ui);
    if (screen === 'title') drawTitle(state, ui);
    else if (screen === 'paused') drawPaused();
    else if (screen === 'over') drawOver(state, ui);
  }

  return { draw, layout, W, H };
}
