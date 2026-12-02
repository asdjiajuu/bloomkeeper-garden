// Bloomkeeper — entrypoint (Node 22, stdlib only).
//
// The grader runs `node /bot/main.ts` with no network, /bot read-only and
// an empty writable $MAKEFUN_OUTPUT_DIR. This program copies the game and
// its screenshots into the output directory and writes dossier.json in the
// makefun/dossier/v1 shape: { schema, cover, text, images[] } with each
// image's sha256 and canonical base64. Fully deterministic: fixed text,
// fixed file order, no timestamps, no randomness, no network.
import { createHash } from 'node:crypto';
import { copyFileSync, cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const OUT = process.env.MAKEFUN_OUTPUT_DIR || join(ROOT, 'out');

const SHOTS: Array<{ file: string; caption: string }> = [
  { file: '1-start.jpg', caption: 'Title screen over the live garden.' },
  { file: '2-plant.jpg', caption: 'Day 2: tilling beds, planting a sunflower, seed bar and HUD.' },
  { file: '3-harvest.jpg', caption: 'Day 4: a full bed of mature crops, combo x3, harvest payout.' },
  { file: '4-rain.jpg', caption: 'Day 5: rain waters every crop while a snail sneaks in.' },
];

const TEXT = [
  'Bloomkeeper — a cozy gardening game.',
  '',
  'You are the keeper of a small garden. Over 7 days of 80 seconds each,',
  'till the soil, plant seeds, water them, pull weeds, shoo snails and',
  'harvest crops to earn $300 before the season ends.',
  '',
  'How it plays:',
  '- 10x6 garden beds. E (or Space, or tap) tills grass, plants the',
  '  selected seed on tilled soil, waters a thirsty crop, and harvests',
  '  a mature one. 1-6 pick a seed; Q cycles seeds.',
  '- 6 crops with different costs, growth times and payouts: Carrot $5/$12,',
  '  Lettuce $8/$20, Sunflower $12/$30, Tomato $15/$38, Strawberry',
  '  $20/$50, Pumpkin $30/$90. Sunflowers attract bees that pollinate',
  '  neighbouring crops, speeding their growth by 50%.',
  '- Watering can holds 100 units (25 per watering); refill it at the pond.',
  '  Dry crops stall, rain waters every plot at once.',
  '- Weeds sprout on worked beds and choke growth until pulled. Snails crawl',
  '  in from day 2 and eat a growth stage per bite; press F to shoo them.',
  '- Harvests chain into a combo (up to x5) when they land within 4 seconds.',
  '  Each harvest also earns 1 compost; 3 compost fertilizes a growing crop',
  '  (C) for an instant growth stage.',
  '- Day/night light shifts across each day; win by earning $300 in 7 days.',
  '  Score is earnings + 15 per harvest + 500 win bonus; best score is kept.',
  '',
  'Controls: WASD/arrows move, E work, F shoo snail, C fertilize,',
  '1-6/Q seeds, P pause, M mute, R restart. Touch: virtual joystick,',
  'E/F buttons, tap a seed or a plot.',
  '',
  'Tech: static files, no build step, no external assets. All art is drawn',
  'in code on canvas; all sound is synthesized with WebAudio. The game',
  'logic (game/src/world.js) is pure and deterministic for a fixed seed;',
  'tests/logic.test.mjs covers planting, watering, growth, weeds, snails,',
  'rain, combos, bees, days, win/lose and determinism (15 tests).',
  '',
  'Run it: serve this folder with any static server and open',
  'game/index.html (for example: python3 -m http.server, then',
  'http://localhost:8000/game/index.html). Screenshots: open',
  'game/index.html?shot=start|plant|harvest|rain.',
  '',
  'Files: game/index.html, game/src/config.js, game/src/rng.js,',
  'game/src/audio.js, game/src/world.js, game/src/render.js,',
  'game/src/main.js, tests/logic.test.mjs, main.ts,',
  'screenshots/1-start.jpg, 2-plant.jpg, 3-harvest.jpg, 4-rain.jpg.',
].join('\n');

function sha256Hex(bytes: Buffer): string {
  return createHash('sha256').update(bytes).digest('hex');
}

function main(): void {
  mkdirSync(OUT, { recursive: true });

  // Copy the playable game and the screenshots into the output.
  const gameOut = join(OUT, 'game');
  const shotsOut = join(OUT, 'screenshots');
  mkdirSync(gameOut, { recursive: true });
  mkdirSync(shotsOut, { recursive: true });
  cpSync(join(ROOT, 'game'), gameOut, { recursive: true });
  for (const shot of SHOTS) {
    copyFileSync(join(ROOT, 'screenshots', shot.file), join(shotsOut, shot.file));
  }

  // Build the dossier (max 4 MiB, at most 8 images, cover is index 0).
  const images = SHOTS.map((shot) => {
    const bytes = readFileSync(join(ROOT, 'screenshots', shot.file));
    return {
      name: shot.file,
      media_type: 'image/jpeg',
      sha256: sha256Hex(bytes),
      base64: bytes.toString('base64'),
    };
  });
  const dossier = {
    schema: 'makefun/dossier/v1',
    cover: 0,
    text: TEXT,
    images,
  };
  const out = Buffer.from(JSON.stringify(dossier), 'utf8');
  if (out.byteLength > 4 * 1024 * 1024) {
    throw new Error(`dossier is ${out.byteLength} bytes, over the 4 MiB cap`);
  }
  writeFileSync(join(OUT, 'dossier.json'), out);
  console.log(`dossier.json: ${out.byteLength} bytes, ${images.length} images`);
  for (const shot of SHOTS) {
    const bytes = readFileSync(join(ROOT, 'screenshots', shot.file));
    console.log(`  ${shot.file}: ${bytes.length} bytes — ${shot.caption}`);
  }
}

main();
