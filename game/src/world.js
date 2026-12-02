// Bloomkeeper — pure game logic. No DOM, no canvas, no audio here:
// render.js draws this state, main.js wires input and sound. Fully
// deterministic for a fixed seed and a fixed action script.
import {
  CANVAS_W,
  CANVAS_H,
  GRID_COLS,
  GRID_ROWS,
  PLOT,
  GAP,
  GRID_X,
  GRID_Y,
  DAY_LEN,
  TOTAL_DAYS,
  GOAL_EARNED,
  START_COINS,
  CAN_MAX,
  WATER_PER_USE,
  MOISTURE_LEN,
  COMBO_WINDOW,
  COMBO_MAX,
  FERTILIZE_COST,
  RAIN_LEN,
  PLAYER_SPEED,
  SNAIL_SPEED,
  SNAIL_BITE_EVERY,
  CROPS,
  MAX_STAGE,
  POND,
  BOUNDS,
  plotCenter,
} from './config.js';
import { makeRng } from './rng.js';

export function plotIndex(col, row) {
  return row * GRID_COLS + col;
}

export function createWorld(seed = 20261202) {
  const rng = makeRng(seed);
  const plots = [];
  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      plots.push({
        col: c,
        row: r,
        state: 'grass', // grass | tilled | planted
        crop: -1, // index into CROPS
        stage: 0, // 0..MAX_STAGE
        growth: 0, // progress 0..1 toward next stage
        moisture: 0, // 0..1
        weed: false,
        weedAge: 0,
      });
    }
  }
  return {
    seed,
    rng,
    status: 'title', // title | playing | paused | won | lost
    time: 0,
    day: 1,
    dayTime: 0,
    coins: START_COINS,
    earned: 0,
    harvests: 0,
    planted: 0,
    watered: 0,
    weedsPulled: 0,
    snailsShooed: 0,
    water: CAN_MAX,
    selected: 0, // selected crop index
    combo: 0,
    comboTimer: 0,
    compost: 0,
    score: 0,
    best: 0,
    weather: 'sun', // sun | rain
    weatherTimer: rng.range(40, 60), // seconds until next rain
    rainLeft: 0,
    weedTimer: 11,
    snailTimer: 26,
    plots,
    snails: [], // {x,y,tx,ty,plot,bite,state:'hunt'|'flee'|'gone'}
    bees: [], // {x,y,angle,flower:{col,row},speed}
    player: { x: 400, y: 620, vx: 0, vy: 0, facing: 1, moving: false, bob: 0 },
    banner: '',
    bannerTimer: 0,
    toast: '',
    toastTimer: 0,
    dayEarned: 0, // earned during the current day (for the day banner)
    events: [], // sound cues consumed by main.js: 'dig'|'plant'|...
  };
}

export function plotAt(world, col, row) {
  if (col < 0 || col >= GRID_COLS || row < 0 || row >= GRID_ROWS) return null;
  return world.plots[plotIndex(col, row)];
}

function say(world, text, seconds = 2.4) {
  world.toast = text;
  world.toastTimer = seconds;
}

function banner(world, text, seconds = 3) {
  world.banner = text;
  world.bannerTimer = seconds;
}

function cue(world, name) {
  world.events.push(name);
}

// ---- economy -------------------------------------------------------
export function comboMult(world) {
  return Math.max(1, Math.min(world.combo, COMBO_MAX));
}

export function cropSellPrice(world, cropIndex) {
  return CROPS[cropIndex].sell * comboMult(world);
}

// ---- interaction ---------------------------------------------------
export function nearestPlot(world, x, y, maxDist = 78) {
  let bestPlot = null;
  let bestD = maxDist;
  for (const p of world.plots) {
    const c = plotCenter(p.col, p.row);
    const d = Math.hypot(c.x - x, c.y - y);
    if (d < bestD) {
      bestD = d;
      bestPlot = p;
    }
  }
  return bestPlot;
}

export function nearestSnail(world, x, y, maxDist = 56) {
  let bestS = null;
  let bestD = maxDist;
  for (const s of world.snails) {
    if (s.state !== 'hunt') continue;
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < bestD) {
      bestD = d;
      bestS = s;
    }
  }
  return bestS;
}

export function nearPond(x, y) {
  const dx = (x - POND.x) / (POND.rx + 40);
  const dy = (y - POND.y) / (POND.ry + 40);
  return dx * dx + dy * dy <= 1;
}

