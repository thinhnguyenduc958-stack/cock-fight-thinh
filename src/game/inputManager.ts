import {isTextInputFocused} from '../hooks/useDeviceLayout';
import {GameMode} from '../types/game';

export interface DrainedActions {
  attack: boolean;
  normalAttackHeld: boolean;
  dodge: boolean;
}

const P1_MOVEMENT_CODES = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD']);
const P2_MOVEMENT_CODES = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

const PREVENT_DEFAULT_CODES = new Set([
  'Space',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Numpad1',
  'Numpad2',
  'Numpad3',
  'Numpad4',
  'Numpad5',
  'Numpad6',
  'Numpad0',
]);

const P1_SKILL_CODE_TO_SLOT: Record<string, number> = {
  KeyJ: 0,
  KeyK: 1,
  KeyL: 2,
  KeyU: 3,
  KeyI: 4,
  KeyO: 5,
};

// In single-player AI mode, Digit1..6 also work as convenience aliases for P1
const SINGLE_PLAYER_EXTRA_SKILL_CODES: Record<string, number> = {
  Digit1: 0,
  Digit2: 1,
  Digit3: 2,
  Digit4: 3,
  Digit5: 4,
  Digit6: 5,
};

// Strictly separated Player 2 skill mapping (Numpad 1..6 via physical event.code, NumLock-independent)
const P2_SKILL_CODE_TO_SLOT: Record<string, number> = {
  Numpad1: 0,
  Numpad2: 1,
  Numpad3: 2,
  Numpad4: 3,
  Numpad5: 4,
  Numpad6: 5,
};

export interface KeyboardInputCallbacks {
  isFighting: () => boolean;
  onUnlockAudio: () => void;
  onEscape: () => void;
  onEnter: () => void;
  onRestartKey: () => void;
  onFocusLost: () => void;
  onToggleShop?: () => void;
}

/**
 * Dual-player, zero-React-re-render Keyboard Input Manager using physical `event.code`.
 * - Separates P1 (WASD + Mouse Attack + J K L U I O + Space) and P2 (Arrows + Numpad0 Attack + Numpad1..6 + RShift/RCtrl).
 * - Blocks OS key-repeat & held-key re-triggers for discrete skills/dodge while supporting continuous hold for Normal Attack.
 */
export class KeyboardInputManager {
  private mode: GameMode = 'AI';

  private p1HeldCodes = new Set<string>();
  private p2HeldCodes = new Set<string>();
  private activeActionCodes = new Set<string>();

  private p1AttackQueued = false;
  private p1MouseAttackHeld = false;
  private p1MobileAttackHeld = false;
  private p1DodgeQueued = false;
  private p1SkillQueue: number[] = [];
  private p1PointerMoveX = 0;
  private p1PointerMoveY = 0;

  private p2AttackQueued = false;
  private p2NormalAttackHeld = false;
  private p2DodgeQueued = false;
  private p2SkillQueue: number[] = [];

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

    // Movement holds (independent per player)
    if (P1_MOVEMENT_CODES.has(code)) {
      this.p1HeldCodes.add(code);
      return;
    }

    if (P2_MOVEMENT_CODES.has(code)) {
      if (this.mode === 'LOCAL_2P') {
        this.p2HeldCodes.add(code);
      } else {
        // Single player AI mode preserves Arrow key comfort for P1
        this.p1HeldCodes.add(code);
      }
      return;
    }

    // Strict anti-hold protection: ignore repeat events and already-held physical action keys
    if (e.repeat || this.activeActionCodes.has(code)) {
      return;
    }
    this.activeActionCodes.add(code);

    if (code === 'Escape') {
      e.preventDefault();
      this.callbacks.onEscape();
      return;
    }

    if (code === 'KeyB' && this.callbacks.onToggleShop) {
      e.preventDefault();
      this.callbacks.onToggleShop();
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

    // Player 1 discrete actions (strictly P1)
    if (code in P1_SKILL_CODE_TO_SLOT) {
      this.enqueueSkillFor(1, P1_SKILL_CODE_TO_SLOT[code]);
      return;
    }

    if (this.mode === 'AI' && code in SINGLE_PLAYER_EXTRA_SKILL_CODES) {
      this.enqueueSkillFor(1, SINGLE_PLAYER_EXTRA_SKILL_CODES[code]);
      return;
    }

    if (code === 'Space' || code === 'ShiftLeft') {
      this.p1DodgeQueued = true;
      return;
    }

    if (this.mode === 'AI' && code === 'ShiftRight') {
      this.p1DodgeQueued = true;
      return;
    }

    // Player 2 discrete actions (active ONLY in LOCAL_2P mode, completely isolated from P1)
    if (this.mode === 'LOCAL_2P') {
      if (code in P2_SKILL_CODE_TO_SLOT) {
        this.enqueueSkillFor(2, P2_SKILL_CODE_TO_SLOT[code]);
        return;
      }
      if (code === 'Numpad0') {
        this.p2NormalAttackHeld = true;
        this.p2AttackQueued = true;
        return;
      }
      if (code === 'ShiftRight' || code === 'ControlRight') {
        this.p2DodgeQueued = true;
        return;
      }
    }
  };

