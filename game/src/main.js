// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between five screens: title, play, paused, game over and win.
//
// ?seed=N fixes the delta. ?shot=cover|current|evacuation|landing (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets window.__shotReady.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_OVER, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RELEASE, ACTION_LOADOUT_A, ACTION_LOADOUT_B, createInput } from './input.js';
import { createRenderer, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER, SCREEN_WIN } from './render.js';
import { stageShot } from './shots.js';
import { applyRefit } from './systems/refit-deck.js';
import { startEngineTone, playSplash, playWarning } from './audio/procedural-audio.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

window.addEventListener('error', (event) => {
  document.title = `ERR: ${event.message}`;
  window.__marshwingError = String(event.message);
});

/** One fixed simulation step through the world. */
export function updateFrame(world, input, actions, dt) {
  return world.step(dt, input, actions);
}

/** One paint of the current state. */
export function renderFrame(renderer, state, screen, best) {
  renderer.draw(state, screen, best);
}

/** Stage a deterministic screenshot scene. */
export function selectDeterministicShot(name, world) {
  return stageShot(name, world);
}

/** Boot the game: wire world, renderer and input, then run the loop or a shot scene. */
export function bootMarshwing() {
  const canvas = document.getElementById('game');
  const status = document.getElementById('status');
  const world = createWorld(createRandom(seed));
  world.state.seed = seed;
  const renderer = createRenderer(canvas);

  function readBest() {
    try {
      return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
    } catch {
      return 0;
    }
  }

  function saveBest(value) {
    try {
      window.localStorage.setItem(BEST_KEY, String(value));
    } catch {
      // Storage can be off (private windows): the best score then lasts this visit only.
    }
  }

  function runShot(name) {
    const scene = stageShot(name, world);
    let painted = 0;
    function paint() {
      renderer.draw(world.state, scene.screen, scene.best);
      painted += 1;
      if (painted < 2) requestAnimationFrame(paint);
      else {
        window.__shotReady = true;
        const s = world.state;
        document.title = JSON.stringify({ px: Math.round(s.plane.x), py: Math.round(s.plane.y), cx: Math.round(s.camera.x), cy: Math.round(s.camera.y), z: s.camera.zoom, screen: s.screen, lr: !!s.landingResult, dock: [Math.round(s.terrain.dock.x), Math.round(s.terrain.dock.y)] });
      }
    }
    requestAnimationFrame(paint);
  }

  function runGame() {
    const input = createInput(canvas);
    let screen = SCREEN_TITLE;
    let best = readBest();
    let accumulator = 0;
    let last = performance.now();
    let crownWasActive = false;
    let prevTank = 0;

    function announce(message) {
      status.textContent = message;
    }

    function startGame() {
      world.reset();
      accumulator = 0;
      screen = SCREEN_PLAY;
      announce('Playing. Save the delta.');
    }

    function endGame(outcome) {
      screen = outcome === 'win' ? SCREEN_WIN : SCREEN_OVER;
      if (world.state.score > best) {
        best = world.state.score;
        saveBest(best);
      }
      announce(outcome === 'win' ? `Delta saved. Score ${world.state.score}.` : `Game over. Score ${world.state.score}.`);
    }

    function handleActions() {
      const actions = input.takeActions();
      if (actions & ACTION_LOADOUT_A && screen === SCREEN_TITLE) applyRefit(world.state, 'big-tank');
      if (actions & ACTION_LOADOUT_B && screen === SCREEN_TITLE) applyRefit(world.state, 'swift');
      if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN)) startGame();
      else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return actions;
    }

    function step(actions) {
      const events = world.step(STEP, input, actions & ACTION_RELEASE ? ACTION_RELEASE : 0);
      if (world.state.crown.active && !crownWasActive) playWarning();
      crownWasActive = world.state.crown.active;
      if (world.state.plane.tank < prevTank) playSplash();
      prevTank = world.state.plane.tank;
      if (events & EVENT_WIN) endGame('win');
      else if (events & EVENT_OVER) endGame('over');
    }

    function frame(now) {
      requestAnimationFrame(frame);
      accumulator += Math.min((now - last) / 1000, MAX_FRAME);
      last = now;
      const actions = handleActions();
      if (screen === SCREEN_PLAY) {
        startEngineTone(world.state.plane.throttle);
        while (accumulator >= STEP && screen === SCREEN_PLAY) {
          step(actions);
          accumulator -= STEP;
        }
      } else {
        accumulator = 0;
      }
      renderer.draw(world.state, screen, best);
    }

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      }
    });

    announce('Marshwing. Choose a loadout, press Enter to fly.');
    requestAnimationFrame(frame);
  }

  if (shot) runShot(shot);
  else runGame();
}

bootMarshwing();
