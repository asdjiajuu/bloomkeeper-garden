// Bloomkeeper — canvas renderer. Draws a world state; no logic here.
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
  CROPS,
  MAX_STAGE,
  POND,
  plotCenter,
  plotRect,
} from './config.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
}

function leaf(ctx, x, y, len, ang, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, -len / 2, len * 0.28, len / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ---- crops ----------------------------------------------------------
function drawCrop(ctx, cropIndex, stage, cx, cy, t) {
  const crop = CROPS[cropIndex];
  const sway = Math.sin(t * 1.6 + cx * 0.05) * 2;
  ctx.save();
  ctx.translate(cx + sway * 0.3, cy);
  if (stage === 0) {
    // seed sprout
    ctx.strokeStyle = '#3f8f4f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.lineTo(0, -4);
    ctx.stroke();
    leaf(ctx, 0, -4, 9, -0.7, '#58b368');
    leaf(ctx, 0, -4, 9, 0.7, '#6fc47f');
    ctx.restore();
    return;
  }
  if (crop.key === 'carrot') {
    const s = stage === 1 ? 0.6 : stage === 2 ? 0.85 : 1;
    ctx.fillStyle = '#3f8f4f';
    for (let i = -2; i <= 2; i++) {
      leaf(ctx, i * 3, -6 * s, 16 * s, i * 0.45, i % 2 ? '#4da85e' : '#37924a');
    }
    if (stage === 3) {
      ctx.fillStyle = '#e8712a';
      ctx.beginPath();
      ctx.moveTo(-7, 2);
      ctx.lineTo(7, 2);
      ctx.lineTo(0, 16);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#c65a1a';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-4, 6);
      ctx.lineTo(-2, 11);
      ctx.moveTo(4, 6);
      ctx.lineTo(2, 11);
      ctx.stroke();
    }
  } else if (crop.key === 'lettuce') {
    const s = stage === 1 ? 0.55 : stage === 2 ? 0.8 : 1;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      leaf(ctx, Math.cos(a) * 6 * s, -4 + Math.sin(a) * 4 * s, 15 * s, a, i % 2 ? '#6fc47f' : '#58b368');
    }
    ctx.fillStyle = '#8fd19a';
    ellipse(ctx, 0, -4, 8 * s, 6 * s);
    ctx.fill();
  } else if (crop.key === 'sunflower') {
    const h = stage === 1 ? 22 : stage === 2 ? 34 : 46;
    ctx.strokeStyle = '#3f8f4f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.quadraticCurveTo(3, -h / 2, 0, -h);
    ctx.stroke();
    leaf(ctx, 0, -h * 0.5, 12, -0.9, '#4da85e');
    const r = stage === 1 ? 5 : stage === 2 ? 8 : 12;
    ctx.fillStyle = '#f2c230';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      leaf(ctx, Math.cos(a) * r, -h + Math.sin(a) * r, r * 1.1, a, '#f7cf4a');
    }
    ctx.fillStyle = '#6b4a1f';
    ellipse(ctx, 0, -h, r * 0.75, r * 0.75);
    ctx.fill();
    ctx.fillStyle = '#8a6134';
    for (let i = 0; i < 5; i++) {
      ellipse(ctx, (i - 2) * r * 0.28, -h + (i % 2 ? 2 : -2), 1.2, 1.2);
      ctx.fill();
    }
  } else if (crop.key === 'tomato') {
    const s = stage === 1 ? 0.6 : stage === 2 ? 0.85 : 1;
    ctx.strokeStyle = '#2f7d3d';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(-4, -8 * s);
    ctx.moveTo(0, 8);
    ctx.lineTo(4, -10 * s);
    ctx.stroke();
    for (let i = -1; i <= 1; i++) leaf(ctx, i * 6, -6 * s, 12 * s, i * 0.6, '#4da85e');
    if (stage >= 2) {
      const n = stage === 2 ? 2 : 4;
      for (let i = 0; i < n; i++) {
        const a = -0.9 + i * 0.6;
        ctx.fillStyle = stage === 2 ? '#e0785a' : '#d9382b';
        ellipse(ctx, Math.sin(a) * 12, -4 + Math.cos(a) * 6, 5.5, 5.5);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ellipse(ctx, Math.sin(a) * 12 - 1.5, -6 + Math.cos(a) * 6, 1.8, 1.8);
        ctx.fill();
      }
    }
  } else if (crop.key === 'strawberry') {
    const s = stage === 1 ? 0.55 : stage === 2 ? 0.8 : 1;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      leaf(ctx, Math.cos(a) * 7 * s, -2 + Math.sin(a) * 5 * s, 13 * s, a, i % 2 ? '#3f9a52' : '#35853f');
    }
    if (stage >= 2) {
      const n = stage === 2 ? 2 : 4;
      for (let i = 0; i < n; i++) {
        const bx = -10 + i * 7;
        const by = 2 + (i % 2) * 5;
        ctx.fillStyle = '#e84a6f';
        ctx.beginPath();
        ctx.moveTo(bx, by + 4);
        ctx.quadraticCurveTo(bx - 6, by - 3, bx, by - 5);
        ctx.quadraticCurveTo(bx + 6, by - 3, bx, by + 4);
        ctx.fill();
        ctx.fillStyle = '#ffd9e2';
        ellipse(ctx, bx - 2, by - 1, 0.9, 0.9);
        ctx.fill();
        ellipse(ctx, bx + 2, by + 1, 0.9, 0.9);
        ctx.fill();
      }
    }
  } else if (crop.key === 'pumpkin') {
    const s = stage === 1 ? 0.55 : stage === 2 ? 0.8 : 1;
    ctx.strokeStyle = '#2f7d3d';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.quadraticCurveTo(10, -2, 14, -8 * s);
    ctx.moveTo(0, 8);
    ctx.quadraticCurveTo(-10, 0, -14, -6 * s);
    ctx.stroke();
    leaf(ctx, -8, -4, 13 * s, -0.8, '#4da85e');
    leaf(ctx, 8, -4, 13 * s, 0.8, '#37924a');
    if (stage >= 2) {
      const r = stage === 2 ? 8 : 14;
      ctx.fillStyle = '#e07b1f';
      ellipse(ctx, 0, 2, r, r * 0.82);
      ctx.fill();
      ctx.strokeStyle = '#b85f10';
      ctx.lineWidth = 1.5;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.ellipse(0, 2, Math.abs(i) * r * 0.45 + 2, r * 0.82, 0, -Math.PI / 2, Math.PI / 2);
        ctx.stroke();
      }
      ctx.strokeStyle = '#3f8f4f';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, 2 - r * 0.82);
      ctx.quadraticCurveTo(3, -r - 4, 7, -r - 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawWeed(ctx, cx, cy, t) {
  ctx.strokeStyle = '#2c6e33';
  ctx.lineWidth = 2;
  for (let i = -2; i <= 2; i++) {
    const sway = Math.sin(t * 2 + i) * 2;
    ctx.beginPath();
    ctx.moveTo(cx + i * 4, cy + 8);
    ctx.quadraticCurveTo(cx + i * 5 + sway, cy - 6, cx + i * 7 + sway, cy - 14);
    ctx.stroke();
  }
}

function drawSnail(ctx, s, t) {
  const wob = Math.sin(t * 3 + s.x) * 1.5;
  ctx.save();
  ctx.translate(s.x, s.y + wob * 0.3);
  // body
  ctx.fillStyle = '#c9a06a';
  rr(ctx, -13, -4, 26, 9, 4);
  ctx.fill();
  // head + eye stalks
  ctx.fillStyle = '#d9b47e';
  ellipse(ctx, 12, -6, 4, 5);
  ctx.fill();
  ctx.strokeStyle = '#8a6a42';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(11, -10);
  ctx.lineTo(10, -15);
  ctx.moveTo(14, -10);
  ctx.lineTo(15, -15);
  ctx.stroke();
  ctx.fillStyle = '#222';
  ellipse(ctx, 10, -15, 1.6, 1.6);
  ctx.fill();
  ellipse(ctx, 15, -15, 1.6, 1.6);
  ctx.fill();
  // shell
  ctx.fillStyle = '#a86f3c';
  ellipse(ctx, -2, -9, 10, 9);
  ctx.fill();
  ctx.strokeStyle = '#7d4f27';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(-2, -9, 6, 0, Math.PI * 1.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-2, -9, 3, 0, Math.PI * 1.5);
  ctx.stroke();
  ctx.restore();
}

function drawBee(ctx, b, t) {
  const flap = Math.sin(t * 40) * 0.5;
  ctx.save();
  ctx.translate(b.x, b.y);
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ellipse(ctx, -3, -4 + flap * 3, 4, 2.5);
  ctx.fill();
  ellipse(ctx, 3, -4 - flap * 3, 4, 2.5);
  ctx.fill();
  ctx.fillStyle = '#f2c230';
  ellipse(ctx, 0, 0, 5, 4);
  ctx.fill();
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-2, -3);
  ctx.lineTo(-2, 3);
  ctx.moveTo(2, -3);
  ctx.lineTo(2, 3);
  ctx.stroke();
  ctx.restore();
}

