import {isTextInputFocused} from '../hooks/useDeviceLayout';

export interface DrainedActions {
  attack: boolean;
  dodge: boolean;
  skills: number[];
}

const MOVEMENT_CODES = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
]);

const PREVENT_DEFAULT_CODES = new Set([
  'Space',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
]);

const SKILL_CODE_TO_SLOT: Record<string, number> = {
  KeyK: 0,
  Digit1: 0,
  KeyL: 1,
  Digit2: 1,
  KeyU: 2,
  Digit3: 2,
  KeyI: 3,
  Digit4: 3,
  KeyO: 4,
  Digit5: 4,
};

export interface KeyboardInputCallbacks {
  isFighting: () => boolean;
  onUnlockAudio: () => void;
  onEscape: () => void;
  onEnter: () => void;
  onRestartKey: () => void;
  onFocusLost: () => void;
}

/**
 * Zero-React-re-render Keyboard Input Manager using physical `event.code`.
 * Supports simultaneous multi-key holds (W+D+J+K), eliminates IME/CapsLock issues,
 * and clears held keys safely on blur/tab switch.
 */
export class KeyboardInputManager {
  private heldCodes = new Set<string>();
  private attackQueued = false;
  private dodgeQueued = false;
  private skillQueue: number[] = [];
  private pointerMoveX = 0;
  private pointerMoveY = 0;
  private eventCount = 0;
  private attached = false;
  private callbacks: KeyboardInputCallbacks;

  private readonly handleKeyDown = (e: KeyboardEvent): void => {
    if (isTextInputFocused(e.target)) return;

    const code = e.code;
    if (PREVENT_DEFAULT_CODES.has(code)) {
      e.preventDefault();
    }

    this.eventCount += 1;
    this.callbacks.onUnlockAudio();

    if (MOVEMENT_CODES.has(code)) {
      this.heldCodes.add(code);
      return;
    }

    if (e.repeat) return;

    if (code === 'Escape') {
      e.preventDefault();
      this.callbacks.onEscape();
      return;
    }

    if (code === 'Enter' || code === 'NumpadEnter') {
      this.callbacks.onEnter();
      return;
    }

    if (code === 'KeyR' && !this.callbacks.isFighting()) {
      this.callbacks.onRestartKey();
      return;
    }

    if (!this.callbacks.isFighting()) return;

    if (code === 'KeyJ') {
      this.attackQueued = true;
    } else if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') {
      this.dodgeQueued = true;
    } else if (code in SKILL_CODE_TO_SLOT) {
      this.enqueueSkill(SKILL_CODE_TO_SLOT[code]);
    }
  };

  private readonly handleKeyUp = (e: KeyboardEvent): void => {
    const code = e.code;
    if (this.heldCodes.delete(code)) {
      this.eventCount += 1;
    }
  };

  private readonly handleWindowBlur = (): void => {
    this.clearAll();
    this.callbacks.onFocusLost();
  };

  private readonly handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.clearAll();
      this.callbacks.onFocusLost();
    }
  };

  constructor(callbacks: KeyboardInputCallbacks) {
    this.callbacks = callbacks;
  }

  public attach(): void {
    if (this.attached || typeof window === 'undefined') return;
    this.attached = true;
    window.addEventListener('keydown', this.handleKeyDown, {passive: false});
    window.addEventListener('keyup', this.handleKeyUp, {passive: true});
    window.addEventListener('blur', this.handleWindowBlur);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
  }

  public detach(): void {
    if (!this.attached || typeof window === 'undefined') return;
    this.attached = false;
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.clearAll();
  }

  public setPointerMovement(x: number, y: number): void {
    this.pointerMoveX = x;
    this.pointerMoveY = y;
  }

  public queueAttack(): void {
    this.eventCount += 1;
    this.attackQueued = true;
  }

  public queueDodge(): void {
    this.eventCount += 1;
    this.dodgeQueued = true;
  }

  private enqueueSkill(slotIndex: number): void {
    if (this.skillQueue.length < 4 && !this.skillQueue.includes(slotIndex)) {
      this.skillQueue.push(slotIndex);
    }
  }

  public queueSkill(slotIndex: number): void {
    this.eventCount += 1;
    this.enqueueSkill(slotIndex);
  }

  public clearAll(): void {
    this.heldCodes.clear();
    this.pointerMoveX = 0;
    this.pointerMoveY = 0;
    this.attackQueued = false;
    this.dodgeQueued = false;
    this.skillQueue.length = 0;
  }

  public getInputEventCount(): number {
    return this.eventCount;
  }

  public getMovementVector(out: {moveX: number; moveY: number}): void {
    let mx = this.pointerMoveX;
    let my = this.pointerMoveY;
    const held = this.heldCodes;

    if (held.has('KeyW') || held.has('ArrowUp')) my -= 1;
    if (held.has('KeyS') || held.has('ArrowDown')) my += 1;
    if (held.has('KeyA') || held.has('ArrowLeft')) mx -= 1;
    if (held.has('KeyD') || held.has('ArrowRight')) mx += 1;

    const lenSq = mx * mx + my * my;
    if (lenSq > 1) {
      const invLen = 1 / Math.sqrt(lenSq);
      mx *= invLen;
      my *= invLen;
    }
    out.moveX = mx;
    out.moveY = my;
  }

  public drainActions(outSkills: number[]): {attack: boolean; dodge: boolean} {
    const attack = this.attackQueued;
    const dodge = this.dodgeQueued;
    this.attackQueued = false;
    this.dodgeQueued = false;

    outSkills.length = 0;
    if (this.skillQueue.length > 0) {
      for (let i = 0; i < this.skillQueue.length; i++) {
        outSkills.push(this.skillQueue[i]);
      }
      this.skillQueue.length = 0;
    }

    return {attack, dodge};
  }
}
