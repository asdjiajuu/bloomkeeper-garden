// Bloomkeeper — browser wiring: loop, input, touch, staged screenshots.
import { CANVAS_W, CANVAS_H } from './config.js';
import {
  createWorld,
  update,
  interact,
  shooSnail,
  fertilize,
  selectSeed,
  movePlayer,
  startGame,
  togglePause,
  stageShot,
} from './world.js';
import { draw } from './render.js';
import { sfx } from './audio.js';

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || 20261202);

// staged screenshots hide the touch controls (they are for touch play only)
if (shotName) {
  for (const id of ['stick', 'btn-a', 'btn-b']) {
    const el = document.getElementById(id);
    if (el) el.style.display = 'none';
  }
}

const canvas = document.getElementById('game');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;
const ctx = canvas.getContext('2d');

const world = shotName ? stageShot(shotName) : createWorld(seed);
// debug/test handle: lets automated play-tests read the live state
window.__bloomkeeper = world;
try {
  world.best = Number(localStorage.getItem('bloomkeeper-best') || 0);
} catch {
  world.best = 0;
}

const keys = new Set();
let last = performance.now();
let t = 0;

function drainCues() {
  while (world.events.length) {
    const e = world.events.shift();
    if (e === 'startRain') sfx.startRain();
    else if (e === 'stopRain') sfx.stopRain();
    else if (sfx[e]) sfx[e]();
  }
  if (world.status === 'won' || world.status === 'lost') {
    try {
      if (world.score > world.best) {
        world.best = world.score;
        localStorage.setItem('bloomkeeper-best', String(world.best));
      }
    } catch {
      /* storage unavailable */
    }
  }
}

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  t += dt;
  // Staged screenshots (?shot=) freeze gameplay: only ambient time moves,
  // so the captured frame is the staged scene.
  if (world.status === 'playing' && !shotName) {
    let dx = 0;
    let dy = 0;
    if (keys.has('arrowleft') || keys.has('a')) dx -= 1;
    if (keys.has('arrowright') || keys.has('d')) dx += 1;
    if (keys.has('arrowup') || keys.has('w')) dy -= 1;
    if (keys.has('arrowdown') || keys.has('s')) dy += 1;
    dx += joy.x;
    dy += joy.y;
    movePlayer(world, dx, dy, dt);
    update(world, dt);
  }
  drainCues();
  draw(ctx, world, t);
  requestAnimationFrame(frame);
}

function startIfTitle() {
  if (world.status === 'title') {
    sfx.unlock();
    startGame(world);
  }
}

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (k === 'enter' || k === ' ') {
    startIfTitle();
    if (world.status === 'playing' && k === ' ') interact(world);
    return;
  }
  if (k === 'e') {
    startIfTitle();
    interact(world);
    return;
  }
  if (k === 'f') shooSnail(world);
  if (k === 'c') fertilize(world);
  if (k === 'p') togglePause(world);
  if (k === 'm') sfx.toggleMute();
  if (k === 'r' && (world.status === 'won' || world.status === 'lost' || world.status === 'paused')) {
    startGame(world);
  }
  if (k >= '1' && k <= '6') selectSeed(world, Number(k) - 1);
  if (k === 'q') selectSeed(world, (world.selected + 1) % 6);
  keys.add(k);
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

canvas.addEventListener('pointerdown', (e) => {
  sfx.unlock();
  startIfTitle();
  if (world.status !== 'playing') return;
  const rect = canvas.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * CANVAS_W;
  const y = ((e.clientY - rect.top) / rect.height) * CANVAS_H;
  // seed bar taps select a seed
  if (y > CANVAS_H - 66) {
    const barW = 640;
    const x0 = (CANVAS_W - barW) / 2;
    if (x >= x0 && x <= x0 + barW) {
      selectSeed(world, Math.min(5, Math.floor((x - x0) / (barW / 6))));
      return;
    }
  }
  // tap a plot: walk toward it, then interact when close
  const dx = x - world.player.x;
  const dy = y - world.player.y;
  const d = Math.hypot(dx, dy);
  if (d < 90) interact(world);
  else {
    tapTarget = { x, y };
  }
});

let tapTarget = null;
// simple tap-to-walk: steer toward the tapped point each frame
setInterval(() => {
  if (tapTarget && world.status === 'playing') {
    const dx = tapTarget.x - world.player.x;
    const dy = tapTarget.y - world.player.y;
    if (Math.hypot(dx, dy) < 24) {
      tapTarget = null;
      interact(world);
    }
  }
}, 50);

// virtual joystick + action button for touch
const joy = { x: 0, y: 0 };
const stick = document.getElementById('stick');
const knob = document.getElementById('knob');
const btnA = document.getElementById('btn-a');
const btnB = document.getElementById('btn-b');
let stickId = null;

function stickMove(e) {
  const r = stick.getBoundingClientRect();
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  let dx = (e.clientX - cx) / (r.width / 2);
  let dy = (e.clientY - cy) / (r.height / 2);
  const len = Math.hypot(dx, dy);
  if (len > 1) {
    dx /= len;
    dy /= len;
  }
  joy.x = dx;
  joy.y = dy;
  knob.style.transform = `translate(${dx * 28}px, ${dy * 28}px)`;
}
stick.addEventListener('pointerdown', (e) => {
  stickId = e.pointerId;
  stick.setPointerCapture(e.pointerId);
  stickMove(e);
});
stick.addEventListener('pointermove', (e) => {
  if (e.pointerId === stickId) stickMove(e);
});
function stickEnd(e) {
  if (e.pointerId === stickId) {
    stickId = null;
    joy.x = 0;
    joy.y = 0;
    knob.style.transform = 'translate(0,0)';
  }
}
stick.addEventListener('pointerup', stickEnd);
stick.addEventListener('pointercancel', stickEnd);
btnA.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  startIfTitle();
  interact(world);
});
btnB.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  shooSnail(world);
});

requestAnimationFrame(frame);