// The E / Space / tap action on the plot nearest the player.
export function interact(world) {
  if (world.status !== 'playing') return false;
  const p = world.player;
  const plot = nearestPlot(world, p.x, p.y);
  if (!plot) {
    if (nearPond(p.x, p.y)) return refill(world);
    say(world, 'Walk up to a garden bed to work it.');
    return false;
  }
  if (plot.weed) {
    plot.weed = false;
    plot.weedAge = 0;
    world.weedsPulled++;
    cue(world, 'weed');
    say(world, 'Weed pulled!');
    return true;
  }
  if (plot.state === 'grass') {
    plot.state = 'tilled';
    cue(world, 'dig');
    return true;
  }
  if (plot.state === 'tilled') {
    const crop = CROPS[world.selected];
    if (world.coins < crop.price) {
      cue(world, 'error');
      say(world, `Need $${crop.price} for ${crop.name} seeds — you have $${world.coins}.`);
      return false;
    }
    world.coins -= crop.price;
    plot.state = 'planted';
    plot.crop = world.selected;
    plot.stage = 0;
    plot.growth = 0;
    plot.moisture = 0;
    world.planted++;
    cue(world, 'plant');
    say(world, `${crop.name} planted — water it!`);
    return true;
  }
  // planted
  if (plot.stage >= MAX_STAGE) {
    return harvest(world, plot);
  }
  if (plot.moisture > 0.85) {
    say(world, 'Already watered — it will grow on its own.');
    return false;
  }
  if (world.water < WATER_PER_USE) {
    cue(world, 'error');
    say(world, 'Can is empty — refill at the pond!');
    return false;
  }
  world.water -= WATER_PER_USE;
  plot.moisture = 1;
  world.watered++;
  cue(world, 'water');
  return true;
}

export function harvest(world, plot) {
  const crop = CROPS[plot.crop];
  // combo chains while harvests land inside the window; the current
  // harvest counts toward its own multiplier (1st x1, 2nd chained x2...)
  world.combo = world.comboTimer > 0 ? world.combo + 1 : 1;
  world.comboTimer = COMBO_WINDOW;
  const mult = comboMult(world);
  const price = crop.sell * mult;
  world.coins += price;
  world.earned += price;
  world.dayEarned += price;
  world.harvests++;
  world.compost++;
  plot.state = 'tilled';
  plot.crop = -1;
  plot.stage = 0;
  plot.growth = 0;
  plot.moisture = Math.max(0, plot.moisture - 0.3);
  cue(world, 'harvest');
  cue(world, 'coin');
  say(world, mult > 1 ? `${crop.name} sold for $${price} (combo x${mult})!` : `${crop.name} sold for $${price}!`);
  return true;
}

export function refill(world) {
  if (world.water >= CAN_MAX) {
    say(world, 'The can is already full.');
    return false;
  }
  world.water = CAN_MAX;
  cue(world, 'refill');
  say(world, 'Can refilled at the pond.');
  return true;
}

export function shooSnail(world) {
  if (world.status !== 'playing') return false;
  const p = world.player;
  const s = nearestSnail(world, p.x, p.y);
  if (!s) {
    say(world, 'No snail in reach.');
    return false;
  }
  s.state = 'flee';
  world.snailsShooed++;
  cue(world, 'snail');
  say(world, 'Shooed away!');
  return true;
}

export function fertilize(world) {
  if (world.status !== 'playing') return false;
  const p = world.player;
  const plot = nearestPlot(world, p.x, p.y);
  if (!plot || plot.state !== 'planted' || plot.stage >= MAX_STAGE) {
    say(world, 'Fertilizer needs a growing crop nearby.');
    return false;
  }
  if (world.compost < FERTILIZE_COST) {
    cue(world, 'error');
    say(world, `Need ${FERTILIZE_COST} compost — harvest crops to earn it (have ${world.compost}).`);
    return false;
  }
  world.compost -= FERTILIZE_COST;
  plot.stage++;
  plot.growth = 0;
  cue(world, 'fertilize');
  say(world, `${CROPS[plot.crop].name} jumped a growth stage!`);
  return true;
}

export function selectSeed(world, index) {
  if (index < 0 || index >= CROPS.length) return;
  world.selected = index;
}

