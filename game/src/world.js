// Sunpatch Garden's rules and state: twelve beds, three crops, four seasons
// of seven days. Plant a seed, keep its soil wet, harvest when ripe; each
// season's star crop pays double. Rain soaks every bed, weeds block growth
// until pulled. The season ends after 28 days with a final score.

import {
  BEDS, CROPS, CROP_ORDER, DAYS_PER_SEASON, GROWTH_MOISTURE_MIN,
  OVERNIGHT_DRY, RAIN_CHANCE, SCORE_PER_COIN, SCORE_PER_HARVEST,
  SEASONS, START, STAR_MULTIPLIER, TOTAL_DAYS, WATER_RATE, WEED_CHANCE,
} from './config.js';

export const EVENT_PLANT = 1;
export const EVENT_HARVEST = 2;
export const EVENT_WEED = 4;
export const EVENT_DAY_END = 8;
export const EVENT_SEASON = 16;
export const EVENT_OVER = 32;
export const EVENT_RAIN = 64;
export const EVENT_BUY = 128;
export const EVENT_NO_SEED = 256;
export const EVENT_NO_COINS = 512;
export const EVENT_STAR = 1024;

export function createWorld(random) {
  const state = freshState();

  function freshState() {
    return {
      day: 1,
      coins: START.coins,
      score: 0,
      earned: 0,
      harvests: 0,
      seeds: { ...START.seeds },
      harvest: { bean: 0, melon: 0, pumpkin: 0 },
      selectedSeed: 'bean',
      cursorPlot: 0,
      rainToday: false,
      seasonChanged: false,
      gameOver: false,
      dayBanner: 0,
      plots: Array.from({ length: BEDS.cols * BEDS.rows }, () => ({
        crop: null,
        progress: 0,
        moisture: 30,
        weed: false,
        justWatered: 0,
      })),
      droplets: [],
      sparkles: [],
    };
  }

  function seasonIndex() {
    return Math.min(SEASONS.length - 1, Math.floor((state.day - 1) / DAYS_PER_SEASON));
  }

  function dayInSeason() {
    return ((state.day - 1) % DAYS_PER_SEASON) + 1;
  }

  function season() {
    return SEASONS[seasonIndex()];
  }

  /** Growth stage 0..3 of a plot: seed, sprout, growing, ripe. */
  function stageOf(plot) {
    if (plot.crop === null) return -1;
    if (plot.progress >= 1) return 3;
    return Math.min(2, Math.floor(plot.progress * 3));
  }

  function isRipe(plot) {
    return plot.crop !== null && plot.progress >= 1;
  }

  function reset() {
    const fresh = freshState();
    for (const key of Object.keys(fresh)) state[key] = fresh[key];
    state.rainToday = random.chance(RAIN_CHANCE);
    if (state.rainToday) {
      for (const plot of state.plots) plot.moisture = 100;
    }
  }

  function plant(plotIndex) {
    const plot = state.plots[plotIndex];
    if (plot.crop !== null || plot.weed) return 0;
    const crop = state.selectedSeed;
    if (state.seeds[crop] <= 0) return EVENT_NO_SEED;
    state.seeds[crop] -= 1;
    plot.crop = crop;
    plot.progress = 0;
    plot.moisture = Math.max(plot.moisture, 40);
    return EVENT_PLANT;
  }

  function harvest(plotIndex) {
    const plot = state.plots[plotIndex];
    if (!isRipe(plot)) return 0;
    const crop = plot.crop;
    const star = season().star === crop;
    const value = CROPS[crop].sell * (star ? STAR_MULTIPLIER : 1);
    state.coins += value;
    state.earned += value;
    state.score += value * SCORE_PER_COIN + SCORE_PER_HARVEST;
    state.harvests += 1;
    state.harvest[crop] += 1;
    plot.crop = null;
    plot.progress = 0;
    plot.moisture = 35;
    spawnSparkles(plotIndex);
    return star ? EVENT_HARVEST | EVENT_STAR : EVENT_HARVEST;
  }

  function pullWeed(plotIndex) {
    const plot = state.plots[plotIndex];
    if (!plot.weed) return 0;
    plot.weed = false;
    return EVENT_WEED;
  }

  /** Click (or Enter) on a plot: harvest if ripe, pull a weed, else plant. */
  function usePlot(plotIndex) {
    const plot = state.plots[plotIndex];
    if (plot.weed) return pullWeed(plotIndex);
    if (isRipe(plot)) return harvest(plotIndex);
    return plant(plotIndex);
  }

  function buySeed(crop) {
    const cost = CROPS[crop].cost;
    if (state.coins < cost) return EVENT_NO_COINS;
    state.coins -= cost;
    state.seeds[crop] += 1;
    return EVENT_BUY;
  }

  function selectSeed(crop) {
    state.selectedSeed = crop;
  }

  function spawnSparkles(plotIndex) {
    const col = plotIndex % BEDS.cols;
    const row = Math.floor(plotIndex / BEDS.cols);
    const cx = BEDS.x + col * (BEDS.plotW + BEDS.gapX) + BEDS.plotW / 2;
    const cy = BEDS.y + row * (BEDS.plotH + BEDS.gapY) + BEDS.plotH / 2;
    for (let i = 0; i < 10; i += 1) {
      state.sparkles.push({
        x: cx + (random.next() - 0.5) * 90,
        y: cy + (random.next() - 0.5) * 60,
        vx: (random.next() - 0.5) * 40,
        vy: -30 - random.next() * 40,
        life: 0.7 + random.next() * 0.4,
        age: 0,
      });
    }
  }

  /** Water one plot for `dt` seconds: moisture rises, droplets fall. */
  function water(plotIndex, dt) {
    const plot = state.plots[plotIndex];
    if (plot.crop === null && !plot.weed) {
      // Watering bare soil still wets it, ready for planting.
    }
    plot.moisture = Math.min(100, plot.moisture + WATER_RATE * dt);
    plot.justWatered = 0.25;
    const col = plotIndex % BEDS.cols;
    const row = Math.floor(plotIndex / BEDS.cols);
    const px = BEDS.x + col * (BEDS.plotW + BEDS.gapX);
    const py = BEDS.y + row * (BEDS.plotH + BEDS.gapY);
    if (state.droplets.length < 60 && random.chance(0.6)) {
      state.droplets.push({
        x: px + 30 + random.next() * (BEDS.plotW - 60),
        y: py + 10,
        vy: 260 + random.next() * 120,
        life: 0.5,
        age: 0,
      });
    }
  }

  /** End the day: crops grow where the soil is wet, soil dries, weeds and
   * rain are rolled for tomorrow. Returns the events that happened. */
  function endDay() {
    let events = EVENT_DAY_END;
    for (const plot of state.plots) {
      if (plot.crop !== null && !plot.weed && plot.moisture >= GROWTH_MOISTURE_MIN) {
        const crop = CROPS[plot.crop];
        plot.progress = Math.min(1, plot.progress + 1 / crop.daysToRipe);
      }
      plot.moisture = Math.max(0, plot.moisture - OVERNIGHT_DRY);
      plot.justWatered = 0;
      if (plot.crop === null && !plot.weed && random.chance(WEED_CHANCE)) plot.weed = true;
    }
    state.day += 1;
    state.dayBanner = 2.2;
    if (state.day > TOTAL_DAYS) {
      state.gameOver = true;
      return events | EVENT_OVER;
    }
    const newSeason = seasonIndex() !== Math.floor((state.day - 2) / DAYS_PER_SEASON);
    if (newSeason) {
      state.seasonChanged = true;
      events |= EVENT_SEASON;
    }
    state.rainToday = random.chance(RAIN_CHANCE);
    if (state.rainToday) {
      for (const plot of state.plots) plot.moisture = 100;
      events |= EVENT_RAIN;
    }
    return events;
  }

  /** Advance particles and timers by `dt` seconds. */
  function step(dt) {
    for (const drop of state.droplets) {
      drop.age += dt;
      drop.y += drop.vy * dt;
    }
    state.droplets = state.droplets.filter((d) => d.age < d.life);
    for (const spark of state.sparkles) {
      spark.age += dt;
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      spark.vy += 60 * dt;
    }
    state.sparkles = state.sparkles.filter((s) => s.age < s.life);
    for (const plot of state.plots) {
      if (plot.justWatered > 0) plot.justWatered = Math.max(0, plot.justWatered - dt);
    }
    if (state.dayBanner > 0) state.dayBanner = Math.max(0, state.dayBanner - dt);
  }

  return {
    state,
    reset,
    plant,
    harvest,
    pullWeed,
    usePlot,
    buySeed,
    selectSeed,
    water,
    endDay,
    step,
    stageOf,
    isRipe,
    seasonIndex,
    dayInSeason,
    season,
    cropList: CROP_ORDER,
  };
}
