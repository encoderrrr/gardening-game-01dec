// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens:
// title, play, paused and game over.
//
// ?seed=N fixes the rain and weed pattern. ?shot=cover|play|title|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { BEST_KEY, CROPS, STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import {
  createWorld, EVENT_DAY_END, EVENT_HARVEST, EVENT_NO_COINS, EVENT_NO_SEED,
  EVENT_OVER, EVENT_PLANT, EVENT_RAIN, EVENT_SEASON, EVENT_STAR,
  EVENT_WEED, EVENT_BUY,
} from './world.js';
import {
  ACTION_CONFIRM, ACTION_END_DAY, ACTION_MUTE, ACTION_PAUSE, ACTION_SEED_1,
  ACTION_SEED_2, ACTION_SEED_3, createInput,
} from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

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

function makeView(screen, best, extra = {}) {
  return {
    state: world.state,
    screen,
    best,
    time: performance.now() / 1000,
    seasonIndex: world.seasonIndex(),
    dayInSeason: world.dayInSeason(),
    stageOf: (plot) => world.stageOf(plot),
    hoverPlot: -1,
    cursorPlot: world.state.cursorPlot,
    watering: false,
    mouse: { x: -1, y: -1, inside: false },
    shotCanPlot: -1,
    ...extra,
  };
}

function runShot(name) {
  const scene = stageShot(name, world);
  // A frozen frame: no day banner, no mid-air droplets left over from the
  // simulated days (in live play they fall and fade within half a second).
  world.state.dayBanner = 0;
  world.state.droplets = [];
  world.state.sparkles = [];
  // For play-testing and screenshots: the staged state, read-only.
  window.__sunpatch = { world, screen: scene.screen };
  let painted = 0;
  function paint() {
    renderer.draw(makeView(scene.screen, scene.best, {
      shotCanPlot: scene.shotCanPlot,
      watering: scene.shotCanPlot >= 0,
      hoverPlot: scene.shotCanPlot,
    }));
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let wateringNow = false;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each harvest.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.start();
    announce(`Playing. Day 1 of Spring. ${world.state.coins} coins.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    audio.gameOver();
    announce(`The season is over. Final score ${world.state.score}. Best ${best}.`);
  }

  function endDay() {
    const events = world.endDay();
    audio.dayEnd();
    if (events & EVENT_RAIN) audio.rain();
    if (events & EVENT_SEASON) audio.seasonUp();
    if (events & EVENT_OVER) endGame();
    else announce(`Day ${world.state.day}. ${world.season().name}.`);
  }

  function playEvents(events) {
    if (events & EVENT_PLANT) audio.plant();
    if (events & EVENT_HARVEST) {
      audio.harvest(Boolean(events & EVENT_STAR));
      audio.coin();
    }
    if (events & EVENT_WEED) audio.weedPull();
    if (events & EVENT_BUY) audio.coin();
    if (events & EVENT_NO_SEED) announce(`No ${CROPS[world.state.selectedSeed].name} seeds left — buy more in the seed shop.`);
    if (events & EVENT_NO_COINS) announce('Not enough coins for that seed yet.');
    if (events & EVENT_DAY_END) endDay();
  }

  function handleActions() {
    const actions = input.takeActions();
    const spaceTap = input.takeSpaceTap();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      if (actions & ACTION_CONFIRM || spaceTap || input.takeClickedPlot() >= 0) startGame();
      return;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    if ((actions & (ACTION_PAUSE | ACTION_CONFIRM)) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    if (actions & ACTION_SEED_1) world.selectSeed('bean');
    if (actions & ACTION_SEED_2) world.selectSeed('melon');
    if (actions & ACTION_SEED_3) world.selectSeed('pumpkin');
    const seedClick = input.takeClickedSeed();
    if (seedClick >= 0) {
      const crop = world.cropList[seedClick];
      world.selectSeed(crop);
      playEvents(world.buySeed(crop));
    }
    if (actions & ACTION_END_DAY || input.takeClickedEndDay()) {
      playEvents(EVENT_DAY_END);
      return;
    }
    if (actions & ACTION_CONFIRM) {
      playEvents(world.usePlot(input.cursorPlot()));
      return;
    }
    const clicked = input.takeClickedPlot();
    if (clicked >= 0) playEvents(world.usePlot(clicked));
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP);
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    // Holding Space or the mouse button waters the plot under the can.
    const holding = input.wateringHeld();
    if (holding) {
      const plot = input.waterPlot();
      world.water(plot, STEP);
      if (!wateringNow) {
        wateringNow = true;
        audio.startWater();
      }
    } else if (wateringNow) {
      wateringNow = false;
      audio.stopWater();
    }
    world.step(STEP);
    audio.tickAmbient(STEP, true);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
      if (wateringNow) {
        wateringNow = false;
        audio.stopWater();
      }
    }
    world.state.cursorPlot = input.cursorPlot();
    renderer.draw(makeView(screen, best, {
      hoverPlot: input.hoverPlot(),
      cursorPlot: input.cursorPlot(),
      watering: input.wateringHeld(),
      mouse: input.mousePos(),
    }));
  }

  // Leaving the tab pauses a running game rather than letting a day pass unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // The watering can is unlocked by the first gesture, like every sound.
  document.addEventListener('pointerdown', () => audio.unlock(), { once: true });
  document.addEventListener('keydown', () => audio.unlock(), { once: true });

  // For play-testing and screenshots: the live state, read-only.
  window.__sunpatch = {
    get world() { return world; },
    get screen() { return screen; },
  };

  announce('Sunpatch Garden. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
