// Flight physics for the seaplane: throttle, turn discipline, weight, river current,
// fuel and hull damage. Pure functions over the world state, no rendering here.

import { PLANE } from '../config.js';
import { currentAt } from '../world/delta-map.js';

/** Throttle 0..1. W raises it, S lowers it; it drifts slowly back toward cruise when untouched. */
export function applyThrottle(plane, throttleDelta, dt) {
  plane.throttle = Math.max(0, Math.min(1, plane.throttle + throttleDelta * 0.55 * dt));
  const target = PLANE.minSpeed + plane.throttle * (PLANE.maxSpeed - PLANE.minSpeed);
  plane.speed += (target - plane.speed) * Math.min(1, 0.9 * dt);
}

/** Turn rate falls as speed rises and as the tank fills: a full tank turns 40% wider. */
export function turnRate(plane) {
  const load = plane.tank / plane.tankCapacity;
  const speedFactor = 1.15 - (plane.speed / PLANE.maxSpeed) * 0.55;
  return PLANE.baseTurn * speedFactor * (1 - 0.29 * load * (plane.loadout === 'swift' ? 0 : 1));
}

/** Climb rate falls 35% with a full tank. Returns the vertical speed in m/s. */
export function climbRate(plane, climbInput) {
  const load = plane.tank / plane.tankCapacity;
  const factor = 1 - 0.35 * load;
  return climbInput * PLANE.climbRate * factor;
}

/** The river current pushes the aircraft sideways; strength follows the tide phase. */
export function integrateCurrent(plane, current, dt) {
  plane.x += current.x * dt;
  plane.y += current.y * dt;
}

/** Fuel drains with throttle and faster while climbing; empty fuel means engine out. */
export function consumeFuel(plane, climbing, dt) {
  const base = 0.18 + plane.throttle * 0.65 + (climbing ? 0.3 : 0);
  plane.fuel = Math.max(0, plane.fuel - base * dt);
  return plane.fuel <= 0;
}

/** Hull damage from a bounce, a mangrove strike or a crash; returns true when the airframe is lost. */
export function applyHullDamage(plane, amount, cause) {
  plane.hull = Math.max(0, plane.hull - amount);
  plane.lastDamage = cause;
  return plane.hull <= 0;
}

/** One physics step: throttle, turn, climb, current, fuel, and motion along the heading. */
export function updateFlightPhysics(state, input, dt) {
  const plane = state.plane;
  const terrain = state.terrain;
  applyThrottle(plane, input.throttleDelta(), dt);
  plane.heading += turnRate(plane) * input.turn() * dt;
  const vs = climbRate(plane, input.climb());
  // Ground effect: below 20 m the air cushions the descent to at most -6 m/s, so a
  // player holding the descent key all the way down still settles instead of slamming
  // in — the landing challenge stays about speed and position, not a frame-perfect flare.
  const vsCapped = plane.alt < 20 && vs < -6 ? -6 : vs;
  plane.vspeed = vsCapped;
  plane.alt = Math.max(0, Math.min(300, plane.alt + vsCapped * dt));
  const current = currentAt(terrain, plane.x, plane.y, state.tide.phase);
  integrateCurrent(plane, current, dt);
  plane.x += Math.cos(plane.heading) * plane.speed * dt;
  plane.y += Math.sin(plane.heading) * plane.speed * dt;
  plane.x = Math.max(40, Math.min(terrain.width - 40, plane.x));
  plane.y = Math.max(40, Math.min(terrain.height - 40, plane.y));
  const climbing = vs > 0.5;
  const engineOut = consumeFuel(plane, climbing, dt);
  if (engineOut && plane.alt > 0) {
    plane.alt = Math.max(0, plane.alt - 22 * dt);
    plane.vspeed = -22;
  }
  return { engineOut };
}
