import {KeyboardInputManager} from './inputManager';
import {FighterCommand, InputState} from './worldTypes';

export class PlayerController {
  public readonly playerIndex: 1 | 2;
  private readonly moveVec = {moveX: 0, moveY: 0};
  private readonly drainedSkills: number[] = [];

  constructor(playerIndex: 1 | 2) {
    this.playerIndex = playerIndex;
  }

  public readCommandFromManager(manager: KeyboardInputManager | null, out: FighterCommand): void {
    if (!manager) {
      out.moveX = 0;
      out.moveY = 0;
      out.attackQueued = false;
      out.normalAttackHeld = false;
      out.dodgeQueued = false;
      out.dodgeHeld = false;
      out.skillSlotsQueued.length = 0;
      return;
    }

    if (this.playerIndex === 1) {
      manager.getPlayer1MovementVector(this.moveVec);
      const actions = manager.drainPlayer1Actions(this.drainedSkills);
      out.moveX = this.moveVec.moveX;
      out.moveY = this.moveVec.moveY;
      out.attackQueued = actions.attack;
      out.normalAttackHeld = actions.normalAttackHeld;
      out.dodgeQueued = actions.dodge;
      out.dodgeHeld = actions.dodgeHeld;
    } else {
      manager.getPlayer2MovementVector(this.moveVec);
      const actions = manager.drainPlayer2Actions(this.drainedSkills);
      out.moveX = this.moveVec.moveX;
      out.moveY = this.moveVec.moveY;
      out.attackQueued = actions.attack;
      out.normalAttackHeld = actions.normalAttackHeld;
      out.dodgeQueued = actions.dodge;
      out.dodgeHeld = actions.dodgeHeld;
    }

    out.skillSlotsQueued.length = 0;
    for (let i = 0; i < this.drainedSkills.length; i++) {
      out.skillSlotsQueued.push(this.drainedSkills[i]);
    }
  }

  public static fromInputState(input: InputState | null | undefined, out: FighterCommand): void {
    if (!input) {
      out.moveX = 0;
      out.moveY = 0;
      out.attackQueued = false;
      out.normalAttackHeld = false;
      out.dodgeQueued = false;
      out.dodgeHeld = false;
      out.skillSlotsQueued.length = 0;
      return;
    }
    out.moveX = input.moveX;
    out.moveY = input.moveY;
    out.attackQueued = input.attackQueued;
    out.normalAttackHeld = Boolean(input.normalAttackHeld);
    out.dodgeQueued = input.dodgeQueued;
    out.dodgeHeld = Boolean(input.dodgeHeld);
    out.skillSlotsQueued.length = 0;
    if (input.skillSlotsQueued && input.skillSlotsQueued.length > 0) {
      for (let i = 0; i < input.skillSlotsQueued.length; i++) {
        out.skillSlotsQueued.push(input.skillSlotsQueued[i]);
      }
    } else if (input.skillSlotQueued !== null) {
      out.skillSlotsQueued.push(input.skillSlotQueued);
    }
  }
}
