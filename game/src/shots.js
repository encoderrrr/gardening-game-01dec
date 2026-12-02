// The screenshot scenes behind ?shot=cover|play|title|end. Each one plays the
// real rules forward from a fresh world for a fixed number of days, steered by
// a simple autopilot (pull weeds, harvest ripe crops, plant empty beds,
// water every planted bed), so each frame is what a real game looks like
// and the same seed always gives the same frame.
import { CROP_ORDER } from './config.js';
import { EVENT_BUY, EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const COVER_DAYS = 10;
const PLAY_DAYS = 4;
const TITLE_DAYS = 6;
const END_LIMIT_DAYS = 40;

/** One day of the autopilot: tend every bed, then end the day. */
function autopilotDay(world, harvestRipe = true) {
  const { state } = world;
  // Keep a small seed stock, so the inventory reads as a real gardener's.
  for (const crop of CROP_ORDER) {
    while (state.seeds[crop] < 2) {
      if (world.buySeed(crop) !== EVENT_BUY) break;
    }
  }
  for (let i = 0; i < state.plots.length; i += 1) {
    const plot = state.plots[i];
    if (plot.weed) {
      world.pullWeed(i);
      continue;
    }
    if (world.isRipe(plot)) {
      if (harvestRipe) world.harvest(i);
      continue;
    }
    if (plot.crop === null) {
      const crop = CROP_ORDER[i % CROP_ORDER.length];
      world.selectSeed(crop);
      if (state.seeds[crop] <= 0) world.buySeed(crop);
      world.plant(i);
    }
    if (state.plots[i].crop !== null) world.water(i, 2);
  }
  return world.endDay();
}

function simulateDays(world, days, harvestRipe = true) {
  for (let d = 0; d < days; d += 1) {
    if (autopilotDay(world, harvestRipe) & EVENT_OVER) break;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it, the
 * best score to show, and the plot the watering can should hover over.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'title') {
    simulateDays(world, TITLE_DAYS);
    return { screen: SCREEN_TITLE, best: 0, shotCanPlot: -1 };
  }
  if (name === 'end') {
    simulateDays(world, END_LIMIT_DAYS);
    return { screen: SCREEN_OVER, best: world.state.score, shotCanPlot: -1 };
  }
  if (name === 'play') {
    simulateDays(world, PLAY_DAYS - 1);
    autopilotDay(world, false);
    // Water one bed so the can is in hand, tilted, over a growing crop.
    world.water(5, 1);
    return { screen: SCREEN_PLAY, best: 0, shotCanPlot: 5 };
  }
  // Cover: a full mid-summer garden, crops at every stage. The last day is
  // played without harvesting, so ripe crops stay on show.
  simulateDays(world, COVER_DAYS - 1);
  autopilotDay(world, false);
  world.water(2, 1);
  return { screen: SCREEN_PLAY, best: world.state.score, shotCanPlot: 2 };
}
