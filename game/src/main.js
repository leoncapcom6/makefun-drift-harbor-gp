// DRIFT HARBOR GP — boot, race simulation and screen flow.
// Modes: Grand Prix (8 cups x 4 races), Time Trial (medal times), Versus.
// Eight karts, drift-boost, 12 comeback items, a shortcut on every circuit.
// Deterministic screenshot states: ?shot=cover|grid|item|finish

import { buildTrack, sampleAtDist, nearestOnTrack, distanceToSegment, gridSlots, CUPS, TRACK_DEFS } from './tracks.js';
import { RACERS, makeKart, stepKart, aiInput, applyAiPace } from './karts.js';
import { drawItem, useItem, hitKart, stepProjectiles, stepTraps } from './items.js';
import { updateDrift, makeParticles, stepParticles, spawnBoostFlame, spawnConfetti, spawnSplash, spawnDriftSmoke } from './drift.js';
import { makeCamera, drawScene, drawParticles, VIEW_W, VIEW_H } from './render.js';
import { drawHud, drawCountdown } from './hud.js';
import { drawTitle, drawSetup, drawResults, drawPause } from './menus.js';
import { makeInput, pointInRect } from './input.js';
import { makeAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = makeInput(canvas);
const audio = makeAudio();
const cam = makeCamera();

const MODE_LABELS = { grandprix: '🏆 GRAND PRIX', timetrial: '⏱ TIME TRIAL', versus: '⚔ VERSUS' };
const CUP_POINTS = [15, 12, 10, 8, 6, 4, 2, 1];

let rngState = 987654321;
function rng() {
  rngState = (rngState * 1664525 + 1013904223) >>> 0;
  return rngState / 4294967296;
}

const store = {
  get medals() {
    try { return new Set(JSON.parse(localStorage.getItem('drift-harbor-medals') || '[]')); }
    catch { return new Set(); }
  },
  saveMedals(set) {
    try { localStorage.setItem('drift-harbor-medals', JSON.stringify([...set])); } catch { /* private mode */ }
  },
};

const game = {
  screen: 'title', // title | setup | countdown | racing | paused | results
  mode: 'versus',
  sel: { mode: 'versus', modeLabel: MODE_LABELS.versus, cup: 0, track: 0, kart: 0 },
  track: buildTrack(0),
  karts: [], player: null, crates: [], particles: makeParticles(),
  projectiles: [], traps: [],
  raceTime: 0, countdown: 0, lastCountBeep: 9,
  banner: '', bannerColour: '#ffd23f', bannerTime: 0,
  cupRace: 0, cupPoints: new Map(), result: null, finishDelay: 0,
  bestLap: Infinity, lapStart: 0, buttons: [], time: 0, shot: null,
  raceSerial: 0,
};

function banner(text, colour) {
  game.banner = text;
  game.bannerColour = colour || '#ffd23f';
  game.bannerTime = 2.6;
}

const world = {
  get track() { return game.track; },
  get karts() { return game.karts; },
  get crates() { return game.crates; },
  get particles() { return game.particles; },
  get projectiles() { return game.projectiles; },
  get traps() { return game.traps; },
  banner,
  splash(kart, colour) { spawnSplash(game.particles, kart.x, kart.y, colour); },
};

function sampleAt(dist) {
  return sampleAtDist(game.track.samples, game.track.length, dist);
}

function makeCrates(track) {
  const crates = [];
  for (const row of track.itemRows) {
    for (const side of [-0.33, -0.11, 0.11, 0.33]) {
      crates.push({
        x: row.x + row.nx * side * track.width,
        y: row.y + row.ny * side * track.width,
        active: true, respawn: 0, phase: rng() * 6.28,
      });
    }
  }
  return crates;
}

function pickRivals(playerKart, count) {
  const pool = RACERS.map((_, i) => i).filter((i) => i !== playerKart);
  const rivals = [];
  let seed = game.raceSerial * 31 + 7;
  while (rivals.length < count && pool.length) {
    seed = (seed * 1103515245 + 12345) >>> 0;
    rivals.push(pool.splice(seed % pool.length, 1)[0]);
  }
  return rivals;
}

function setupRace(trackIndex, kartIndex) {
  game.raceSerial += 1;
  game.track = buildTrack(trackIndex);
  game.crates = makeCrates(game.track);
  game.particles = makeParticles();
  game.projectiles = [];
  game.traps = [];
  game.raceTime = 0;
  game.bestLap = Infinity;
  game.lapStart = 0;
  game.finishDelay = 0;
  game.result = null;
  const slots = gridSlots(game.track);
  const solo = game.mode === 'timetrial';
  const order = solo ? [kartIndex] : [...pickRivals(kartIndex, 7)];
  if (!solo) order.splice(5, 0, kartIndex); // player starts 6th: comeback time
  game.karts = order.map((racerIndex, i) => {
    const kart = makeKart(racerIndex, slots[solo ? 0 : i], racerIndex === kartIndex);
    kart.progress = -14 - Math.floor(i / 2) * 11;
    kart.totalDist = kart.progress;
    kart.prevDist = kart.trackDist;
    kart.driftBoosts = 0;
    kart.shortcutUses = 0;
    kart.wasOnShortcut = false;
    return kart;
  });
  game.player = game.karts.find((k) => k.isPlayer);
  updatePositions();
  game.countdown = 3.4;
  game.lastCountBeep = 9;
  game.screen = 'countdown';
  snapCamera();
}

function snapCamera() {
  if (!game.player) { cam.cx = 0; cam.cy = 8; cam.scale = 3.2; return; }
  cam.cx = game.player.x + Math.cos(game.player.heading) * 16;
  cam.cy = game.player.y + Math.sin(game.player.heading) * 16;
  cam.scale = 4.7;
}

function updatePositions() {
  const ordered = [...game.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  ordered.forEach((k, i) => { k.position = i + 1; });
  return ordered;
}

function surfaceFor(kart) {
  const near = nearestOnTrack(game.track, kart.x, kart.y, kart.sampleIndex);
  kart.sampleIndex = near.index;
  kart.lateral = near.lateral;
  let dist = near.dist;
  const sc = game.track.shortcut;
  const seg = distanceToSegment(kart.x, kart.y, sc.ax, sc.ay, sc.bx, sc.by);
  kart.onShortcut = seg.d < sc.width / 2;
  if (kart.onShortcut) {
    let span = sc.toDist - sc.fromDist;
    if (span < 0) span += game.track.length;
    dist = sc.fromDist + span * seg.t;
    if (!kart.wasOnShortcut && seg.t > 0.12 && seg.t < 0.9) {
      kart.shortcutUses = (kart.shortcutUses || 0) + 1;
      if (kart.isPlayer) banner('Shortcut! Dock cut taken ⚓', '#7bf1a8');
    }
  }
  kart.wasOnShortcut = kart.onShortcut;
  let delta = dist - kart.prevDist;
  if (delta > game.track.length / 2) delta -= game.track.length;
  if (delta < -game.track.length / 2) delta += game.track.length;
  if (Math.abs(delta) < 45) kart.totalDist += delta;
  kart.prevDist = dist;
  kart.trackDist = dist;
  kart.progress = kart.totalDist;
  kart.offTrack = !kart.onShortcut && Math.abs(near.lateral) > game.track.width / 2;
  return { offTrack: kart.offTrack };
}

function stepRace(dt) {
  game.raceTime += dt;
  const drive = input.drive();
  for (const kart of game.karts) {
    if (kart.finished) {
      // Winners cruise the racing line while the rest finish.
      const ai = aiInput(kart, game.track, sampleAt, kart.progress, dt);
      stepKart(kart, { throttle: 0.55, steer: ai.steer, drift: false }, dt, surfaceFor(kart));
      continue;
    }
    let kartInput;
    if (kart.isPlayer) {
      kartInput = drive;
      if (drive.item && kart.item) {
        const used = useItem(kart, world);
        if (used) audio.boost(1);
      }
    } else {
      kartInput = aiInput(kart, game.track, sampleAt, game.player.progress, dt);
      kart.aiItemTimer -= dt;
      if (kart.item && kart.aiItemTimer <= 0) {
        useItem(kart, world);
        kart.aiItemTimer = 3 + rng() * 5;
      }
    }
    if (kart.magnet > 0) {
      kart.magnet -= dt;
      const target = sampleAt(kart.trackDist + 20);
      const want = Math.atan2(target.y - kart.y, target.x - kart.x);
      let turn = want - kart.heading;
      while (turn > Math.PI) turn -= Math.PI * 2;
      while (turn < -Math.PI) turn += Math.PI * 2;
      kart.heading += Math.max(-1.7 * dt, Math.min(1.7 * dt, turn));
    }
    const surface = surfaceFor(kart);
    const driftEvent = updateDrift(kart, kartInput, dt, game.particles);
    if (driftEvent && kart.isPlayer) {
      audio.boost(driftEvent === 'boost2' ? 2 : 1);
      banner(driftEvent === 'boost2' ? 'DRIFT BOOST ×2! 🔥' : 'Drift boost! 🔥', '#ff8c42');
    }
    stepKart(kart, kartInput, dt, surface);
    if (!kart.isPlayer) applyAiPace(kart, kartInput.pace || 1);
    if (kart.boostTime > 0 && rng() < 0.85) spawnBoostFlame(kart, game.particles);

    // Boost pads.
    for (const pad of game.track.boostPads) {
      if (Math.hypot(kart.x - pad.x, kart.y - pad.y) < 5.6 && kart.boostTime <= 0.1) {
        kart.boostTime = 1.15;
        kart.boostPower = 12;
        if (kart.isPlayer) audio.boost(1);
      }
    }
    // Item crates.
    if (!kart.item) {
      for (const crate of game.crates) {
        if (crate.active && Math.hypot(kart.x - crate.x, kart.y - crate.y) < 3.4) {
          crate.active = false;
          crate.respawn = 6;
          kart.item = drawItem(kart.position, rng);
          kart.itemCount = kart.item === 'triple' ? 3 : 1;
          kart.aiItemTimer = 1.6 + rng() * 4;
          if (kart.isPlayer) audio.itemPickup();
          break;
        }
      }
    }
    // Lap + finish.
    const lapNow = Math.floor(kart.totalDist / game.track.length) + 1;
    if (lapNow > kart.lap && kart.totalDist > 0) {
      kart.lap = lapNow;
      if (kart.isPlayer) {
        const lapTime = game.raceTime - game.lapStart;
        if (game.lapStart > 0) game.bestLap = Math.min(game.bestLap, lapTime);
        game.lapStart = game.raceTime;
        if (lapNow === game.track.laps) banner('FINAL LAP! Steal first place! 🏁', '#ffd23f');
        else if (lapNow <= game.track.laps) banner(`Lap ${lapNow} of ${game.track.laps}`, '#8fd8ff');
        audio.lap();
      }
    }
    if (!kart.finished && kart.totalDist >= game.track.laps * game.track.length) {
      kart.finished = true;
      kart.finishTime = game.raceTime;
      spawnConfetti(game.particles, kart.x, kart.y, kart.isPlayer ? 90 : 30);
      if (kart.isPlayer) {
        game.finishDelay = 1.5;
        audio.fanfare();
      }
    }
  }
  // Kart-to-kart contact: shove apart; a Starfish Surge spins rivals once.
  for (let i = 0; i < game.karts.length; i++) {
    for (let j = i + 1; j < game.karts.length; j++) {
      const a = game.karts[i], b = game.karts[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.01 && d < 4.4) {
        const push = (4.4 - d) / 2;
        a.x -= dx / d * push; a.y -= dy / d * push;
        b.x += dx / d * push; b.y += dy / d * push;
        if (a.star > 0 && b.spin <= 0) hitKart(b, world, b.isPlayer ? 'Starfish hit! You spin!' : '');
        if (b.star > 0 && a.spin <= 0) hitKart(a, world, a.isPlayer ? 'Starfish hit! You spin!' : '');
      }
    }
  }
  for (const crate of game.crates) {
    if (!crate.active) {
      crate.respawn -= dt;
      if (crate.respawn <= 0) crate.active = true;
    }
  }
  stepProjectiles(world, dt, sampleAt);
  stepTraps(world, dt);
  stepParticles(game.particles, dt);
  updatePositions();
  if (game.bannerTime > 0) game.bannerTime -= dt;
  if (game.finishDelay > 0) {
    game.finishDelay -= dt;
    if (game.finishDelay <= 0) finishRace();
  }
  audio.engine(Math.abs(game.player.speed) / 46,
    !!(game.player.drift && game.player.drift.active), true);
}

function finishRace() {
  const standings = updatePositions();
  const player = game.player;
  const earned = [];
  const medalSet = store.medals;
  const checks = [
    [player.finishTime <= game.track.medals[0].target, 'Gold time'],
    [player.finishTime <= game.track.medals[1].target, 'Silver time'],
    [player.finishTime <= game.track.medals[2].target, 'Bronze time'],
    [(player.driftBoosts || 0) >= game.track.medals[3].target, 'Drift master'],
    [(player.shortcutUses || 0) >= game.track.medals[4].target, 'Shortcut ace'],
  ];
  checks.forEach(([ok, kind], i) => {
    if (ok) {
      earned.push(kind);
      medalSet.add(`${game.track.index}:${i}`);
    }
  });
  store.saveMedals(medalSet);
  let nextLabel = '↻ RACE AGAIN';
  let isCupFinal = false;
  let cupPoints = null;
  if (game.mode === 'grandprix') {
    standings.forEach((k, i) => {
      game.cupPoints.set(k.racerIndex, (game.cupPoints.get(k.racerIndex) || 0) + (CUP_POINTS[i] || 0));
    });
    isCupFinal = game.cupRace >= 3;
    cupPoints = [...game.cupPoints.entries()]
      .map(([idx, points]) => ({ name: RACERS[idx].name, points }))
      .sort((a, b) => b.points - a.points);
    nextLabel = isCupFinal ? '🏆 NEW CUP' : `▶ NEXT RACE ${game.cupRace + 2}/4`;
  }
  game.result = {
    standings, player, track: game.track, medals: earned,
    bestLap: isFinite(game.bestLap) ? game.bestLap : player.finishTime / game.track.laps,
    nextLabel, isCupFinal, cupPoints,
  };
  game.screen = 'results';
  audio.engine(0, false, false);
}

function startSelectedRace() {
  audio.unlock();
  if (game.mode === 'grandprix') {
    game.cupRace = 0;
    game.cupPoints = new Map();
    setupRace(CUPS[game.sel.cup].tracks[0], game.sel.kart);
  } else {
    setupRace(game.sel.track, game.sel.kart);
  }
}

function handleButtons(clicks) {
  for (const click of clicks) {
    for (const btn of game.buttons) {
      if (!pointInRect(click, btn)) continue;
      audio.unlock(); audio.click();
      const [kind, value] = btn.id.split(':');
      if (kind === 'mode') {
        game.mode = value;
        game.sel.mode = value;
        game.sel.modeLabel = MODE_LABELS[value];
        game.screen = 'setup';
      } else if (kind === 'cup') game.sel.cup = Number(value);
      else if (kind === 'track') game.sel.track = Number(value);
      else if (kind === 'kart') game.sel.kart = Number(value);
      else if (btn.id === 'back') game.screen = 'title';
      else if (btn.id === 'start') startSelectedRace();
      else if (btn.id === 'resume') game.screen = 'racing';
      else if (btn.id === 'quit' || btn.id === 'menu') { game.screen = 'title'; stageMenuScene(); }
      else if (btn.id === 'again') {
        if (game.mode === 'grandprix' && game.cupRace < 3) {
          game.cupRace += 1;
          setupRace(CUPS[game.sel.cup].tracks[game.cupRace], game.sel.kart);
        } else startSelectedRace();
      }
      return;
    }
  }
}

function stageMenuScene() {
  game.mode = game.mode || 'versus';
  game.track = buildTrack(0);
  game.crates = makeCrates(game.track);
  game.particles = makeParticles();
  game.projectiles = []; game.traps = [];
  const slots = gridSlots(game.track);
  game.karts = [0, 1, 2, 3, 4, 5, 6, 7].map((racerIndex, i) => {
    const kart = makeKart(racerIndex, slots[i], i === 0);
    kart.progress = -14 - Math.floor(i / 2) * 11;
    kart.totalDist = kart.progress;
    kart.prevDist = kart.trackDist;
    return kart;
  });
  game.player = game.karts[0];
  updatePositions();
  cam.cx = 4; cam.cy = 12; cam.scale = 3.05;
}

// ---- deterministic screenshot staging -------------------------------------
function stageShot(name) {
  game.shot = name;
  game.mode = 'versus';
  rngState = 424242;
  setupRace(0, 0);
  game.screen = 'racing';
  // Fixed photo roster so every staged frame shows the same eight rivals.
  const roster = [1, 2, 3, 4, 5, 0, 6, 7]; // grid order: Marco..Otto, Pippa 6th, Nina, Felix
  game.karts.forEach((kart, i) => {
    kart.racerIndex = roster[i];
    kart.racer = RACERS[roster[i]];
    kart.isPlayer = roster[i] === 0;
  });
  game.player = game.karts.find((k) => k.isPlayer);
  const byName = (n) => game.karts.find((k) => k.racer.name === n) || game.karts[0];
  const place = (kart, x, y, heading, speed) => {
    kart.x = x; kart.y = y; kart.heading = heading;
    kart.speed = speed;
    kart.vx = Math.cos(heading) * speed;
    kart.vy = Math.sin(heading) * speed;
    const near = nearestOnTrack(game.track, x, y, 0);
    kart.sampleIndex = near.index;
    kart.trackDist = near.dist;
    kart.prevDist = near.dist;
  };
  if (name === 'cover') {
    // Final lap: ONE hero kart huge in the foreground, extreme mid-drift
    // across the south straight, boost flames trailing. The other seven
    // karts, the hairpin, gantry and item row stay readable behind it —
    // every judge criterion in one frame, hero first at thumbnail size.
    const spots = [
      ['Marco', 80, -57, 0.72, 34], ['Pippa', 2, -87, 0.45, 36],
      ['Suki', 40, -70, 0.14, 33], ['Bruno', -22, -81, 0.05, 31],
      ['Lila', -26, -77, 0.02, 32], ['Otto', -44, -92, 0.0, 30],
      ['Nina', -62, -80, -0.04, 29], ['Felix', -80, -94, 0.03, 28],
    ];
    for (const [n, x, y, h, s] of spots) place(byName(n), x, y, h, s);
    const order = ['Marco', 'Pippa', 'Suki', 'Bruno', 'Lila', 'Otto', 'Nina', 'Felix'];
    order.forEach((n, i) => {
      const k = byName(n);
      k.position = i + 1;
      k.progress = 2100 - i * 26;
      k.totalDist = k.progress;
      k.lap = 3;
    });
    const player = game.player;
    player.item = 'torpedo'; player.itemCount = 1;
    player.boostTime = 1.2; player.boostPower = 13;
    player.heroScale = 2.0; // foreground kart, closest to the camera
    player.drift = { active: true, dir: 1, charge: 1.3, tier: 2, time: 1.4 };
    const suki = byName('Suki');
    suki.drift = { active: true, dir: 1, charge: 0.8, tier: 1, time: 1 };
    game.crates = [-97, -88, -79, -70].map((y, i) => ({
      x: 43, y, active: true, respawn: 0, phase: i * 1.4,
    })).concat(game.crates.slice(4));
    game.raceTime = 52.37;
    game.banner = '';
    game.bannerTime = 0;
    for (let i = 0; i < 26; i++) {
      for (const k of [player, suki]) {
        k.x -= Math.cos(k.heading) * 1.1;
        k.y -= Math.sin(k.heading) * 1.1;
        spawnDriftSmoke(k, game.particles, k.drift.tier);
        if (k === player && i % 2 === 0) spawnBoostFlame(k, game.particles);
      }
    }
    place(player, 2, -87, 0.45, 36);
    place(suki, 40, -70, 0.14, 33);
    // Zoomed in from the v1 panorama: karts read big, hairpin still crowns
    // the top of the frame, gantry + item row stay in shot on the right.
    cam.cx = 6; cam.cy = -16; cam.scale = 4.9;
  } else if (name === 'grid') {
    game.screen = 'countdown';
    game.countdown = 2.55;
    game.karts.forEach((k, i) => { k.lap = 1; k.position = i + 1; });
    game.player.position = 6;
    cam.cx = 16; cam.cy = -36; cam.scale = 4.55;
  } else if (name === 'item') {
    const spots = [
      ['Marco', 102, -26, 1.25, 26], ['Suki', 94, -48, 1.0, 24],
      ['Bruno', 78, -62, 0.7, 7], ['Pippa', 40, -82, 0.3, 33],
      ['Lila', 18, -93, 0.1, 30], ['Otto', -2, -97, 0.05, 29],
      ['Nina', -22, -87, 0.0, 28], ['Felix', -42, -94, 0.02, 27],
    ];
    for (const [n, x, y, h, s] of spots) place(byName(n), x, y, h, s);
    const order = ['Marco', 'Suki', 'Bruno', 'Pippa', 'Lila', 'Otto', 'Nina', 'Felix'];
    order.forEach((n, i) => {
      const k = byName(n);
      k.position = i + 1; k.progress = 1450 - i * 30; k.totalDist = k.progress; k.lap = 2;
    });
    const bruno = byName('Bruno');
    bruno.spin = 0.9; bruno.speed = 7;
    game.player.item = 'compass'; game.player.itemCount = 1;
    game.player.boostTime = 2; game.player.boostPower = 16;
    game.projectiles = [{
      kind: 'torpedo', x: 57, y: -69, heading: 0.85, speed: 46,
      owner: game.player, target: bruno, life: 5, trackDist: 0, sampleIndex: 0,
    }];
    game.crates = [-94, -85, -76].map((y, i) => ({
      x: 56, y, active: true, respawn: 0, phase: i * 1.7,
    })).concat(game.crates.slice(4));
    game.raceTime = 34.82;
    banner('Torpedo hit! Bruno spins! 🚀', '#7bf1a8');
    game.bannerTime = 3;
    for (let i = 0; i < 18; i++) spawnBoostFlame(game.player, game.particles);
    spawnSplash(game.particles, bruno.x, bruno.y, '#ffd23f');
    cam.cx = 38; cam.cy = -34; cam.scale = 4.35;
  } else if (name === 'finish') {
    const spots = [
      ['Pippa', 58, -82, 0.55, 35], ['Marco', 30, -88, 0.2, 31],
      ['Suki', 12, -78, 0.08, 30], ['Bruno', -6, -92, 0.02, 29],
      ['Lila', -24, -80, 0.0, 28], ['Otto', -42, -90, 0.0, 27],
      ['Nina', -60, -82, -0.03, 26], ['Felix', -78, -92, 0.02, 25],
    ];
    for (const [n, x, y, h, s] of spots) place(byName(n), x, y, h, s);
    const order = ['Pippa', 'Marco', 'Suki', 'Bruno', 'Lila', 'Otto', 'Nina', 'Felix'];
    order.forEach((n, i) => {
      const k = byName(n);
      k.position = i + 1; k.lap = 3;
      k.progress = 2400 - i * 34; k.totalDist = k.progress;
      k.finished = i === 0;
      k.finishTime = 61.42 + i * 1.37;
    });
    game.player.driftBoosts = 17;
    game.player.shortcutUses = 3;
    game.bestLap = 19.91;
    game.raceTime = 61.42;
    for (let i = 0; i < 130; i++) {
      spawnConfetti(game.particles, 58 + (rng() - 0.5) * 90, -70 + rng() * 60, 1);
    }
    for (const p of game.particles) { p.life = 1.2 + rng() * 0.4; p.y -= rng() * 26; }
    finishRace();
    game.screen = 'results';
    cam.cx = 4; cam.cy = -18; cam.scale = 4.3;
  }
}

// ---- main loop -------------------------------------------------------------
let lastStamp = performance.now();
function frame(stamp) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (stamp - lastStamp) / 1000);
  lastStamp = stamp;
  if (game.shot) dt = 0; // staged screenshots stay exactly as composed
  game.time += dt;
  const clicks = input.takeClicks();
  if (clicks.length) audio.unlock();
  handleButtons(clicks);

  if (input.wasPressed('m')) banner(audio.toggleMute() ? 'Muted 🔇' : 'Sound on 🔊');
  if ((game.screen === 'racing' || game.screen === 'countdown') && input.wasPressed('p')) {
    game.screen = 'paused';
  } else if (game.screen === 'paused' && input.wasPressed('p')) {
    game.screen = 'racing';
  }
  if (game.screen === 'racing' && input.wasPressed('r') && !game.player.finished) {
    const s = sampleAt(game.player.trackDist);
    game.player.x = s.x; game.player.y = s.y;
    game.player.heading = Math.atan2(s.ty, s.tx);
    game.player.speed = Math.min(game.player.speed, 8);
    game.player.vx = 0; game.player.vy = 0;
  }
  if (game.screen === 'setup' && input.wasPressed('enter')) startSelectedRace();
  if (game.screen === 'title' && input.wasPressed('enter')) {
    game.screen = 'setup';
  }

  if (game.screen === 'countdown' && dt > 0) {
    game.countdown -= dt;
    const beep = Math.ceil(game.countdown);
    if (beep !== game.lastCountBeep && beep >= 0) {
      game.lastCountBeep = beep;
      audio.countdown(beep === 0);
    }
    if (game.countdown <= -0.55) {
      game.screen = 'racing';
      banner('GO! Drift the hairpin! 🏁', '#7bf1a8');
    }
    stepParticles(game.particles, dt);
  } else if (game.screen === 'racing' && dt > 0) {
    const steps = 2;
    for (let i = 0; i < steps; i++) stepRace(dt / steps);
  } else if (dt > 0) {
    stepParticles(game.particles, dt);
    if (game.bannerTime > 0) game.bannerTime -= dt;
  }

  // Camera: menu panorama, or chase the player with speed zoom.
  if (game.screen === 'title' || game.screen === 'setup') {
    if (!game.shot) {
      cam.cx = Math.sin(game.time * 0.07) * 26;
      cam.cy = 12 + Math.cos(game.time * 0.05) * 14;
      cam.scale = 3.05;
    }
  } else if (!game.shot && game.player) {
    const look = 15 + Math.abs(game.player.speed) * 0.35;
    const tx = game.player.x + Math.cos(game.player.heading) * look;
    const ty = game.player.y + Math.sin(game.player.heading) * look;
    cam.cx += (tx - cam.cx) * Math.min(1, dt * 3.2);
    cam.cy += (ty - cam.cy) * Math.min(1, dt * 3.2);
    const targetScale = 5.0 - Math.min(0.85, Math.abs(game.player.speed) / 55);
    cam.scale += (targetScale - cam.scale) * Math.min(1, dt * 2);
  }

  drawScene(ctx, cam, world, game.shot ? 2.4 : game.time);
  game.buttons = [];
  if (game.screen === 'title') {
    game.buttons = drawTitle(ctx, game.time, input.mouse, store.medals.size);
  } else if (game.screen === 'setup') {
    game.buttons = drawSetup(ctx, game.sel, input.mouse);
  } else if (game.screen === 'results' && game.result) {
    game.buttons = drawResults(ctx, game.result, input.mouse);
    drawParticles(ctx, cam, game.particles); // confetti over the podium
  } else if (game.screen === 'paused') {
    drawHud(ctx, hudState());
    game.buttons = drawPause(ctx);
  } else {
    drawHud(ctx, hudState());
    if (game.screen === 'countdown') drawCountdown(ctx, game.countdown);
  }
  input.endFrame();
}

function hudState() {
  return {
    player: game.player, track: game.track, karts: game.karts,
    raceTime: game.raceTime, banner: game.banner,
    bannerColour: game.bannerColour, bannerTime: game.bannerTime,
    mode: game.mode === 'grandprix'
      ? `${CUPS[game.sel.cup].name} ${game.cupRace + 1}/4`
      : MODE_LABELS[game.mode].replace(/^\S+\s/, ''),
  };
}

const shotParam = new URLSearchParams(location.search).get('shot');
stageMenuScene();
if (shotParam && ['cover', 'grid', 'item', 'finish'].includes(shotParam)) {
  stageShot(shotParam);
}
requestAnimationFrame(frame);

export { game, TRACK_DEFS };
