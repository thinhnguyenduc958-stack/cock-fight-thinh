import {isTextInputFocused} from '../hooks/useDeviceLayout';
import {GameMode} from '../types/game';

export type P2KeyScheme = 'numpad' | 'compact';

export interface DrainedActions {
  attack: boolean;
  normalAttackHeld: boolean;
  dodge: boolean;
  dodgeHeld: boolean;
}

const P1_MOVEMENT_CODES = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD']);
const P2_MOVEMENT_CODES = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

const PREVENT_DEFAULT_CODES = new Set([
  'Space',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Numpad0',
  'Numpad1',
  'Numpad2',
  'Numpad3',
  'Numpad4',
  'Numpad5',
  'Numpad6',
  'NumpadDecimal',
]);

// P1 Skills: K, L, U, I (slots 0..3) and O (slot 4 - Ultimate)
const P1_SKILL_CODE_TO_SLOT: Record<string, number> = {
  KeyK: 0,
  KeyL: 1,
  KeyU: 2,
  KeyI: 3,
  KeyO: 4,
};

// Convenience aliases for P1 in single-player modes (AI / TRAINING)
const SINGLE_PLAYER_EXTRA_SKILL_CODES: Record<string, number> = {
  Digit1: 0,
  Digit2: 1,
  Digit3: 2,
  Digit4: 3,
  Digit5: 4,
};

// P2 Standard Numpad Skills: Numpad2..5 (slots 0..3), Numpad6 (slot 4 - Ultimate)
const P2_NUMPAD_SKILL_CODE_TO_SLOT: Record<string, number> = {
  Numpad2: 0,
  Numpad3: 1,
  Numpad4: 2,
  Numpad5: 3,
  Numpad6: 4,
};

// P2 Compact (non-Numpad laptop) Skills: , . / ; (slots 0..3), ' (slot 4 - Ultimate)
const P2_COMPACT_SKILL_CODE_TO_SLOT: Record<string, number> = {
  Comma: 0,
  Period: 1,
  Slash: 2,
  Semicolon: 3,
  Quote: 4,
};

export interface KeyboardInputCallbacks {
  isFighting: () => boolean;
  isShopOpen?: () => boolean;
  onUnlockAudio: () => void;
  onEscape: () => void;
  onEnter?: () => void;
  onRestartKey: () => void;
  onFocusLost: () => void;
  onToggleShop?: () => void;
  onToggleAutoBuy?: () => void;
  onToggleP2AutoBuy?: () => void;
}

/**
 * Dual-player Keyboard-Only Input Manager using physical `event.code` (NumLock-independent).
 * - P1: WASD move · J normal attack (tap/hold) · Space dodge (tap/hold) · K L U I O skills · R auto-buy · B shop.
 * - P2 (LOCAL_2P): Arrows move · Numpad1 attack (tap/hold) · Numpad0 dodge (tap/hold) · Numpad2..6 skills
 *   (or Compact scheme: M attack · ShiftRight dodge · , . / ; ' skills).
 * - When Shop drawer is open, WASD + J/K/L/U/I/O/Space remain active (non-blocking) while Arrow keys
 *   are reserved for Shop navigation instead of P1 movement.
 */
export class KeyboardInputManager {
  private mode: GameMode = 'AI';
  private p2KeyScheme: P2KeyScheme = 'numpad';

  private p1HeldCodes = new Set<string>();
  private p2HeldCodes = new Set<string>();
  private activeActionCodes = new Set<string>();

  private p1AttackQueued = false;
  private p1NormalAttackHeld = false;
  private p1MobileAttackHeld = false;
  private p1DodgeQueued = false;
  private p1DodgeHeld = false;
  private p1SkillQueue: number[] = [];
  private p1PointerMoveX = 0;
  private p1PointerMoveY = 0;

  private p2AttackQueued = false;
  private p2NormalAttackHeld = false;
  private p2DodgeQueued = false;
  private p2DodgeHeld = false;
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

    const shopOpen = Boolean(this.callbacks.isShopOpen?.());
    const fighting = this.callbacks.isFighting();

