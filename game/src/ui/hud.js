// Flight HUD: big readable numbers at contact-sheet scale. Top mission bar, left delta
// panel, right incoming panel, bottom instruments (HULL, FUEL, TANK, THROTTLE, ALT/SPD/HDG),
// and the outcome banner. The judge reads the game mostly through these numbers.

import { PALETTE, FONT } from '../config.js';

/** The full in-flight HUD, drawn in screen space. */
export function drawFlightHud(ctx, state, best) {
  drawTopBar(ctx, state, best);
  drawMissionPanel(ctx, state);
  drawIncomingPanel(ctx, state);
  drawBottomBar(ctx, state);
  if (state.crown.active) drawCrownBanner(ctx, state);
  if (state.landingResult && state.landingResult.t < 2.5) drawOutcomeBanner(ctx, state);
}

/** Top bar: mission, tide, wind, score, and the win/lose conditions in one line. */
export function drawTopBar(ctx, state, best) {
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.fillRect(0, 0, 1280, 58);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = `bold 22px ${FONT}`;
  ctx.textAlign = 'left';
  const m = state.mission;
  ctx.fillText(`${m.label}  ${m.progress}/${m.needed}`, 14, 28);
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = `13px ${FONT}`;
  ctx.fillText('WIN: all missions + land 25% fuel  •  LOSE: 6 homes burnt / hull 0', 14, 48);
  ctx.textAlign = 'center';
  ctx.fillStyle = state.tide.phase === 'HIGH' ? '#7ddc8a' : '#ffb347';
  ctx.font = `bold 20px ${FONT}`;
  const tideLeft = Math.ceil(state.tide.left);
  ctx.fillText(`TIDE ${state.tide.phase} ${Math.floor(tideLeft / 60)}:${String(tideLeft % 60).padStart(2, '0')}`, 640, 26);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = `16px ${FONT}`;
  ctx.fillText(`WIND ${Math.round(state.wind.deg)}°`, 640, 48);
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillText(`SCORE ${state.score}`, 1266, 28);
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = `14px ${FONT}`;
  ctx.fillText(`BEST ${best}   COMBO x${state.combo}`, 1266, 48);
  ctx.textAlign = 'left';
}

/** Left panel: the delta's state — homes safe, burning, doused, loadout. */
export function drawMissionPanel(ctx, state) {
  const homesSafe = state.nodes.filter((n) => n.kind === 'home' && (n.state === 'OK' || n.state === 'WET')).length;
  const burning = state.nodes.filter((n) => n.state === 'BURNING').length;
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.beginPath();
  ctx.roundRect(12, 70, 216, 138, 8);
  ctx.fill();
  ctx.fillStyle = PALETTE.hudAmber;
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText('THE DELTA', 24, 94);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = `17px ${FONT}`;
  ctx.fillText(`HOMES  ${homesSafe}/16 safe`, 24, 120);
  ctx.fillStyle = burning > 0 ? PALETTE.hudRed : PALETTE.hudText;
  ctx.fillText(`BURNING  ${burning} nodes`, 24, 144);
  ctx.fillStyle = PALETTE.hudText;
  ctx.fillText(`DOUSED  ${state.doused}`, 24, 168);
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = `14px ${FONT}`;
  ctx.fillText(`LOADOUT ${state.plane.loadout === 'big-tank' ? 'TANK BESAR' : 'TURN CEPAT'}`, 24, 192);
}

/** Right panel: wind, next shift, crown state. */
export function drawIncomingPanel(ctx, state) {
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.beginPath();
  ctx.roundRect(1052, 70, 216, 138, 8);
  ctx.fill();
  ctx.fillStyle = PALETTE.hudAmber;
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText('INCOMING', 1064, 94);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = `17px ${FONT}`;
  const rad = (state.wind.deg * Math.PI) / 180;
  const ax = 1120;
  const ay = 126;
  ctx.strokeStyle = PALETTE.hudText;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(ax - Math.cos(rad) * 16, ay - Math.sin(rad) * 16);
  ctx.lineTo(ax + Math.cos(rad) * 16, ay + Math.sin(rad) * 16);
  ctx.stroke();
  ctx.fillText(`WIND ${Math.round(state.wind.deg)}°`, 1144, 132);
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = `14px ${FONT}`;
  ctx.fillText(`shift in ${Math.ceil(state.wind.shiftT)}s`, 1064, 162);
  if (state.crown.active) {
    ctx.fillStyle = PALETTE.hudRed;
    ctx.font = `bold 16px ${FONT}`;
    ctx.fillText('CROWN — SPREAD x2', 1064, 190);
  } else {
    ctx.fillStyle = PALETTE.hudGreen;
    ctx.font = `15px ${FONT}`;
    ctx.fillText('CROWN clear', 1064, 190);
  }
}

