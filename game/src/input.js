// Keyboard and pointer input. Held keys give throttle, turn and climb; one-shot presses
// (start, pause, release, loadout) are queued as bit flags and taken once by the loop, so a
// press between two frames is never lost and never counted twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RELEASE = 4;
export const ACTION_LOADOUT_A = 8;
export const ACTION_LOADOUT_B = 16;

const THROTTLE_UP = new Set(['KeyW', 'ArrowUp']);
const THROTTLE_DOWN = new Set(['KeyS', 'ArrowDown']);
const TURN_LEFT = new Set(['KeyA', 'ArrowLeft']);
const TURN_RIGHT = new Set(['KeyD', 'ArrowRight']);
const CLIMB = new Set(['KeyR']);
const DESCEND = new Set(['KeyF']);
const SCOOP = new Set(['Space']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const RELEASE = new Set(['KeyX']);
const LOADOUT_A = new Set(['Digit1']);
const LOADOUT_B = new Set(['Digit2']);

export function createInput(target) {
  const held = new Set();
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (THROTTLE_UP.has(event.code) || THROTTLE_DOWN.has(event.code)
      || TURN_LEFT.has(event.code) || TURN_RIGHT.has(event.code)
      || CLIMB.has(event.code) || DESCEND.has(event.code) || SCOOP.has(event.code)) {
      held.add(event.code);
    } else if (CONFIRM.has(event.code)) actions |= ACTION_CONFIRM;
    else if (PAUSE.has(event.code)) actions |= ACTION_PAUSE;
    else if (RELEASE.has(event.code)) actions |= ACTION_RELEASE;
    else if (LOADOUT_A.has(event.code)) actions |= ACTION_LOADOUT_A;
    else if (LOADOUT_B.has(event.code)) actions |= ACTION_LOADOUT_B;
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  window.addEventListener('blur', () => {
    held.clear();
  });
  target.addEventListener('pointerdown', () => {
    actions |= ACTION_RELEASE;
  });

  function has(set) {
    for (const code of set) if (held.has(code)) return true;
    return false;
  }

  return {
    /** -1 to throttle down, 1 to throttle up. */
    throttleDelta() {
      return (has(THROTTLE_UP) ? 1 : 0) - (has(THROTTLE_DOWN) ? 1 : 0);
    },
    /** -1 to turn left, 1 to turn right. */
    turn() {
      return (has(TURN_RIGHT) ? 1 : 0) - (has(TURN_LEFT) ? 1 : 0);
    },
    /** -1 to descend, 1 to climb. */
    climb() {
      return (has(CLIMB) ? 1 : 0) - (has(DESCEND) ? 1 : 0);
    },
    /** True while the scoop key is held. */
    scoopHeld() {
      return has(SCOOP);
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}

/** Read the same controls from a scripted driver (used by the deterministic screenshot scenes). */
export function createScriptedInput(script) {
  let index = 0;
  return {
    throttleDelta() { return script[index]?.throttle ?? 0; },
    turn() { return script[index]?.turn ?? 0; },
    climb() { return script[index]?.climb ?? 0; },
    scoopHeld() { return !!script[index]?.scoop; },
    takeActions() { return script[index]?.action ?? 0; },
    advance() { index += 1; },
  };
}
