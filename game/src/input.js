// input.js — keyboard and mouse. Two players share one keyboard; the
// mouse drives the title and end-screen buttons. Every frame the game
// reads a fresh input object, so a held key never re-fires an attack.

const P1_KEYS = {
  left: ['KeyA'],
  right: ['KeyD'],
  jump: ['KeyW'],
  block: ['KeyS'],
  jab: ['KeyF'],
  heavy: ['KeyG'],
  sweep: ['KeyH'],
  special: ['KeyT'],
};

const P2_KEYS = {
  left: ['ArrowLeft'],
  right: ['ArrowRight'],
  jump: ['ArrowUp'],
  block: ['ArrowDown'],
  jab: ['Comma'],
  heavy: ['Period'],
  sweep: ['Slash'],
  special: ['KeyL'],
};

function emptyInput() {
  return {
    left: false,
    right: false,
    jump: false,
    block: false,
    jab: false,
    heavy: false,
    sweep: false,
    special: false,
    tapDir: 0,
  };
}

export class Keyboard {
  constructor() {
    this.down = new Set();
    this.pressed = new Set(); // keys pressed since the last frame read
    this.tapDirP1 = 0;
    this.tapDirP2 = 0;
    this.onKeyDown = (event) => {
      if (event.repeat) return;
      this.down.add(event.code);
      this.pressed.add(event.code);
      if (event.code === 'KeyA') this.tapDirP1 = -1;
      if (event.code === 'KeyD') this.tapDirP1 = 1;
      if (event.code === 'ArrowLeft') this.tapDirP2 = -1;
      if (event.code === 'ArrowRight') this.tapDirP2 = 1;
      if (event.code.startsWith('Arrow')) event.preventDefault();
    };
    this.onKeyUp = (event) => {
      this.down.delete(event.code);
    };
  }

  attach() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
  }

  // Was any of these codes pressed since the last endFrame?
  hit(codes) {
    for (const code of codes) {
      if (this.pressed.has(code)) return true;
    }
    return false;
  }

  read(keys, tapDir) {
    const input = emptyInput();
    for (const [action, codes] of Object.entries(keys)) {
      for (const code of codes) {
        if (action === 'jump' || action === 'jab' || action === 'heavy' || action === 'sweep' || action === 'special') {
          if (this.pressed.has(code)) input[action] = true;
        } else if (this.down.has(code)) {
          input[action] = true;
        }
      }
    }
    input.tapDir = tapDir;
    return input;
  }

  readP1() {
    const input = this.read(P1_KEYS, this.tapDirP1);
    this.tapDirP1 = 0;
    return input;
  }

  readP2() {
    const input = this.read(P2_KEYS, this.tapDirP2);
    this.tapDirP2 = 0;
    return input;
  }

  endFrame() {
    this.pressed.clear();
  }
}

// Clickable on-canvas buttons (title screen, match end).
export class Buttons {
  constructor() {
    this.list = [];
    this.clicked = null;
    this.onMouseDown = (event) => {
      const rect = event.target.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / rect.width) * 1280;
      const y = ((event.clientY - rect.top) / rect.height) * 480;
      for (const b of this.list) {
        if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
          this.clicked = b.id;
          return;
        }
      }
    };
  }

  attach(canvas) {
    canvas.addEventListener('mousedown', this.onMouseDown);
  }

  set(buttons) {
    this.list = buttons;
  }

  pressedId() {
    const id = this.clicked;
    this.clicked = null;
    return id;
  }
}
