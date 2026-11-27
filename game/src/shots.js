// The screenshot scenes behind ?shot=cover|current|evacuation|landing. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered by a simple
// autopilot (turn toward the mission target, hold cruise throttle, descend to scoop over
// water, release over a burning node), so the frame is what a short game really looks like
// and the same seed always gives the same frame.

import { STEP } from './config.js';
import { ACTION_RELEASE } from './input.js';
import { missionTarget, MISSION_ESCORT } from './missions/mission-director.js';
import { isWaterAt } from './world/delta-map.js';

/** Steer toward the mission target, manage altitude, scoop and release. Scoops first when
 * the tank is low, and returns to the dock to refuel when fuel runs low. */
function autopilot(state) {
  const plane = state.plane;
  const lowFuel = plane.fuel < 30;
  const needWater = plane.tank < 80 && !lowFuel;
  let target;
  if (lowFuel) {
    target = { x: state.terrain.dock.x, y: state.terrain.dock.y, label: 'Dermaga' };
  } else if (needWater) {
    let bestLagoon = state.terrain.lagoons[0];
    let bestD = Infinity;
    for (const lagoon of state.terrain.lagoons) {
      const d = Math.hypot(lagoon.x - plane.x, lagoon.y - plane.y);
      if (d < bestD) { bestD = d; bestLagoon = lagoon; }
    }
    target = { x: bestLagoon.x, y: bestLagoon.y, label: 'Lagoon' };
  } else {
    target = missionTarget(state);
  }
  const dx = target.x - plane.x;
  const dy = target.y - plane.y;
  const dist = Math.hypot(dx, dy);
  const want = Math.atan2(dy, dx);
  let diff = want - plane.heading;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const turn = Math.abs(diff) < 0.08 ? 0 : Math.max(-1, Math.min(1, diff * 1.6));
  const overWater = isWaterAt(state.terrain, plane.x, plane.y, state.tide.phase);
  const burningNear = state.nodes.some((n) => n.state === 'BURNING' && n.kind === 'mangrove'
    && Math.hypot(n.x - plane.x, n.y - plane.y) < 140);
  // Slow down and descend early when closing on a burning node, or the plane overshoots it.
  const nearFire = state.nodes.some((n) => n.state === 'BURNING' && n.kind === 'mangrove'
    && Math.hypot(n.x - plane.x, n.y - plane.y) < 500);
  const throttle = nearFire && plane.throttle > 0.38 ? -1 : plane.throttle < 0.55 ? 1 : plane.throttle > 0.68 ? -1 : 0;
  let desiredAlt = 90;
  if ((lowFuel || state.mission.kind === 'RETURN') && dist < 500) desiredAlt = 8;
  else if (nearFire) desiredAlt = 16;
  else if (needWater && overWater) desiredAlt = 10;
  else if (needWater) desiredAlt = 30;
  const climb = plane.alt < desiredAlt - 6 ? 1 : plane.alt > desiredAlt + 6 ? -1 : 0;
  const scoop = overWater && plane.alt < 25 && plane.speed < 200 && plane.tank < plane.tankCapacity - 5;
  const release = burningNear && plane.tank >= 25 && plane.alt < 60;
  return {
    throttleDelta() { return throttle; },
    turn() { return turn; },
    climb() { return climb; },
    scoopHeld() { return scoop; },
    release,
  };
}

function runSteps(world, seconds, forceReleaseAtEnd = false) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const input = autopilot(world.state);
    const actions = input.release ? ACTION_RELEASE : 0;
    world.step(STEP, input, actions);
    if (world.state.screen === 'over' || world.state.screen === 'win') break;
  }
  if (forceReleaseAtEnd) {
    for (let i = 0; i < 12; i += 1) {
      const input = autopilot(world.state);
      world.step(STEP, input, ACTION_RELEASE);
    }
  }
}

/** Snap the camera to the plane after a staged teleport (the lerp cannot converge in one step). */
function snapCamera(state) {
  const plane = state.plane;
  state.camera.x = plane.x + Math.cos(plane.heading) * 120;
  state.camera.y = plane.y + Math.sin(plane.heading) * 120;
  const halfW = 640 / state.camera.zoom;
  const halfH = 360 / state.camera.zoom;
  state.camera.x = Math.max(halfW, Math.min(state.terrain.width - halfW, state.camera.x));
  state.camera.y = Math.max(halfH, Math.min(state.terrain.height - halfH, state.camera.y));
}

