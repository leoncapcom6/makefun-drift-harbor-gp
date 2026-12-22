// Menu screens drawn over the live harbor: title, race setup (mode, cup,
// track, kart), results podium with medals, and the pause overlay.
// Each draw returns its clickable buttons for mouse play.

import { RACERS } from './karts.js';
import { TRACK_DEFS, CUPS } from './tracks.js';
import { ITEMS } from './items.js';
import { drawCensusStrip, formatTime, ordinal } from './hud.js';
import { VIEW_W, VIEW_H } from './render.js';

function shade(ctx, alpha) {
  ctx.fillStyle = `rgba(10,30,66,${alpha})`;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function button(ctx, buttons, id, x, y, w, h, label, opts = {}) {
  const hover = opts.hover;
  ctx.fillStyle = opts.selected ? '#ffd23f' : hover ? '#2b5ea8' : 'rgba(19,52,104,0.92)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 13); ctx.fill();
  ctx.strokeStyle = opts.selected ? '#ffffff' : 'rgba(255,255,255,0.4)';
  ctx.lineWidth = opts.selected ? 3.4 : 2; ctx.stroke();
  ctx.fillStyle = opts.selected ? '#173a7d' : '#ffffff';
  ctx.font = `${opts.big ? '900 30px' : '800 19px'} "Trebuchet MS", sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  buttons.push({ id, x, y, w, h });
}

export function drawTitle(ctx, time, mouse, medalsEarned) {
  shade(ctx, 0.30);
  const buttons = [];
  ctx.textAlign = 'center';
  ctx.font = '900 96px "Trebuchet MS", sans-serif';
  ctx.lineWidth = 18;
  ctx.strokeStyle = 'rgba(13,34,72,0.92)';
  ctx.strokeText('DRIFT HARBOR GP', VIEW_W / 2, 168);
  const grad = ctx.createLinearGradient(0, 80, 0, 180);
  grad.addColorStop(0, '#fff6d8');
  grad.addColorStop(0.55, '#ffd23f');
  grad.addColorStop(1, '#ff8c42');
  ctx.fillStyle = grad;
  ctx.fillText('DRIFT HARBOR GP', VIEW_W / 2, 168);
  ctx.font = '900 33px "Trebuchet MS", sans-serif';
  ctx.lineWidth = 8;
  const hook = 'Every drift charges the boost that steals first place';
  ctx.strokeText(hook, VIEW_W / 2, 222);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(hook, VIEW_W / 2, 222);
  ctx.textAlign = 'left';

  const modes = [
    ['grandprix', '🏆 GRAND PRIX', '8 cups · 4 races each · points'],
    ['timetrial', '⏱ TIME TRIAL', 'Beat the medal times solo'],
    ['versus', '⚔ VERSUS', 'One race vs 7 rival karts'],
  ];
  modes.forEach(([id, label, sub], i) => {
    const x = 190 + i * 310, y = 292;
    const hover = mouse.x >= x && mouse.x <= x + 290 && mouse.y >= y && mouse.y <= y + 118;
    ctx.fillStyle = hover ? 'rgba(43,94,168,0.96)' : 'rgba(19,52,104,0.92)';
    ctx.beginPath(); ctx.roundRect(x, y, 290, 118, 18); ctx.fill();
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 29px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, x + 145, y + 52);
    ctx.fillStyle = '#8fd8ff';
    ctx.font = '700 19px "Trebuchet MS", sans-serif';
    ctx.fillText(sub, x + 145, y + 88);
    ctx.textAlign = 'left';
    buttons.push({ id: `mode:${id}`, x, y, w: 290, h: 118 });
  });

  // Item strip: all twelve comeback items at a glance.
  ctx.fillStyle = 'rgba(13,34,72,0.85)';
  ctx.beginPath(); ctx.roundRect(150, 452, 980, 104, 18); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#8fd8ff';
  ctx.font = '900 19px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('12 COMEBACK ITEMS — the further back you run, the stronger the draw', VIEW_W / 2, 482);
  ITEMS.forEach((item, i) => {
    const x = 205 + i * 79;
    ctx.font = '40px sans-serif';
    ctx.fillText(item.icon, x, 534);
  });
  ctx.textAlign = 'left';

  const pulse = 0.72 + 0.28 * Math.sin(time * 4);
  ctx.fillStyle = `rgba(255,210,63,${pulse})`;
  ctx.font = '900 27px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Pick a mode · W A S D drive · SHIFT drift · E item · medals ${medalsEarned}/60`, VIEW_W / 2, 622);
  ctx.textAlign = 'left';
  drawCensusStrip(ctx);
  return buttons;
}

