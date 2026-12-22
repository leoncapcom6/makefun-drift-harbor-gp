// The 16-kart roster and kart physics/AI for DRIFT HARBOR GP.
// Every racer has a distinct colour pair, a driver name and four stats that
// really change top speed, acceleration, grip and drift charge rate.

export const RACERS = [
  { name: 'Pippa', kart: 'Candy Comet', body: '#ff5964', trim: '#ffd23f', speed: 8, accel: 7, grip: 7, drift: 9 },
  { name: 'Marco', kart: 'Anchor Ace', body: '#3861fb', trim: '#ffffff', speed: 9, accel: 6, grip: 6, drift: 7 },
  { name: 'Suki', kart: 'Seagull Glide', body: '#ffffff', trim: '#ff8c42', speed: 7, accel: 9, grip: 8, drift: 8 },
  { name: 'Bruno', kart: 'Container King', body: '#2ec4b6', trim: '#083b4c', speed: 8, accel: 8, grip: 5, drift: 6 },
  { name: 'Lila', kart: 'Peppermint Pop', body: '#ff5d8f', trim: '#ffffff', speed: 7, accel: 8, grip: 9, drift: 10 },
  { name: 'Otto', kart: 'Lighthouse Bolt', body: '#ffd23f', trim: '#e63946', speed: 10, accel: 5, grip: 5, drift: 6 },
  { name: 'Nina', kart: 'Tidepool Twist', body: '#7b2ff7', trim: '#7bf1a8', speed: 8, accel: 7, grip: 8, drift: 8 },
  { name: 'Felix', kart: 'Ferris Flyer', body: '#ff8c42', trim: '#3861fb', speed: 9, accel: 7, grip: 6, drift: 7 },
  { name: 'Mara', kart: 'Whale Song', body: '#118ab2', trim: '#ffd166', speed: 8, accel: 6, grip: 9, drift: 7 },
  { name: 'Dario', kart: 'Rocket Dock', body: '#ef476f', trim: '#073b4c', speed: 10, accel: 6, grip: 4, drift: 8 },
  { name: 'Ivy', kart: 'Kelp Runner', body: '#06d6a0', trim: '#ffffff', speed: 7, accel: 9, grip: 9, drift: 9 },
  { name: 'Hugo', kart: 'Harbor Hammer', body: '#6a4c93', trim: '#ffd23f', speed: 9, accel: 8, grip: 5, drift: 5 },
  { name: 'Tara', kart: 'Compass Rose', body: '#f72585', trim: '#4cc9f0', speed: 8, accel: 8, grip: 7, drift: 9 },
  { name: 'Enzo', kart: 'Regatta Rocket', body: '#00b4d8', trim: '#ffffff', speed: 9, accel: 7, grip: 7, drift: 6 },
  { name: 'Rosa', kart: 'Coral Cruiser', body: '#ff7b54', trim: '#7b2ff7', speed: 7, accel: 10, grip: 8, drift: 8 },
  { name: 'Kai', kart: 'Golden Tide', body: '#ffb703', trim: '#023047', speed: 10, accel: 7, grip: 6, drift: 9 },
];

export function makeKart(racerIndex, slot, isPlayer) {
  const r = RACERS[racerIndex];
  return {
    racer: r, racerIndex, isPlayer: !!isPlayer,
    x: slot.x, y: slot.y, heading: slot.heading,
    vx: 0, vy: 0, speed: 0,
    sampleIndex: slot.index, trackDist: slot.dist, lateral: 0,
    lap: 1, progress: -40, position: 8, finished: false, finishTime: 0,
    item: null, itemCount: 0, shield: 0, star: 0, spin: 0, ink: 0,
    boostTime: 0, boostPower: 0, offTrack: false, onShortcut: false,
    drift: null, aiSkill: 0.92 + ((racerIndex * 37) % 13) / 100,
    aiLane: ((racerIndex * 53) % 17) / 17 - 0.5,
    aiItemTimer: 4 + (racerIndex % 5),
    wheelSpin: 0, hop: 0, nameFlash: 0,
  };
}

