// Tests for the garden rules (Sprout & Spade). Written FIRST, before garden.js exists.
// Run: node --test tests/garden.test.mjs
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createRandom } from '../game/src/random.js';
import { CROPS } from '../game/src/config.js';
import { createGarden } from '../game/src/garden.js';

function fresh(seed = 7) {
  return createGarden(createRandom(seed));
}

describe('planting', () => {
  it('plants a seed on an empty plot and consumes one seed', () => {
    const g = fresh();
    const before = g.state.seeds.radish;
    const r = g.plant(0, 'radish');
    assert.equal(r.ok, true);
    assert.equal(g.state.seeds.radish, before - 1);
    assert.equal(g.state.plots[0].crop.type, 'radish');
    assert.equal(g.state.plots[0].crop.growth, 0);
  });

  it('refuses to plant on an occupied plot and spends nothing', () => {
    const g = fresh();
    g.plant(0, 'radish');
    const seeds = g.state.seeds.radish;
    const r = g.plant(0, 'lettuce');
    assert.equal(r.ok, false);
    assert.equal(g.state.seeds.radish, seeds);
    assert.equal(g.state.plots[0].crop.type, 'radish');
  });

  it('refuses to plant when out of that seed', () => {
    const g = fresh();
    g.state.seeds.carrot = 0;
    const r = g.plant(3, 'carrot');
    assert.equal(r.ok, false);
    assert.equal(g.state.plots[3].crop, null);
  });
});

describe('buying seeds', () => {
  it('buys a seed for its price in coins', () => {
    const g = fresh();
    const coins = g.state.coins;
    const r = g.buySeed('tomato');
    assert.equal(r.ok, true);
    assert.equal(g.state.coins, coins - CROPS.tomato.price);
    assert.equal(g.state.seeds.tomato, 4);
  });

  it('refuses to buy when coins are short', () => {
    const g = fresh();
    g.state.coins = 1;
    const r = g.buySeed('pumpkin');
    assert.equal(r.ok, false);
    assert.equal(g.state.coins, 1);
    assert.equal(g.state.seeds.pumpkin, 2);
  });
});

describe('watering and growth', () => {
  it('watering soaks the plot to moisture 2 and spends one water', () => {
    const g = fresh();
    g.plant(0, 'radish');
    const r = g.water(0);
    assert.equal(r.ok, true);
    assert.equal(g.state.plots[0].moisture, 2);
    assert.equal(g.state.water, 7);
  });

  it('refuses to water with an empty can', () => {
    const g = fresh();
    g.plant(0, 'radish');
    g.state.water = 0;
    assert.equal(g.water(0).ok, false);
    assert.equal(g.state.plots[0].moisture, 0);
  });

  it('a watered crop grows overnight and moisture carries to the next day', () => {
    const g = fresh();
    g.plant(0, 'radish');
    g.water(0);
    g.endDay('cloud');
    assert.equal(g.state.plots[0].crop.growth, 1);
    assert.equal(g.state.plots[0].moisture, 1);
    g.endDay('cloud');
    assert.equal(g.state.plots[0].crop.growth, 2);
    assert.equal(g.state.plots[0].moisture, 0);
  });

  it('a dry crop does not grow overnight', () => {
    const g = fresh();
    g.plant(0, 'lettuce');
    g.endDay('cloud');
    assert.equal(g.state.plots[0].crop.growth, 0);
  });

  it('rain waters every plot for free', () => {
    const g = fresh();
    g.plant(0, 'radish');
    g.plant(1, 'lettuce');
    g.endDay('rain');
    assert.equal(g.state.plots[0].moisture, 2);
    assert.equal(g.state.plots[1].moisture, 2);
    assert.equal(g.state.plots[0].crop.growth, 1);
  });
});