export function drawSetup(ctx, sel, mouse) {
  shade(ctx, 0.55);
  const buttons = [];
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 46px "Trebuchet MS", sans-serif';
  ctx.fillText(sel.modeLabel, 44, 66);
  ctx.fillStyle = '#ffd23f';
  ctx.font = '800 21px "Trebuchet MS", sans-serif';
  ctx.fillText('Pick a cup or track, pick your kart, then race. Arrow keys + Enter work too.', 44, 98);

  // Cups (Grand Prix) or track list.
  ctx.fillStyle = '#8fd8ff';
  ctx.font = '900 20px "Trebuchet MS", sans-serif';
  ctx.fillText(sel.mode === 'grandprix' ? '8 CUPS' : '12 TRACKS', 44, 140);
  if (sel.mode === 'grandprix') {
    CUPS.forEach((cup, i) => {
      const x = 44 + (i % 2) * 236, y = 156 + Math.floor(i / 2) * 62;
      button(ctx, buttons, `cup:${i}`, x, y, 224, 50, cup.name, { selected: sel.cup === i });
    });
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 19px "Trebuchet MS", sans-serif';
    const names = CUPS[sel.cup].tracks.map((t) => TRACK_DEFS[t].name).join('  →  ');
    ctx.fillText(names, 44, 430, 470);
  } else {
    TRACK_DEFS.forEach((def, i) => {
      const x = 44 + (i % 2) * 236, y = 156 + Math.floor(i / 2) * 52;
      button(ctx, buttons, `track:${i}`, x, y, 224, 42, def.name, { selected: sel.track === i });
    });
  }

  // Kart grid: 16 racers with stat bars for the selected one.
  ctx.fillStyle = '#8fd8ff';
  ctx.font = '900 20px "Trebuchet MS", sans-serif';
  ctx.fillText('16 KARTS', 560, 140);
  RACERS.forEach((r, i) => {
    const x = 560 + (i % 4) * 168, y = 156 + Math.floor(i / 4) * 84;
    const hover = mouse.x >= x && mouse.x <= x + 156 && mouse.y >= y && mouse.y <= y + 72;
    ctx.fillStyle = sel.kart === i ? '#ffd23f' : hover ? '#2b5ea8' : 'rgba(19,52,104,0.92)';
    ctx.beginPath(); ctx.roundRect(x, y, 156, 72, 13); ctx.fill();
    ctx.strokeStyle = sel.kart === i ? '#ffffff' : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = sel.kart === i ? 3.4 : 2; ctx.stroke();
    ctx.fillStyle = r.body;
    ctx.beginPath(); ctx.roundRect(x + 12, y + 12, 52, 30, 9); ctx.fill();
    ctx.fillStyle = r.trim;
    ctx.beginPath(); ctx.arc(x + 38, y + 27, 11, 0, 6.29); ctx.fill();
    ctx.fillStyle = sel.kart === i ? '#173a7d' : '#ffffff';
    ctx.font = '900 20px "Trebuchet MS", sans-serif';
    ctx.fillText(r.name, x + 74, y + 32);
    ctx.font = '700 15px "Trebuchet MS", sans-serif';
    ctx.fillText(r.kart, x + 12, y + 62, 134);
    buttons.push({ id: `kart:${i}`, x, y, w: 156, h: 72 });
  });

  const r = RACERS[sel.kart];
  const stats = [['SPEED', r.speed], ['ACCEL', r.accel], ['GRIP', r.grip], ['DRIFT', r.drift]];
  stats.forEach(([label, value], i) => {
    const x = 560 + i * 168, y = 512;
    ctx.fillStyle = '#8fd8ff';
    ctx.font = '900 16px "Trebuchet MS", sans-serif';
    ctx.fillText(label, x, y);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath(); ctx.roundRect(x, y + 8, 150, 13, 6); ctx.fill();
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath(); ctx.roundRect(x, y + 8, 150 * value / 10, 13, 6); ctx.fill();
  });

  button(ctx, buttons, 'back', 44, 592, 200, 62, '← BACK');
  button(ctx, buttons, 'start', 880, 584, 356, 78, '🏁 START RACE', { big: true, selected: true });
  drawCensusStrip(ctx);
  return buttons;
}