export function topSpeed(kart) {
  return 30 + kart.racer.speed * 1.15 + (kart.boostTime > 0 ? kart.boostPower : 0)
    + (kart.star > 0 ? 7 : 0);
}

// One physics step. input: {throttle -1..1, steer -1..1, drift bool}
export function stepKart(kart, input, dt, surface) {
  const r = kart.racer;
  if (kart.spin > 0) {
    kart.spin -= dt;
    kart.heading += dt * 11;
    kart.speed *= Math.max(0, 1 - dt * 2.4);
    input = { throttle: 0, steer: 0, drift: false };
  }
  const gripBase = 0.72 + r.grip * 0.045;
  const drifting = !!(kart.drift && kart.drift.active);
  const turnRate = (drifting ? 2.05 : 1.55) * gripBase;
  kart.heading += input.steer * turnRate * dt * Math.min(1, Math.abs(kart.speed) / 9)
    * (kart.speed < 0 ? -1 : 1);

  const cap = topSpeed(kart) * (surface.offTrack ? 0.52 : 1);
  const accel = (7.5 + r.accel * 0.85) * (kart.boostTime > 0 ? 1.9 : 1);
  if (input.throttle > 0) kart.speed += accel * input.throttle * dt;
  else if (input.throttle < 0) kart.speed += (kart.speed > 1 ? -26 : -9) * dt;
  kart.speed -= kart.speed * (surface.offTrack ? 0.85 : 0.16) * dt;
  if (kart.speed > cap) kart.speed = Math.max(cap, kart.speed - 34 * dt);
  if (kart.speed < -11) kart.speed = -11;
  if (Math.abs(kart.speed) < 0.04 && input.throttle === 0) kart.speed = 0;

  // Velocity chases the heading; the lag is the slide you feel in a drift.
  const hx = Math.cos(kart.heading), hy = Math.sin(kart.heading);
  const slide = drifting ? 2.6 : 7.5 * gripBase;
  const k = Math.min(1, slide * dt);
  kart.vx += (hx * kart.speed - kart.vx) * k;
  kart.vy += (hy * kart.speed - kart.vy) * k;
  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  kart.wheelSpin += kart.speed * dt * 1.6;
  if (kart.boostTime > 0) kart.boostTime -= dt;
  if (kart.shield > 0) kart.shield -= dt;
  if (kart.star > 0) kart.star -= dt;
  if (kart.ink > 0) kart.ink -= dt;
  if (kart.hop > 0) kart.hop = Math.max(0, kart.hop - dt * 2.2);
}

// AI driver: aim at a point ahead on the racing line, drift the big bends,
// rubber-band gently so the pack stays a race, never a parade.
export function aiInput(kart, track, sampleAt, playerProgress, dt) {
  const lookAhead = 16 + Math.abs(kart.speed) * 0.85;
  const bend = sampleAt(kart.trackDist + lookAhead).curve;
  const wander = Math.sin(kart.progress / 140 + kart.racerIndex * 1.7) * 0.16;
  const lane = Math.max(-0.62, Math.min(0.62, kart.aiLane + wander - bend * 1.15)) * track.width * 0.5;
  const target = sampleAt(kart.trackDist + lookAhead);
  const tx = target.x + target.nx * lane;
  const ty = target.y + target.ny * lane;
  let want = Math.atan2(ty - kart.y, tx - kart.x) - kart.heading;
  while (want > Math.PI) want -= Math.PI * 2;
  while (want < -Math.PI) want += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, want * 2.4));
  const sharp = Math.abs(bend) > 0.16 && kart.speed > 21;
  const gap = playerProgress - kart.progress;
  const rubber = Math.max(-0.10, Math.min(0.13, gap / 900));
  kart.aiPace = kart.aiSkill + rubber;
  return {
    throttle: Math.abs(want) > 1.15 ? 0.25 : 1,
    steer,
    drift: sharp && Math.abs(steer) > 0.45,
    pace: kart.aiPace,
    dt,
  };
}

export function applyAiPace(kart, pace) {
  const cap = topSpeed(kart) * pace;
  if (kart.speed > cap && kart.boostTime <= 0) kart.speed = cap;
}
