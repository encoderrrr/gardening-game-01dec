// Keyboard and mouse: arrows/WASD move the plot cursor, 1/2/3 pick a seed,
// Enter plants, harvests or pulls a weed on the cursor plot, holding Space
// (or the mouse button) waters it, E ends the day, P pauses, M mutes.
// The mouse does the same by pointing: click a plot to plant/harvest/pull,
// hold the button on a planted plot to water it with the can.

import { BEDS, PANEL } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_END_DAY = 4;
export const ACTION_MUTE = 8;
export const ACTION_SEED_1 = 16;
export const ACTION_SEED_2 = 32;
export const ACTION_SEED_3 = 64;

/** Plot rectangle (logical pixels) for a plot index, 0..11, row by row. */
export function plotRect(index) {
  const col = index % BEDS.cols;
  const row = Math.floor(index / BEDS.cols);
  return {
    x: BEDS.x + col * (BEDS.plotW + BEDS.gapX),
    y: BEDS.y + row * (BEDS.plotH + BEDS.gapY),
    w: BEDS.plotW,
    h: BEDS.plotH,
  };
}

/** Which plot (if any) a logical point falls on, else -1. */
export function plotAt(px, py) {
  for (let i = 0; i < BEDS.cols * BEDS.rows; i += 1) {
    const r = plotRect(i);
    if (px >= r.x && px < r.x + r.w && py >= r.y && py < r.y + r.h) return i;
  }
  return -1;
}

/** The End Day button's rectangle, in logical pixels. */
export function endDayRect() {
  return { x: PANEL.x + 16, y: PANEL.y + PANEL.h - 64, w: PANEL.w - 32, h: 48 };
}

/** Seed-slot rectangles in the right panel, one per crop, in CROP_ORDER. */
export function seedSlotRects() {
  return [0, 1, 2].map((i) => ({
    x: PANEL.x + 16,
    y: PANEL.y + 58 + i * 64,
    w: PANEL.w - 32,
    h: 56,
  }));
}

export function createInput(canvas) {
  let actions = 0;
  let keys = new Set();
  let cursorPlot = 0;
  let mouse = { x: -1, y: -1, down: false, inside: false };
  let clickedPlot = -1;
  let clickedEndDay = false;
  let clickedSeed = -1;
  let watering = false;
  let spaceTap = false;

  function logicalPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (1280 / rect.width),
      y: (event.clientY - rect.top) * (720 / rect.height),
    };
  }

  function keyDown(event) {
    const code = event.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) event.preventDefault();
    if (event.repeat) return;
    keys.add(code);
    if (code === 'Space') spaceTap = true;
    if (code === 'Enter') actions |= ACTION_CONFIRM;
    if (code === 'KeyP' || code === 'Escape') actions |= ACTION_PAUSE;
    if (code === 'KeyE') actions |= ACTION_END_DAY;
    if (code === 'KeyM') actions |= ACTION_MUTE;
    if (code === 'Digit1' || code === 'Numpad1') actions |= ACTION_SEED_1;
    if (code === 'Digit2' || code === 'Numpad2') actions |= ACTION_SEED_2;
    if (code === 'Digit3' || code === 'Numpad3') actions |= ACTION_SEED_3;
    if (code === 'ArrowLeft' || code === 'KeyA') cursorPlot = Math.max(0, cursorPlot - 1);
    if (code === 'ArrowRight' || code === 'KeyD') cursorPlot = Math.min(11, cursorPlot + 1);
    if (code === 'ArrowUp' || code === 'KeyW') cursorPlot = Math.max(0, cursorPlot - BEDS.cols);
    if (code === 'ArrowDown' || code === 'KeyS') cursorPlot = Math.min(11, cursorPlot + BEDS.cols);
  }

  function keyUp(event) {
    keys.delete(event.code);
  }

  function mouseMove(event) {
    const p = logicalPoint(event);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.inside = true;
  }

  function mouseDown(event) {
    const p = logicalPoint(event);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.inside = true;
    mouse.down = true;
    const plot = plotAt(p.x, p.y);
    if (plot >= 0) {
      cursorPlot = plot;
      clickedPlot = plot;
      return;
    }
    const end = endDayRect();
    if (p.x >= end.x && p.x < end.x + end.w && p.y >= end.y && p.y < end.y + end.h) {
      clickedEndDay = true;
      return;
    }
    const slots = seedSlotRects();
    for (let i = 0; i < slots.length; i += 1) {
      const s = slots[i];
      if (p.x >= s.x && p.x < s.x + s.w && p.y >= s.y && p.y < s.y + s.h) {
        clickedSeed = i;
        return;
      }
    }
  }

  function mouseUp() {
    mouse.down = false;
  }

  function mouseLeave() {
    mouse.inside = false;
    mouse.down = false;
  }

  canvas.addEventListener('keydown', keyDown);
  canvas.addEventListener('keyup', keyUp);
  canvas.addEventListener('mousemove', mouseMove);
  canvas.addEventListener('mousedown', mouseDown);
  canvas.addEventListener('mouseup', mouseUp);
  canvas.addEventListener('mouseleave', mouseLeave);
  canvas.tabIndex = 0;

  return {
    /** Drain the queued one-shot actions since the last call. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The plot the keyboard cursor (or last click) sits on. */
    cursorPlot() {
      return cursorPlot;
    },
    /** The plot under the mouse, or -1. */
    hoverPlot() {
      if (!mouse.inside) return -1;
      return plotAt(mouse.x, mouse.y);
    },
    /** True while Space is held or the mouse button is held over a plot. */
    wateringHeld() {
      const spaceHeld = keys.has('Space');
      const mouseHeld = mouse.down && mouse.inside && plotAt(mouse.x, mouse.y) >= 0;
      const held = spaceHeld || mouseHeld;
      if (held !== watering) watering = held;
      return held;
    },
    /** The plot being watered right now (mouse plot wins over the cursor). */
    waterPlot() {
      if (mouse.down && mouse.inside) {
        const plot = plotAt(mouse.x, mouse.y);
        if (plot >= 0) return plot;
      }
      return cursorPlot;
    },
    /** Mouse position in logical pixels (for drawing the watering can). */
    mousePos() {
      return { x: mouse.x, y: mouse.y, inside: mouse.inside };
    },
    /** Drain a plot click since the last call, or -1. */
    takeClickedPlot() {
      const taken = clickedPlot;
      clickedPlot = -1;
      return taken;
    },
    /** Drain an End Day button click since the last call. */
    takeClickedEndDay() {
      const taken = clickedEndDay;
      clickedEndDay = false;
      return taken;
    },
    /** Drain a seed-slot click since the last call, or -1. */
    takeClickedSeed() {
      const taken = clickedSeed;
      clickedSeed = -1;
      return taken;
    },
    /** Drain a Space key press since the last call (starts the game on title/over screens). */
    takeSpaceTap() {
      const taken = spaceTap;
      spaceTap = false;
      return taken;
    },
    /** Enter was pressed (confirm) as distinct from Space (water). */
    confirmPressed() {
      return keys.has('Enter');
    },
  };
}
