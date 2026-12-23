// Scene rendering: a candy-bright harbor seen high-isometric.
// Water, a sandy island, the ribbon of track with red-white curbs, a finish
// gantry, glowing item crates, boost pads, dock shortcut, landmark decor
// (lighthouse, ferris wheel, cranes, containers, whale, rocket) and karts
// drawn big with drift smoke, boost flames, shields and name tags.

export const VIEW_W = 1280;
export const VIEW_H = 720;
const SQUASH = 0.74;

export function makeCamera() {
  return { cx: 0, cy: 0, scale: 4.6 };
}

export function worldToScreen(cam, x, y) {
  return {
    x: VIEW_W / 2 + (x - cam.cx) * cam.scale,
    y: VIEW_H / 2 - (y - cam.cy) * cam.scale * SQUASH,
  };
}

function depthScale(sy) {
  return 0.78 + 0.55 * Math.max(0, Math.min(1, sy / VIEW_H));
}

function seeded(seed) {
  let s = seed * 2246822519 >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const decorCache = new Map();
export function trackDecor(track) {
  if (decorCache.has(track.index)) return decorCache.get(track.index);
  const rnd = seeded(track.index * 91 + 17);
  const kinds = ['warehouse', 'containers', 'palm', 'crane', 'boat', 'buoy', 'house', 'palm', 'containers', 'boat'];
  const colours = ['#ff8c42', '#ff5964', '#2ec4b6', '#ffd23f', '#4cc9f0', '#ff5d8f', '#7bf1a8', '#c77dff'];
  const items = [];
  let guard = 0;
  while (items.length < 64 && guard++ < 900) {
    const x = (rnd() - 0.5) * 460;
    const y = (rnd() - 0.5) * 380;
    let near = Infinity;
    for (let i = 0; i < track.samples.length; i += 10) {
      const s = track.samples[i];
      const d = Math.hypot(s.x - x, s.y - y);
      if (d < near) near = d;
    }
    if (near < track.width * 0.5 + 13) continue;
    // Land decor only inside the island loop; boats and buoys outside it.
    let inside = false;
    const pts = track.samples;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const xi = pts[i].x, yi = pts[i].y, xj = pts[j].x, yj = pts[j].y;
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
    }
    const landKinds = ['warehouse', 'containers', 'palm', 'crane', 'house', 'palm', 'containers', 'warehouse'];
    const kind = inside
      ? landKinds[Math.floor(rnd() * landKinds.length)]
      : (rnd() < 0.62 ? 'boat' : 'buoy');
    void kinds;
    items.push({
      kind, x, y, onWater: !inside,
      colour: colours[Math.floor(rnd() * colours.length)],
      colour2: colours[Math.floor(rnd() * colours.length)],
      size: 1.15 + rnd() * 1.0, rot: rnd() * 6.28, phase: rnd() * 6.28,
    });
  }
  // Landmark sits in the infield: the point furthest from the centreline
  // inside the loop's bounding box centre region.
  let best = { x: 0, y: 0 }, bestD = -1;
  for (let gx = -70; gx <= 70; gx += 10) {
    for (let gy = -60; gy <= 80; gy += 10) {
      let near = Infinity;
      for (let i = 0; i < track.samples.length; i += 8) {
        const s = track.samples[i];
        near = Math.min(near, Math.hypot(s.x - gx, s.y - gy));
      }
      if (near > bestD) { bestD = near; best = { x: gx, y: gy }; }
    }
  }
  const decor = { items, landmark: { x: best.x, y: best.y } };
  decorCache.set(track.index, decor);
  return decor;
}

function ribbonPath(ctx, cam, track, offset) {
  ctx.beginPath();
  const n = track.samples.length;
  for (let i = 0; i <= n; i += 3) {
    const s = track.samples[i % n];
    const p = worldToScreen(cam, s.x + s.nx * offset, s.y + s.ny * offset);
    if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
  }
  ctx.closePath();
}

function strokeRibbon(ctx, cam, track, widthM, colour) {
  ctx.save();
  ctx.strokeStyle = colour;
  ctx.lineWidth = widthM * cam.scale;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ribbonPath(ctx, cam, track, 0);
  ctx.stroke();
  ctx.restore();
}

function drawWater(ctx, cam, palette, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, palette[0]);
  grad.addColorStop(1, '#1d8fc1');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2.4;
  const rnd = seeded(7);
  for (let i = 0; i < 90; i++) {
    const wx = (rnd() - 0.5) * 620 + cam.cx * 0.92;
    const wy = (rnd() - 0.5) * 520 + cam.cy * 0.92;
    const p = worldToScreen(cam, wx, wy);
    if (p.x < -40 || p.x > VIEW_W + 40 || p.y < -20 || p.y > VIEW_H + 20) continue;
    const w = 12 + rnd() * 22;
    const bob = Math.sin(time * 1.4 + i) * 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y + bob, w, Math.PI * 1.08, Math.PI * 1.72);
    ctx.stroke();
  }
}

