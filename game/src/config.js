// Bloomkeeper — shared tuning. Pure data, no DOM, no imports.
export const CANVAS_W = 1280;
export const CANVAS_H = 720;

// Garden grid: 10 x 6 plots.
export const GRID_COLS = 10;
export const GRID_ROWS = 6;
export const PLOT = 62; // plot square size in px
export const GAP = 8; // gap between plots
export const GRID_X = 40; // top-left of the grid
export const GRID_Y = 150;

export const DAY_LEN = 80; // seconds per day
export const TOTAL_DAYS = 7;
export const GOAL_EARNED = 300; // earn this much by the end of day 7 to win
export const START_COINS = 40;
export const CAN_MAX = 100; // watering-can capacity
export const WATER_PER_USE = 25;
export const MOISTURE_LEN = 30; // seconds for a watered plot to dry out
export const COMBO_WINDOW = 4; // seconds to chain harvests
export const COMBO_MAX = 5;
export const FERTILIZE_COST = 3; // compost per fertilize
export const RAIN_LEN = 12; // seconds of rain
export const PLAYER_SPEED = 235; // px per second
export const SNAIL_SPEED = 14; // px per second
export const SNAIL_BITE_EVERY = 3; // seconds between bites

// Crops. stageDur: seconds of watered growth per stage (3 stages: seed->sprout->growing->mature).
export const CROPS = [
  { key: 'carrot', name: 'Carrot', price: 5, sell: 12, stageDur: 7, color: '#e8712a' },
  { key: 'lettuce', name: 'Lettuce', price: 8, sell: 20, stageDur: 9, color: '#58b368' },
  { key: 'sunflower', name: 'Sunflower', price: 12, sell: 30, stageDur: 11, color: '#f2c230' },
  { key: 'tomato', name: 'Tomato', price: 15, sell: 38, stageDur: 12, color: '#d9382b' },
  { key: 'strawberry', name: 'Strawberry', price: 20, sell: 50, stageDur: 14, color: '#e84a6f' },
  { key: 'pumpkin', name: 'Pumpkin', price: 30, sell: 90, stageDur: 18, color: '#e07b1f' },
];
export const MAX_STAGE = 3; // mature stage index

// Pond (refill the watering can here) — ellipse.
export const POND = { x: 1010, y: 360, rx: 185, ry: 195 };
// Fenced play area (player stays inside).
export const BOUNDS = { x: 24, y: 96, w: 1232, h: 600 };

// Plot screen rect for a plot index.
export function plotRect(col, row) {
  return {
    x: GRID_X + col * (PLOT + GAP),
    y: GRID_Y + row * (PLOT + GAP),
    w: PLOT,
    h: PLOT,
  };
}
export function plotCenter(col, row) {
  const r = plotRect(col, row);
  return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
}