describe('harvest, seasons and combos', () => {
  it('harvests a ripe crop for coins and leaves compost', () => {
    const g = fresh();
    g.plant(0, 'radish');
    g.water(0);
    g.endDay('cloud');
    const coins = g.state.coins;
    const r = g.harvest(0);
    assert.equal(r.ok, true);
    // Day 1-2 is Spring, radish's favourite season, so it pays double.
    assert.equal(r.coins, CROPS.radish.sell * 2);
    assert.equal(g.state.coins, coins + CROPS.radish.sell * 2);
    assert.equal(g.state.plots[0].crop, null);
    assert.equal(g.state.plots[0].compost, true);
    assert.equal(g.state.harvest.radish, 1);
  });

  it('refuses to harvest an unripe crop', () => {
    const g = fresh();
    g.plant(0, 'tomato');
    assert.equal(g.harvest(0).ok, false);
    assert.equal(g.state.plots[0].crop.type, 'tomato');
  });

  it('a season favourite pays double', () => {
    const g = fresh();
    // Day 11 is Summer, tomato's favourite season.
    g.state.day = 11;
    g.plant(0, 'tomato');
    for (let n = 0; n < 3; n += 1) { g.water(0); g.endDay('cloud'); }
    const r = g.harvest(0);
    assert.equal(r.coins, CROPS.tomato.sell * 2);
  });

  it('a dormant-season crop grows at half speed', () => {
    const g = fresh();
    // Day 1 is Spring, pumpkin's dormant season.
    g.plant(0, 'pumpkin');
    g.water(0);
    g.endDay('cloud');
    assert.equal(g.state.plots[0].crop.growth, 0.5);
  });

  it('three same-crop harvests in one day pay double from the third', () => {
    const g = fresh();
    // Day 21 is Autumn: radish is not a favourite there, so plain prices apply.
    g.state.day = 21;
    for (const plot of [0, 1, 2]) {
      g.plant(plot, 'radish');
      g.water(plot);
    }
    g.endDay('cloud');
    const a = g.harvest(0).coins;
    const b = g.harvest(1).coins;
    const c = g.harvest(2).coins;
    assert.equal(a, CROPS.radish.sell);
    assert.equal(b, CROPS.radish.sell);
    assert.equal(c, CROPS.radish.sell * 2);
  });
});

describe('wilting', () => {
  it('two dry days wilt a crop and the third dry day kills it and costs a heart', () => {
    const g = fresh();
    g.plant(0, 'lettuce');
    g.endDay('cloud');
    assert.equal(g.state.plots[0].crop.wilt, 1);
    g.endDay('cloud');
    assert.equal(g.state.plots[0].crop.wilt, 2);
    const hearts = g.state.hearts;
    const events = g.endDay('cloud');
    assert.equal(g.state.plots[0].crop, null);
    assert.equal(g.state.hearts, hearts - 1);
    assert.ok(events.some((e) => e.type === 'withered'));
  });
});

describe('pests', () => {
  it('a pest that reaches a crop eats it, costs a heart and says why', () => {
    const g = fresh();
    // A snail eats ripe crops: ripen a radish first (spec diet).
    g.plant(5, 'radish');
    g.water(5);
    g.endDay('cloud');
    g.state.pests.length = 0; // drop the random night pest; the test pest is next
    const pest = g.spawnPest(5, 'snail');
    assert.ok(pest);
    const hearts = g.state.hearts;
    const events = g.step(30);
    assert.equal(g.state.plots[5].crop, null);
    assert.equal(g.state.hearts, hearts - 1);
    assert.ok(events.some((e) => e.type === 'pest-ate' && e.message.includes('Snail')));
  });

  it('squishing a pest pays one coin and removes it', () => {
    const g = fresh();
    const pest = g.spawnPest(5, 'aphid');
    const coins = g.state.coins;
    assert.equal(g.squishPest(pest.id).ok, true);
    assert.equal(g.state.coins, coins + 1);
    assert.equal(g.state.pests.length, 0);
  });

  it('a pest that reaches an empty plot just wanders off', () => {
    const g = fresh();
    g.spawnPest(5, 'snail');
    const hearts = g.state.hearts;
    g.step(30);
    assert.equal(g.state.hearts, hearts);
    assert.equal(g.state.pests.length, 0);
  });
});