function drawPlayer(ctx, p, t) {
  const bob = p.moving ? Math.sin(p.bob) * 2 : 0;
  ctx.save();
  ctx.translate(p.x, p.y + bob * 0.4);
  ctx.scale(p.facing, 1);
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ellipse(ctx, 0, 16, 16, 5);
  ctx.fill();
  // legs / boots
  ctx.fillStyle = '#3b5bdb';
  rr(ctx, -8, 4, 6, 12, 2);
  ctx.fill();
  rr(ctx, 2, 4, 6, 12, 2);
  ctx.fill();
  ctx.fillStyle = '#5b3a1e';
  rr(ctx, -9, 13, 8, 4, 2);
  ctx.fill();
  rr(ctx, 1, 13, 8, 4, 2);
  ctx.fill();
  // overalls + shirt
  ctx.fillStyle = '#4a7c59';
  rr(ctx, -11, -8, 22, 15, 5);
  ctx.fill();
  ctx.fillStyle = '#3b5bdb';
  rr(ctx, -9, 0, 18, 8, 3);
  ctx.fill();
  // arms
  ctx.fillStyle = '#4a7c59';
  rr(ctx, -15, -7, 5, 12, 2);
  ctx.fill();
  rr(ctx, 10, -7, 5, 12, 2);
  ctx.fill();
  // head
  ctx.fillStyle = '#f2c9a0';
  ellipse(ctx, 0, -16, 8.5, 8.5);
  ctx.fill();
  // straw hat
  ctx.fillStyle = '#e8c96a';
  ellipse(ctx, 0, -21, 14, 4.5);
  ctx.fill();
  ctx.fillStyle = '#dfb84e';
  ellipse(ctx, 0, -24, 8, 5);
  ctx.fill();
  ctx.fillStyle = '#7d5a2e';
  ctx.fillRect(-8, -24, 16, 2.5);
  // smile
  ctx.strokeStyle = '#7a4a2b';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(1, -14, 3, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  ctx.fillStyle = '#222';
  ellipse(ctx, -3, -18, 1.2, 1.6);
  ctx.fill();
  ellipse(ctx, 5, -18, 1.2, 1.6);
  ctx.fill();
  ctx.restore();
}

// ---- background -----------------------------------------------------
function drawBackground(ctx, world, t) {
  // lawn
  const g = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  g.addColorStop(0, '#8fce6e');
  g.addColorStop(1, '#6db35a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  // mowing stripes
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let i = 0; i < 8; i++) {
    if (i % 2 === 0) ctx.fillRect(0, i * 90, CANVAS_W, 45);
  }
  // flower border along the bottom path
  for (let x = 30; x < CANVAS_W - 20; x += 46) {
    const c = ['#ff8fb3', '#ffd166', '#ffffff'][Math.floor(x / 46) % 3];
    ctx.fillStyle = c;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ellipse(ctx, x + Math.cos(a) * 4, 700 + Math.sin(a) * 4, 3, 3);
      ctx.fill();
    }
    ctx.fillStyle = '#f2c230';
    ellipse(ctx, x, 700, 2.5, 2.5);
    ctx.fill();
  }
  // fence around the garden area
  ctx.strokeStyle = '#a9805a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(28, 132);
  ctx.lineTo(768, 132);
  ctx.moveTo(28, 588);
  ctx.lineTo(768, 588);
  ctx.stroke();
  ctx.fillStyle = '#b98d63';
  for (let x = 28; x <= 768; x += 74) {
    ctx.fillRect(x - 3, 122, 6, 22);
    ctx.fillRect(x - 3, 578, 6, 22);
  }
  // pond
  ctx.save();
  ctx.fillStyle = '#7ec8e3';
  ellipse(ctx, POND.x, POND.y, POND.rx, POND.ry);
  ctx.fill();
  ctx.fillStyle = '#5fb2d8';
  ellipse(ctx, POND.x, POND.y + 14, POND.rx - 24, POND.ry - 30);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const ry = 30 + i * 46 + Math.sin(t * 0.8 + i) * 4;
    ctx.beginPath();
    ctx.ellipse(POND.x, POND.y - 60 + i * 60, 46 - i * 8, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // reeds + lily pads
  ctx.strokeStyle = '#3f8f4f';
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    const rx = POND.x - POND.rx + 18 + i * 12;
    ctx.beginPath();
    ctx.moveTo(rx, POND.y - POND.ry + 26);
    ctx.quadraticCurveTo(rx + 6, POND.y - POND.ry - 6, rx + 2, POND.y - POND.ry - 18);
    ctx.stroke();
  }
  ctx.fillStyle = '#4da85e';
  ellipse(ctx, POND.x + 60, POND.y + 90, 16, 6);
  ctx.fill();
  ellipse(ctx, POND.x - 40, POND.y + 120, 13, 5);
  ctx.fill();
  ctx.fillStyle = '#ff8fb3';
  ellipse(ctx, POND.x + 60, POND.y + 86, 4, 4);
  ctx.fill();
  // pond label
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('POND — refill the can (walk close, press E)', POND.x, POND.y + POND.ry - 14);
  ctx.restore();
  // little shed top-right corner
  ctx.save();
  ctx.translate(1150, 108);
  ctx.fillStyle = '#b98d63';
  rr(ctx, -42, -8, 84, 52, 4);
  ctx.fill();
  ctx.fillStyle = '#8a5a3b';
  ctx.beginPath();
  ctx.moveTo(-50, -8);
  ctx.lineTo(0, -34);
  ctx.lineTo(50, -8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5b3a1e';
  rr(ctx, -12, 12, 24, 32, 2);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(-34, 2, 14, 14);
  ctx.fillRect(20, 2, 14, 14);
  ctx.restore();
  // sun + clouds drift — the sun stays below the HUD bar (ends y=62)
  const dayFrac = world.dayTime / DAY_LEN;
  const sunX = 90 + dayFrac * (CANVAS_W - 180);
  const sunY = 96 - Math.sin(dayFrac * Math.PI) * 20;
  ctx.fillStyle = '#ffd94a';
  ellipse(ctx, sunX, sunY, 18, 18);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,217,74,0.25)';
  ellipse(ctx, sunX, sunY, 27, 27);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 3; i++) {
    const cx = ((t * 6 + i * 420) % (CANVAS_W + 240)) - 120;
    const cy = 40 + i * 22;
    ellipse(ctx, cx, cy, 34, 13);
    ctx.fill();
    ellipse(ctx, cx + 22, cy + 4, 26, 10);
    ctx.fill();
  }
}