function drawIslandAndTrack(ctx, cam, track, time) {
  const pal = track.palette;
  // The whole island: fill the loop so the infield is grass and sand,
  // not open water, then lay the track ribbons over it.
  ctx.fillStyle = pal[1];
  ribbonPath(ctx, cam, track, 0);
  ctx.fill();
  strokeRibbon(ctx, cam, track, track.width + 40, pal[1]); // sand shore
  strokeRibbon(ctx, cam, track, track.width + 24, pal[2]); // grass verge
  ctx.fillStyle = pal[2];
  ribbonPath(ctx, cam, track, 0);
  ctx.fill();
  // Mowed stripes on the infield grass.
  ctx.save();
  ribbonPath(ctx, cam, track, 0);
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.13)';
  for (let x = -VIEW_W; x < VIEW_W * 2; x += 92) {
    ctx.save();
    ctx.translate(x, 0);
    ctx.rotate(0.5);
    ctx.fillRect(0, -VIEW_H, 46, VIEW_H * 3);
    ctx.restore();
  }
  ctx.restore();
  // Shortcut dock: wooden planks cutting the bend, chevrons pointing through.
  const sc = track.shortcut;
  const a = worldToScreen(cam, sc.ax, sc.ay);
  const b = worldToScreen(cam, sc.bx, sc.by);
  ctx.save();
  ctx.strokeStyle = '#c98d54';
  ctx.lineWidth = sc.width * cam.scale;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  ctx.strokeStyle = '#a96f3a';
  ctx.lineWidth = 2;
  for (let t = 0.06; t < 1; t += 0.07) {
    const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
    const dx = b.x - a.x, dy = b.y - a.y, m = Math.hypot(dx, dy) || 1;
    const hw = sc.width * cam.scale * 0.5;
    ctx.beginPath();
    ctx.moveTo(x - dy / m * hw, y + dx / m * hw);
    ctx.lineTo(x + dy / m * hw, y - dx / m * hw);
    ctx.stroke();
  }
  // Chevron arrows + label so the dock reads as a shortcut at a glance.
  const dx = b.x - a.x, dy = b.y - a.y, m = Math.hypot(dx, dy) || 1;
  const ux = dx / m, uy = dy / m;
  ctx.fillStyle = 'rgba(255,210,63,0.92)';
  for (const t of [0.3, 0.5, 0.7]) {
    const x = a.x + dx * t, y = a.y + dy * t;
    const s = cam.scale * 1.5;
    ctx.beginPath();
    ctx.moveTo(x + ux * 2.2 * s, y + uy * 2.2 * s);
    ctx.lineTo(x - uy * 1.7 * s - ux * 1.2 * s, y + ux * 1.7 * s - uy * 1.2 * s);
    ctx.lineTo(x + uy * 1.7 * s - ux * 1.2 * s, y - ux * 1.7 * s - uy * 1.2 * s);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#5b3a17';
  ctx.font = `900 ${Math.max(13, cam.scale * 4.4)}px "Trebuchet MS", sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('SHORTCUT', (a.x + b.x) / 2, (a.y + b.y) / 2 + sc.width * cam.scale * 0.66);
  ctx.restore();

  strokeRibbon(ctx, cam, track, track.width + 4.5, '#ffffff');
  // Alternating curbs on both edges.
  const n = track.samples.length;
  for (let i = 0; i < n; i += 6) {
    const s = track.samples[i];
    const s2 = track.samples[(i + 6) % n];
    ctx.fillStyle = (Math.floor(i / 6) % 2 === 0) ? pal[4] : pal[5];
    for (const side of [-1, 1]) {
      const o1 = side * (track.width / 2 + 0.4), o2 = side * (track.width / 2 + 2.6);
      const p1 = worldToScreen(cam, s.x + s.nx * o1, s.y + s.ny * o1);
      const p2 = worldToScreen(cam, s2.x + s2.nx * o1, s2.y + s2.ny * o1);
      const p3 = worldToScreen(cam, s2.x + s2.nx * o2, s2.y + s2.ny * o2);
      const p4 = worldToScreen(cam, s.x + s.nx * o2, s.y + s.ny * o2);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.lineTo(p3.x, p3.y); ctx.lineTo(p4.x, p4.y);
      ctx.closePath(); ctx.fill();
    }
  }
  strokeRibbon(ctx, cam, track, track.width, pal[3]);
  // Asphalt sheen + dashed centre racing line.
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = track.width * 0.55 * cam.scale;
  ctx.lineJoin = 'round';
  ribbonPath(ctx, cam, track, track.width * 0.12);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = Math.max(2, 0.55 * cam.scale);
  ctx.setLineDash([16, 18]);
  ribbonPath(ctx, cam, track, 0);
  ctx.stroke();
  ctx.restore();
  drawFinishLine(ctx, cam, track);
  drawBoostPads(ctx, cam, track, time);
}

function drawFinishLine(ctx, cam, track) {
  const s = track.samples[0];
  const rows = 3, cols = 10;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const along = (r - 1) * 1.7;
      const side = -track.width / 2 + (c + 0.5) * (track.width / cols);
      const p = worldToScreen(cam,
        s.x + s.tx * along + s.nx * side,
        s.y + s.ty * along + s.ny * side);
      ctx.fillStyle = (r + c) % 2 === 0 ? '#11131f' : '#ffffff';
      const w = track.width / cols * cam.scale;
      ctx.fillRect(p.x - w / 2, p.y - 3.4 * cam.scale * SQUASH / 2, w + 1, 3.4 * cam.scale * SQUASH / 1.4);
    }
  }
}

function drawBoostPads(ctx, cam, track, time) {
  for (const pad of track.boostPads) {
    const p = worldToScreen(cam, pad.x, pad.y);
    if (p.x < -90 || p.x > VIEW_W + 90 || p.y < -90 || p.y > VIEW_H + 90) continue;
    const ang = Math.atan2(-pad.ty * SQUASH, pad.tx);
    const s = cam.scale * depthScale(p.y);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(ang);
    ctx.fillStyle = 'rgba(20,40,90,0.85)';
    ctx.beginPath();
    ctx.roundRect(-4.6 * s, -4.4 * s, 9.2 * s, 8.8 * s, 1.2 * s);
    ctx.fill();
    const pulse = 0.75 + 0.25 * Math.sin(time * 7);
    ctx.fillStyle = `rgba(255,210,63,${pulse})`;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      const x = i * 2.7 * s;
      ctx.moveTo(x - 1.1 * s, -2.9 * s);
      ctx.lineTo(x + 1.5 * s, 0);
      ctx.lineTo(x - 1.1 * s, 2.9 * s);
      ctx.lineTo(x - 0.2 * s, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

export function drawGantry(ctx, cam, track, time) {
  const s = track.samples[0];
  const left = worldToScreen(cam, s.x + s.nx * (track.width / 2 + 3), s.y + s.ny * (track.width / 2 + 3));
  const right = worldToScreen(cam, s.x - s.nx * (track.width / 2 + 3), s.y - s.ny * (track.width / 2 + 3));
  if (left.x < -260 && right.x < -260) return;
  if (left.x > VIEW_W + 260 && right.x > VIEW_W + 260) return;
  const h = 118 * depthScale((left.y + right.y) / 2);
  ctx.save();
  for (const p of [left, right]) {
    ctx.fillStyle = '#2b2d42';
    ctx.fillRect(p.x - 7, p.y - h, 14, h);
    ctx.fillStyle = '#ff5964';
    for (let i = 0; i < 4; i++) ctx.fillRect(p.x - 7, p.y - h + i * h / 4, 14, h / 9);
    // checkered flag on each post
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
      ctx.fillStyle = (r + c) % 2 ? '#11131f' : '#ffffff';
      const wave = Math.sin(time * 6 + c) * 2;
      ctx.fillRect(p.x + 7 + c * 8, p.y - h - 20 + r * 7 + wave, 8, 7);
    }
  }
  const bw = Math.max(310, Math.hypot(right.x - left.x, right.y - left.y) + 24);
  const bx = (left.x + right.x) / 2 - bw / 2;
  const by = Math.min(left.y, right.y) - h - 34;
  ctx.fillStyle = '#173a7d';
  ctx.beginPath(); ctx.roundRect(bx, by, bw, 46, 10); ctx.fill();
  ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${Math.max(20, Math.min(30, bw / 12.5))}px "Trebuchet MS", sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('★ DRIFT HARBOR GP ★', bx + bw / 2, by + 24);
  ctx.restore();
}

export function drawItemCrates(ctx, cam, crates, time) {
  for (const crate of crates) {
    if (!crate.active) continue;
    const p = worldToScreen(cam, crate.x, crate.y);
    if (p.x < -60 || p.x > VIEW_W + 60 || p.y < -60 || p.y > VIEW_H + 60) continue;
    const s = cam.scale * depthScale(p.y) * 1.15;
    const bob = Math.sin(time * 3.4 + crate.phase) * 0.35 * s;
    const glow = ctx.createRadialGradient(p.x, p.y + bob, 2, p.x, p.y + bob, 3.4 * s);
    glow.addColorStop(0, 'rgba(255,230,120,0.85)');
    glow.addColorStop(1, 'rgba(255,230,120,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(p.x, p.y + bob, 3.4 * s, 0, 6.29); ctx.fill();
    ctx.save();
    ctx.translate(p.x, p.y + bob);
    const w = 1.9 * s, hh = 1.5 * s;
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.moveTo(-w, -hh * 0.2); ctx.lineTo(0, -hh); ctx.lineTo(w, -hh * 0.2);
    ctx.lineTo(0, hh * 0.55); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f4a259';
    ctx.beginPath();
    ctx.moveTo(-w, -hh * 0.2); ctx.lineTo(0, hh * 0.55); ctx.lineTo(0, hh * 1.45); ctx.lineTo(-w, hh * 0.75);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e07a2f';
    ctx.beginPath();
    ctx.moveTo(w, -hh * 0.2); ctx.lineTo(0, hh * 0.55); ctx.lineTo(0, hh * 1.45); ctx.lineTo(w, hh * 0.75);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#7c3f00';
    ctx.font = `900 ${1.9 * s}px "Trebuchet MS", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, hh * 0.62);
    ctx.restore();
  }
}

