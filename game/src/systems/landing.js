// Landing and crash: three distinct, readable outcomes.
// TOUCHDOWN — slow, low, gentle descent over the dock: refuel and score.
// BOUNCE — too fast or too steep: hull damage and a bounce back into the air.
// CRASH — the hull is gone, or the fuel ran out over land.

import { LANDING } from '../config.js';
import { applyHullDamage } from '../flight/physics.js';

/** Evaluate a touchdown attempt. Returns 'TOUCHDOWN', 'BOUNCE' or null (not touching down). */
export function evaluateLanding(state) {
  const plane = state.plane;
  const dock = state.terrain.dock;
  const dockBurning = state.nodes.find((n) => n.kind === 'dock')?.state === 'BURNING';
  if (dockBurning) return null;
  const dist = Math.hypot(plane.x - dock.x, plane.y - dock.y);
  if (dist > LANDING.dockRadius || plane.alt > LANDING.maxAlt) return null;
  if (plane.speed < LANDING.maxSpeed && plane.vspeed > -LANDING.maxVs) {
    return 'TOUCHDOWN';
  }
  return 'BOUNCE';
}

/** Apply a landing result: refuel on touchdown, damage on bounce. */
export function applyLandingResult(state, result) {
  if (result === 'TOUCHDOWN') {
    state.plane.fuel = 100;
    state.plane.alt = 0;
    state.plane.vspeed = 0;
    state.plane.speed = Math.min(state.plane.speed, 60);
    state.score += 250;
    state.landingResult = { kind: 'TOUCHDOWN', t: 0 };
    return 'TOUCHDOWN';
  }
  if (result === 'BOUNCE') {
    const lost = applyHullDamage(state.plane, LANDING.bounceDamage, 'bounce');
    state.combo = 0;
    state.plane.alt = 30;
    state.plane.vspeed = 6;
    state.landingResult = { kind: 'BOUNCE', t: 0 };
    state.camera.shakeT = 0.2;
    return lost ? 'CRASH' : 'BOUNCE';
  }
  return null;
}

/** The airframe is lost: set the outcome and stop the run. */
export function triggerCrash(state, cause) {
  state.plane.hull = 0;
  state.screen = 'over';
  state.outcome = cause === 'fuel' ? 'DITCHED — OUT OF FUEL' : 'AIRFRAME LOST';
  state.events.over = true;
}

/** The one-line landing banner the renderer shows. */
export function showLandingResult(state) {
  if (!state.landingResult) return '';
  return state.landingResult.kind === 'TOUCHDOWN' ? 'TOUCHDOWN — REFUELLED +250' : 'BOUNCE — HULL -10';
}
