// Sprout & Spade — every number the rules use, in one place.
export const COLS = 6;
export const ROWS = 4;
export const PLOT_COUNT = COLS * ROWS;

export const START_COINS = 20;
export const START_HEARTS = 3;
export const WATER_MAX = 8;
export const WATER_REFILL = 4;
export const DAY_SECONDS = 90;
export const STEP_SECONDS = 1 / 60;
export const SEASON_DAYS = 10;

// One crop, one job: days to ripen, seed price, sell price, favourite season (pays
// double), dormant season (grows at half speed), and its colours for the renderer.
export const CROPS = {
  radish: { id: 'radish', name: 'Crimson Quick', kind: 'Radish', days: 1, price: 2, sell: 6, favourite: 'spring', dormant: 'summer', color: '#e5484d', leaf: '#3f9d4e' },
  lettuce: { id: 'lettuce', name: 'Moonleaf', kind: 'Lettuce', days: 2, price: 4, sell: 14, favourite: 'spring', dormant: 'autumn', color: '#7bc96f', leaf: '#2f7d32' },
  tomato: { id: 'tomato', name: 'Sunruby', kind: 'Tomato', days: 3, price: 6, sell: 24, favourite: 'summer', dormant: 'autumn', color: '#ff5a3c', leaf: '#2e7d32' },
  pumpkin: { id: 'pumpkin', name: 'Ember Gourd', kind: 'Pumpkin', days: 4, price: 8, sell: 40, favourite: 'autumn', dormant: 'spring', color: '#ff8c1a', leaf: '#1b5e20' },
  carrot: { id: 'carrot', name: 'Aurora Carrot', kind: 'Golden Carrot', days: 3, price: 15, sell: 60, favourite: 'summer', dormant: 'spring', color: '#ffb300', leaf: '#43a047' },
};

export const CROP_ORDER = ['radish', 'lettuce', 'tomato', 'pumpkin', 'carrot'];
export const START_SEEDS = { radish: 6, lettuce: 4, tomato: 3, pumpkin: 2, carrot: 1 };

export const SEASONS = ['spring', 'summer', 'autumn'];
export const SEASON_NAMES = { spring: 'Spring', summer: 'Summer', autumn: 'Autumn' };
export const SEASON_COLORS = { spring: '#7bc96f', summer: '#ffb300', autumn: '#ff8c1a' };

export const WEATHERS = ['sun', 'rain', 'cloud', 'heat'];
export const WEATHER_NAMES = { sun: 'Sunny', rain: 'Rain', cloud: 'Cloudy', heat: 'Heatwave' };

export const PESTS = {
  snail: { name: 'Snail', speed: 0.09, coins: 1 },
  aphid: { name: 'Aphid', speed: 0.22, coins: 1 },
};

/** Which season a day number falls in: 10 days each, Autumn runs on past day 30. */
export function seasonFor(day) {
  if (day <= SEASON_DAYS) return 'spring';
  if (day <= SEASON_DAYS * 2) return 'summer';
  return 'autumn';
}

/**
 * Visual growth stage of a crop: 0 seed, 1 sprout, 2 growing, 3 ripe.
 * `growth` may be fractional (dormant-season crops grow at half speed).
 */
export function stageFor(growth, days) {
  if (growth <= 0) return 0;
  if (growth >= days) return 3;
  if (growth / days < 0.5) return 1;
  return 2;
}