function drawDecorItem(ctx, cam, d, time) {
  const p = worldToScreen(cam, d.x, d.y);
  if (p.x < -140 || p.x > VIEW_W + 140 || p.y < -160 || p.y > VIEW_H + 80) return;
  const s = cam.scale * depthScale(p.y) * d.size;
  ctx.save();
  ctx.translate(p.x, p.y);
  if (d.kind === 'boat' || d.kind === 'buoy') {
    const bob = Math.sin(time * 1.8 + d.phase) * 2;
    ctx.translate(0, bob);
    if (d.kind === 'buoy') {
      ctx.fillStyle = d.colour;
      ctx.beginPath(); ctx.moveTo(0, -2.2 * s); ctx.lineTo(1.1 * s, 0.8 * s); ctx.lineTo(-1.1 * s, 0.8 * s); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.fillRect(-0.8 * s, -0.5 * s, 1.6 * s, 0.45 * s);
    } else {
      ctx.fillStyle = d.colour;
      ctx.beginPath();
      ctx.moveTo(-3.4 * s, 0); ctx.lineTo(3.4 * s, 0); ctx.lineTo(2.2 * s, 1.5 * s); ctx.lineTo(-2.2 * s, 1.5 * s);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(0, -4.6 * s); ctx.lineTo(0, 0); ctx.lineTo(2.6 * s, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = d.colour2;
      ctx.beginPath();
      ctx.moveTo(0, -4.0 * s); ctx.lineTo(0, 0); ctx.lineTo(-2.0 * s, 0); ctx.closePath(); ctx.fill();
    }
  } else if (d.kind === 'palm') {
    ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 0.55 * s;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(0.7 * s, -2.4 * s, 1.5 * s, -4.2 * s); ctx.stroke();
    ctx.strokeStyle = '#1f9d55'; ctx.lineWidth = 0.5 * s; ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const a = -2.7 + i * 0.55 + Math.sin(time * 1.6 + d.phase) * 0.05;
      ctx.beginPath();
      ctx.moveTo(1.5 * s, -4.2 * s);
      ctx.quadraticCurveTo(1.5 * s + Math.cos(a) * 2.2 * s, -4.2 * s + Math.sin(a) * 1.6 * s - 0.8 * s,
        1.5 * s + Math.cos(a) * 3.4 * s, -4.2 * s + Math.sin(a) * 2.4 * s + 0.9 * s);
      ctx.stroke();
    }
  } else if (d.kind === 'warehouse' || d.kind === 'house') {
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.beginPath(); ctx.ellipse(0.8 * s, 0.6 * s, 4.6 * s, 1.3 * s, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = d.colour;
    ctx.fillRect(-4 * s, -3.4 * s, 8 * s, 3.6 * s);
    ctx.fillStyle = d.colour2;
    ctx.beginPath();
    ctx.moveTo(-4.6 * s, -3.4 * s); ctx.lineTo(0, -5.8 * s); ctx.lineTo(4.6 * s, -3.4 * s); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = -1; i <= 1; i++) ctx.fillRect(i * 2.4 * s - 0.7 * s, -2.5 * s, 1.4 * s, 1.6 * s);
  } else if (d.kind === 'containers') {
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < 2; i++) {
        ctx.fillStyle = row === i ? d.colour : d.colour2;
        const x = (i - 0.5) * 5.4 * s + row * 0.8 * s;
        const y = -row * 1.9 * s;
        ctx.fillRect(x - 2.6 * s, y - 1.9 * s, 5.2 * s, 1.9 * s);
        ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1.4;
        for (let rib = -2; rib <= 2; rib++) {
          ctx.beginPath();
          ctx.moveTo(x + rib * 1.05 * s, y - 1.9 * s);
          ctx.lineTo(x + rib * 1.05 * s, y);
          ctx.stroke();
        }
      }
    }
  } else if (d.kind === 'crane') {
    ctx.strokeStyle = '#e07a2f'; ctx.lineWidth = 0.7 * s; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-1.6 * s, 0); ctx.lineTo(0, -8.5 * s); ctx.lineTo(1.6 * s, 0);
    ctx.moveTo(0, -8.5 * s); ctx.lineTo(6.4 * s, -7.4 * s);
    ctx.moveTo(0, -8.5 * s); ctx.lineTo(-3.4 * s, -7.8 * s);
    ctx.stroke();
    ctx.strokeStyle = '#444'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(5.6 * s, -7.5 * s); ctx.lineTo(5.6 * s, -4.4 * s); ctx.stroke();
    ctx.fillStyle = d.colour;
    ctx.fillRect(4.2 * s, -4.4 * s, 2.9 * s, 1.5 * s);
  }
  ctx.restore();
}