describe('day rollover and game over', () => {
  it('ending the day advances the day and refills some water', () => {
    const g = fresh();
    g.state.water = 2;
    g.endDay('cloud');
    assert.equal(g.state.day, 2);
    assert.equal(g.state.water, 6);
  });

  it('day 11 is Summer and day 21 is Autumn', () => {
    const g = fresh();
    g.state.day = 10;
    g.endDay('cloud');
    assert.equal(g.state.season, 'summer');
    g.state.day = 20;
    g.endDay('cloud');
    assert.equal(g.state.season, 'autumn');
  });

  it('losing the last heart ends the game', () => {
    const g = fresh();
    g.state.hearts = 1;
    g.plant(0, 'lettuce');
    g.endDay('cloud');
    g.endDay('cloud');
    const events = g.endDay('cloud');
    assert.equal(g.state.gameOver, true);
    assert.ok(events.some((e) => e.type === 'game-over'));
  });
});

describe('pest diets (spec: snail eats ripe crops, aphid eats sprouts)', () => {
  it('a snail ignores a sprout and wanders off', () => {
    const g = fresh();
    g.plant(5, 'tomato'); // growth 0, stage 0 sprout
    g.spawnPest(5, 'snail');
    const hearts = g.state.hearts;
    const events = g.step(30);
    assert.equal(g.state.plots[5].crop?.type, 'tomato');
    assert.equal(g.state.hearts, hearts);
    assert.equal(events.filter((e) => e.type === 'pest-ate').length, 0);
  });

  it('a snail eats a ripe crop', () => {
    const g = fresh();
    g.plant(5, 'radish');
    g.water(5);
    g.endDay('cloud'); // ripe
    g.state.pests.length = 0; // drop the random night pest; the test pest is next
    g.spawnPest(5, 'snail');
    const hearts = g.state.hearts;
    const events = g.step(30);
    assert.equal(g.state.plots[5].crop, null);
    assert.equal(g.state.hearts, hearts - 1);
    assert.ok(events.some((e) => e.type === 'pest-ate'));
  });

  it('an aphid eats a sprout', () => {
    const g = fresh();
    g.plant(5, 'tomato'); // growth 0, stage 0 sprout
    g.spawnPest(5, 'aphid');
    const hearts = g.state.hearts;
    const events = g.step(30);
    assert.equal(g.state.plots[5].crop, null);
    assert.equal(g.state.hearts, hearts - 1);
    assert.ok(events.some((e) => e.type === 'pest-ate' && e.message.includes('Aphid')));
  });

  it('an aphid ignores a ripe crop and wanders off', () => {
    const g = fresh();
    g.plant(5, 'radish');
    g.water(5);
    g.endDay('cloud'); // ripe
    g.state.pests.length = 0; // drop the random night pest; the test pest is next
    g.spawnPest(5, 'aphid');
    const hearts = g.state.hearts;
    g.step(30);
    assert.equal(g.state.plots[5].crop?.type, 'radish');
    assert.equal(g.state.hearts, hearts);
  });

  it('pest speed rises with the day number', () => {
    const g = fresh();
    const slow = g.spawnPest(0, 'snail').speed;
    g.state.day = 11;
    const fast = g.spawnPest(1, 'snail').speed;
    assert.ok(fast > slow);
    assert.ok(Math.abs(fast - slow * 1.3) < 0.001); // 1 + 0.03 * (11 - 1)
  });
});

describe('combo counting and stacking (spec: cumulative per day; favourite x combo stack)', () => {
  it('three same-crop harvests in one day pay double even with another crop in between', () => {
    const g = fresh();
    // Spring: radish and lettuce are both favourites (2x).
    for (const plot of [0, 1, 2]) { g.plant(plot, 'radish'); g.water(plot); }
    g.plant(3, 'lettuce');
    g.water(3);
    g.endDay('cloud'); // day 2: radishes ripe, lettuce growth 1
    g.endDay('cloud'); // day 3: lettuce ripe too
    const a = g.harvest(0).coins; // radish 1st: 6 x 2 favourite
    const b = g.harvest(1).coins; // radish 2nd: 6 x 2 favourite
    const c = g.harvest(3).coins; // lettuce 1st: 14 x 2 favourite
    const d = g.harvest(2); // radish 3rd: 6 x 2 favourite x 2 combo
    assert.equal(a, CROPS.radish.sell * 2);
    assert.equal(b, CROPS.radish.sell * 2);
    assert.equal(c, CROPS.lettuce.sell * 2);
    assert.equal(d.coins, CROPS.radish.sell * 4);
    assert.ok(d.events.some((e) => e.type === 'combo'));
  });
});