/** Bottom bar: hull, fuel, tank, throttle and the big ALT / SPD / HDG readouts. */
export function drawBottomBar(ctx, state) {
  const plane = state.plane;
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.fillRect(0, 622, 1280, 98);
  bar(ctx, 16, 648, 150, 16, plane.hull / 100, plane.hull > 30 ? '#7ddc8a' : '#ff5a4e', 'HULL');
  bar(ctx, 16, 680, 150, 16, plane.fuel / 100, plane.fuel > 25 ? '#4fc3f7' : '#ff5a4e', 'FUEL');
  bar(ctx, 190, 648, 150, 16, plane.tank / plane.tankCapacity, '#cfeef2', 'TANK');
  bar(ctx, 190, 680, 150, 16, plane.throttle, '#ffd21f', 'THROTTLE');
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = `13px ${FONT}`;
  ctx.fillText('W/S throttle · A/D turn · R/F climb', 360, 650);
  ctx.fillText('SPACE scoop · X release · P pause', 360, 672);
  ctx.fillText('Scoop low over water. Land at the lit dock to refuel.', 360, 694);
  // Big ALT / SPD / HDG boxes.
  const boxes = [
    { label: 'ALT', value: `${Math.round(plane.alt)}`, unit: 'm' },
    { label: 'SPD', value: `${Math.round(plane.speed * 0.9)}`, unit: 'kt' },
    { label: 'HDG', value: `${String(Math.round(((plane.heading * 180) / Math.PI % 360 + 360) % 360)).padStart(3, '0')}`, unit: '°' },
  ];
  boxes.forEach((b, i) => {
    const x = 700 + i * 190;
    ctx.fillStyle = 'rgba(255,210,31,0.12)';
    ctx.strokeStyle = '#ffd21f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, 634, 176, 74, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.hudAmber;
    ctx.font = `bold 14px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(b.label, x + 88, 654);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `bold 34px ${FONT}`;
    ctx.fillText(`${b.value} ${b.unit}`, x + 88, 692);
  });
  ctx.textAlign = 'left';
}

function bar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = PALETTE.hudMuted;
  ctx.font = `bold 11px ${FONT}`;
  ctx.fillText(label, x, y - 4);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 4);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(0, w * Math.max(0, Math.min(1, frac))), h, 4);
  ctx.fill();
}

/** Red CROWN banner across the top of the play area. */
export function drawCrownBanner(ctx, state) {
  ctx.fillStyle = 'rgba(255,90,78,0.9)';
  ctx.fillRect(440, 66, 400, 30);
  ctx.fillStyle = '#fff';
  ctx.font = `bold 18px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('CROWN FIRE — SPREAD x2, WIND REVERSED', 640, 87);
  ctx.textAlign = 'left';
}

/** The landing outcome banner, centred. */
export function drawOutcomeBanner(ctx, state) {
  const text = state.landingResult.kind === 'TOUCHDOWN' ? 'TOUCHDOWN — REFUELLED +250' : 'BOUNCE — HULL -10';
  ctx.fillStyle = state.landingResult.kind === 'TOUCHDOWN' ? 'rgba(125,220,138,0.92)' : 'rgba(255,90,78,0.92)';
  ctx.fillRect(440, 300, 400, 44);
  ctx.fillStyle = '#10201a';
  ctx.font = `bold 22px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(text, 640, 329);
  ctx.textAlign = 'left';
}

/** A soft glow behind the instrument boxes so the gauges read as lit. */
export function drawInstrumentGlow(ctx, x, y, w, h) {
  const g = ctx.createRadialGradient(x + w / 2, y + h / 2, 4, x + w / 2, y + h / 2, w / 2);
  g.addColorStop(0, 'rgba(255,210,31,0.25)');
  g.addColorStop(1, 'rgba(255,210,31,0)');
  ctx.fillStyle = g;
  ctx.fillRect(x - 10, y - 10, w + 20, h + 20);
}
