// Twelve comeback items. The further back you run, the stronger the draw:
// leaders get a pepper, last place can pull a Golden Compass or Seagull Strike.
// Hits spin a kart exactly once; a Bubble Shield eats one hit instead.

export const ITEMS = [
  { id: 'pepper', name: 'Turbo Pepper', icon: '🌶', colour: '#e63946', blurb: 'Instant flame boost' },
  { id: 'triple', name: 'Triple Pepper', icon: '🌶🌶', colour: '#ff5964', blurb: 'Three boosts in a row' },
  { id: 'torpedo', name: 'Harbor Torpedo', icon: '🚀', colour: '#3861fb', blurb: 'Homes to the kart ahead' },
  { id: 'anchor', name: 'Anchor Drop', icon: '⚓', colour: '#49506b', blurb: 'Trap dropped behind you' },
  { id: 'oil', name: 'Oil Slick', icon: '🛢', colour: '#2b2d42', blurb: 'Slippery puddle trap' },
  { id: 'seagull', name: 'Seagull Strike', icon: '🕊', colour: '#ffffff', blurb: 'The flock hits the leader' },
  { id: 'bubble', name: 'Bubble Shield', icon: '🫧', colour: '#4cc9f0', blurb: 'Blocks one hit' },
  { id: 'magnet', name: 'Magnet Buoy', icon: '🧲', colour: '#f72585', blurb: 'Pulls you to the racing line, fast' },
  { id: 'starfish', name: 'Starfish Surge', icon: '⭐', colour: '#ffd23f', blurb: 'Untouchable speed for 6s' },
  { id: 'ink', name: 'Ink Squid', icon: '🦑', colour: '#7b2ff7', blurb: 'Inks every rival ahead' },
  { id: 'spring', name: 'Spring Dock', icon: '🌀', colour: '#2ec4b6', blurb: 'Hop plus a big boost' },
  { id: 'compass', name: 'Golden Compass', icon: '🧭', colour: '#ffb703', blurb: 'Comeback surge to the pack' },
];

const BY_ID = Object.fromEntries(ITEMS.map((i) => [i.id, i]));
export function itemById(id) { return BY_ID[id]; }

// position 1..8 of 8. Weighted tables: front = defence, back = fireworks.
export function drawItem(position, rng) {
  const tables = [
    ['pepper', 'anchor', 'oil', 'bubble', 'pepper', 'anchor'],
    ['pepper', 'torpedo', 'anchor', 'bubble', 'oil', 'triple'],
    ['torpedo', 'triple', 'pepper', 'magnet', 'bubble', 'anchor'],
    ['torpedo', 'triple', 'magnet', 'ink', 'spring', 'pepper'],
    ['triple', 'magnet', 'ink', 'spring', 'torpedo', 'starfish'],
    ['starfish', 'compass', 'triple', 'ink', 'spring', 'seagull'],
    ['compass', 'starfish', 'seagull', 'triple', 'ink', 'spring'],
    ['compass', 'seagull', 'starfish', 'compass', 'triple', 'ink'],
  ];
  const table = tables[Math.max(0, Math.min(7, position - 1))];
  return table[Math.floor(rng() * table.length)];
}

