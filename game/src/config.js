// Sunpatch Garden: every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Garden beds: 4 columns by 3 rows of plots. */
export const BEDS = {
  cols: 4,
  rows: 3,
  x: 40,
  y: 132,
  plotW: 192,
  plotH: 152,
  gapX: 14,
  gapY: 14,
};

/** Right-hand panel: seed shop, harvest basket, tool box, end-day button. */
export const PANEL = { x: 872, y: 132, w: 368, h: 480 };

/** Season calendar strip across the top, under the HUD bar. */
export const CALENDAR = { x: 872, y: 60, w: 368, h: 62 };

export const SEASONS = [
  { name: 'Spring', star: 'bean', sky: '#bfe3a8', leaf: '#5da24a' },
  { name: 'Summer', star: 'melon', sky: '#ffe9a8', leaf: '#3f9142' },
  { name: 'Autumn', star: 'pumpkin', sky: '#f7c98b', leaf: '#c97b2e' },
  { name: 'Winter', star: 'bean', sky: '#cfe4f2', leaf: '#4a7d9e' },
];
export const DAYS_PER_SEASON = 7;
export const TOTAL_DAYS = SEASONS.length * DAYS_PER_SEASON;

/** Crops: days to ripen when watered, seed cost, sale price, colours. */
export const CROPS = {
  bean: {
    name: 'Sproutbean', key: '1', cost: 5, sell: 12, daysToRipe: 2,
    leaf: '#4da34a', fruit: '#8fce62', ripe: '#c9e265',
    blurb: 'Quick and hardy',
  },
  melon: {
    name: 'Sunmelon', key: '2', cost: 10, sell: 28, daysToRipe: 3,
    leaf: '#2f8f4e', fruit: '#7ed07a', ripe: '#ffd94d',
    blurb: 'Sweet summer fruit',
  },
  pumpkin: {
    name: 'Moonpumpkin', key: '3', cost: 18, sell: 55, daysToRipe: 4,
    leaf: '#3e7d3a', fruit: '#e8862e', ripe: '#ff9a1f',
    blurb: 'Slow, worth the wait',
  },
};
export const CROP_ORDER = ['bean', 'melon', 'pumpkin'];

/** A crop only grows on a day its plot holds at least this much moisture. */
export const GROWTH_MOISTURE_MIN = 25;
/** Moisture a plot loses overnight. */
export const OVERNIGHT_DRY = 45;
/** Moisture the watering can adds per second of holding it over a plot. */
export const WATER_RATE = 55;
/** Chance a plot sprouts a weed overnight (weeds block growth until pulled). */
export const WEED_CHANCE = 0.12;
/** Chance a day is a rainy day (every plot soaked to full moisture). */
export const RAIN_CHANCE = 0.18;

export const START = { coins: 40, seeds: { bean: 4, melon: 2, pumpkin: 1 } };

/** Star-crop harvests pay double in their season. */
export const STAR_MULTIPLIER = 2;
/** Points per coin earned, plus a bonus per harvest. */
export const SCORE_PER_COIN = 1;
export const SCORE_PER_HARVEST = 10;

export const PALETTE = {
  hud: '#2c4630',
  hudEdge: '#1d2f21',
  panel: '#fdf6e3',
  panelEdge: '#d9c9a3',
  panelInk: '#3d2f1d',
  grass: '#7fb069',
  grassDark: '#6b9e57',
  soilDry: '#8a6b4a',
  soilWet: '#5e4630',
  soilEdge: '#4a3524',
  bedEdge: '#a0825c',
  text: '#f7f3e8',
  muted: '#cfe0c0',
  gold: '#ffd94d',
  water: '#4db2e8',
  weed: '#3f7a3a',
  button: '#e8862e',
  buttonEdge: '#b45f16',
  ripeGlow: '#fff3a0',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'sunpatch-garden.best';
