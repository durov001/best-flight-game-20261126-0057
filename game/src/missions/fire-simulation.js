// FIRELINE: fire spreads along a graph of nodes (16 homes, 6 mangrove, 1 dock).
// A node that is WET cannot ignite for 25 s. Homes that catch fire cannot be doused —
// they must be wetted before they ignite. Mangrove and the dock can be doused.
// When 4 or more nodes burn at once the CROWN event doubles the spread and reverses the wind.

import { FIRE } from '../config.js';

/** Advance the tide clock; returns the phase and seconds left in it. */
export function updateTideWindow(state, dt) {
  state.tide.t += dt;
  const inCycle = state.tide.t % state.tide.cycle;
  const phase = inCycle < state.tide.highSeconds ? 'HIGH' : 'LOW';
  const left = phase === 'HIGH' ? state.tide.highSeconds - inCycle : state.tide.cycle - inCycle;
  state.tide.phase = phase;
  state.tide.left = left;
  return { phase, left };
}

/** Ignite one new incident on a random OK mangrove node. */
export function igniteIncident(state) {
  const node = state.nodes.find((n) => n.kind === 'mangrove' && n.state === 'OK');
  if (!node) return null;
  const burning = state.nodes.filter((n) => n.state === 'BURNING').length;
  node.state = burning < FIRE.maxBurning ? 'BURNING' : 'SMOLDER';
  node.smolderT = 0;
  state.incidents.fired += 1;
  return node;
}

/** One spread tick: each burning node tries to ignite a downwind OK neighbour. */
export function spreadSlickFire(state) {
  const windRad = (state.wind.deg * Math.PI) / 180;
  const wx = Math.cos(windRad);
  const wy = Math.sin(windRad);
  const burning = state.nodes.filter((n) => n.state === 'BURNING');
  const attempts = state.crown.active ? 2 : 1;
  for (const node of burning) {
    for (let a = 0; a < attempts; a += 1) {
      const candidates = node.neighbors
        .map((id) => state.nodes[id])
        .filter((n) => n.state === 'OK')
        .map((n) => {
          const dx = n.x - node.x;
          const dy = n.y - node.y;
          const len = Math.hypot(dx, dy) || 1;
          return { node: n, downwind: (dx / len) * wx + (dy / len) * wy };
        })
        .sort((p, q) => q.downwind - p.downwind);
      if (candidates.length === 0) continue;
      const target = candidates[0].node;
      const count = state.nodes.filter((n) => n.state === 'BURNING').length;
      target.state = count < FIRE.maxBurning ? 'BURNING' : 'SMOLDER';
      target.smolderT = 0;
      break;
    }
  }
}

/** Tick WET, BURNING and SMOLDER timers; smolder resolves into burning or burnt-out. */
export function tickNodeStates(state, dt) {
  for (const node of state.nodes) {
    if (node.state === 'WET') {
      node.wetT -= dt;
      if (node.wetT <= 0) node.state = 'OK';
    } else if (node.state === 'BURNING') {
      // A burning node burns out: without this, undousable homes would burn forever,
      // permanently occupy every maxBurning slot, and no mangrove could ever ignite
      // again — FIRELINE would be unwinnable and the 6-homes loss unreachable.
      node.burnT = (node.burnT || 0) + dt;
      if (node.burnT >= FIRE.burnSeconds) {
        node.state = 'BURNT';
        node.burnT = 0;
        if (node.kind === 'home') state.homesBurnt += 1;
      }
    } else if (node.state === 'SMOLDER') {
      node.smolderT += dt;
      if (node.smolderT >= FIRE.smolderSeconds) {
        const count = state.nodes.filter((n) => n.state === 'BURNING').length;
        if (count < FIRE.maxBurning) {
          node.state = 'BURNING';
        } else {
          node.state = 'BURNT';
          if (node.kind === 'home') state.homesBurnt += 1;
        }
        node.smolderT = 0;
      }
    }
  }
  const burning = state.nodes.filter((n) => n.state === 'BURNING').length;
  if (burning >= 4 && !state.crown.active) {
    state.crown.active = true;
    state.wind.deg = (state.wind.deg + 180) % 360;
    state.events.crown = true;
  } else if (burning < 4) {
    state.crown.active = false;
  }
}

/** Douse burning mangrove and dock nodes inside the radius; homes cannot be doused once alight. */
export function douseInfernoCore(state, x, y, radius) {
  let doused = 0;
  for (const node of state.nodes) {
    if (node.state !== 'BURNING') continue;
    if (node.kind === 'home') continue;
    if (Math.hypot(node.x - x, node.y - y) > radius) continue;
    node.state = 'WET';
    node.wetT = FIRE.wetSeconds;
    doused += 1;
    state.doused += 1;
    state.combo += 1;
    state.score += 100;
  }
  return doused;
}

/** Wet OK nodes inside the radius (protective spray before ignition). */
export function wetNodes(state, x, y, radius) {
  let wetted = 0;
  for (const node of state.nodes) {
    if (node.state !== 'OK') continue;
    if (Math.hypot(node.x - x, node.y - y) > radius) continue;
    node.state = 'WET';
    node.wetT = FIRE.wetSeconds;
    wetted += 1;
    state.score += 25;
  }
  return wetted;
}
