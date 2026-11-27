// The world: one state object, a fixed-step simulation, and the rules that bind flight,
// fire, tide, missions and landing together. No rendering here; no Math.random anywhere —
// every random draw comes from the seeded RNG, so a seed replays the same game.

import { STEP, FIRE, LANDING, MISSIONS } from './config.js';
import { buildDeltaTerrain, isWaterAt } from './world/delta-map.js';
import { updateFlightPhysics, applyHullDamage } from './flight/physics.js';
import { updateTideWindow, igniteIncident, spreadSlickFire, tickNodeStates, douseInfernoCore, wetNodes } from './missions/fire-simulation.js';
import { createMission, evaluateFireMission, evaluateEscortMission, evaluateDeliveryMission } from './missions/mission-director.js';
import { evaluateLanding, applyLandingResult, triggerCrash } from './systems/landing.js';
import { updateChaseCamera } from './render/chase-camera.js';
import { ACTION_RELEASE } from './input.js';

export const EVENT_OVER = 1;
export const EVENT_WIN = 2;
export const EVENT_DOUSE = 4;
export const EVENT_BOUNCE = 8;

/** Build a fresh world from the seeded RNG. */
export function createWorld(random) {
  const state = {
    rng: random,
    seed: 0,
    time: 0,
    best: 0,
    terrain: null,
    nodes: [],
    tide: { t: 0, cycle: 80, highSeconds: 40, phase: 'HIGH', left: 40 },
    wind: { deg: 315, speed: 22, shiftT: 25 },
    crown: { active: false },
    plane: null,
    mission: null,
    skiff: null,
    delivery: null,
    score: 0,
    combo: 0,
    doused: 0,
    homesBurnt: 0,
    incidents: { fired: 0, nextT: FIRE.firstIncidentSeconds },
    spreadT: 0,
    camera: { x: 1600, y: 1100, zoom: 0.95, shakeT: 0 },
    particles: [],
    landingResult: null,
    screen: 'title',
    outcome: null,
    events: {},
    airborne: false,
    mangroveHitT: -10,
  };

  function reset() {
    const terrain = buildDeltaTerrain(state.rng);
    state.terrain = terrain;
    state.nodes = terrain.nodes;
    state.time = 0;
    state.tide = { t: 0, cycle: 80, highSeconds: 40, phase: 'HIGH', left: 40 };
    state.wind = { deg: 315, speed: 22, shiftT: 25 };
    state.crown = { active: false };
    state.plane = {
      x: terrain.dock.x + 60, y: terrain.dock.y + 40, heading: 0, speed: 0,
      throttle: 0, alt: 0, vspeed: 0, fuel: 100, hull: 100,
      tank: 0, tankCapacity: 140, loadout: 'big-tank', lastDamage: null,
    };
    state.score = 0;
    state.combo = 0;
    state.doused = 0;
    state.homesBurnt = 0;
    state.incidents = { fired: 0, nextT: FIRE.firstIncidentSeconds };
    state.spreadT = 0;
    state.camera = { x: state.plane.x, y: state.plane.y, zoom: 0.95, shakeT: 0 };
    state.particles = [];
    state.landingResult = null;
    state.screen = 'title';
    state.outcome = null;
    state.events = {};
    state.airborne = false;
    state.docked = true;
    state.mangroveHitT = -10;
    createMission(state);
  }

  function spawnParticles(kind, x, y, count) {
    for (let i = 0; i < count; i += 1) {
      if (state.particles.length > 320) return;
      const a = state.rng() * Math.PI * 2;
      const sp = 20 + state.rng() * 60;
      state.particles.push({
        kind, x, y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 20,
        life: 0, maxLife: 0.6 + state.rng() * 0.8,
        size: 3 + state.rng() * 7,
      });
    }
  }

  function step(dt, input, actions) {
    if (state.screen === 'over' || state.screen === 'win') return 0;
    state.time += dt;
    updateTideWindow(state, dt);
    state.wind.shiftT -= dt;
    if (state.wind.shiftT <= 0) {
      state.wind.deg = (state.wind.deg + (state.rng() - 0.5) * 50 + 360) % 360;
      state.wind.shiftT = 25;
    }
    if (state.time >= state.incidents.nextT && state.incidents.fired < FIRE.incidents) {
      igniteIncident(state);
      state.incidents.nextT = state.time + FIRE.incidentGapSeconds;
    }
    state.spreadT += dt;
    const interval = state.crown.active ? FIRE.spreadSeconds / 2 : FIRE.spreadSeconds;
    if (state.spreadT >= interval) {
      spreadSlickFire(state);
      state.spreadT = 0;
    }
    tickNodeStates(state, dt);
    const plane = state.plane;
    const { engineOut } = updateFlightPhysics(state, input, dt);
    if (plane.alt > 30) state.airborne = true;
    // Leaving the ground clears the docked flag: a real takeoff is needed before the
    // next dock landing can count, so taxiing in circles cannot farm touchdowns.
    if (plane.alt > 10) state.docked = false;
    // Scoop: low and slow over water (lagoons are too shallow at LOW tide).
    if (input.scoopHeld() && plane.alt < 25 && plane.speed < 200
      && isWaterAt(state.terrain, plane.x, plane.y, state.tide.phase) && plane.tank < plane.tankCapacity) {
      plane.tank = Math.min(plane.tankCapacity, plane.tank + (plane.tankCapacity / 3) * dt);
      spawnParticles('spray', plane.x, plane.y + 20, 2);
    }
    // Release: spray low, drop high; douse mangrove and dock, wet everything else.
    if ((actions & ACTION_RELEASE) && plane.tank >= 25) {
      plane.tank -= 25;
      const radius = plane.alt < 25 ? 110 : 60;
      const doused = douseInfernoCore(state, plane.x, plane.y, radius);
      wetNodes(state, plane.x, plane.y, radius);
      spawnParticles('foam', plane.x, plane.y, 14);
      if (doused > 0) {
        state.mission.dousedCount = (state.mission.dousedCount || 0) + doused;
        state.events.douse = true;
      }
      if (state.mission.kind === 'DELIVERY') {
        for (const name of state.delivery.villages) {
          if (state.delivery.done.includes(name)) continue;
          const v = state.terrain.villages.find((vv) => vv.name === name);
          if (v && Math.hypot(plane.x - v.x, plane.y - v.y) < 110) {
            state.delivery.done.push(name);
            state.score += 150;
            state.combo += 1;
          }
        }
      }
    }
    // Mangrove strike: very low over land that is not water. Only while actually
    // flying (alt > 0): a seaplane sitting or taxiing on the ground is not clipping
    // any canopy, and the beaching rule below already stops it on land.
    if (plane.alt < 6 && plane.alt > 0 && plane.speed > 60 && !isWaterAt(state.terrain, plane.x, plane.y, state.tide.phase)) {
      if (state.time - state.mangroveHitT > 1) {
        state.mangroveHitT = state.time;
        const lost = applyHullDamage(plane, 10, 'mangrove');
        state.combo = 0;
        state.camera.shakeT = 0.2;
        if (lost) triggerCrash(state, 'mangrove');
      }
    }
    // Touchdown: dock, water, or land. The dock landing does NOT need airborne: a
    // plane that set down on the water and taxied into the dock still counts — the old
    // airborne-only check made that taxi-in silently do nothing. The docked flag stops
    // the same touchdown from scoring every step while the plane sits at the dock.
    if (plane.alt <= 0) {
      const dock = state.terrain.dock;
      const nearDock = Math.hypot(plane.x - dock.x, plane.y - dock.y) < LANDING.dockRadius;
      if (nearDock && !state.docked) {
        const result = evaluateLanding(state);
        if (result) {
          const applied = applyLandingResult(state, result);
          if (applied === 'CRASH') {
            triggerCrash(state, 'crash');
          } else if (applied === 'TOUCHDOWN') {
            state.airborne = false;
            state.docked = true;
            if (state.mission.kind === 'RETURN' && plane.fuel >= MISSIONS.returnFuelMinimum) {
              state.screen = 'win';
              state.outcome = 'DELTA SAVED';
              state.events.win = true;
              state.score += 500;
            }
          } else if (applied === 'BOUNCE') {
            state.events.bounce = true;
          }
        }
      } else if (state.airborne && isWaterAt(state.terrain, plane.x, plane.y, state.tide.phase)) {
        plane.alt = 0;
        plane.vspeed = 0;
        plane.speed *= 0.985;
        state.airborne = false;
      } else if (state.airborne && plane.speed > 120) {
        triggerCrash(state, 'crash');
      } else if (state.airborne) {
        const lost = applyHullDamage(plane, 10, 'rough');
        plane.alt = 20;
        plane.vspeed = 6;
        state.combo = 0;
        state.camera.shakeT = 0.2;
        if (lost) triggerCrash(state, 'crash');
      }
    }
    if (engineOut && plane.alt <= 0 && state.airborne) {
      triggerCrash(state, 'fuel');
    }
    if (engineOut && plane.alt <= 0 && !state.airborne) {
      state.screen = 'over';
      state.outcome = 'STRANDED — OUT OF FUEL';
      state.events.over = true;
    }
    // Beached: a seaplane cannot taxi on land — on the ground off the water it grinds
    // to a halt instead of ploughing through the bank. (Taking off again is just
    // climbing: the climb input still works from a standstill on the water.)
    if (plane.alt <= 0 && !isWaterAt(state.terrain, plane.x, plane.y, state.tide.phase)) {
      plane.speed = Math.max(0, plane.speed - 300 * dt);
    }
    evaluateFireMission(state);
    evaluateEscortMission(state, dt);
    evaluateDeliveryMission(state);
    if (state.homesBurnt >= FIRE.homesToLose && state.screen === 'play') {
      state.screen = 'over';
      state.outcome = 'DELTA LOST — 6 HOMES BURNT';
      state.events.over = true;
    }
    if (state.landingResult) state.landingResult.t += dt;
    // Ambient fire and smoke particles from burning nodes.
    for (const node of state.nodes) {
      if (node.state === 'BURNING' && state.rng() < 0.5) {
        spawnParticles('fire', node.x + (state.rng() - 0.5) * 50, node.y + (state.rng() - 0.5) * 30, 1);
        spawnParticles('smoke', node.x, node.y - 20, 1);
      }
    }
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life >= p.maxLife) state.particles.splice(i, 1);
    }
    updateChaseCamera(state, dt);
    let events = 0;
    if (state.events.over) events |= EVENT_OVER;
    if (state.events.win) events |= EVENT_WIN;
    if (state.events.douse) events |= EVENT_DOUSE;
    if (state.events.bounce) events |= EVENT_BOUNCE;
    state.events = {};
    return events;
  }

  reset();
  return { state, reset, step };
}