// ---- plots ----------------------------------------------------------
function drawPlots(ctx, world, t) {
  for (const p of world.plots) {
    const r = plotRect(p.col, p.row);
    if (p.state === 'grass') {
      ctx.fillStyle = '#79bd5e';
      rr(ctx, r.x, r.y, r.w, r.h, 8);
      ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,0.08)';
      ctx.beginPath();
      ctx.moveTo(r.x + 8, r.y + r.h - 8);
      ctx.lineTo(r.x + 14, r.y + r.h - 20);
      ctx.lineTo(r.x + 20, r.y + r.h - 8);
      ctx.closePath();
      ctx.fill();
    } else {
      // tilled soil
      ctx.fillStyle = p.moisture > 0.4 ? '#6b4a2f' : '#8a6238';
      rr(ctx, r.x, r.y, r.w, r.h, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.18)';
      ctx.lineWidth = 2;
      for (let i = 1; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(r.x + 6, r.y + i * (r.h / 3));
        ctx.lineTo(r.x + r.w - 6, r.y + i * (r.h / 3));
        ctx.stroke();
      }
      if (p.moisture > 0.4) {
        ctx.fillStyle = 'rgba(90,160,220,0.25)';
        rr(ctx, r.x + 4, r.y + r.h - 14, r.w - 8, 8, 4);
        ctx.fill();
      }
    }
    if (p.state === 'planted') {
      const c = plotCenter(p.col, p.row);
      drawCrop(ctx, p.crop, p.stage, c.x, c.y + 8, t);
      // growth progress ring on immature crops
      if (p.stage < MAX_STAGE) {
        ctx.strokeStyle = 'rgba(255,255,255,0.75)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(c.x, c.y - 22, 5, -Math.PI / 2, -Math.PI / 2 + p.growth * Math.PI * 2);
        ctx.stroke();
      } else {
        // mature sparkle
        const tw = 0.5 + 0.5 * Math.sin(t * 4 + p.col * 2 + p.row);
        ctx.fillStyle = `rgba(255,240,150,${0.5 + tw * 0.5})`;
        ctx.font = 'bold 15px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('✦', c.x + 18, c.y - 16);
      }
    }
    if (p.weed) drawWeed(ctx, r.x + r.w / 2, r.y + r.h / 2, t);
  }
}