// ---- movement ------------------------------------------------------
export function movePlayer(world, dx, dy, dt) {
  const p = world.player;
  const len = Math.hypot(dx, dy);
  if (len < 0.01) {
    p.vx = 0;
    p.vy = 0;
    p.moving = false;
    return;
  }
  const nx = dx / len;
  const ny = dy / len;
  let x = p.x + nx * PLAYER_SPEED * dt;
  let y = p.y + ny * PLAYER_SPEED * dt;
  // fence bounds
  x = Math.max(BOUNDS.x + 16, Math.min(BOUNDS.x + BOUNDS.w - 16, x));
  y = Math.max(BOUNDS.y + 16, Math.min(BOUNDS.y + BOUNDS.h - 16, y));
  // pond is an obstacle (ellipse)
  const ex = (x - POND.x) / (POND.rx - 6);
  const ey = (y - POND.y) / (POND.ry - 6);
  if (ex * ex + ey * ey < 1) {
    // slide out along the shorter axis push
    const push = 1 / Math.max(0.001, Math.hypot(ex, ey));
    x = POND.x + ex * push * (POND.rx - 6);
    y = POND.y + ey * push * (POND.ry - 6);
  }
  p.x = x;
  p.y = y;
  p.vx = nx;
  p.vy = ny;
  p.facing = nx !== 0 ? Math.sign(nx) : p.facing;
  p.moving = true;
  p.bob += dt * 10;
}

// ---- simulation ----------------------------------------------------
function growPlot(world, plot, dt) {
  if (plot.state !== 'planted' || plot.stage >= MAX_STAGE) return;
  if (plot.weed) return; // weeds choke growth
  if (plot.moisture <= 0) return; // dry crops stall
  const crop = CROPS[plot.crop];
  let rate = dt / crop.stageDur;
  // bees pollinating nearby sunflowers speed growth
  for (const b of world.bees) {
    const c = plotCenter(b.flower.col, b.flower.row);
    const pc = plotCenter(plot.col, plot.row);
    if (Math.hypot(c.x - pc.x, c.y - pc.y) < 150) {
      rate *= 1.5;
      break;
    }
  }
  plot.growth += rate;
  if (plot.growth >= 1) {
    plot.growth = 0;
    plot.stage++;
  }
}

function spawnWeed(world) {
  const candidates = world.plots.filter((p) => p.state !== 'grass' && !p.weed);
  if (!candidates.length) return;
  const plot = world.rng.pick(candidates);
  plot.weed = true;
  plot.weedAge = 0;
}

function spawnSnail(world) {
  const edge = world.rng.int(0, 3);
  let x;
  let y;
  if (edge === 0) {
    x = world.rng.range(60, 760);
    y = 110;
  } else if (edge === 1) {
    x = world.rng.range(60, 760);
    y = 690;
  } else if (edge === 2) {
    x = 40;
    y = world.rng.range(160, 580);
  } else {
    x = 760;
    y = world.rng.range(160, 580);
  }
  world.snails.push({ x, y, tx: x, ty: y, plot: null, bite: 0, state: 'hunt' });
}

function retargetSnail(world, s) {
  let bestPlot = null;
  let bestD = Infinity;
  for (const p of world.plots) {
    if (p.state !== 'planted' || p.stage < 1) continue;
    const c = plotCenter(p.col, p.row);
    const d = Math.hypot(c.x - s.x, c.y - s.y);
    if (d < bestD) {
      bestD = d;
      bestPlot = p;
    }
  }
  if (bestPlot) {
    const c = plotCenter(bestPlot.col, bestPlot.row);
    s.tx = c.x;
    s.ty = c.y;
    s.plot = bestPlot;
  } else {
    s.plot = null;
  }
}

function updateSnails(world, dt) {
  for (const s of world.snails) {
    if (s.state === 'flee') {
      // crawl back off the top edge, then despawn
      s.y -= SNAIL_SPEED * 2.4 * dt;
      if (s.y < 96) s.state = 'gone';
      continue;
    }
    if (s.state !== 'hunt') continue;
    if (!s.plot || s.plot.state !== 'planted') retargetSnail(world, s);
    if (!s.plot) {
      // nothing to eat: wander off
      s.y -= SNAIL_SPEED * dt;
      if (s.y < 96) s.state = 'gone';
      continue;
    }
    const dx = s.tx - s.x;
    const dy = s.ty - s.y;
    const d = Math.hypot(dx, dy);
    if (d > 26) {
      s.x += (dx / d) * SNAIL_SPEED * dt;
      s.y += (dy / d) * SNAIL_SPEED * dt;
    } else {
      s.bite += dt;
      if (s.bite >= SNAIL_BITE_EVERY) {
        s.bite = 0;
        const p = s.plot;
        if (p.stage > 0) {
          p.stage--;
          p.growth = 0;
        } else {
          p.state = 'tilled';
          p.crop = -1;
          retargetSnail(world, s);
        }
        say(world, 'A snail is munching your crops!');
      }
    }
  }
  world.snails = world.snails.filter((s) => s.state !== 'gone');
}