    // Movement holds (independent per player)
    if (P1_MOVEMENT_CODES.has(code)) {
      if (fighting) {
        this.p1HeldCodes.add(code);
      }
      return;
    }

    if (P2_MOVEMENT_CODES.has(code)) {
      // Reserve Arrow keys for Shop keyboard navigation while Shop is open
      if (!shopOpen && fighting) {
        if (this.mode === 'LOCAL_2P') {
          this.p2HeldCodes.add(code);
        } else {
          // Single-player modes (AI / TRAINING) also allow Arrow movement for P1
          this.p1HeldCodes.add(code);
        }
      }
      return;
    }

    // Strict anti-repeat protection for discrete presses; hold flags track down->up cleanly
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
      this.callbacks.onEnter?.();
      return;
    }

    if (code === 'KeyR') {
      if (fighting) {
        this.callbacks.onToggleAutoBuy?.();
      } else {
        this.callbacks.onRestartKey();
      }
      return;
    }

    if (!fighting) return;

    // P1 Normal Attack (J: 0s cooldown, tap or hold continuous)
    if (code === 'KeyJ') {
      this.p1NormalAttackHeld = true;
      this.p1AttackQueued = true;
      return;
    }

    // P1 Dodge (Space / ShiftLeft: 0s cooldown, tap or hold continuous)
    if (code === 'Space' || code === 'ShiftLeft') {
      this.p1DodgeHeld = true;
      this.p1DodgeQueued = true;
      return;
    }

    if (this.mode !== 'LOCAL_2P' && code === 'ShiftRight') {
      this.p1DodgeHeld = true;
      this.p1DodgeQueued = true;
      return;
    }

    // P1 5 Skills (K L U I O)
    if (code in P1_SKILL_CODE_TO_SLOT) {
      this.enqueueSkillFor(1, P1_SKILL_CODE_TO_SLOT[code]);
      return;
    }

    if (this.mode !== 'LOCAL_2P' && code in SINGLE_PLAYER_EXTRA_SKILL_CODES) {
      this.enqueueSkillFor(1, SINGLE_PLAYER_EXTRA_SKILL_CODES[code]);
      return;
    }

    // Player 2 discrete/hold actions (active ONLY in LOCAL_2P mode, completely isolated from P1)
    if (this.mode === 'LOCAL_2P') {
      if (this.p2KeyScheme === 'compact') {
        if (code === 'KeyM') {
          this.p2NormalAttackHeld = true;
          this.p2AttackQueued = true;
          return;
        }
        if (code === 'ShiftRight') {
          this.p2DodgeHeld = true;
          this.p2DodgeQueued = true;
          return;
        }
        if (code === 'Backslash') {
          this.callbacks.onToggleP2AutoBuy?.();
          return;
        }
        if (code in P2_COMPACT_SKILL_CODE_TO_SLOT) {
          this.enqueueSkillFor(2, P2_COMPACT_SKILL_CODE_TO_SLOT[code]);
          return;
        }
      } else {
        // Default Numpad scheme: Numpad1 Attack, Numpad2..6 Skills, Numpad0 Dodge
        if (code === 'Numpad1') {
          this.p2NormalAttackHeld = true;
          this.p2AttackQueued = true;
          return;
        }
        if (code === 'Numpad0') {
          this.p2DodgeHeld = true;
          this.p2DodgeQueued = true;
          return;
        }
        if (code === 'NumpadDecimal') {
          this.callbacks.onToggleP2AutoBuy?.();
          return;
        }
        if (code in P2_NUMPAD_SKILL_CODE_TO_SLOT) {
          this.enqueueSkillFor(2, P2_NUMPAD_SKILL_CODE_TO_SLOT[code]);
          return;
        }
      }
    }
  };

  private readonly handleKeyUp = (e: KeyboardEvent): void => {
    const code = e.code;
    this.activeActionCodes.delete(code);

    if (code === 'KeyJ') {
      this.p1NormalAttackHeld = false;
    }
    if (code === 'Space' || code === 'ShiftLeft' || (this.mode !== 'LOCAL_2P' && code === 'ShiftRight')) {
      this.p1DodgeHeld = false;
    }
    if (code === 'Numpad1' || code === 'KeyM') {
      this.p2NormalAttackHeld = false;
    }
    if (code === 'Numpad0' || (this.mode === 'LOCAL_2P' && code === 'ShiftRight')) {
      this.p2DodgeHeld = false;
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

  constructor(
    callbacks: KeyboardInputCallbacks,
    initialMode: GameMode = 'AI',
    initialP2Scheme: P2KeyScheme = 'numpad'
  ) {
    this.callbacks = callbacks;
    this.mode = initialMode;
    this.p2KeyScheme = initialP2Scheme;
  }

  public setMode(mode: GameMode): void {
    if (this.mode !== mode) {
      this.mode = mode;
      this.clearAll();
    }
  }

  public setP2KeyScheme(scheme: P2KeyScheme): void {
    if (this.p2KeyScheme !== scheme) {
      this.p2KeyScheme = scheme;
      this.clearAll();
    }
  }

  public getP2KeyScheme(): P2KeyScheme {
    return this.p2KeyScheme;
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
    if (q.length < 5 && !q.includes(slotIndex)) {
      q.push(slotIndex);
    }
  }

  public queueAttack(): void {
    this.eventCount += 1;
    this.p1AttackQueued = true;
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
    this.p1NormalAttackHeld = false;
    this.p1MobileAttackHeld = false;
    this.p1DodgeQueued = false;
    this.p1DodgeHeld = false;
    this.p1SkillQueue.length = 0;
    this.p2AttackQueued = false;
    this.p2NormalAttackHeld = false;
    this.p2DodgeQueued = false;
    this.p2DodgeHeld = false;
    this.p2SkillQueue.length = 0;
  }

  public getInputEventCount(): number {
    return this.eventCount;
  }

  public getPlayer1MovementVector(out: {moveX: number; moveY: number}): void {
    let mx = this.p1PointerMoveX;
    let my = this.p1PointerMoveY;
    const held = this.p1HeldCodes;

    const allowArrowP1 = this.mode !== 'LOCAL_2P' && !this.callbacks.isShopOpen?.();
    if (held.has('KeyW') || (allowArrowP1 && held.has('ArrowUp'))) my -= 1;
    if (held.has('KeyS') || (allowArrowP1 && held.has('ArrowDown'))) my += 1;
    if (held.has('KeyA') || (allowArrowP1 && held.has('ArrowLeft'))) mx -= 1;
    if (held.has('KeyD') || (allowArrowP1 && held.has('ArrowRight'))) mx += 1;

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
    if (this.mode !== 'LOCAL_2P' || this.callbacks.isShopOpen?.()) {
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
    const normalAttackHeld = this.p1NormalAttackHeld || this.p1MobileAttackHeld;
    const dodgeHeld = this.p1DodgeHeld;
    this.p1AttackQueued = false;
    this.p1DodgeQueued = false;

    outSkills.length = 0;
    if (this.p1SkillQueue.length > 0) {
      for (let i = 0; i < this.p1SkillQueue.length; i++) {
        outSkills.push(this.p1SkillQueue[i]);
      }
      this.p1SkillQueue.length = 0;
    }

    return {attack, normalAttackHeld, dodge, dodgeHeld};
  }

  public drainPlayer2Actions(outSkills: number[]): DrainedActions {
    const attack = this.p2AttackQueued;
    const dodge = this.p2DodgeQueued;
    const normalAttackHeld = this.p2NormalAttackHeld;
    const dodgeHeld = this.p2DodgeHeld;
    this.p2AttackQueued = false;
    this.p2DodgeQueued = false;

    outSkills.length = 0;
    if (this.p2SkillQueue.length > 0) {
      for (let i = 0; i < this.p2SkillQueue.length; i++) {
        outSkills.push(this.p2SkillQueue[i]);
      }
      this.p2SkillQueue.length = 0;
    }

    return {attack, normalAttackHeld, dodge, dodgeHeld};
  }

  public drainActions(outSkills: number[]): DrainedActions {
    return this.drainPlayer1Actions(outSkills);
  }
}