// ---- HUD ------------------------------------------------------------
function drawHUD(ctx, world) {
  // top bar
  ctx.fillStyle = 'rgba(20,40,20,0.55)';
  rr(ctx, 16, 10, CANVAS_W - 32, 52, 12);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Day ${world.day}/${TOTAL_DAYS}`, 30, 44);
  // day progress sun-track
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(150, 48);
  ctx.lineTo(290, 48);
  ctx.stroke();
  ctx.fillStyle = '#ffd94a';
  ellipse(ctx, 150 + (world.dayTime / DAY_LEN) * 140, 48, 7, 7);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText(world.weather === 'rain' ? '🌧 Rain' : '☀ Sunny', 306, 43);
  // coins + goal
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(`🪙 $${world.coins}`, 420, 44);
  const goalW = 200;
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  rr(ctx, 560, 28, goalW, 16, 8);
  ctx.fill();
  ctx.fillStyle = '#ffd94a';
  rr(ctx, 560, 28, goalW * Math.min(1, world.earned / GOAL_EARNED), 16, 8);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText(`Goal $${world.earned}/$${GOAL_EARNED}`, 772, 43);
  // water gauge
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('💧', 950, 43);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  rr(ctx, 976, 28, 110, 16, 8);
  ctx.fill();
  ctx.fillStyle = '#5fb2d8';
  rr(ctx, 976, 28, 110 * (world.water / 100), 16, 8);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`🌱 ${world.harvests}  🧺 ${world.compost}`, 1256, 43);
  ctx.textAlign = 'left';
  // combo badge — below the bar on the left, clear of the counters
  if (world.combo > 1 && world.comboTimer > 0) {
    ctx.fillStyle = '#ff9f1c';
    rr(ctx, 16, 68, 118, 36, 12);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 19px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`COMBO x${Math.min(world.combo, 5)}`, 75, 93);
    ctx.textAlign = 'left';
  }
}

function drawSeedBar(ctx, world) {
  const barW = 640;
  const x0 = (CANVAS_W - barW) / 2;
  const y0 = CANVAS_H - 66;
  ctx.fillStyle = 'rgba(20,40,20,0.55)';
  rr(ctx, x0, y0, barW, 56, 12);
  ctx.fill();
  const slotW = barW / CROPS.length;
  CROPS.forEach((crop, i) => {
    const x = x0 + i * slotW;
    const sel = world.selected === i;
    if (sel) {
      ctx.fillStyle = 'rgba(255,217,74,0.9)';
      rr(ctx, x + 3, y0 + 3, slotW - 6, 50, 9);
      ctx.fill();
    }
    ctx.fillStyle = sel ? '#222' : '#fff';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${i + 1}`, x + slotW / 2, y0 + 17);
    ctx.fillStyle = crop.color;
    ellipse(ctx, x + slotW / 2, y0 + 30, 8, 8);
    ctx.fill();
    ctx.fillStyle = sel ? '#222' : '#fff';
    ctx.font = '12px sans-serif';
    ctx.fillText(`${crop.name} $${crop.price}`, x + slotW / 2, y0 + 48);
  });
  ctx.textAlign = 'left';
  // controls hint
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('WASD move · E work · F shoo snail · C fertilize (3🧺) · P pause · M mute', CANVAS_W - 16, CANVAS_H - 74);
  ctx.textAlign = 'left';
}

