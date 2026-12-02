// Bloomkeeper logic tests — node --test tests/logic.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createWorld,
  update,
  interact,
  harvest,
  shooSnail,
  fertilize,
  selectSeed,
  movePlayer,
  startGame,
  plotAt,
  stageShot,
} from '../game/src/world.js';
import { CROPS, POND, DAY_LEN } from '../game/src/config.js';

function playing(seed = 20261202) {
  const w = createWorld(seed);
  w.status = 'playing';
  return w;
}

function snapshot(w) {
  return JSON.stringify({
    day: w.day,
    dayTime: w.dayTime,
    coins: w.coins,
    earned: w.earned,
    harvests: w.harvests,
    water: w.water,
    weather: w.weather,
    plots: w.plots.map((p) => [p.state, p.crop, p.stage, Math.round(p.growth * 1000), Math.round(p.moisture * 1000), p.weed]),
    snails: w.snails.map((s) => [Math.round(s.x), Math.round(s.y), s.state]),
    player: [Math.round(w.player.x), Math.round(w.player.y)],
  });
}

function drive(w, seconds, step = 0.1) {
  // step must stay under update()'s 0.1s frame clamp or time is lost
  for (let t = 0; t < seconds; t += step) update(w, step);
}

function plantAt(w, col, row, crop = 0) {
  const p = plotAt(w, col, row);
  p.state = 'tilled';
  w.player.x = p.col * 70 + 71;
  w.player.y = p.row * 70 + 181;
  selectSeed(w, crop);
  return interact(w);
}

test('determinism: same seed + same actions => identical state', () => {
  const run = () => {
    const w = playing(7);
    plantAt(w, 2, 2, 0);
    plantAt(w, 3, 2, 2);
    interact(w); // water the sunflower plot? player is at (3,2): water it
    drive(w, 30);
    plantAt(w, 4, 2, 5);
    drive(w, 40);
    return snapshot(w);
  };
  assert.equal(run(), run());
});

test('till -> plant -> water -> grow -> harvest pays out', () => {
  const w = playing();
  w.weedTimer = 1e9;
  w.snailTimer = 1e9;
  const p = plotAt(w, 2, 2);
  w.player.x = 211;
  w.player.y = 321;
  assert.equal(interact(w), true); // till
  assert.equal(p.state, 'tilled');
  const coinsBefore = w.coins;
  assert.equal(interact(w), true); // plant carrot ($5)
  assert.equal(p.state, 'planted');
  assert.equal(p.crop, 0);
  assert.equal(w.coins, coinsBefore - CROPS[0].price);
  assert.equal(interact(w), true); // water
  assert.equal(p.moisture, 1);
  drive(w, 8); // carrot stageDur 7s
  assert.ok(p.stage >= 1, `stage after 8s watered: ${p.stage}`);
  drive(w, 30);
  assert.equal(p.stage, 3, 'mature after enough watered time');
  const earnedBefore = w.earned;
  assert.equal(interact(w), true); // harvest
  assert.equal(p.state, 'tilled');
  assert.equal(w.earned, earnedBefore + CROPS[0].sell);
  assert.equal(w.harvests, 1);
  assert.equal(w.compost, 1);
});

test('planting is refused without enough coins', () => {
  const w = playing();
  w.coins = 2;
  const p = plotAt(w, 2, 2);
  p.state = 'tilled';
  w.player.x = 211;
  w.player.y = 321;
  selectSeed(w, 5); // pumpkin $30
  assert.equal(interact(w), false);
  assert.equal(p.state, 'tilled');
  assert.equal(w.coins, 2);
});

test('watering needs water in the can; the pond refills it', () => {
  const w = playing();
  const p = plotAt(w, 2, 2);
  p.state = 'planted';
  p.crop = 0;
  p.stage = 1;
  w.water = 0;
  w.player.x = 211;
  w.player.y = 321;
  assert.equal(interact(w), false); // empty can
  assert.equal(p.moisture, 0);
  w.player.x = POND.x;
  w.player.y = POND.y + POND.ry + 20; // just below the pond
  assert.equal(interact(w), true); // refill
  assert.equal(w.water, 100);
});

test('a dry crop stalls; watering resumes growth', () => {
  const w = playing();
  w.weedTimer = 1e9;
  w.snailTimer = 1e9;
  const p = plotAt(w, 2, 2);
  p.state = 'planted';
  p.crop = 0;
  p.stage = 0;
  p.moisture = 0;
  drive(w, 10);
  assert.equal(p.stage, 0, 'dry crop must not grow');
  p.moisture = 1;
  drive(w, 8);
  assert.ok(p.stage >= 1, 'watered crop grows');
});

test('weeds choke growth until pulled', () => {
  const w = playing();
  w.weedTimer = 1e9;
  w.snailTimer = 1e9;
  const p = plotAt(w, 2, 2);
  p.state = 'planted';
  p.crop = 0;
  p.stage = 0;
  p.moisture = 1;
  p.weed = true;
  drive(w, 10);
  assert.equal(p.stage, 0, 'weeded crop must not grow');
  w.player.x = 211;
  w.player.y = 321;
  assert.equal(interact(w), true); // pull weed
  assert.equal(p.weed, false);
  assert.equal(w.weedsPulled, 1);
  drive(w, 8);
  assert.ok(p.stage >= 1, 'growth resumes after weeding');
});