function updateBees(world, dt) {
  // one bee per mature-ish sunflower, orbiting it
  const flowers = world.plots.filter((p) => p.state === 'planted' && p.crop === 2 && p.stage >= 1);
  // keep bees matched to flowers
  world.bees = world.bees.filter((b) => flowers.some((f) => f.col === b.flower.col && f.row === b.flower.row));
  for (const f of flowers) {
    if (!world.bees.some((b) => b.flower.col === f.col && b.flower.row === f.row)) {
      world.bees.push({ x: 0, y: 0, angle: world.rng.range(0, Math.PI * 2), flower: { col: f.col, row: f.row }, speed: world.rng.range(1.4, 2.2) });
    }
  }
  for (const b of world.bees) {
    b.angle += dt * b.speed;
    const c = plotCenter(b.flower.col, b.flower.row);
    b.x = c.x + Math.cos(b.angle) * 34;
    b.y = c.y + Math.sin(b.angle * 1.3) * 22 - 10;
  }
}

function endDay(world) {
  cue(world, 'dayEnd');
  if (world.day >= TOTAL_DAYS) {
    finish(world);
    return;
  }
  banner(world, `Day ${world.day} done — earned $${world.dayEarned} today. Total: $${world.earned} / $${GOAL_EARNED}`, 3.5);
  world.day++;
  world.dayTime = 0;
  world.dayEarned = 0;
}

function finish(world) {
  world.score = world.earned + world.harvests * 15 + (world.earned >= GOAL_EARNED ? 500 : 0);
  if (world.earned >= GOAL_EARNED) {
    world.status = 'won';
    cue(world, 'win');
  } else {
    world.status = 'lost';
    cue(world, 'lose');
  }
}

export function startGame(world) {
  const fresh = createWorld(world.seed);
  fresh.best = world.best;
  Object.assign(world, fresh, { status: 'playing' });
  banner(world, `Day 1 — earn $${GOAL_EARNED} in ${TOTAL_DAYS} days to win!`, 3.5);
  cue(world, 'plant');
}

export function togglePause(world) {
  if (world.status === 'playing') world.status = 'paused';
  else if (world.status === 'paused') world.status = 'playing';
}

export function update(world, dt) {
  if (world.status !== 'playing') return;
  dt = Math.min(dt, 0.1);
  world.time += dt;
  world.dayTime += dt;

  // combo decay
  if (world.comboTimer > 0) {
    world.comboTimer -= dt;
    if (world.comboTimer <= 0) world.combo = 0;
  }
  if (world.bannerTimer > 0) world.bannerTimer -= dt;
  if (world.toastTimer > 0) world.toastTimer -= dt;

  // weather
  if (world.weather === 'sun') {
    world.weatherTimer -= dt;
    if (world.weatherTimer <= 0) {
      world.weather = 'rain';
      world.rainLeft = RAIN_LEN;
      for (const p of world.plots) if (p.state === 'planted') p.moisture = 1;
      cue(world, 'startRain');
      banner(world, 'Rain! Every crop is watered.', 2.5);
    }
  } else {
    world.rainLeft -= dt;
    if (world.rainLeft <= 0) {
      world.weather = 'sun';
      world.weatherTimer = world.rng.range(45, 75);
      cue(world, 'stopRain');
    }
  }

  // bees pollinate before growth is applied, so a sunflower's boost
  // counts from the very first tick it exists
  updateBees(world, dt);

  // growth + moisture
  for (const p of world.plots) {
    if (p.state === 'planted') {
      if (p.moisture > 0) p.moisture = Math.max(0, p.moisture - dt / MOISTURE_LEN);
      growPlot(world, p, dt);
      if (p.weed) p.weedAge += dt;
    }
  }

  // weeds
  world.weedTimer -= dt;
  if (world.weedTimer <= 0) {
    world.weedTimer = world.rng.range(10, 16);
    spawnWeed(world);
  }

  // snails (from day 2)
  if (world.day >= 2) {
    world.snailTimer -= dt;
    if (world.snailTimer <= 0) {
      world.snailTimer = world.rng.range(18, 28);
      if (world.snails.filter((s) => s.state === 'hunt').length < 3) spawnSnail(world);
    }
  }
  updateSnails(world, dt);

  // day rollover
  if (world.dayTime >= DAY_LEN) {
    endDay(world);
  }
}