function drawToast(ctx, world) {
  if (world.toastTimer > 0 && world.toast) {
    ctx.font = 'bold 16px sans-serif';
    const w = ctx.measureText(world.toast).width + 28;
    ctx.fillStyle = 'rgba(20,40,20,0.7)';
    rr(ctx, (CANVAS_W - w) / 2, CANVAS_H - 118, w, 32, 16);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.fillText(world.toast, CANVAS_W / 2, CANVAS_H - 96);
    ctx.textAlign = 'left';
  }
  if (world.bannerTimer > 0 && world.banner) {
    ctx.font = 'bold 24px sans-serif';
    const w = ctx.measureText(world.banner).width + 40;
    ctx.fillStyle = 'rgba(20,40,20,0.75)';
    rr(ctx, (CANVAS_W - w) / 2, 78, w, 44, 22);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.textAlign = 'center';
    ctx.fillText(world.banner, CANVAS_W / 2, 108);
    ctx.textAlign = 'left';
  }
}

function drawRain(ctx, world, t) {
  if (world.weather !== 'rain') return;
  ctx.fillStyle = 'rgba(60,90,140,0.14)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.strokeStyle = 'rgba(180,210,255,0.7)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 90; i++) {
    const x = ((i * 137 + t * 420) % (CANVAS_W + 40)) - 20;
    const y = ((i * 89 + t * 900) % (CANVAS_H + 40)) - 20;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 8, y + 22);
    ctx.stroke();
  }
}

