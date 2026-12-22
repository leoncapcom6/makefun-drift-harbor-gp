// Race HUD: giant position/lap, speed, held item, drift charge meter,
// live standings, minimap, event banners and the permanent census strip.

import { itemById } from './items.js';
import { VIEW_W, VIEW_H } from './render.js';

export const CENSUS = '12 TRACKS · 16 KARTS · 12 ITEMS · 8 CUPS · 60 MEDALS · SHORTCUT ON EVERY CIRCUIT · DRIFT = BOOST';

function panel(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill || 'rgba(13,34,72,0.82)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2; ctx.stroke();
}

function ordinal(n) {
  return n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`;
}

export function formatTime(sec) {
  if (!isFinite(sec) || sec < 0) sec = 0;
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}

export function drawCensusStrip(ctx) {
  ctx.fillStyle = 'rgba(10,28,60,0.92)';
  ctx.fillRect(0, VIEW_H - 34, VIEW_W, 34);
  ctx.fillStyle = '#ffd23f';
  ctx.font = '900 19px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(CENSUS, VIEW_W / 2, VIEW_H - 16);
}

export function drawHud(ctx, state) {
  const { player, track, karts, raceTime, banner, bannerColour, bannerTime, mode } = state;

  // Position + lap, readable at thumbnail size.
  panel(ctx, 18, 16, 252, 118);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#8fd8ff';
  ctx.font = '900 21px "Trebuchet MS", sans-serif';
  ctx.fillText('POS', 36, 48);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 64px "Trebuchet MS", sans-serif';
  ctx.fillText(`${player.position}`, 34, 112);
  ctx.font = '900 34px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#ffd23f';
  ctx.fillText(`/ ${karts.length}`, 92, 112);
  ctx.fillStyle = '#8fd8ff';
  ctx.font = '900 21px "Trebuchet MS", sans-serif';
  ctx.fillText('LAP', 176, 48);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 52px "Trebuchet MS", sans-serif';
  ctx.fillText(`${Math.min(player.lap, track.laps)}/${track.laps}`, 172, 112);

  // Track name + race clock under the position panel.
  panel(ctx, 18, 144, 252, 52, 'rgba(13,34,72,0.68)');
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 19px "Trebuchet MS", sans-serif';
  ctx.fillText(track.name, 34, 168);
  ctx.fillStyle = '#8fd8ff';
  ctx.font = '700 17px "Trebuchet MS", sans-serif';
  ctx.fillText(`${mode} · ${formatTime(raceTime)}`, 34, 190);

  // Standings tower.
  const ordered = [...karts].sort((a, b) => a.position - b.position);
  panel(ctx, 18, 206, 196, 8 + ordered.length * 27, 'rgba(13,34,72,0.62)');
  ordered.forEach((k, i) => {
    const y = 206 + 24 + i * 27;
    ctx.fillStyle = k.racer.body;
    ctx.beginPath(); ctx.roundRect(30, y - 15, 20, 19, 5); ctx.fill();
    ctx.fillStyle = k.isPlayer ? '#ffd23f' : '#ffffff';
    ctx.font = `${k.isPlayer ? '900' : '700'} 18px "Trebuchet MS", sans-serif`;
    ctx.fillText(`${k.position}. ${k.racer.name}${k.finished ? ' 🏁' : ''}`, 58, y);
  });

  // Held item, top right.
  panel(ctx, VIEW_W - 236, 16, 218, 118);
  ctx.fillStyle = '#8fd8ff';
  ctx.font = '900 20px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ITEM  [E]', VIEW_W - 127, 46);
  if (player.item) {
    const item = itemById(player.item);
    ctx.font = '52px sans-serif';
    ctx.fillText(item.icon, VIEW_W - 127, 104);
    ctx.fillStyle = '#ffd23f';
    ctx.font = '900 20px "Trebuchet MS", sans-serif';
    ctx.fillText(player.itemCount > 1 ? `${item.name} ×${player.itemCount}` : item.name, VIEW_W - 127, 128);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.font = '900 25px "Trebuchet MS", sans-serif';
    ctx.fillText('grab a ? crate!', VIEW_W - 127, 98);
  }
  ctx.textAlign = 'left';

  // Speedometer + drift meter, bottom right above census.
  const kmh = Math.round(Math.abs(player.speed) * 3.6);
  panel(ctx, VIEW_W - 236, VIEW_H - 196, 218, 108);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 56px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(String(kmh), VIEW_W - 92, VIEW_H - 128);
  ctx.fillStyle = '#8fd8ff';
  ctx.font = '900 20px "Trebuchet MS", sans-serif';
  ctx.fillText('km/h', VIEW_W - 36, VIEW_H - 128);
  ctx.textAlign = 'left';
  const drift = player.drift;
  const charge = drift && drift.active ? Math.min(1, drift.charge / 1.15) : 0;
  ctx.fillStyle = charge > 0 ? '#ffd23f' : 'rgba(255,255,255,0.75)';
  ctx.font = '900 17px "Trebuchet MS", sans-serif';
  ctx.fillText(drift && drift.active
    ? (drift.tier === 2 ? 'DRIFT BOOST ×2!' : drift.tier === 1 ? 'BOOST READY!' : 'DRIFTING…')
    : 'SHIFT + STEER = DRIFT', VIEW_W - 218, VIEW_H - 114);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath(); ctx.roundRect(VIEW_W - 218, VIEW_H - 106, 182, 15, 8); ctx.fill();
  if (charge > 0) {
    ctx.fillStyle = drift.tier === 2 ? '#ff8c42' : drift.tier === 1 ? '#4cc9f0' : '#ffffff';
    ctx.beginPath(); ctx.roundRect(VIEW_W - 218, VIEW_H - 106, 182 * charge, 15, 8); ctx.fill();
  }

  drawMinimap(ctx, state);

  if (banner && bannerTime > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, bannerTime * 2);
    let fontSize = 44;
    ctx.font = `900 ${fontSize}px "Trebuchet MS", sans-serif`;
    while (ctx.measureText(banner).width > 820 && fontSize > 24) {
      fontSize -= 2;
      ctx.font = `900 ${fontSize}px "Trebuchet MS", sans-serif`;
    }
    const w = ctx.measureText(banner).width + 56;
    panel(ctx, VIEW_W / 2 - w / 2, 92, w, 68, 'rgba(13,34,72,0.88)');
    ctx.fillStyle = bannerColour || '#ffd23f';
    ctx.textAlign = 'center';
    ctx.fillText(banner, VIEW_W / 2, 140);
    ctx.restore();
    ctx.textAlign = 'left';
  }

  if (player.ink > 0) {
    ctx.fillStyle = 'rgba(30,10,70,0.45)';
    for (const [x, y, r] of [[240, 180, 190], [1040, 150, 220], [640, 620, 260], [180, 560, 170], [1120, 540, 200]]) {
      ctx.beginPath(); ctx.arc(x, y, r, 0, 6.29); ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 34px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('INKED! 🦑', VIEW_W / 2, 210);
    ctx.textAlign = 'left';
  }

  drawCensusStrip(ctx);
}

function drawMinimap(ctx, state) {
  const { track, karts, player } = state;
  const x0 = VIEW_W - 236, y0 = 252, w = 218, h = 168;
  panel(ctx, x0, y0, w, h, 'rgba(13,34,72,0.66)');
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (let i = 0; i < track.samples.length; i += 12) {
    const s = track.samples[i];
    minX = Math.min(minX, s.x); maxX = Math.max(maxX, s.x);
    minY = Math.min(minY, s.y); maxY = Math.max(maxY, s.y);
  }
  const scale = Math.min((w - 26) / (maxX - minX), (h - 26) / (maxY - minY));
  const px = (x) => x0 + w / 2 + (x - (minX + maxX) / 2) * scale;
  const py = (y) => y0 + h / 2 + 10 - (y - (minY + maxY) / 2) * scale;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i <= track.samples.length; i += 10) {
    const s = track.samples[i % track.samples.length];
    if (i === 0) ctx.moveTo(px(s.x), py(s.y)); else ctx.lineTo(px(s.x), py(s.y));
  }
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(px(track.shortcut.ax), py(track.shortcut.ay));
  ctx.lineTo(px(track.shortcut.bx), py(track.shortcut.by));
  ctx.stroke();
  const start = track.samples[0];
  ctx.fillStyle = '#11131f';
  ctx.fillRect(px(start.x) - 5, py(start.y) - 5, 10, 10);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(px(start.x) - 5, py(start.y) - 5, 5, 5);
  ctx.fillRect(px(start.x), py(start.y), 5, 5);
  for (const k of karts) {
    ctx.fillStyle = k.racer.body;
    ctx.strokeStyle = k === player ? '#ffd23f' : 'rgba(0,0,0,0.5)';
    ctx.lineWidth = k === player ? 3 : 1.4;
    ctx.beginPath();
    ctx.arc(px(k.x), py(k.y), k === player ? 7 : 5.4, 0, 6.29);
    ctx.fill(); ctx.stroke();
  }
  ctx.fillStyle = '#8fd8ff';
  ctx.font = '800 14px "Trebuchet MS", sans-serif';
  ctx.fillText('MAP · gold = shortcut', x0 + 14, y0 + 20);
}

export function drawCountdown(ctx, value) {
  ctx.save();
  ctx.textAlign = 'center';
  const label = value > 0 ? String(Math.ceil(value)) : 'GO!';
  ctx.font = '900 138px "Trebuchet MS", sans-serif';
  ctx.lineWidth = 15;
  ctx.strokeStyle = 'rgba(13,34,72,0.9)';
  ctx.strokeText(label, VIEW_W / 2, 352);
  ctx.fillStyle = value > 0 ? '#ffffff' : '#7bf1a8';
  ctx.fillText(label, VIEW_W / 2, 352);
  ctx.font = '900 30px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#ffd23f';
  ctx.strokeStyle = 'rgba(13,34,72,0.85)';
  ctx.lineWidth = 7;
  const sub = 'W = drive · SHIFT + steer = drift · E = item';
  ctx.strokeText(sub, VIEW_W / 2, 438);
  ctx.fillText(sub, VIEW_W / 2, 438);
  ctx.restore();
}

export { ordinal };