function drawLandmark(ctx, cam, track, pos, time) {
  const p = worldToScreen(cam, pos.x, pos.y);
  if (p.x < -220 || p.x > VIEW_W + 220 || p.y < -320 || p.y > VIEW_H + 120) return;
  const s = cam.scale * depthScale(p.y) * 1.35;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.beginPath(); ctx.ellipse(2 * s, 1 * s, 8 * s, 2.2 * s, 0, 0, 6.29); ctx.fill();
  const kind = track.landmark;
  if (kind === 'lighthouse') {
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? '#ffffff' : '#ff5964';
      const w = (3.6 - i * 0.32) * s;
      ctx.fillRect(-w / 2, -(i + 1) * 3.1 * s, w, 3.1 * s);
    }
    ctx.fillStyle = '#173a7d';
    ctx.beginPath(); ctx.moveTo(-2.2 * s, -15.5 * s); ctx.lineTo(0, -18.6 * s); ctx.lineTo(2.2 * s, -15.5 * s); ctx.closePath(); ctx.fill();
    const beam = 0.5 + 0.5 * Math.sin(time * 1.1);
    ctx.fillStyle = `rgba(255,240,150,${0.35 + beam * 0.3})`;
    ctx.beginPath();
    ctx.moveTo(0, -15.8 * s);
    ctx.lineTo(17 * s, (-19 + beam * 5) * s);
    ctx.lineTo(17 * s, (-13 + beam * 5) * s);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath(); ctx.arc(0, -15.8 * s, 1.15 * s, 0, 6.29); ctx.fill();
  } else if (kind === 'ferris') {
    ctx.strokeStyle = '#7b2ff7'; ctx.lineWidth = 0.8 * s;
    ctx.beginPath();
    ctx.moveTo(-6 * s, 0); ctx.lineTo(0, -10 * s); ctx.lineTo(6 * s, 0);
    ctx.stroke();
    ctx.strokeStyle = '#ff5d8f'; ctx.lineWidth = 0.65 * s;
    ctx.beginPath(); ctx.arc(0, -10 * s, 8.4 * s, 0, 6.29); ctx.stroke();
    const cols = ['#ff5964', '#ffd23f', '#2ec4b6', '#3861fb', '#ff8c42', '#7bf1a8', '#c77dff', '#4cc9f0'];
    for (let i = 0; i < 8; i++) {
      const a = time * 0.25 + i * Math.PI / 4;
      const x = Math.cos(a) * 8.4 * s, y = -10 * s + Math.sin(a) * 8.4 * s;
      ctx.strokeStyle = 'rgba(90,40,140,0.6)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(0, -10 * s); ctx.lineTo(x, y); ctx.stroke();
      ctx.fillStyle = cols[i];
      ctx.beginPath(); ctx.roundRect(x - 1.5 * s, y - 0.4 * s, 3 * s, 2.2 * s, 0.6 * s); ctx.fill();
    }
  } else if (kind === 'windmill') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(-3 * s, 0); ctx.lineTo(-1.8 * s, -11 * s); ctx.lineTo(1.8 * s, -11 * s); ctx.lineTo(3 * s, 0);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ff5964';
    ctx.beginPath(); ctx.moveTo(-2.4 * s, -11 * s); ctx.lineTo(0, -13.6 * s); ctx.lineTo(2.4 * s, -11 * s); ctx.closePath(); ctx.fill();
    ctx.save();
    ctx.translate(0, -11.4 * s);
    ctx.rotate(time * 0.7);
    ctx.fillStyle = '#ffd23f';
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(1.1 * s, -6.4 * s); ctx.lineTo(-1.1 * s, -6.4 * s);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  } else if (kind === 'castle') {
    ctx.fillStyle = '#e8dff5';
    ctx.fillRect(-6 * s, -9 * s, 12 * s, 9 * s);
    for (const x of [-6.5, 4.2]) {
      ctx.fillRect(x * s, -13 * s, 2.6 * s, 13 * s);
      ctx.fillStyle = '#7b2ff7';
      ctx.beginPath();
      ctx.moveTo((x - 0.4) * s, -13 * s); ctx.lineTo((x + 1.3) * s, -16.4 * s); ctx.lineTo((x + 3) * s, -13 * s);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e8dff5';
    }
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath(); ctx.arc(0, -11.5 * s, 1.7 * s, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#5a4a72';
    ctx.beginPath(); ctx.roundRect(-1.8 * s, -4.6 * s, 3.6 * s, 4.6 * s, 1.6 * s); ctx.fill();
  } else if (kind === 'rocket') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(0, -8 * s, 2.7 * s, 7.6 * s, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ff5964';
    ctx.beginPath(); ctx.moveTo(-2.7 * s, -12.4 * s); ctx.quadraticCurveTo(0, -18.6 * s, 2.7 * s, -12.4 * s); ctx.closePath(); ctx.fill();
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 2.4 * s, -4 * s); ctx.lineTo(side * 5.4 * s, 0); ctx.lineTo(side * 2.4 * s, 0);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#4cc9f0';
    ctx.beginPath(); ctx.arc(0, -10.4 * s, 1.4 * s, 0, 6.29); ctx.fill();
  } else if (kind === 'whale') {
    const bob = Math.sin(time * 1.2) * 0.8 * s;
    ctx.translate(0, bob);
    ctx.fillStyle = '#3861fb';
    ctx.beginPath(); ctx.ellipse(0, -3.4 * s, 9.5 * s, 3.6 * s, -0.06, 0, 6.29); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(8.6 * s, -4.4 * s); ctx.lineTo(13 * s, -8 * s); ctx.lineTo(12.6 * s, -2.4 * s);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#bfe9ff';
    ctx.beginPath(); ctx.ellipse(-1 * s, -1.6 * s, 7.4 * s, 1.9 * s, -0.04, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(-5.4 * s + (i - 2) * 0.9 * s, -8.6 * s - Math.abs(i - 2) * -0.7 * s, 0.55 * s, 0, 6.29);
      ctx.fill();
    }
    ctx.fillStyle = '#11131f';
    ctx.beginPath(); ctx.arc(-6.4 * s, -4.4 * s, 0.5 * s, 0, 6.29); ctx.fill();
  } else { // cranes / containers landmark: a pair of big dock cranes
    for (const off of [-7, 5]) {
      ctx.save(); ctx.translate(off * s, 0);
      ctx.strokeStyle = '#e07a2f'; ctx.lineWidth = 0.95 * s; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-2.4 * s, 0); ctx.lineTo(0, -13 * s); ctx.lineTo(2.4 * s, 0);
      ctx.moveTo(0, -13 * s); ctx.lineTo(9 * s, -11.6 * s);
      ctx.moveTo(0, -13 * s); ctx.lineTo(-4.6 * s, -12.2 * s);
      ctx.stroke();
      ctx.strokeStyle = '#444'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(8 * s, -11.8 * s); ctx.lineTo(8 * s, -7 * s); ctx.stroke();
      ctx.fillStyle = off < 0 ? '#2ec4b6' : '#ff5964';
      ctx.fillRect(5.9 * s, -7 * s, 4.2 * s, 2.1 * s);
      ctx.restore();
    }
  }
  ctx.restore();
}