function drawPanel(ctx, title, lines, accent = '#ffd94a') {
  ctx.fillStyle = 'rgba(15,30,15,0.72)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  const w = 640;
  const h = 120 + lines.length * 30;
  const x = (CANVAS_W - w) / 2;
  const y = (CANVAS_H - h) / 2;
  ctx.fillStyle = '#fff8e7';
  rr(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  rr(ctx, x, y, w, h, 18);
  ctx.stroke();
  ctx.fillStyle = '#2c4a2c';
  ctx.font = 'bold 40px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, CANVAS_W / 2, y + 62);
  ctx.font = '18px sans-serif';
  ctx.fillStyle = '#444';
  lines.forEach((line, i) => {
    ctx.fillText(line, CANVAS_W / 2, y + 108 + i * 30);
  });
  ctx.textAlign = 'left';
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(15,30,15,0.45)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 76px sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.4)';
  ctx.shadowBlur = 12;
  ctx.fillText('🌻 Bloomkeeper 🌻', CANVAS_W / 2, 210);
  ctx.shadowBlur = 0;
  ctx.font = 'bold 26px sans-serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText('A cozy gardening game — till, plant, water, harvest!', CANVAS_W / 2, 258);
  const w = 620;
  const x = (CANVAS_W - w) / 2;
  ctx.fillStyle = 'rgba(20,40,20,0.65)';
  rr(ctx, x, 300, w, 190, 16);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = '19px sans-serif';
  const lines = [
    'E — till soil · plant seeds · water · harvest',
    '1–6 — pick a seed · F — shoo snails · C — fertilize (3 compost)',
    'Refill the watering can at the pond. Rain waters everything.',
    `Earn $${GOAL_EARNED} in ${TOTAL_DAYS} days to win. Chain harvests for combos!`,
  ];
  lines.forEach((line, i) => ctx.fillText(line, CANVAS_W / 2, 336 + i * 34));
  ctx.font = 'bold 26px sans-serif';
  const pulse = 0.6 + 0.4 * Math.sin(Date.now() / 400);
  ctx.fillStyle = `rgba(255,233,168,${pulse})`;
  ctx.fillText('Press ENTER or click to start', CANVAS_W / 2, 540);
  if (world.best > 0) {
    ctx.fillStyle = '#fff';
    ctx.font = '18px sans-serif';
    ctx.fillText(`Best score: ${world.best}`, CANVAS_W / 2, 578);
  }
  ctx.textAlign = 'left';
}

