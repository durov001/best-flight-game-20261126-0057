// Renderer: paints the world through the chase camera, then the HUD, then the screen
// overlays (title, paused, over, win). The canvas is a fixed 1280x720 logical area.

import { PALETTE, FONT } from './config.js';
import { drawTerrain } from './world/delta-map.js';
import { drawSeaplane, projectTerrain } from './render/chase-camera.js';
import { drawFlightHud } from './ui/hud.js';
import { missionTarget } from './missions/mission-director.js';
import { drawRefitCards } from './systems/refit-deck.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

/** Create a renderer for the game's canvas. */
export function createRenderer(canvas) {
  canvas.width = 1280;
  canvas.height = 720;
  const ctx = canvas.getContext('2d');

  function drawNodes(state) {
    const cam = state.camera;
    for (const node of state.nodes) {
      const p = projectTerrain(cam, node.x, node.y);
      if (p.x < -80 || p.x > 1360 || p.y < -80 || p.y > 800) continue;
      if (node.state === 'BURNING') {
        const flick = 1 + 0.25 * Math.sin(state.time * 9 + node.id * 2);
        const g = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 46 * flick);
        g.addColorStop(0, 'rgba(255,210,62,0.85)');
        g.addColorStop(0.5, 'rgba(255,140,26,0.5)');
        g.addColorStop(1, 'rgba(255,140,26,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 46 * flick, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ff8c1a';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - 26 * flick);
        ctx.lineTo(p.x - 12, p.y + 8);
        ctx.lineTo(p.x + 12, p.y + 8);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffd23e';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - 16 * flick);
        ctx.lineTo(p.x - 7, p.y + 6);
        ctx.lineTo(p.x + 7, p.y + 6);
        ctx.closePath();
        ctx.fill();
      } else if (node.state === 'SMOLDER') {
        ctx.fillStyle = 'rgba(120,120,120,0.5)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 16, 0, Math.PI * 2);
        ctx.fill();
      } else if (node.state === 'WET') {
        ctx.strokeStyle = '#4fc3f7';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 22, 0, Math.PI * 2);
        ctx.stroke();
      } else if (node.state === 'BURNT') {
        ctx.fillStyle = 'rgba(10,10,10,0.75)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 18, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawSkiff(state) {
    const skiff = state.skiff;
    if (!skiff || state.mission.kind !== 'ESCORT') return;
    const p = projectTerrain(state.camera, skiff.x, skiff.y);
    // Wake.
    ctx.fillStyle = 'rgba(207,238,242,0.5)';
    for (let i = 1; i <= 3; i += 1) {
      ctx.beginPath();
      ctx.arc(p.x - i * 22, p.y + 6, 5 + i * 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ff6b35';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 34, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#eef4f0';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 26, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff5a4e';
    ctx.beginPath();
    ctx.arc(p.x, p.y - 14, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#eef4f0';
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('RESCUE SKIFF', p.x, p.y + 30);
    ctx.textAlign = 'left';
  }

  function drawTargetRing(state) {
    const target = missionTarget(state);
    const p = projectTerrain(state.camera, target.x, target.y);
    if (p.x < -90 || p.x > 1370 || p.y < -90 || p.y > 810) return;
    ctx.strokeStyle = PALETTE.ring;
    ctx.lineWidth = 3;
    ctx.setLineDash([14, 10]);
    ctx.lineDashOffset = -state.time * 24;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 70, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = PALETTE.ring;
    ctx.font = `bold 16px ${FONT}`;
    ctx.textAlign = 'center';
    const labelY = p.y < 170 ? p.y + 96 : p.y - 82;
    ctx.fillText(target.label.toUpperCase(), p.x, labelY);
    ctx.textAlign = 'left';
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      const s = projectTerrain(state.camera, p.x, p.y);
      const alpha = 1 - p.life / p.maxLife;
      if (p.kind === 'fire') ctx.fillStyle = `rgba(255,${140 + Math.floor(80 * alpha)},26,${alpha})`;
      else if (p.kind === 'smoke') ctx.fillStyle = `rgba(40,36,34,${0.5 * alpha})`;
      else if (p.kind === 'foam') ctx.fillStyle = `rgba(207,238,242,${alpha})`;
      else ctx.fillStyle = `rgba(191,232,236,${alpha})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, p.size * (1 + p.life), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawWorld(state) {
    drawTerrain(ctx, state.camera, state.terrain, state.tide);
    drawNodes(state);
    drawSkiff(state);
    drawTargetRing(state);
    drawParticles(state);
    drawSeaplane(ctx, state.plane, state.camera);
  }

  function drawTitle(state, best) {
    drawWorld(state);
    ctx.fillStyle = 'rgba(6,16,20,0.62)';
    ctx.fillRect(0, 0, 1280, 720);
    ctx.fillStyle = '#ffd21f';
    ctx.font = `bold 84px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('MARSHWING', 640, 170);
    ctx.fillStyle = '#eef4f0';
    ctx.font = `26px ${FONT}`;
    ctx.fillText('Fly a seaplane through a burning river delta — skim the lagoon,', 640, 214);
    ctx.fillText('douse the slick fires, save 16 stilt villages, break the CROWN.', 640, 248);
    ctx.fillStyle = '#9db8ae';
    ctx.font = `18px ${FONT}`;
    ctx.fillText('W/S throttle   A/D turn   R/F climb   SPACE scoop   X release   P pause', 640, 300);
    ctx.fillText('Land at the lit dock to refuel. Win: all missions + land with 25% fuel.', 640, 330);
    ctx.fillStyle = '#eef4f0';
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillText('CHOOSE LOADOUT — press 1 or 2, then ENTER to fly', 640, 440);
    drawRefitCards(ctx, state);
    if (best > 0) {
      ctx.fillStyle = '#ffd27a';
      ctx.font = `18px ${FONT}`;
      ctx.fillText(`BEST ${best}`, 640, 640);
    }
    ctx.textAlign = 'left';
  }

  function drawBanner(text, sub, color) {
    ctx.fillStyle = 'rgba(6,16,20,0.7)';
    ctx.fillRect(0, 250, 1280, 220);
    ctx.fillStyle = color;
    ctx.font = `bold 56px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(text, 640, 330);
    ctx.fillStyle = '#eef4f0';
    ctx.font = `24px ${FONT}`;
    ctx.fillText(sub, 640, 380);
    ctx.textAlign = 'left';
  }

  function draw(state, screen, best) {
    ctx.clearRect(0, 0, 1280, 720);
    if (screen === SCREEN_TITLE) {
      drawTitle(state, best);
      return;
    }
    drawWorld(state);
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawFlightHud(ctx, state, best);
    if (screen === SCREEN_PAUSED) {
      drawBanner('PAUSED', 'Press P to keep flying.', '#eef4f0');
    } else if (screen === SCREEN_OVER) {
      drawBanner(state.outcome || 'AIRFRAME LOST', `Score ${state.score} — press Enter to fly again.`, '#ff5a4e');
    } else if (screen === SCREEN_WIN) {
      drawBanner('DELTA SAVED', `Score ${state.score} — the delta breathes again. Press Enter to fly again.`, '#7ddc8a');
    }
  }

  return { draw };
}
