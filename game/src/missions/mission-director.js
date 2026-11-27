// Mission director: three genuinely different sorties, then the return home.
// FIRELINE — douse the slick fire on burning mangrove nodes.
// ESCORT — stay with the rescue skiff while it threads three buoy gates.
// DELIVERY — drop foam drums on three marked villages.
// RETURN — land at the home dock with at least 25% fuel. Then the delta is saved.

import { MISSIONS } from '../config.js';

export const MISSION_FIRELINE = 'FIRELINE';
export const MISSION_ESCORT = 'ESCORT';
export const MISSION_DELIVERY = 'DELIVERY';
export const MISSION_RETURN = 'RETURN';

/** Start the first mission. */
export function createMission(state) {
  state.mission = {
    kind: MISSION_FIRELINE,
    index: 0,
    progress: 0,
    needed: MISSIONS.fireDousesNeeded,
    label: 'DOUSE THE SLICK FIRE',
    target: null,
  };
  state.skiff = { x: state.terrain.channel[2].x, y: state.terrain.channel[2].y, wp: 3, gates: 0, waiting: false };
  state.delivery = { villages: state.terrain.villages.slice(2, 5).map((v) => v.name), done: [] };
}

/** Move to the next mission and award the sortie bonus. */
export function advanceMission(state) {
  const order = [MISSION_FIRELINE, MISSION_ESCORT, MISSION_DELIVERY, MISSION_RETURN];
  const next = order[state.mission.index + 1];
  state.score += 300;
  state.mission.index += 1;
  state.mission.progress = 0;
  if (next === MISSION_ESCORT) {
    state.mission = { ...state.mission, kind: MISSION_ESCORT, needed: MISSIONS.escortGates, label: 'ESCORT THE RESCUE SKIFF' };
  } else if (next === MISSION_DELIVERY) {
    state.mission = { ...state.mission, kind: MISSION_DELIVERY, needed: MISSIONS.deliveryVillages, label: 'DROP FOAM DRUMS ON 3 VILLAGES' };
  } else if (next === MISSION_RETURN) {
    state.mission = { ...state.mission, kind: MISSION_RETURN, needed: 1, label: 'LAND AT THE DOCK — FUEL 25%+' };
  }
}

/** FIRELINE completes after three mangrove fires are doused. */
export function evaluateFireMission(state) {
  if (state.mission.kind !== MISSION_FIRELINE) return;
  state.mission.progress = Math.min(MISSIONS.fireDousesNeeded, state.mission.dousedCount || 0);
  if (state.mission.progress >= MISSIONS.fireDousesNeeded) advanceMission(state);
}

/** ESCORT: the skiff advances only while the plane stays close; gates count as it passes them. */
export function evaluateEscortMission(state, dt) {
  if (state.mission.kind !== MISSION_ESCORT) return;
  const skiff = state.skiff;
  const plane = state.plane;
  const dist = Math.hypot(plane.x - skiff.x, plane.y - skiff.y);
  skiff.waiting = dist > 260;
  if (skiff.waiting) return;
  const channel = state.terrain.channel;
  const target = channel[Math.min(channel.length - 1, skiff.wp)];
  const dx = target.x - skiff.x;
  const dy = target.y - skiff.y;
  const len = Math.hypot(dx, dy);
  if (len < 60) {
    skiff.wp += 1;
  } else {
    skiff.x += (dx / len) * 60 * dt;
    skiff.y += (dy / len) * 60 * dt;
  }
  for (const gate of state.terrain.gates) {
    if (!gate.passed && Math.hypot(skiff.x - gate.x, skiff.y - gate.y) < 90) {
      gate.passed = true;
      skiff.gates += 1;
      state.score += 100;
    }
  }
  state.mission.progress = skiff.gates;
  if (skiff.gates >= MISSIONS.escortGates && skiff.wp >= channel.length - 2) advanceMission(state);
}

/** DELIVERY: a foam drum lands when the plane releases over a marked village. */
export function evaluateDeliveryMission(state) {
  if (state.mission.kind !== MISSION_DELIVERY) return;
  state.mission.progress = state.delivery.done.length;
  if (state.delivery.done.length >= MISSIONS.deliveryVillages) advanceMission(state);
}

/** Where the target ring should point: the current objective in world coordinates. */
export function missionTarget(state) {
  const m = state.mission;
  if (m.kind === MISSION_FIRELINE) {
    // The nearest burning mangrove is the natural target; it is also the ring the cover shows.
    let best = null;
    let bestD = Infinity;
    for (const n of state.nodes) {
      if (n.state !== 'BURNING' || n.kind !== 'mangrove') continue;
      const d = Math.hypot(n.x - state.plane.x, n.y - state.plane.y);
      if (d < bestD) { bestD = d; best = n; }
    }
    if (best) return { x: best.x, y: best.y, label: best.name };
    let smolder = null;
    let smolderD = Infinity;
    for (const n of state.nodes) {
      if (n.state !== 'SMOLDER') continue;
      const d = Math.hypot(n.x - state.plane.x, n.y - state.plane.y);
      if (d < smolderD) { smolderD = d; smolder = n; }
    }
    if (smolder) return { x: smolder.x, y: smolder.y, label: smolder.name };
    return { x: state.terrain.dock.x, y: state.terrain.dock.y, label: 'Dermaga' };
  }
  if (m.kind === MISSION_ESCORT) {
    return { x: state.skiff.x, y: state.skiff.y, label: 'Rescue skiff' };
  }
  if (m.kind === MISSION_DELIVERY) {
    const next = state.delivery.villages.find((name) => !state.delivery.done.includes(name));
    const v = state.terrain.villages.find((vv) => vv.name === next);
    if (v) return { x: v.x, y: v.y, label: v.name };
  }
  return { x: state.terrain.dock.x, y: state.terrain.dock.y, label: 'Dermaga' };
}