// ---- main entry -----------------------------------------------------
export function draw(ctx, world, t) {
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  drawBackground(ctx, world, t);
  drawPlots(ctx, world, t);
  for (const s of world.snails) drawSnail(ctx, s, t);
  for (const b of world.bees) drawBee(ctx, b, t);
  drawPlayer(ctx, world.player, t);
  // dusk tint late in the day
  const dayFrac = world.dayTime / DAY_LEN;
  if (dayFrac > 0.78 && world.status === 'playing') {
    ctx.fillStyle = `rgba(255,140,60,${(dayFrac - 0.78) * 0.9})`;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  }
  drawRain(ctx, world, t);
  if (world.status !== 'title') {
    drawHUD(ctx, world);
    drawSeedBar(ctx, world);
    drawToast(ctx, world);
  }
  if (world.status === 'title') drawTitle(ctx, world);
  else if (world.status === 'paused') {
    drawPanel(ctx, 'Paused', ['Press P to keep gardening', 'M — mute · R — restart']);
  } else if (world.status === 'won') {
    drawPanel(
      ctx,
      '🏆 Harvest Festival!',
      [
        `You earned $${world.earned} — the village feasts on your garden!`,
        `Score ${world.score} · ${world.harvests} harvests · ${world.weedsPulled} weeds pulled`,
        `Best score: ${Math.max(world.best, world.score)}`,
        'Press R to play again',
      ],
      '#7ec850',
    );
  } else if (world.status === 'lost') {
    drawPanel(
      ctx,
      '🥀 Season Over',
      [
        `You earned $${world.earned} of the $${GOAL_EARNED} goal.`,
        `Score ${world.score} · ${world.harvests} harvests`,
        'The soil is patient — try again next season!',
        'Press R to play again',
      ],
      '#d97b6b',
    );
  }
}