describe('compost, heat, water, reset, endless autumn, more favourites', () => {
  it('compost from a harvest boosts the next crop on that plot by +1 growth', () => {
    const g = fresh();
    g.plant(0, 'radish');
    g.water(0);
    g.endDay('cloud');
    g.harvest(0);
    assert.equal(g.state.plots[0].compost, true);
    g.plant(0, 'lettuce');
    g.water(0);
    g.endDay('cloud');
    assert.equal(g.state.plots[0].crop.growth, 2); // 1 normal + 1 compost boost
    assert.equal(g.state.plots[0].compostBoost, false);
  });

  it('heat dries soil twice as fast as a sunny day', () => {
    const g = fresh();
    g.plant(0, 'radish');
    g.water(0);
    g.endDay('heat');
    assert.equal(g.state.plots[0].moisture, 0);
    const h = fresh();
    h.plant(0, 'radish');
    h.water(0);
    h.endDay('sun');
    assert.equal(h.state.plots[0].moisture, 1);
  });

  it('night pests grow in number with the day: 1, then 2, then 3', () => {
    const g = fresh();
    g.endDay('cloud'); // day 2: 1 pest that night
    assert.equal(g.state.pests.length, 1);
    for (let n = 0; n < 3; n += 1) g.endDay('cloud'); // day 5
    g.state.pests.length = 0;
    g.endDay('cloud'); // day 6: 2 pests that night
    assert.equal(g.state.pests.length, 2);
    for (let n = 0; n < 4; n += 1) g.endDay('cloud'); // day 10
    g.state.pests.length = 0;
    g.endDay('cloud'); // day 11: 3 pests that night
    assert.equal(g.state.pests.length, 3);
  });

  it('refillWater fills the can to the max', () => {
    const g = fresh();
    g.state.water = 1;
    g.refillWater();
    assert.equal(g.state.water, 8);
  });

  it('reset restores a fresh garden, including pest ids', () => {
    const g = fresh();
    g.plant(0, 'radish');
    g.state.coins = 99;
    g.state.day = 9;
    g.spawnPest(0, 'snail');
    g.reset();
    assert.equal(g.state.day, 1);
    assert.equal(g.state.coins, 20);
    assert.equal(g.state.hearts, 3);
    assert.equal(g.state.plots[0].crop, null);
    assert.equal(g.state.pests.length, 0);
    assert.equal(g.spawnPest(0, 'aphid').id, 1);
    assert.equal(g.state.seeds.radish, 6);
  });

  it('autumn runs on past day 30', () => {
    const g = fresh();
    for (let n = 0; n < 30; n += 1) g.endDay('sun');
    assert.equal(g.state.day, 31);
    assert.equal(g.state.season, 'autumn');
  });

  it('a summer favourite tomato pays double in summer', () => {
    const g = fresh();
    for (let n = 0; n < 10; n += 1) g.endDay('sun'); // day 11, summer
    assert.equal(g.state.season, 'summer');
    g.plant(0, 'tomato');
    for (let n = 0; n < 3; n += 1) { g.water(0); g.endDay('cloud'); }
    assert.equal(g.harvest(0).coins, CROPS.tomato.sell * 2);
  });

  it('an autumn favourite pumpkin pays double in autumn', () => {
    const g = fresh();
    for (let n = 0; n < 20; n += 1) g.endDay('sun'); // day 21, autumn
    assert.equal(g.state.season, 'autumn');
    g.plant(0, 'pumpkin');
    for (let n = 0; n < 4; n += 1) { g.water(0); g.endDay('cloud'); }
    assert.equal(g.harvest(0).coins, CROPS.pumpkin.sell * 2);
  });
});
