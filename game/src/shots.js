// Sprout & Spade — deterministic screenshot scenes behind ?shot=cover|plant|harvest|over.
// Each scene plays the real rules forward from a fresh garden with a scripted gardener
// (plant, water, buy, harvest, end days), so every frame is what a real game looks like
// and the same seed always gives the same frame. `mousePlot` puts the watering can over
// a plot; `floats` and `particles` name plots and main.js turns them into screen spots.
function waterAll(garden, plots) {
  for (const plot of plots) {
    if (garden.state.water <= 0) garden.refillWater();
    garden.water(plot);
  }
}

function plantRow(garden, pairs) {
  for (const [plot, crop] of pairs) garden.plant(plot, crop);
}

/** Stage `name` on `garden` and return the screen, best score and shot effects. */
export function stageShot(name, garden) {
  garden.reset();
  const state = garden.state;
  if (name === 'plant') {
    plantRow(garden, [[0, 'radish'], [1, 'lettuce'], [2, 'tomato']]);
    garden.water(0);
    return {
      screen: 'play', best: 0, selectedSeed: 'tomato', mousePlot: 0,
      floats: [],
      toast: null,
      particles: [{ plot: 0, dx: 0, dy: -28, vx: -6, vy: 26, t0: 0, life: 0.7, color: '#64b5f6', size: 4 }],
    };
  }
  if (name === 'harvest') {
    // Day 1: three tomatoes and two lettuces in the ground.
    plantRow(garden, [[0, 'tomato'], [1, 'tomato'], [2, 'tomato'], [6, 'lettuce'], [7, 'lettuce']]);
    waterAll(garden, [0, 1, 2, 6, 7]);
    garden.endDay('cloud');
    garden.endDay('cloud');
    // Day 3: lettuces are ripe; harvest them, plant a pumpkin and a carrot.
    garden.harvest(6);
    garden.harvest(7);
    plantRow(garden, [[6, 'pumpkin'], [7, 'carrot']]);
    waterAll(garden, [0, 1, 2, 6, 7]);
    garden.endDay('sun');
    // Day 4: tomatoes are ripe; harvest two, replant three for the combo.
    garden.harvest(0);
    garden.harvest(1);
    garden.buySeed('tomato');
    garden.buySeed('tomato');
    garden.buySeed('tomato');
    plantRow(garden, [[0, 'tomato'], [1, 'tomato'], [2, 'tomato']]);
    waterAll(garden, [0, 1, 2, 6, 7]);
    garden.endDay('cloud');
    garden.endDay('cloud');
    // Day 6: fresh radishes and lettuces go in, so ripe crops are still on show
    // after the combo harvest.
    plantRow(garden, [[3, 'radish'], [4, 'radish'], [5, 'radish'], [8, 'lettuce'], [9, 'lettuce']]);
    waterAll(garden, [3, 4, 5, 8, 9]);
    garden.endDay('cloud');
    // Day 7: three ripe tomatoes. Harvest all three — the third pays double.
    // (The toast carries the amount; no staged float — it used to hide behind it.)
    garden.harvest(0);
    garden.harvest(1);
    garden.harvest(2);
    return {
      screen: 'play', best: 180, selectedSeed: 'tomato', mousePlot: 3,
      floats: [],
      toast: { text: 'COMBO x2! Three Sunrubies in one day.' },
      particles: [],
    };
  }
  if (name === 'over') {
    state.coins = 87;
    state.hearts = 1;
    garden.plant(0, 'lettuce');
    garden.endDay('cloud');
    garden.endDay('cloud');
    garden.endDay('cloud'); // the lettuce withers on the third dry day: last heart
    return {
      screen: 'over', best: 210, selectedSeed: 'radish', mousePlot: -1,
      floats: [], toast: null, particles: [],
      lastLoss: 'Your Moonleaf withered from thirst! -1 heart.',
    };
  }
  // Cover: a lush day-5 garden, every stage on show.
  plantRow(garden, [[0, 'radish'], [1, 'radish'], [2, 'lettuce'], [3, 'lettuce'], [4, 'tomato'], [5, 'tomato'], [6, 'pumpkin'], [7, 'carrot'], [8, 'lettuce'], [9, 'tomato']]);
  waterAll(garden, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  garden.endDay('sun');
  garden.harvest(0);
  garden.harvest(1);
  plantRow(garden, [[0, 'radish'], [1, 'radish'], [11, 'pumpkin']]);
  waterAll(garden, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 11].filter((p) => garden.state.plots[p].crop));
  garden.endDay('cloud');
  garden.harvest(2);
  garden.harvest(3);
  garden.buySeed('tomato');
  garden.buySeed('tomato');
  plantRow(garden, [[2, 'tomato'], [3, 'tomato']]);
  waterAll(garden, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 11].filter((p) => garden.state.plots[p].crop));
  garden.endDay('rain');
  garden.harvest(4);
  garden.harvest(5);
  waterAll(garden, [0, 1, 2, 3, 6, 7, 8, 9, 11].filter((p) => garden.state.plots[p].crop));
  garden.endDay('sun');
  // Day 5: fresh radishes in, two pests mid-lawn, watering can in hand.
  plantRow(garden, [[12, 'radish'], [13, 'radish']]);
  const snail = garden.spawnPest(8, 'snail');
  const aphid = garden.spawnPest(3, 'aphid');
  if (snail) snail.progress = 0.55;
  if (aphid) aphid.progress = 0.7;
  return {
    screen: 'play', best: 210, selectedSeed: 'tomato', mousePlot: 8,
    floats: [],
    toast: null,
    particles: [],
  };
}