  private readonly handleKeyUp = (e: KeyboardEvent): void => {
    const code = e.code;
    this.activeActionCodes.delete(code);
    if (code === 'Numpad0') {
      this.p2NormalAttackHeld = false;
    }
    const d1 = this.p1HeldCodes.delete(code);
    const d2 = this.p2HeldCodes.delete(code);
    if (d1 || d2) {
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

  constructor(callbacks: KeyboardInputCallbacks, initialMode: GameMode = 'AI') {
    this.callbacks = callbacks;
    this.mode = initialMode;
  }

  public setMode(mode: GameMode): void {
    if (this.mode !== mode) {
      this.mode = mode;
      this.clearAll();
    }
  }

  public getMode(): GameMode {
    return this.mode;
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
    this.p1PointerMoveX = x;
    this.p1PointerMoveY = y;
  }

  private enqueueSkillFor(playerIndex: 1 | 2, slotIndex: number): void {
    const q = playerIndex === 1 ? this.p1SkillQueue : this.p2SkillQueue;
    if (q.length < 6 && !q.includes(slotIndex)) {
      q.push(slotIndex);
    }
  }

  public queueAttack(): void {
    this.eventCount += 1;
    this.p1AttackQueued = true;
  }

  public setMouseAttackHeld(held: boolean): void {
    if (held && !this.p1MouseAttackHeld) {
      this.eventCount += 1;
      this.p1AttackQueued = true;
    }
    this.p1MouseAttackHeld = held;
  }

  public setMobileAttackHeld(held: boolean): void {
    if (held && !this.p1MobileAttackHeld) {
      this.eventCount += 1;
      this.p1AttackQueued = true;
    }
    this.p1MobileAttackHeld = held;
  }

  public queueDodge(): void {
    this.queuePlayerDodge(1);
  }

  public queueSkill(slotIndex: number): void {
    this.queuePlayerSkill(1, slotIndex);
  }

  public queuePlayerSkill(playerIndex: 1 | 2, slotIndex: number): void {
    this.eventCount += 1;
    this.enqueueSkillFor(playerIndex, slotIndex);
  }

  public queuePlayerDodge(playerIndex: 1 | 2): void {
    this.eventCount += 1;
    if (playerIndex === 1) this.p1DodgeQueued = true;
    else this.p2DodgeQueued = true;
  }

  public clearAll(): void {
    this.p1HeldCodes.clear();
    this.p2HeldCodes.clear();
    this.activeActionCodes.clear();
    this.p1PointerMoveX = 0;
    this.p1PointerMoveY = 0;
    this.p1AttackQueued = false;
    this.p1MouseAttackHeld = false;
    this.p1MobileAttackHeld = false;
    this.p1DodgeQueued = false;
    this.p1SkillQueue.length = 0;
    this.p2AttackQueued = false;
    this.p2NormalAttackHeld = false;
    this.p2DodgeQueued = false;
    this.p2SkillQueue.length = 0;
  }

  public getInputEventCount(): number {
    return this.eventCount;
  }

  public getPlayer1MovementVector(out: {moveX: number; moveY: number}): void {
    let mx = this.p1PointerMoveX;
    let my = this.p1PointerMoveY;
    const held = this.p1HeldCodes;

    if (held.has('KeyW') || (this.mode === 'AI' && held.has('ArrowUp'))) my -= 1;
    if (held.has('KeyS') || (this.mode === 'AI' && held.has('ArrowDown'))) my += 1;
    if (held.has('KeyA') || (this.mode === 'AI' && held.has('ArrowLeft'))) mx -= 1;
    if (held.has('KeyD') || (this.mode === 'AI' && held.has('ArrowRight'))) mx += 1;

    const lenSq = mx * mx + my * my;
    if (lenSq > 1) {
      const invLen = 1 / Math.sqrt(lenSq);
      mx *= invLen;
      my *= invLen;
    }
    out.moveX = mx;
    out.moveY = my;
  }

  public getPlayer2MovementVector(out: {moveX: number; moveY: number}): void {
    if (this.mode !== 'LOCAL_2P') {
      out.moveX = 0;
      out.moveY = 0;
      return;
    }

    let mx = 0;
    let my = 0;
    const held = this.p2HeldCodes;

    if (held.has('ArrowUp')) my -= 1;
    if (held.has('ArrowDown')) my += 1;
    if (held.has('ArrowLeft')) mx -= 1;
    if (held.has('ArrowRight')) mx += 1;

    const lenSq = mx * mx + my * my;
    if (lenSq > 1) {
      const invLen = 1 / Math.sqrt(lenSq);
      mx *= invLen;
      my *= invLen;
    }
    out.moveX = mx;
    out.moveY = my;
  }

  public getMovementVector(out: {moveX: number; moveY: number}): void {
    this.getPlayer1MovementVector(out);
  }

  public drainPlayer1Actions(outSkills: number[]): DrainedActions {
    const attack = this.p1AttackQueued;
    const dodge = this.p1DodgeQueued;
    const normalAttackHeld = this.p1MouseAttackHeld || this.p1MobileAttackHeld;
    this.p1AttackQueued = false;
    this.p1DodgeQueued = false;

    outSkills.length = 0;
    if (this.p1SkillQueue.length > 0) {
      for (let i = 0; i < this.p1SkillQueue.length; i++) {
        outSkills.push(this.p1SkillQueue[i]);
      }
      this.p1SkillQueue.length = 0;
    }

    return {attack, normalAttackHeld, dodge};
  }

  public drainPlayer2Actions(outSkills: number[]): DrainedActions {
    const attack = this.p2AttackQueued;
    const dodge = this.p2DodgeQueued;
    const normalAttackHeld = this.p2NormalAttackHeld;
    this.p2AttackQueued = false;
    this.p2DodgeQueued = false;

    outSkills.length = 0;
    if (this.p2SkillQueue.length > 0) {
      for (let i = 0; i < this.p2SkillQueue.length; i++) {
        outSkills.push(this.p2SkillQueue[i]);
      }
      this.p2SkillQueue.length = 0;
    }

    return {attack, normalAttackHeld, dodge};
  }

  public drainActions(outSkills: number[]): DrainedActions {
    return this.drainPlayer1Actions(outSkills);
  }
}
