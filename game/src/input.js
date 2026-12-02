// Sprout & Spade — raw input only: pointer position, click queue, key queue.
// Hit-testing lives in main.js (it owns the layout); this module just captures events.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_END_DAY = 4;
export const ACTION_MUTE = 8;
export const ACTION_RESTART = 16;

export function createInput(canvas) {
  const mouse = { x: -1, y: -1, inside: false };
  const clicks = [];
  const keys = [];
  const actions = new Set();

  function toLocal(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  canvas.addEventListener('pointermove', (event) => {
    const p = toLocal(event);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.inside = true;
  });
  canvas.addEventListener('pointerleave', () => { mouse.inside = false; });
  canvas.addEventListener('pointerdown', (event) => {
    const p = toLocal(event);
    mouse.x = p.x;
    mouse.y = p.y;
    clicks.push(p);
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    keys.push(event.key);
    if (event.key === ' ' || event.key === 'Enter') actions.add(ACTION_CONFIRM);
    if (event.key === 'p' || event.key === 'P' || event.key === 'Escape') actions.add(ACTION_PAUSE);
    if (event.key === 'e' || event.key === 'E') actions.add(ACTION_END_DAY);
    if (event.key === 'm' || event.key === 'M') actions.add(ACTION_MUTE);
    if (event.key === 'r' || event.key === 'R') actions.add(ACTION_RESTART);
  });

  /** Drain the click queue (each click consumed once). */
  function takeClicks() {
    return clicks.splice(0, clicks.length);
  }

  /** Drain the key queue (each key consumed once). */
  function takeKeys() {
    return keys.splice(0, keys.length);
  }

  /** Drain the action set (confirm/pause/end-day/mute/restart). */
  function takeActions() {
    const taken = new Set(actions);
    actions.clear();
    return taken;
  }

  return { mouse, takeClicks, takeKeys, takeActions };
}
