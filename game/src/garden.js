// Sprout & Spade — the rules and the state, with no drawing and no browser in it.
// A garden is 24 plots. Crops grow overnight from stored moisture; pests crawl in
// real time; hearts are lost to pests and wilting. Every action returns its events,
// so the caller can show them without the rules knowing about screens or sound.
import {
  COLS, ROWS, PLOT_COUNT, START_COINS, START_HEARTS, WATER_MAX, WATER_REFILL,
  CROPS, CROP_ORDER, START_SEEDS, PESTS, seasonFor, stageFor,
} from './config.js';

function emptyPlot() {
  return { crop: null, moisture: 0, compost: false, compostBoost: false };
}

function emptySeeds() {
  const seeds = {};
  for (const id of CROP_ORDER) seeds[id] = START_SEEDS[id];
  return seeds;
}

function emptyHarvest() {
  const harvest = {};
  for (const id of CROP_ORDER) harvest[id] = 0;
  return harvest;
}

export function createGarden(random) {
  const state = {
    plots: [],
    coins: START_COINS,
    hearts: START_HEARTS,
    day: 1,
    season: 'spring',
    weather: 'sun',
    water: WATER_MAX,
    seeds: emptySeeds(),
    harvest: emptyHarvest(),
    pests: [],
    combo: { counts: {} },
    gameOver: false,
  };
  for (let index = 0; index < PLOT_COUNT; index += 1) state.plots.push(emptyPlot());
  let nextPestId = 1;

  function loseHeart(events, type, message) {
    state.hearts -= 1;
    events.push({ type, message });
    if (state.hearts <= 0) {
      state.hearts = 0;
      state.gameOver = true;
      events.push({ type: 'game-over', message: `Game over — final score ${state.coins} coins.` });
    }
  }

  function growthRate(crop) {
    return state.season === CROPS[crop.type].dormant ? 0.5 : 1;
  }

  function payoutFor(crop) {
    const def = CROPS[crop.type];
    let pay = def.sell;
    if (state.season === def.favourite) pay *= 2;
    // Combo stacks with the favourite bonus: a 3rd same-crop harvest of a
    // favourite-season crop pays 4x. That is the reward for the risky play.
    if ((state.combo.counts[crop.type] ?? 0) >= 3) pay *= 2;
    return pay;
  }

  function plant(plotIndex, cropId) {
    if (state.gameOver) return { ok: false, reason: 'game over' };
    const plot = state.plots[plotIndex];
    if (!plot) return { ok: false, reason: 'no such plot' };
    if (plot.crop) return { ok: false, reason: 'plot is taken' };
    if (!CROPS[cropId] || state.seeds[cropId] <= 0) return { ok: false, reason: 'no seed' };
    state.seeds[cropId] -= 1;
    plot.crop = { type: cropId, growth: 0, wilt: 0 };
    if (plot.compost) {
      plot.compostBoost = true;
      plot.compost = false;
    }
    return { ok: true, events: [{ type: 'planted', message: `Planted ${CROPS[cropId].name}.` }] };
  }

  function water(plotIndex) {
    if (state.gameOver) return { ok: false, reason: 'game over' };
    const plot = state.plots[plotIndex];
    if (!plot) return { ok: false, reason: 'no such plot' };
    if (!plot.crop) return { ok: false, reason: 'nothing to water' };
    if (plot.moisture >= 2) return { ok: false, reason: 'already soaked' };
    if (state.water <= 0) return { ok: false, reason: 'can is empty' };
    state.water -= 1;
    plot.moisture = 2;
    return { ok: true, events: [{ type: 'watered', message: 'Watered.' }] };
  }

  function harvest(plotIndex) {
    if (state.gameOver) return { ok: false, coins: 0, reason: 'game over' };
    const plot = state.plots[plotIndex];
    const crop = plot?.crop;
    if (!crop) return { ok: false, coins: 0, reason: 'nothing here' };
    const def = CROPS[crop.type];
    if (crop.growth < def.days) return { ok: false, coins: 0, reason: 'not ripe yet' };
    // Combo counts per crop for the day (spec: cumulative, not consecutive —
    // a different crop in between does not break the count).
    state.combo.counts[crop.type] = (state.combo.counts[crop.type] ?? 0) + 1;
    const coins = payoutFor(crop);
    state.coins += coins;
    state.harvest[crop.type] += 1;
    plot.crop = null;
    plot.compost = true;
    plot.compostBoost = false;
    const events = [{ type: 'harvested', message: `Harvested ${def.name} for ${coins} coins.` }];
    if (state.combo.counts[crop.type] >= 3) events.push({ type: 'combo', message: `COMBO x2! ${state.combo.counts[crop.type]} ${def.name} today.` });
    return { ok: true, coins, events };
  }

  function buySeed(cropId) {
    if (state.gameOver) return { ok: false, reason: 'game over' };
    const def = CROPS[cropId];
    if (!def) return { ok: false, reason: 'no such seed' };
    if (state.coins < def.price) return { ok: false, reason: 'not enough coins' };
    state.coins -= def.price;
    state.seeds[cropId] += 1;
    return { ok: true, events: [{ type: 'bought', message: `Bought a ${def.name} seed.` }] };
  }

  function refillWater() {
    state.water = WATER_MAX;
    return { ok: true, events: [{ type: 'refilled', message: 'Can refilled at the well.' }] };
  }

  function spawnPest(plotIndex, kind) {
    if (state.gameOver) return null;
    const safeKind = PESTS[kind] ? kind : 'snail';
    const def = PESTS[safeKind];
    // Pests get faster as the days go on (spec: count and speed rise with the day).
    const speedScale = Math.min(2, 1 + 0.03 * (state.day - 1));
    const pest = { id: nextPestId, kind: safeKind, plot: plotIndex, progress: 0, speed: def.speed * speedScale };
    nextPestId += 1;
    state.pests.push(pest);
    return pest;
  }

  function squishPest(pestId) {
    const index = state.pests.findIndex((p) => p.id === pestId);
    if (index === -1) return { ok: false, reason: 'no such pest' };
    const pest = state.pests[index];
    state.pests.splice(index, 1);
    state.coins += PESTS[pest.kind].coins;
    return { ok: true, events: [{ type: 'squished', message: `Squished a ${PESTS[pest.kind].name}! +1 coin.` }] };
  }

  /**
   * Real-time step: pests crawl toward their plot. A pest that arrives eats the
   * crop there (costing a heart, with the reason) or wanders off an empty plot.
   */
  function step(dt) {
    const events = [];
    if (state.gameOver) return events;
    for (let index = state.pests.length - 1; index >= 0; index -= 1) {
      const pest = state.pests[index];
      pest.progress += pest.speed * dt;
      if (pest.progress < 1) continue;
      state.pests.splice(index, 1);
      const plot = state.plots[pest.plot];
      const crop = plot?.crop;
      if (!crop) continue;
      const def = CROPS[crop.type];
      // Diets (spec): snails eat ripe crops, aphids eat sprouts. A pest that
      // arrives at a crop it does not eat just wanders off, like an empty plot.
      const stage = stageFor(crop.growth, def.days);
      const eats = pest.kind === 'snail' ? stage === 3 : stage <= 1;
      if (!eats) continue;
      plot.crop = null;
      loseHeart(events, 'pest-ate', `${PESTS[pest.kind].name} ate your ${def.name}! -1 heart.`);
      if (state.gameOver) break;
    }
    return events;
  }

  function rollWeather() {
    const roll = random();
    if (roll < 0.2) return 'rain';
    if (roll < 0.45) return 'cloud';
    if (roll < 0.6) return 'heat';
    return 'sun';
  }

  function spawnNightPests() {
    const count = state.day >= 11 ? 3 : state.day >= 6 ? 2 : state.day >= 2 ? 1 : 0;
    for (let n = 0; n < count; n += 1) {
      const cropped = [];
      const empty = [];
      state.plots.forEach((plot, index) => { (plot.crop ? cropped : empty).push(index); });
      const pool = cropped.length > 0 ? cropped : empty;
      const plot = pool[Math.floor(random() * pool.length)];
      spawnPest(plot, random() < 0.6 ? 'snail' : 'aphid');
    }
  }

  /**
   * Overnight resolution: the day advances, weather rolls, watered crops grow
   * (dormant-season crops at half speed), soil dries, dry crops wilt and die on
   * the third dry day, the combo resets and the can refills a little.
   */
  function endDay(forcedWeather) {
    const events = [];
    if (state.gameOver) return events;
    state.day += 1;
    state.season = seasonFor(state.day);
    state.weather = forcedWeather ?? rollWeather();
    const drying = state.weather === 'heat' ? 2 : 1;
    for (const plot of state.plots) {
      if (state.weather === 'rain') plot.moisture = 2;
      const crop = plot.crop;
      if (!crop) continue;
      if (plot.moisture > 0) {
        crop.growth += growthRate(crop);
        if (plot.compostBoost) {
          crop.growth += 1;
          plot.compostBoost = false;
        }
        crop.wilt = 0;
        if (state.weather !== 'rain') plot.moisture = Math.max(0, plot.moisture - drying);
      } else {
        crop.wilt += 1;
        if (crop.wilt >= 3) {
          const def = CROPS[crop.type];
          plot.crop = null;
          loseHeart(events, 'withered', `Your ${def.name} withered from thirst! -1 heart.`);
          if (state.gameOver) break;
        }
      }
    }
    state.combo = { counts: {} };
    state.water = Math.min(WATER_MAX, state.water + WATER_REFILL);
    if (!state.gameOver) spawnNightPests();
    return events;
  }

  function reset() {
    state.plots = [];
    for (let index = 0; index < PLOT_COUNT; index += 1) state.plots.push(emptyPlot());
    state.coins = START_COINS;
    state.hearts = START_HEARTS;
    state.day = 1;
    state.season = 'spring';
    state.weather = 'sun';
    state.water = WATER_MAX;
    state.seeds = emptySeeds();
    state.harvest = emptyHarvest();
    state.pests = [];
    state.combo = { counts: {} };
    state.gameOver = false;
    nextPestId = 1;
  }

  return { state, plant, water, harvest, buySeed, refillWater, spawnPest, squishPest, step, endDay, reset, COLS, ROWS };
}
