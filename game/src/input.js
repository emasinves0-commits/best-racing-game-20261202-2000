// input.js — keyboard, mouse and touch controls for TIDELOCK GP.
//
// Driving input is polled each frame from a key-state map so holding keys
// works smoothly. Menu clicks are reported through a small event queue that
// main.js drains. Touch buttons (shown on coarse pointers) feed the same
// state map as keys.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.clicks = [];
    this.mouse = { x: 0, y: 0, down: false };
    this.touch = { left: false, right: false, gas: false, brake: false, drift: false };
    this.pitQueued = false;
    this.pauseQueued = false;
    this.confirmQueued = false;

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      this.keys.add(e.key.toLowerCase());
      if (e.key.toLowerCase() === 'p') this.pitQueued = true;
      if (e.key === 'Escape') this.pauseQueued = true;
      if (e.key === 'Enter') this.confirmQueued = true;
      if (e.key.toLowerCase() === 'm') this.muteQueued = true;
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());

    const toCanvas = (e) => {
      const r = canvas.getBoundingClientRect();
      return {
        x: (e.clientX - r.left) * (canvas.width / r.width),
        y: (e.clientY - r.top) * (canvas.height / r.height),
      };
    };
    canvas.addEventListener('mousemove', (e) => { this.mouse = { ...this.mouse, ...toCanvas(e) }; });
    canvas.addEventListener('mousedown', (e) => {
      this.mouse.down = true;
      this.clicks.push(toCanvas(e));
    });
    window.addEventListener('mouseup', () => { this.mouse.down = false; });

    const bind = (id, prop) => {
      const el = document.getElementById(id);
      if (!el) return;
      const on = (e) => { e.preventDefault(); this.touch[prop] = true; };
      const off = (e) => { e.preventDefault(); this.touch[prop] = false; };
      el.addEventListener('pointerdown', on);
      el.addEventListener('pointerup', off);
      el.addEventListener('pointerleave', off);
      el.addEventListener('pointercancel', off);
    };
    bind('btn-left', 'left');
    bind('btn-right', 'right');
    bind('btn-gas', 'gas');
    bind('btn-brake', 'brake');
    bind('btn-drift', 'drift');
  }

  driving() {
    const k = this.keys;
    const left = k.has('arrowleft') || k.has('a') || this.touch.left;
    const right = k.has('arrowright') || k.has('d') || this.touch.right;
    const gas = k.has('arrowup') || k.has('w') || this.touch.gas;
    const brake = k.has('arrowdown') || k.has('s') || this.touch.brake;
    const drift = k.has(' ') || k.has('shift') || this.touch.drift;
    const pit = this.pitQueued;
    this.pitQueued = false;
    return {
      steer: (right ? 1 : 0) - (left ? 1 : 0),
      throttle: gas ? 1 : 0,
      brake: brake ? 1 : 0,
      handbrake: drift,
      pit,
    };
  }

  takeClick() {
    return this.clicks.length ? this.clicks.shift() : null;
  }

  takePause() {
    const v = this.pauseQueued;
    this.pauseQueued = false;
    return v;
  }

  takeConfirm() {
    const v = this.confirmQueued;
    this.confirmQueued = false;
    return v;
  }

  takeMute() {
    const v = this.muteQueued;
    this.muteQueued = false;
    return v;
  }
}

export function hitButton(buttons, click) {
  if (!click) return null;
  for (const b of buttons) {
    if (click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h) return b.id;
  }
  return null;
}

export function hoverButton(buttons, mouse) {
  for (const b of buttons) {
    if (mouse.x >= b.x && mouse.x <= b.x + b.w && mouse.y >= b.y && mouse.y <= b.y + b.h) return b.id;
  }
  return null;
}
