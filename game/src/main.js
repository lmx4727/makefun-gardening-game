// Sprout & Spade — boot and the one loop: input is read every frame, the garden
// advances in fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between four screens: title, play, paused and game over. A day lasts 90 seconds.
//
// ?seed=N fixes the weather and pest pattern. ?shot=cover|plant|harvest|over (with
// &seed=N) stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { DAY_SECONDS, STEP_SECONDS, CROPS, CROP_ORDER } from './config.js';
import { createRandom } from './random.js';
import { createGarden } from './garden.js';
import { createAudio } from './audio.js';
import { createInput, ACTION_CONFIRM, ACTION_PAUSE, ACTION_END_DAY, ACTION_MUTE, ACTION_RESTART } from './input.js';
import { createRenderer, pestScreenPos } from './render.js';
import { stageShot } from './shots.js';

const BEST_KEY = 'sprout-spade-best';
const MAX_FRAME = 0.25;
const STEP = STEP_SECONDS;
// A little forgiveness around the small seed buy (+) button (about +2 px radius).
const BUY_HIT_SLOP_PX2 = 64;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const garden = createGarden(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();
const layout = renderer.layout;

// Exposed for play-testing from the console / automation: the garden, the UI state
// and the day control. Part of the game, not a cheat: everything here is a real call.
window.__garden = garden;

const ui = {
  selectedSeed: 'radish',
  best: 0,
  muted: false,
  floats: [],
  particles: [],
  toast: null,
  dayFrac: 0,
  hoverPlot: -1,
  mouseX: -1,
  mouseY: -1,
  mouseInside: false,
  time: 0,
  lastLoss: null,
};
window.__ui = ui;
// One pest-position formula for the game, the renderer and the play-test driver.
ui.pestScreenPos = (plot, progress) => pestScreenPos(layout.plots[plot], progress);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function addFloat(plotIndex, text, color) {
  const rect = layout.plots[plotIndex];
  if (!rect) return;
  ui.floats.push({ x: rect.cx, y: rect.cy - 30, text, color, t0: ui.time });
}

function burst(plotIndex, color, count) {
  const rect = layout.plots[plotIndex];
  if (!rect) return;
  for (let i = 0; i < count; i += 1) {
    ui.particles.push({
      x: rect.cx + (Math.random() - 0.5) * 40,
      y: rect.cy + (Math.random() - 0.5) * 20,
      vx: (Math.random() - 0.5) * 60,
      vy: -40 - Math.random() * 50,
      t0: ui.time,
      life: 0.7,
      color,
      size: 3 + Math.random() * 3,
    });
  }
}

function showToast(text) {
  ui.toast = { text, t0: ui.time };
}

function announce(message) {
  status.textContent = message;
}

function plotAt(x, y) {
  for (let i = 0; i < layout.plots.length; i += 1) {
    const r = layout.plots[i];
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return i;
  }
  return -1;
}

function pestAt(x, y) {
  for (const pest of garden.state.pests) {
    const { x: px, y: py } = pestScreenPos(layout.plots[pest.plot], pest.progress);
    if (Math.abs(x - px) < 26 && Math.abs(y - py) < 26) return pest;
  }
  return null;
}

function pointIn(rect, x, y) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

function handleGardenEvents(events) {
  const losses = [];
  let overMessage = null;
  for (const event of events) {
    if (event.type === 'pest-ate' || event.type === 'withered') {
      audio.heart();
      losses.push(event.message);
      announce(event.message);
    } else if (event.type === 'game-over') {
      audio.gameOver();
      overMessage = event.message;
      ui.lastLoss = losses.length > 0 ? losses[losses.length - 1] : ui.lastLoss;
      announce(event.message);
    }
  }
  // One toast, not one per loss: two withers in one night used to show only the last.
  if (overMessage) showToast(overMessage);
  else if (losses.length > 0) showToast(losses.join(' · '));
}

function endDayNow() {
  const events = garden.endDay();
  audio.dayEnd();
  const weather = garden.state.weather;
  const notes = { sun: 'Sunny day ahead.', rain: 'Rain watered every plot!', cloud: 'A cloudy day.', heat: 'Heatwave — soil dries fast!' };
  showToast(`Day ${garden.state.day} — ${notes[weather] ?? ''}`);
  announce(`Day ${garden.state.day}.`);
  ui.dayFrac = 0;
  handleGardenEvents(events);
  return events;
}

function clickPlot(plotIndex) {
  const state = garden.state;
  const plot = state.plots[plotIndex];
  audio.unlock();
  if (!plot.crop) {
    const r = garden.plant(plotIndex, ui.selectedSeed);
    if (r.ok) {
      audio.plant();
      burst(plotIndex, '#7bc96f', 6);
    } else {
      showToast(r.reason === 'no seed' ? `Out of ${ui.selectedSeed} seeds — tap + to buy more.` : 'That plot is taken.');
    }
    return;
  }
  const crop = plot.crop;
  const ripe = crop.growth >= CROPS[crop.type].days;
  if (ripe) {
    const r = garden.harvest(plotIndex);
    if (r.ok) {
      audio.harvest();
      burst(plotIndex, '#ffd60a', 10);
      if (r.events?.some((e) => e.type === 'combo')) {
        // The combo toast carries the amount; a +coins float under it would
        // fight for the same pixels (the toast sits over the top beds).
        showToast(r.events.find((e) => e.type === 'combo').message);
      } else {
        addFloat(plotIndex, `+${r.coins}`, '#b64400');
      }
    }
    return;
  }
  const r = garden.water(plotIndex);
  if (r.ok) {
    audio.water();
    burst(plotIndex, '#64b5f6', 8);
  } else {
    showToast(r.reason === 'can is empty' ? 'Can is empty — click the well to refill.' : 'Already soaked.');
  }
}

function runShot(name) {
  const scene = stageShot(name, garden);
  ui.best = scene.best;
  ui.selectedSeed = scene.selectedSeed;
  ui.lastLoss = scene.lastLoss ?? null;
  ui.toast = scene.toast ? { text: scene.toast.text, t0: 0 } : null;
  if (scene.mousePlot >= 0) {
    const rect = layout.plots[scene.mousePlot];
    ui.mouseX = rect.cx;
    ui.mouseY = rect.cy;
    ui.mouseInside = true;
    ui.hoverPlot = scene.mousePlot;
  }
  for (const f of scene.floats) {
    const rect = layout.plots[f.plot];
    ui.floats.push({ x: rect.cx, y: rect.cy - 30, text: f.text, color: f.color, t0: 0 });
  }
  for (const p of scene.particles) {
    const rect = layout.plots[p.plot];
    ui.particles.push({ x: rect.cx + p.dx, y: rect.cy + p.dy, vx: p.vx, vy: p.vy, t0: 0, life: p.life, color: p.color, size: p.size });
  }
  let painted = 0;
  function paint() {
    // Pinned time: floats/particles use t0: 0 with lives of 0.7–1.1 s, so a slow
    // first frame must not age them out before the paint (the old wall-clock
    // time made the shot depend on load speed). Both paints are identical.
    ui.time = 0.4;
    renderer.draw(garden.state, scene.screen, ui);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = 'title';
  ui.best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // A lived-in title backdrop: a few crops at mixed stages behind the panel.
  garden.plant(1, 'lettuce');
  garden.plant(4, 'tomato');
  garden.plant(7, 'carrot');
  garden.plant(10, 'pumpkin');
  garden.state.plots[1].crop.growth = 2;
  garden.state.plots[4].crop.growth = 2;
  garden.state.plots[7].crop.growth = 1;
  garden.state.plots[10].crop.growth = 3;
  garden.state.plots[1].moisture = 2;
  garden.state.plots[4].moisture = 1;

  function startGame() {
    garden.reset();
    ui.selectedSeed = 'radish';
    ui.floats = [];
    ui.particles = [];
    ui.toast = null;
    ui.lastLoss = null;
    ui.dayFrac = 0;
    screen = 'play';
    announce(`Playing. ${garden.state.hearts} hearts. Day 1, Spring.`);
  }

  function endGame() {
    screen = 'over';
    if (garden.state.coins > ui.best) {
      ui.best = garden.state.coins;
      saveBest(ui.best);
    }
    announce(`Game over. Final score ${garden.state.coins} coins. Best ${ui.best}.`);
  }

  function handleClicks() {
    for (const click of input.takeClicks()) {
      audio.unlock();
      if (pointIn(layout.mute, click.x, click.y)) {
        ui.muted = audio.toggleMute();
        continue;
      }
      if (screen === 'title') { startGame(); continue; }
      if (screen === 'over') { startGame(); continue; }
      if (screen === 'paused') { screen = 'play'; continue; }
      // Play screen: pests first (they sit above the beds), then UI, then plots.
      const pest = pestAt(click.x, click.y);
      if (pest) {
        const r = garden.squishPest(pest.id);
        if (r.ok) {
          audio.squish();
          addFloat(pest.plot, '+1', '#2f7d32');
          burst(pest.plot, '#558b2f', 6);
        }
        continue;
      }
      if (pointIn(layout.endDay, click.x, click.y)) { endDayNow(); if (garden.state.gameOver) endGame(); continue; }
      if (pointIn(layout.well, click.x, click.y)) {
        garden.refillWater();
        audio.water();
        showToast('Can refilled at the well.');
        continue;
      }
      let bought = false;
      for (const slot of layout.seeds) {
        const dx = click.x - slot.buy.x;
        const dy = click.y - slot.buy.y;
        if (dx * dx + dy * dy <= slot.buy.r * slot.buy.r + BUY_HIT_SLOP_PX2) {
          const r = garden.buySeed(slot.id);
          if (r.ok) { audio.coin(); ui.selectedSeed = slot.id; }
          else showToast('Not enough coins for that seed.');
          bought = true;
          break;
        }
        if (pointIn(slot, click.x, click.y)) {
          ui.selectedSeed = slot.id;
          audio.click();
          bought = true;
          break;
        }
      }
      if (bought) continue;
      const plot = plotAt(click.x, click.y);
      if (plot !== -1) {
        clickPlot(plot);
        if (garden.state.gameOver) endGame();
      }
    }
  }

  function handleKeys() {
    for (const key of input.takeKeys()) {
      if (key >= '1' && key <= '5') {
        ui.selectedSeed = CROP_ORDER[Number(key) - 1];
        audio.click();
      } else if (key === 'b' || key === 'B') {
        const r = garden.buySeed(ui.selectedSeed);
        if (r.ok) audio.coin();
        else showToast('Not enough coins for that seed.');
      }
    }
    const actions = input.takeActions();
    if (actions.has(ACTION_CONFIRM) && (screen === 'title' || screen === 'over')) startGame();
    else if (actions.has(ACTION_PAUSE) && screen === 'play') {
      screen = 'paused';
      announce('Paused.');
    } else if (actions.has(ACTION_PAUSE) && screen === 'paused') {
      screen = 'play';
      announce('Playing.');
    } else if (actions.has(ACTION_END_DAY) && screen === 'play') {
      endDayNow();
      if (garden.state.gameOver) endGame();
    } else if (actions.has(ACTION_MUTE)) {
      ui.muted = audio.toggleMute();
    } else if (actions.has(ACTION_RESTART) && (screen === 'over' || screen === 'paused')) {
      startGame();
    }
  }

  function step() {
    if (screen !== 'play') return;
    const events = garden.step(STEP);
    handleGardenEvents(events);
    if (garden.state.gameOver) { endGame(); return; }
    ui.dayFrac += STEP / DAY_SECONDS;
    if (ui.dayFrac >= 1) {
      endDayNow();
      if (garden.state.gameOver) endGame();
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    ui.time = now / 1000;
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleKeys();
    handleClicks();
    ui.hoverPlot = plotAt(input.mouse.x, input.mouse.y);
    ui.mouseX = input.mouse.x;
    ui.mouseY = input.mouse.y;
    ui.mouseInside = input.mouse.inside;
    if (screen === 'play' || screen === 'title') {
      while (accumulator >= STEP && (screen === 'play' || screen === 'title')) {
        if (screen === 'play') step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    // Prune spent effects.
    ui.floats = ui.floats.filter((f) => ui.time - f.t0 < 1.1);
    ui.particles = ui.particles.filter((p) => ui.time - p.t0 < p.life);
    renderer.draw(garden.state, screen, ui);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === 'play') {
      screen = 'paused';
      announce('Paused.');
    }
  });

  announce('Sprout and Spade. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
