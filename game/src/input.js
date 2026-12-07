// Sunset Strikers — keyboard and mouse input.
//
// One object owns every key and click the game cares about. The world
// reads it once per frame; screenshot presets can override the move
// direction so a staged scene plays itself.

// Keys that move the controlled player. WASD and the arrows both work.
const MOVE_KEYS = {
  KeyW: [0, -1],
  ArrowUp: [0, -1],
  KeyS: [0, 1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    // A unit move vector, recomputed each frame from the held keys.
    moveX: 0,
    moveY: 0,
    sprint: false,
    // Edge-triggered actions: the world consumes them, then clears them.
    passPressed: false,
    shootPressed: false,
    tacklePressed: false,
    startPressed: false,
    restartPressed: false,
    pausePressed: false,
    // The last mouse click on the pitch, in canvas pixels, or null.
    clickX: null,
    clickY: null,
    clickConsumed: true,
    // Screenshot presets may drive the controlled player directly.
    overrideMove: null,

    attach() {
      window.addEventListener('keydown', (event) => {
        if (event.repeat) return;
        // Keep the page from scrolling on arrows and space.
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
          event.preventDefault();
        }
        this.keys.add(event.code);
        if (event.code === 'Space') this.passPressed = true;
        if (event.code === 'KeyX' || event.code === 'Enter') this.shootPressed = true;
        if (event.code === 'KeyC') this.tacklePressed = true;
        if (event.code === 'Enter' || event.code === 'Space') this.startPressed = true;
        if (event.code === 'KeyR') this.restartPressed = true;
        if (event.code === 'KeyP' || event.code === 'Escape') this.pausePressed = true;
      });
      window.addEventListener('keyup', (event) => {
        this.keys.delete(event.code);
      });
      window.addEventListener('blur', () => {
        this.keys.clear();
      });
      canvas.addEventListener('pointerdown', (event) => {
        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        this.clickX = (event.clientX - rect.left) * scaleX;
        this.clickY = (event.clientY - rect.top) * scaleY;
        this.clickConsumed = false;
        this.startPressed = true;
      });
    },

    // Recompute the move vector from the keys held right now.
    update() {
      if (this.overrideMove) {
        this.moveX = this.overrideMove.x;
        this.moveY = this.overrideMove.y;
        this.sprint = false;
        return;
      }
      let x = 0;
      let y = 0;
      for (const code of this.keys) {
        const dir = MOVE_KEYS[code];
        if (dir) {
          x += dir[0];
          y += dir[1];
        }
      }
      const len = Math.hypot(x, y);
      if (len > 0) {
        this.moveX = x / len;
        this.moveY = y / len;
      } else {
        this.moveX = 0;
        this.moveY = 0;
      }
      this.sprint = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    },

    // Clear the one-shot actions after the world has read them.
    consumeActions() {
      this.passPressed = false;
      this.shootPressed = false;
      this.tacklePressed = false;
      this.startPressed = false;
      this.restartPressed = false;
      this.pausePressed = false;
      this.clickConsumed = true;
    },
  };
  return input;
}