export function drawResults(ctx, result, mouse) {
  shade(ctx, 0.45);
  const buttons = [];
  const { standings, player, track, medals, cupPoints, isCupFinal } = result;
  ctx.textAlign = 'center';
  ctx.font = '900 58px "Trebuchet MS", sans-serif';
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(13,34,72,0.9)';
  const title = player.position === 1 ? '🏆 YOU WIN!' : `FINISH — ${ordinal(player.position)}`;
  ctx.strokeText(title, VIEW_W / 2, 96);
  ctx.fillStyle = player.position === 1 ? '#ffd23f' : '#ffffff';
  ctx.fillText(title, VIEW_W / 2, 96);
  ctx.font = '800 24px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#8fd8ff';
  ctx.fillText(`${track.name} · your time ${formatTime(player.finishTime)} · best lap ${formatTime(result.bestLap)}`, VIEW_W / 2, 134);
  ctx.textAlign = 'left';

  // Podium blocks for the top three.
  const podium = [standings[1], standings[0], standings[2]];
  const heights = [118, 168, 92];
  const places = [2, 1, 3];
  podium.forEach((k, i) => {
    if (!k) return;
    const x = 330 + i * 220, baseY = 452, h = heights[i];
    ctx.fillStyle = places[i] === 1 ? '#ffd23f' : places[i] === 2 ? '#dfe6f2' : '#f4a259';
    ctx.beginPath(); ctx.roundRect(x, baseY - h, 200, h, 12); ctx.fill();
    ctx.fillStyle = '#173a7d';
    ctx.font = '900 54px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(places[i]), x + 100, baseY - h + 62);
    ctx.fillStyle = k.racer.body;
    ctx.beginPath(); ctx.roundRect(x + 55, baseY - h - 58, 90, 44, 13); ctx.fill();
    ctx.fillStyle = k.racer.trim;
    ctx.beginPath(); ctx.arc(x + 100, baseY - h - 36, 17, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 25px "Trebuchet MS", sans-serif';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(13,34,72,0.85)';
    const label = k.isPlayer ? `${k.racer.name} (YOU)` : k.racer.name;
    ctx.strokeText(label, x + 100, baseY - h - 72);
    ctx.fillText(label, x + 100, baseY - h - 72);
    ctx.textAlign = 'left';
  });

  // Full standings + medals panel.
  ctx.fillStyle = 'rgba(13,34,72,0.88)';
  ctx.beginPath(); ctx.roundRect(150, 470, 560, 156, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  standings.forEach((k, i) => {
    const x = 176 + (i % 2) * 278, y = 504 + Math.floor(i / 2) * 32;
    ctx.fillStyle = k.racer.body;
    ctx.beginPath(); ctx.roundRect(x, y - 17, 22, 21, 5); ctx.fill();
    ctx.fillStyle = k.isPlayer ? '#ffd23f' : '#ffffff';
    ctx.font = `${k.isPlayer ? '900' : '700'} 20px "Trebuchet MS", sans-serif`;
    ctx.fillText(`${k.position}. ${k.racer.name}  ${k.finishTime ? formatTime(k.finishTime) : ''}`, x + 32, y);
  });
  ctx.fillStyle = 'rgba(13,34,72,0.88)';
  ctx.beginPath(); ctx.roundRect(738, 470, 392, 156, 16); ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#8fd8ff';
  ctx.font = '900 19px "Trebuchet MS", sans-serif';
  ctx.fillText(isCupFinal ? 'CUP POINTS' : 'MEDALS THIS RACE', 762, 502);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 20px "Trebuchet MS", sans-serif';
  if (isCupFinal && cupPoints) {
    cupPoints.slice(0, 4).forEach((row, i) => {
      ctx.fillText(`${i + 1}. ${row.name} — ${row.points} pts`, 762, 534 + i * 28);
    });
  } else if (medals.length) {
    medals.slice(0, 4).forEach((m, i) => ctx.fillText(`🏅 ${m}`, 762, 534 + i * 28));
  } else {
    ctx.fillText('No medal yet — drift more,', 762, 534);
    ctx.fillText('take the shortcut, go faster!', 762, 564);
  }

  void mouse;
  button(ctx, buttons, 'again', 330, 636, 290, 44, result.nextLabel || '↻ RACE AGAIN', { selected: true });
  button(ctx, buttons, 'menu', 660, 636, 290, 44, 'MENU');
  drawCensusStrip(ctx);
  return buttons;
}

export function drawPause(ctx) {
  shade(ctx, 0.5);
  const buttons = [];
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 64px "Trebuchet MS", sans-serif';
  ctx.fillText('PAUSED', VIEW_W / 2, 300);
  ctx.font = '700 23px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#8fd8ff';
  ctx.fillText('W A S D drive · SHIFT drift · E item · R reset · M mute', VIEW_W / 2, 348);
  ctx.textAlign = 'left';
  button(ctx, buttons, 'resume', 490, 392, 300, 62, '▶ RESUME', { selected: true });
  button(ctx, buttons, 'quit', 490, 472, 300, 62, 'QUIT TO MENU');
  drawCensusStrip(ctx);
  return buttons;
}
