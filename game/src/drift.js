// Drift-boost: hold a slide through a bend to charge, release to fire.
// Blue sparks at tier 1, orange at tier 2, a long flame boost either way.
// Also owns the particle pool (drift smoke, boost flame, confetti, splashes).

export function newDriftState() {
  return { active: false, dir: 0, charge: 0, tier: 0, time: 0 };
}

// Returns 'boost1' | 'boost2' | null when a charged drift is released.
export function updateDrift(kart, input, dt, particles) {
  if (!kart.drift) kart.drift = newDriftState();
  const d = kart.drift;
  const canDrift = kart.speed > 15 && kart.spin <= 0;
  if (!d.active && input.drift && canDrift && Math.abs(input.steer) > 0.25) {
    d.active = true;
    d.dir = Math.sign(input.steer);
    d.charge = 0; d.tier = 0; d.time = 0;
  }
  if (d.active) {
    d.time += dt;
    const rate = 0.55 + kart.racer.drift * 0.075;
    d.charge = Math.min(1.6, d.charge + rate * dt);
    d.tier = d.charge >= 1.15 ? 2 : d.charge >= 0.55 ? 1 : 0;
    spawnDriftSmoke(kart, particles, d.tier);
    if (!input.drift || kart.speed < 9 || kart.spin > 0) {
      const tier = d.tier;
      d.active = false; d.charge = 0; d.tier = 0;
      if (tier > 0 && kart.spin <= 0) {
        kart.boostTime = tier === 2 ? 1.5 : 0.85;
        kart.boostPower = tier === 2 ? 13 : 9;
        kart.driftBoosts = (kart.driftBoosts || 0) + 1;
        return tier === 2 ? 'boost2' : 'boost1';
      }
    }
  }
  return null;
}

export function makeParticles() {
  return [];
}

export function spawnParticle(particles, p) {
  if (particles.length > 900) particles.splice(0, particles.length - 900);
  particles.push(p);
}

function rearWheel(kart, side) {
  const hx = Math.cos(kart.heading), hy = Math.sin(kart.heading);
  return {
    x: kart.x - hx * 1.7 - hy * side * 1.15,
    y: kart.y - hy * 1.7 + hx * side * 1.15,
  };
}

export function spawnDriftSmoke(kart, particles, tier) {
  for (const side of [-1, 1]) {
    const w = rearWheel(kart, side);
    spawnParticle(particles, {
      kind: tier === 2 ? 'sparkOrange' : tier === 1 ? 'sparkBlue' : 'smoke',
      x: w.x, y: w.y,
      vx: -kart.vx * 0.12 + (Math.random() - 0.5) * 3,
      vy: -kart.vy * 0.12 + (Math.random() - 0.5) * 3,
      life: 0.55, maxLife: 0.55, size: tier > 0 ? 0.55 : 1.15,
    });
  }
}

export function spawnBoostFlame(kart, particles) {
  const hx = Math.cos(kart.heading), hy = Math.sin(kart.heading);
  spawnParticle(particles, {
    kind: 'flame',
    x: kart.x - hx * 2.3, y: kart.y - hy * 2.3,
    vx: -hx * (10 + Math.random() * 7), vy: -hy * (10 + Math.random() * 7),
    life: 0.32, maxLife: 0.32, size: 0.95 + Math.random() * 0.6,
  });
}

export function spawnConfetti(particles, x, y, count) {
  const colours = ['#ff5964', '#ffd23f', '#2ec4b6', '#3861fb', '#ff5d8f', '#7bf1a8'];
  for (let i = 0; i < count; i++) {
    spawnParticle(particles, {
      kind: 'confetti', x, y,
      vx: (Math.random() - 0.5) * 26, vy: 8 + Math.random() * 18,
      life: 1.6, maxLife: 1.6, size: 0.5 + Math.random() * 0.5,
      colour: colours[i % colours.length], spin: Math.random() * 9,
    });
  }
}

export function spawnSplash(particles, x, y, colour) {
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    spawnParticle(particles, {
      kind: 'splash', x, y,
      vx: Math.cos(a) * (4 + Math.random() * 6),
      vy: Math.sin(a) * (4 + Math.random() * 6),
      life: 0.5, maxLife: 0.5, size: 0.7, colour,
    });
  }
}

export function stepParticles(particles, dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) { particles.splice(i, 1); continue; }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === 'confetti') p.vy -= 15 * dt;
    if (p.kind === 'smoke') { p.vx *= 0.94; p.vy *= 0.94; p.size += dt * 2.4; }
  }
}