// ---- staged scenes for screenshots (?shot=) -------------------------
// Build a fixed, deterministic world state for a named shot. Pure.
export function stageShot(name) {
  const world = createWorld(20261202);
  world.status = 'playing';
  const set = (col, row, crop, stage, moisture = 1, weed = false) => {
    const p = plotAt(world, col, row);
    p.state = 'planted';
    p.crop = crop;
    p.stage = stage;
    p.growth = 0.4;
    p.moisture = moisture;
    p.weed = weed;
  };
  const till = (col, row) => {
    plotAt(world, col, row).state = 'tilled';
  };
  if (name === 'start') {
    world.status = 'title';
    till(2, 1);
    till(3, 1);
    set(4, 1, 0, 1);
    set(5, 1, 2, 2);
    set(2, 2, 1, 2);
    set(3, 2, 3, 1);
    set(4, 2, 5, 1);
    set(6, 2, 4, 2);
    set(3, 3, 0, 3);
    set(5, 3, 2, 3);
    world.player.x = 400;
    world.player.y = 620;
    world.coins = 40;
  } else if (name === 'plant') {
    world.day = 2;
    world.dayTime = 30;
    till(2, 1);
    till(3, 1);
    till(4, 1);
    set(2, 2, 0, 1);
    set(3, 2, 1, 1);
    set(4, 2, 2, 2);
    set(5, 2, 3, 1);
    set(2, 3, 4, 0, 0);
    set(3, 3, 5, 1);
    set(6, 2, 0, 3);
    world.player.x = 320;
    world.player.y = 300;
    world.selected = 2;
    world.coins = 86;
    world.earned = 46;
    world.water = 75;
    say(world, 'Sunflower planted — water it!');
  } else if (name === 'harvest') {
    world.day = 4;
    world.dayTime = 55;
    set(2, 1, 5, 3);
    set(3, 1, 3, 3);
    set(4, 1, 4, 3);
    set(5, 1, 2, 3);
    set(2, 2, 0, 3);
    set(3, 2, 1, 3);
    set(4, 2, 5, 3);
    set(6, 2, 3, 3);
    set(3, 3, 4, 2);
    set(5, 3, 0, 3);
    world.combo = 3;
    world.comboTimer = 3;
    world.player.x = 380;
    world.player.y = 300;
    world.coins = 214;
    world.earned = 174;
    world.harvests = 11;
    world.compost = 6;
    world.water = 50;
    updateBees(world, 0);
    say(world, 'Pumpkin sold for $90 (combo x3)!');
  } else if (name === 'rain') {
    world.day = 5;
    world.dayTime = 20;
    world.weather = 'rain';
    world.rainLeft = 8;
    set(2, 1, 0, 2);
    set(3, 1, 2, 2);
    set(4, 1, 3, 1);
    set(5, 1, 4, 2);
    set(2, 2, 1, 2);
    set(3, 2, 5, 1);
    set(4, 2, 0, 3);
    set(6, 2, 2, 3);
    plotAt(world, 5, 2).weed = true;
    world.snails.push({ x: 300, y: 260, tx: 300, ty: 260, plot: plotAt(world, 2, 2), bite: 1, state: 'hunt' });
    world.player.x = 420;
    world.player.y = 330;
    world.coins = 158;
    world.earned = 118;
    world.water = 100;
    updateBees(world, 0);
    banner(world, 'Rain! Every crop is watered.', 2.5);
  }
  return world;
}

// Re-export config bits the renderer needs.
export { CANVAS_W, CANVAS_H, GRID_COLS, GRID_ROWS, PLOT, GAP, GRID_X, GRID_Y, DAY_LEN, TOTAL_DAYS, GOAL_EARNED, CROPS, MAX_STAGE, POND, BOUNDS, plotCenter };