test('a snail eats crop stages; shooing sends it away', () => {
  const w = playing();
  w.day = 2;
  const p = plotAt(w, 2, 2);
  p.state = 'planted';
  p.crop = 0;
  p.stage = 3;
  p.moisture = 1;
  const c = { x: 211, y: 321 };
  w.snails.push({ x: c.x + 10, y: c.y, tx: c.x, ty: c.y, plot: p, bite: 2.9, state: 'hunt' });
  drive(w, 0.5);
  assert.equal(p.stage, 2, 'snail bite drops a stage');
  w.player.x = c.x;
  w.player.y = c.y;
  assert.equal(shooSnail(w), true);
  assert.equal(w.snails[0].state, 'flee');
  assert.equal(w.snailsShooed, 1);
});

test('rain waters every planted plot', () => {
  const w = playing();
  const p = plotAt(w, 2, 2);
  p.state = 'planted';
  p.crop = 0;
  p.stage = 1;
  p.moisture = 0;
  w.weatherTimer = 0.01;
  update(w, 0.05);
  assert.equal(w.weather, 'rain');
  assert.ok(p.moisture > 0.99, `rain waters the plot (moisture ${p.moisture})`);
});

test('day rollover advances the day; day 7 decides win/lose', () => {
  const w = playing();
  w.dayTime = DAY_LEN - 0.05;
  w.earned = 120;
  update(w, 0.1);
  assert.equal(w.day, 2);
  assert.equal(w.dayTime, 0);

  const win = playing();
  win.day = 7;
  win.dayTime = DAY_LEN - 0.05;
  win.earned = 300;
  update(win, 0.1);
  assert.equal(win.status, 'won');
  assert.ok(win.score >= 800, `win score ${win.score}`);

  const lose = playing();
  lose.day = 7;
  lose.dayTime = DAY_LEN - 0.05;
  lose.earned = 299;
  update(lose, 0.1);
  assert.equal(lose.status, 'lost');
});

test('chained harvests multiply the payout (combo)', () => {
  const w = playing();
  const a = plotAt(w, 2, 2);
  const b = plotAt(w, 3, 2);
  for (const p of [a, b]) {
    p.state = 'planted';
    p.crop = 0;
    p.stage = 3;
  }
  assert.equal(harvest(w, a), true);
  assert.equal(w.earned, CROPS[0].sell); // first harvest x1
  assert.equal(harvest(w, b), true);
  assert.equal(w.earned, CROPS[0].sell + CROPS[0].sell * 2); // second harvest x2
  assert.equal(w.combo, 2);
});

test('fertilizer spends compost and jumps a stage', () => {
  const w = playing();
  const p = plotAt(w, 2, 2);
  p.state = 'planted';
  p.crop = 3;
  p.stage = 1;
  w.compost = 3;
  w.player.x = 211;
  w.player.y = 321;
  assert.equal(fertilize(w), true);
  assert.equal(p.stage, 2);
  assert.equal(w.compost, 0);
  assert.equal(fertilize(w), false); // no compost left
});

test('bees by a sunflower speed nearby growth', () => {
  const withBee = playing();
  const sun = plotAt(withBee, 2, 2);
  sun.state = 'planted';
  sun.crop = 2;
  sun.stage = 1;
  const carrot = plotAt(withBee, 3, 2);
  carrot.state = 'planted';
  carrot.crop = 0;
  carrot.stage = 0;
  carrot.moisture = 1;
  update(withBee, 1);
  const boosted = carrot.growth;

  const plain = playing();
  const c2 = plotAt(plain, 3, 2);
  c2.state = 'planted';
  c2.crop = 0;
  c2.stage = 0;
  c2.moisture = 1;
  update(plain, 1);
  assert.ok(boosted > c2.growth * 1.4, `bee boost ${boosted} vs ${c2.growth}`);
});

test('the player cannot leave the fence or enter the pond', () => {
  const w = playing();
  w.player.x = POND.x;
  w.player.y = POND.y - POND.ry - 30; // just above the pond
  movePlayer(w, 0, 1, 1); // push down into the pond
  const ex = (w.player.x - POND.x) / (POND.rx - 6);
  const ey = (w.player.y - POND.y) / (POND.ry - 6);
  assert.ok(ex * ex + ey * ey >= 0.99, 'player pushed out of the pond');
  w.player.x = 40;
  w.player.y = 120;
  movePlayer(w, -1, -1, 5);
  assert.ok(w.player.x >= 40 && w.player.y >= 112, 'player stays inside the fence');
});

test('startGame resets the world and opens day 1', () => {
  const w = playing();
  w.coins = 999;
  w.day = 5;
  startGame(w);
  assert.equal(w.status, 'playing');
  assert.equal(w.day, 1);
  assert.equal(w.coins, 40);
  assert.equal(w.earned, 0);
});

test('staged shots are deterministic and complete', () => {
  for (const name of ['start', 'plant', 'harvest', 'rain']) {
    const a = stageShot(name);
    const b = stageShot(name);
    assert.equal(snapshot(a), snapshot(b), `${name} must stage identically`);
    assert.ok(a.plots.some((p) => p.state === 'planted'), `${name} has crops`);
  }
  const rain = stageShot('rain');
  assert.equal(rain.weather, 'rain');
  assert.equal(rain.snails.length, 1);
  const harvestShot = stageShot('harvest');
  assert.equal(harvestShot.combo, 3);
});
