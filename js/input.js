// キーボード・マウス入力とポインターロックの管理
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.justPressedKeys = new Set();
    this.dx = 0;
    this.dy = 0;
    this.left = false;
    this.right = false;
    this.leftPressed = false;
    this.wheel = 0;
    this.locked = false;
    this.enabled = false;
    this.onPause = null;
    this.onLockChange = null;
    this.onWeaponSelect = null;
    this.onReload = null;
    this.onFirstClick = null;

    this._onKeyDown = (e) => {
      if (e.repeat) {
        if (['Space', 'Tab'].includes(e.code)) e.preventDefault();
        return;
      }
      if (['Space', 'Tab', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
      this.keys.add(e.code);
      this.justPressedKeys.add(e.code);
      if (e.code === 'Escape' && this.onPause) this.onPause();
      if (e.code === 'KeyR' && this.onReload) this.onReload();
      const digit = /^Digit([1-9])$/.exec(e.code);
      if (digit && this.onWeaponSelect) this.onWeaponSelect(Number(digit[1]) - 1);
    };
    this._onKeyUp = (e) => {
      this.keys.delete(e.code);
    };
    this._onMouseMove = (e) => {
      if (!this.locked) return;
      this.dx += e.movementX || 0;
      this.dy += e.movementY || 0;
    };
    this._onMouseDown = (e) => {
      if (e.button === 0) {
        if (!this.locked) {
          if (this.onFirstClick) this.onFirstClick();
          return;
        }
        this.left = true;
        this.leftPressed = true;
      } else if (e.button === 2) {
        this.right = true;
      }
    };
    this._onMouseUp = (e) => {
      if (e.button === 0) this.left = false;
      if (e.button === 2) this.right = false;
    };
    this._onWheel = (e) => {
      if (!this.locked) return;
      e.preventDefault();
      this.wheel += Math.sign(e.deltaY);
    };
    this._onContextMenu = (e) => e.preventDefault();
    this._onLockChange = () => {
      this.locked = document.pointerLockElement === this.canvas;
      if (!this.locked) {
        this.left = false;
        this.right = false;
      }
      if (this.onLockChange) this.onLockChange(this.locked);
    };
    this._onBlur = () => {
      this.keys.clear();
      this.left = false;
      this.right = false;
    };

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('mousemove', this._onMouseMove);
    window.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);
    window.addEventListener('wheel', this._onWheel, { passive: false });
    window.addEventListener('blur', this._onBlur);
    canvas.addEventListener('contextmenu', this._onContextMenu);
    document.addEventListener('pointerlockchange', this._onLockChange);
  }

  isDown(code) {
    return this.keys.has(code);
  }

  justPressed(code) {
    return this.justPressedKeys.has(code);
  }

  consumeMouse() {
    const result = { dx: this.dx, dy: this.dy };
    this.dx = 0;
    this.dy = 0;
    return result;
  }

  requestLock() {
    if (this.locked) return;
    try {
      const p = this.canvas.requestPointerLock();
      if (p && p.catch) p.catch(() => {});
    } catch (err) { /* ブラウザによっては失敗するがゲームは続行 */ }
  }

  exitLock() {
    if (document.pointerLockElement) {
      try { document.exitPointerLock(); } catch (err) { /* ignore */ }
    }
    this.locked = false;
  }

  endFrame() {
    this.justPressedKeys.clear();
    this.leftPressed = false;
    this.wheel = 0;
  }

  dispose() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('mousemove', this._onMouseMove);
    window.removeEventListener('mousedown', this._onMouseDown);
    window.removeEventListener('mouseup', this._onMouseUp);
    window.removeEventListener('wheel', this._onWheel);
    window.removeEventListener('blur', this._onBlur);
    this.canvas.removeEventListener('contextmenu', this._onContextMenu);
    document.removeEventListener('pointerlockchange', this._onLockChange);
  }
}