/**
 * Set `world` to the named scene (cover, current, evacuation or landing) and return the
 * screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  state.screen = 'play';
  if (name === 'current') {
    state.tide.t = 5;
    runSteps(world, 45);
    const gate = state.terrain.gates[1];
    state.plane.x = gate.x - 260;
    state.plane.y = gate.y + 60;
    state.plane.heading = 0;
    state.plane.alt = 12;
    state.plane.speed = 180;
    state.plane.throttle = 0.5;
    state.plane.tank = 70;
    state.plane.fuel = 70;
    // Fly straight through the gate low over the water, scooping — no autopilot
    // retargeting, or the frame becomes a second fire shot.
    const straight = { throttleDelta: () => 0, turn: () => 0, climb: () => 0, scoopHeld: () => true };
    for (let i = 0; i < Math.floor(3 / STEP); i += 1) world.step(STEP, straight, 0);
    snapCamera(state);
    return { screen: 'play', best: 0 };
  }
  if (name === 'evacuation') {
    state.mission = { kind: MISSION_ESCORT, index: 1, progress: 0, needed: 3, label: 'ESCORT THE RESCUE SKIFF', dousedCount: 3 };
    const channel = state.terrain.channel;
    state.skiff.x = channel[6].x;
    state.skiff.y = channel[6].y;
    state.skiff.wp = 7;
    state.plane.x = channel[5].x;
    state.plane.y = channel[5].y - 120;
    state.plane.heading = 0.3;
    state.plane.alt = 70;
    state.plane.speed = 200;
    state.plane.throttle = 0.55;
    runSteps(world, 28);
    // Frame the escort: plane just behind the skiff so both read in one shot.
    state.plane.x = state.skiff.x - 150;
    state.plane.y = state.skiff.y + 70;
    state.plane.heading = Math.atan2(state.skiff.y - state.plane.y, state.skiff.x - state.plane.x);
    state.plane.alt = 40;
    state.plane.fuel = 70;
    state.camera.zoom = 1.0;
    snapCamera(state);
    return { screen: 'play', best: 0 };
  }
  if (name === 'landing') {
    const dock = state.terrain.dock;
    state.plane.x = dock.x + 520;
    state.plane.y = dock.y - 320;
    state.plane.heading = Math.atan2(dock.y - state.plane.y, dock.x - state.plane.x);
    state.plane.alt = 70;
    state.plane.speed = 150;
    state.plane.throttle = 0.3;
    state.plane.fuel = 60;
    state.plane.tank = 40;
    runSteps(world, 40);
    if (!state.landingResult) {
      state.plane.x = dock.x;
      state.plane.y = dock.y;
      state.plane.alt = 0;
      state.plane.vspeed = -1;
      state.plane.speed = 90;
      state.airborne = true;
      const idle = { throttleDelta: () => 0, turn: () => 0, climb: () => 0, scoopHeld: () => false };
      world.step(STEP, idle, 0);
    }
    state.camera.zoom = 1.05;
    snapCamera(state);
    return { screen: 'play', best: 0 };
  }
  // cover: a long played stretch, then a forced CROWN with the plane releasing over the core.
  runSteps(world, 100);
  const mangroves = state.nodes.filter((n) => n.kind === 'mangrove');
  let burning = state.nodes.filter((n) => n.state === 'BURNING').length;
  for (const node of mangroves) {
    if (burning >= 4) break;
    if (node.state === 'OK' || node.state === 'SMOLDER') {
      node.state = 'BURNING';
      burning += 1;
    }
  }
  state.crown.active = true;
  // Pick the burning core nearest a lagoon so water and villages share the frame.
  let core = null;
  let coreD = Infinity;
  for (const node of state.nodes) {
    if (node.state !== 'BURNING' || node.kind !== 'mangrove') continue;
    for (const lagoon of state.terrain.lagoons) {
      const d = Math.hypot(node.x - lagoon.x, node.y - lagoon.y);
      if (d < coreD) { coreD = d; core = node; }
    }
  }
  if (!core) core = state.nodes.find((n) => n.state === 'BURNING' && n.kind === 'mangrove');
  if (core) {
    state.plane.x = core.x - 90;
    state.plane.y = core.y + 30;
    state.plane.heading = Math.atan2(core.y - state.plane.y, core.x - state.plane.x);
    state.plane.alt = 18;
    state.plane.speed = 150;
    state.plane.throttle = 0.4;
    state.plane.tank = 85;
    state.plane.fuel = 62;
    state.plane.hull = 85;
  }
  state.camera.zoom = 1.15;
  runSteps(world, 0.15, true);
  // The staged frame is a mid-flight moment: restore healthy gauges after the long sim,
  // and re-ignite the core so the climax still burns in the frame (the forced releases
  // doused it a moment before the shot).
  state.plane.fuel = 62;
  state.plane.hull = Math.max(state.plane.hull, 80);
  state.plane.tank = Math.max(state.plane.tank, 35);
  if (core) {
    core.state = 'BURNING';
    state.crown.active = true;
  }
  snapCamera(state);
  return { screen: 'play', best: 0 };
}