export function drawKart(ctx, cam, kart, time) {
  const p = worldToScreen(cam, kart.x, kart.y);
  // heroScale: foreground perspective for the staged cover frame — the
  // player's kart sits closest to the camera, mid-drift, rivals behind.
  const hero = kart.heroScale || 1;
  const margin = 120 * hero;
  if (p.x < -margin || p.x > VIEW_W + margin || p.y < -margin || p.y > VIEW_H + margin) return;
  const depth = depthScale(p.y) * (kart.isPlayer ? 1.12 : 1) * hero;
  const s = cam.scale * depth;
  const hopLift = Math.sin(Math.min(1, kart.hop) * Math.PI) * 2.2 * s;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(0, 1.5 * s, 3.6 * s, 1.25 * s, 0, 0, 6.29); ctx.fill();
  if (kart.isPlayer) {
    ctx.strokeStyle = 'rgba(255,210,63,0.95)';
    ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.ellipse(0, 1.2 * s, 4.3 * s, 1.7 * s, 0, 0, 6.29); ctx.stroke();
  }
  ctx.translate(0, -hopLift);
  const ang = Math.atan2(-Math.sin(kart.heading) * SQUASH, Math.cos(kart.heading));
  ctx.rotate(ang);
  const L = 7.5 * s, W = 4.4 * s;
  // wheels
  ctx.fillStyle = '#191b26';
  for (const [wx, wy] of [[L * 0.32, -W * 0.52], [L * 0.32, W * 0.52], [-L * 0.34, -W * 0.54], [-L * 0.34, W * 0.54]]) {
    ctx.beginPath(); ctx.roundRect(wx - 1.05 * s, wy - 0.62 * s, 2.1 * s, 1.24 * s, 0.5 * s); ctx.fill();
    ctx.fillStyle = '#dfe6f2';
    ctx.beginPath(); ctx.arc(wx, wy, 0.42 * s, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#191b26';
  }
  // body
  const bodyGrad = ctx.createLinearGradient(0, -W / 2, 0, W / 2);
  bodyGrad.addColorStop(0, kart.racer.trim);
  bodyGrad.addColorStop(0.35, kart.racer.body);
  bodyGrad.addColorStop(1, kart.racer.body);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(L * 0.52, 0);
  ctx.quadraticCurveTo(L * 0.5, -W * 0.5, L * 0.12, -W * 0.5);
  ctx.lineTo(-L * 0.42, -W * 0.46);
  ctx.quadraticCurveTo(-L * 0.54, 0, -L * 0.42, W * 0.46);
  ctx.lineTo(L * 0.12, W * 0.5);
  ctx.quadraticCurveTo(L * 0.5, W * 0.5, L * 0.52, 0);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(10,20,50,0.55)'; ctx.lineWidth = Math.max(1.6, 0.22 * s); ctx.stroke();
  // nose stripe + number roundel
  ctx.fillStyle = kart.racer.trim;
  ctx.beginPath();
  ctx.moveTo(L * 0.52, 0); ctx.lineTo(L * 0.14, -W * 0.2); ctx.lineTo(L * 0.14, W * 0.2);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(L * 0.3, 0, 0.95 * s, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#173a7d';
  ctx.font = `900 ${1.35 * s}px "Trebuchet MS", sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(kart.racerIndex + 1), L * 0.3, 0.06 * s);
  // spoiler
  ctx.fillStyle = kart.racer.trim;
  ctx.beginPath(); ctx.roundRect(-L * 0.56, -W * 0.52, 0.85 * s, W * 1.04, 0.3 * s); ctx.fill();
  ctx.strokeStyle = 'rgba(10,20,50,0.5)'; ctx.stroke();
  // seat + driver
  ctx.fillStyle = '#23263a';
  ctx.beginPath(); ctx.roundRect(-L * 0.3, -W * 0.3, L * 0.36, W * 0.6, 0.8 * s); ctx.fill();
  ctx.fillStyle = kart.racer.body;
  ctx.beginPath(); ctx.arc(-L * 0.1, 0, 1.25 * s, 0, 6.29); ctx.fill();
  // helmet
  ctx.fillStyle = kart.racer.trim;
  ctx.beginPath(); ctx.arc(-L * 0.08, 0, 1.12 * s, 0, 6.29); ctx.fill();
  ctx.fillStyle = kart.racer.body;
  ctx.beginPath(); ctx.arc(-L * 0.08, 0, 1.12 * s, -0.7, 0.7); ctx.lineTo(-L * 0.08, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#12233f';
  ctx.beginPath(); ctx.roundRect(L * 0.02, -0.78 * s, 0.85 * s, 1.56 * s, 0.4 * s); ctx.fill();
  ctx.restore();

  // status overlays in screen space
  ctx.save();
  ctx.translate(p.x, p.y - hopLift);
  if (kart.shield > 0) {
    ctx.strokeStyle = 'rgba(76,201,240,0.9)';
    ctx.fillStyle = 'rgba(76,201,240,0.16)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 4.6 * s, 0, 6.29); ctx.fill(); ctx.stroke();
  }
  if (kart.star > 0) {
    ctx.fillStyle = '#ffd23f';
    ctx.font = `${2.6 * s}px sans-serif`;
    ctx.textAlign = 'center';
    for (let i = 0; i < 3; i++) {
      const a = time * 5 + i * 2.1;
      ctx.fillText('★', Math.cos(a) * 4.4 * s, Math.sin(a) * 2.6 * s - 1.5 * s);
    }
  }
  if (kart.spin > 0) {
    ctx.fillStyle = '#ffd23f';
    ctx.font = `900 ${2.4 * s}px sans-serif`;
    ctx.textAlign = 'center';
    for (let i = 0; i < 3; i++) {
      const a = time * 9 + i * 2.1;
      ctx.fillText('★', Math.cos(a) * 2.6 * s, -3.4 * s + Math.sin(a) * 0.8 * s);
    }
  }
  if (kart.ink > 0) {
    ctx.fillStyle = 'rgba(43,16,85,0.75)';
    ctx.beginPath(); ctx.arc(0, -0.5 * s, 2.5 * s, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(2 * s, 0.8 * s, 1.4 * s, 0, 6.29); ctx.fill();
  }
  // name tag
  const label = kart.isPlayer ? `▼ YOU · ${kart.racer.name}` : kart.racer.name;
  // Cap the tag size so a foreground hero kart does not wear a billboard.
  ctx.font = `800 ${Math.min(19, Math.max(12, 1.55 * s))}px "Trebuchet MS", sans-serif`;
  const tw = ctx.measureText(label).width + 14;
  const tagLift = (kart.racerIndex % 2) * 13;
  ctx.fillStyle = kart.isPlayer ? 'rgba(255,210,63,0.95)' : 'rgba(16,32,64,0.72)';
  ctx.beginPath(); ctx.roundRect(-tw / 2, -5.6 * s - 13 - tagLift, tw, 21, 9); ctx.fill();
  ctx.fillStyle = kart.isPlayer ? '#173a7d' : '#ffffff';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, -5.6 * s - 2 - tagLift);
  ctx.restore();
}

export function drawParticles(ctx, cam, particles) {
  for (const p of particles) {
    const sp = worldToScreen(cam, p.x, p.y);
    if (sp.x < -40 || sp.x > VIEW_W + 40 || sp.y < -40 || sp.y > VIEW_H + 40) continue;
    const s = cam.scale * depthScale(sp.y);
    const fade = Math.max(0, p.life / p.maxLife);
    if (p.kind === 'smoke') {
      ctx.fillStyle = `rgba(240,244,250,${0.5 * fade})`;
      ctx.beginPath(); ctx.arc(sp.x, sp.y - 4, p.size * s, 0, 6.29); ctx.fill();
    } else if (p.kind === 'sparkBlue' || p.kind === 'sparkOrange') {
      ctx.fillStyle = p.kind === 'sparkBlue' ? `rgba(80,180,255,${fade})` : `rgba(255,150,40,${fade})`;
      ctx.beginPath(); ctx.arc(sp.x, sp.y - 3, p.size * s * 1.5, 0, 6.29); ctx.fill();
    } else if (p.kind === 'flame') {
      ctx.fillStyle = `rgba(255,${120 + Math.floor(100 * fade)},30,${0.85 * fade})`;
      ctx.beginPath(); ctx.arc(sp.x, sp.y - 4, p.size * s * fade + 2, 0, 6.29); ctx.fill();
      ctx.fillStyle = `rgba(255,230,140,${0.9 * fade})`;
      ctx.beginPath(); ctx.arc(sp.x, sp.y - 4, p.size * s * fade * 0.55 + 1, 0, 6.29); ctx.fill();
    } else if (p.kind === 'confetti') {
      ctx.save();
      ctx.translate(sp.x, sp.y - 10);
      ctx.rotate(p.spin * p.life);
      ctx.fillStyle = p.colour;
      ctx.globalAlpha = fade;
      ctx.fillRect(-p.size * s * 0.6, -p.size * s * 0.3, p.size * s * 1.2, p.size * s * 0.6);
      ctx.restore();
      ctx.globalAlpha = 1;
    } else if (p.kind === 'splash') {
      ctx.fillStyle = p.colour || '#ffd23f';
      ctx.globalAlpha = fade;
      ctx.beginPath(); ctx.arc(sp.x, sp.y - 6, p.size * s, 0, 6.29); ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
}

function drawProjectilesAndTraps(ctx, cam, world, time) {
  for (const t of world.traps) {
    const p = worldToScreen(cam, t.x, t.y);
    const s = cam.scale * depthScale(p.y);
    if (t.kind === 'oil') {
      ctx.fillStyle = 'rgba(20,18,38,0.88)';
      ctx.beginPath(); ctx.ellipse(p.x, p.y, 2.7 * s, 1.5 * s, 0.3, 0, 6.29); ctx.fill();
      ctx.fillStyle = 'rgba(120,90,220,0.55)';
      ctx.beginPath(); ctx.ellipse(p.x - 0.7 * s, p.y - 0.4 * s, 1.2 * s, 0.55 * s, 0.3, 0, 6.29); ctx.fill();
    } else {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.fillStyle = '#39415e';
      ctx.font = `${3.6 * s}px sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('⚓', 0, -0.8 * s);
      ctx.restore();
    }
  }
  for (const pr of world.projectiles) {
    const p = worldToScreen(cam, pr.x, pr.y);
    const s = cam.scale * depthScale(p.y);
    const ang = Math.atan2(-Math.sin(pr.heading) * SQUASH, Math.cos(pr.heading));
    ctx.save();
    ctx.translate(p.x, p.y - 6);
    ctx.rotate(ang);
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath(); ctx.ellipse(-3.4 * s, 0, 2.6 * s, 0.8 * s, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#3861fb';
    ctx.beginPath(); ctx.ellipse(0, 0, 2.6 * s, 1.05 * s, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ff5964';
    ctx.beginPath(); ctx.moveTo(1.4 * s, -1.05 * s); ctx.quadraticCurveTo(3.4 * s, 0, 1.4 * s, 1.05 * s); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.moveTo(-2.2 * s, 0); ctx.lineTo(-3.8 * s, -1.5 * s); ctx.lineTo(-3.8 * s, 1.5 * s);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  void time;
}

// Full race scene. world: {track, karts, crates, particles, projectiles, traps}
export function drawScene(ctx, cam, world, time) {
  const track = world.track;
  drawWater(ctx, cam, track.palette, time);
  drawIslandAndTrack(ctx, cam, track, time);
  const decor = trackDecor(track);
  const sorted = [...decor.items].sort((a, b) => b.y - a.y);
  for (const d of sorted) {
    if (d.onWater && d.kind !== 'boat' && d.kind !== 'buoy') continue;
    drawDecorItem(ctx, cam, d, time);
  }
  drawLandmark(ctx, cam, track, decor.landmark, time);
  drawItemCrates(ctx, cam, world.crates, time);
  drawProjectilesAndTraps(ctx, cam, world, time);
  drawParticles(ctx, cam, world.particles);
  const karts = [...world.karts].sort((a, b) => b.y - a.y);
  for (const kart of karts) drawKart(ctx, cam, kart, time);
  drawGantry(ctx, cam, track, time);
}