// Applies an item. world: {karts, projectiles, traps, banner(text, colour), splash(kart, colour)}
export function useItem(kart, world) {
  if (!kart.item || kart.spin > 0 || kart.finished) return null;
  const id = kart.item;
  if (id === 'triple' && kart.itemCount > 1) kart.itemCount -= 1;
  else { kart.item = null; kart.itemCount = 0; }
  const ahead = world.karts
    .filter((k) => k !== kart && !k.finished && k.progress > kart.progress)
    .sort((a, b) => a.progress - b.progress);
  switch (id) {
    case 'pepper':
    case 'triple':
      kart.boostTime = 1.6; kart.boostPower = 13;
      break;
    case 'spring':
      kart.hop = 1; kart.boostTime = 1.9; kart.boostPower = 15;
      break;
    case 'torpedo': {
      const target = ahead[0];
      world.projectiles.push({
        kind: 'torpedo', x: kart.x, y: kart.y,
        heading: kart.heading, speed: 49, owner: kart, target,
        life: 7, trackDist: kart.trackDist, sampleIndex: kart.sampleIndex,
      });
      break;
    }
    case 'anchor':
    case 'oil': {
      const hx = Math.cos(kart.heading), hy = Math.sin(kart.heading);
      world.traps.push({
        kind: id, x: kart.x - hx * 4, y: kart.y - hy * 4,
        owner: kart, life: 26, armTime: 0.8,
      });
      break;
    }
    case 'seagull': {
      const leader = world.karts.filter((k) => !k.finished)
        .sort((a, b) => b.progress - a.progress)[0];
      if (leader && leader !== kart) hitKart(leader, world, 'Seagull Strike!');
      else { kart.boostTime = 1.6; kart.boostPower = 13; }
      break;
    }
    case 'bubble':
      kart.shield = 14;
      break;
    case 'magnet':
      kart.magnet = 3.2; kart.boostTime = 2.4; kart.boostPower = 11;
      break;
    case 'starfish':
      kart.star = 6; kart.boostTime = 6; kart.boostPower = 8;
      break;
    case 'ink':
      for (const k of ahead) k.ink = Math.max(k.ink, 3.4);
      if (ahead.length) world.banner('Ink Squid! Rivals blinded', '#7b2ff7');
      break;
    case 'compass':
      kart.boostTime = 4.2; kart.boostPower = 19; kart.magnet = 4.2;
      world.banner(kart.isPlayer ? 'Golden Compass comeback!' : `${kart.racer.name} surges back!`, '#ffb703');
      break;
  }
  return id;
}

// Exactly one spin per hit; shield/star absorb it. Returns true if it spun.
export function hitKart(kart, world, label) {
  if (kart.finished || kart.spin > 0) return false;
  if (kart.star > 0) return false;
  if (kart.shield > 0) {
    kart.shield = 0;
    world.splash(kart, '#4cc9f0');
    if (kart.isPlayer) world.banner('Bubble Shield saved you!', '#4cc9f0');
    return false;
  }
  kart.spin = 1.15;
  kart.speed *= 0.25;
  if (kart.drift) { kart.drift.active = false; kart.drift.charge = 0; kart.drift.tier = 0; }
  world.splash(kart, '#ffd23f');
  if (label) world.banner(label, '#ff5964');
  return true;
}

export function stepProjectiles(world, dt, sampleAt) {
  for (let i = world.projectiles.length - 1; i >= 0; i--) {
    const p = world.projectiles[i];
    p.life -= dt;
    if (p.life <= 0) { world.projectiles.splice(i, 1); continue; }
    if (p.target && !p.target.finished) {
      const want = Math.atan2(p.target.y - p.y, p.target.x - p.x);
      let turn = want - p.heading;
      while (turn > Math.PI) turn -= Math.PI * 2;
      while (turn < -Math.PI) turn += Math.PI * 2;
      p.heading += Math.max(-2.6 * dt, Math.min(2.6 * dt, turn));
    } else {
      const s = sampleAt(p.trackDist + 22);
      const want = Math.atan2(s.y - p.y, s.x - p.x);
      let turn = want - p.heading;
      while (turn > Math.PI) turn -= Math.PI * 2;
      while (turn < -Math.PI) turn += Math.PI * 2;
      p.heading += Math.max(-2.2 * dt, Math.min(2.2 * dt, turn));
      p.trackDist += p.speed * dt;
    }
    p.x += Math.cos(p.heading) * p.speed * dt;
    p.y += Math.sin(p.heading) * p.speed * dt;
    for (const k of world.karts) {
      if (k === p.owner || k.finished) continue;
      if (Math.hypot(k.x - p.x, k.y - p.y) < 3.4) {
        hitKart(k, world, k.isPlayer ? 'Torpedo hit! You spin!' : `${k.racer.name} spins out!`);
        world.projectiles.splice(i, 1);
        break;
      }
    }
  }
}

export function stepTraps(world, dt) {
  for (let i = world.traps.length - 1; i >= 0; i--) {
    const t = world.traps[i];
    t.life -= dt;
    if (t.armTime > 0) t.armTime -= dt;
    if (t.life <= 0) { world.traps.splice(i, 1); continue; }
    if (t.armTime > 0) continue;
    for (const k of world.karts) {
      if (k === t.owner || k.finished || k.hop > 0.25) continue;
      if (Math.hypot(k.x - t.x, k.y - t.y) < 3.1) {
        if (hitKart(k, world, k.isPlayer ? (t.kind === 'anchor' ? 'Anchor! You spin!' : 'Oil slick! You spin!') : '')) {
          world.traps.splice(i, 1);
        }
        break;
      }
    }
  }
}
