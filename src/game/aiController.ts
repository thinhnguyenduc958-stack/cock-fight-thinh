import {AI_DIFFICULTY_MAP} from '../data/roosters';
import {AIDifficulty, Fighter} from '../types/game';
import {canActivateSkill} from './combatSystem';
import {getRoosterSkills} from './skills/registry';
import {ARENA_CENTER_X, ARENA_CENTER_Y, ARENA_RADIUS, ArenaWorld, FighterCommand} from './worldTypes';

/**
 * Pure AIController separated from CombatSystem and PlayerController.
 * Observes ONLY visible world entities (positions, windups, telegraphs, projectiles)
 * and enforces human-like perception/reaction delays per difficulty (EASY, NORMAL, HARD).
 * Never reads player keyboard state or cheats with instant zero-frame reactions.
 */
export class AIController {
  private readonly difficulty: AIDifficulty;

  constructor(difficulty: AIDifficulty = 'NORMAL') {
    this.difficulty = difficulty;
  }

  private pickSkillSlot(
    ai: Fighter,
    dist: number,
    diffId: AIDifficulty,
    isThreatenedClose: boolean
  ): number | null {
    const aiHpRatio = ai.hp / ai.maxHp;
    const defs = getRoosterSkills(ai.rooster.id);

    if (diffId === 'EASY') {
      if (dist <= 110 && canActivateSkill(ai, 0) && Math.random() < 0.45) {
        return 0;
      }
      if (canActivateSkill(ai, 1) && dist >= 100 && dist <= 310 && Math.random() < 0.28) {
        return 1;
      }
      if (canActivateSkill(ai, 2) && dist >= 110 && dist <= 240 && Math.random() < 0.22) {
        return 2;
      }
      return null;
    }

    // Defensive / sustain U (slot 3)
    if (canActivateSkill(ai, 3)) {
      const uDef = defs[3];
      if (uDef.archetype === 'heal' && aiHpRatio < (diffId === 'HARD' ? 0.62 : 0.48)) {
        return 3;
      }
      if (
        uDef.archetype === 'shield' &&
        (isThreatenedClose || (dist < 155 && ai.shieldTimer <= 0 && diffId === 'HARD'))
      ) {
        return 3;
      }
      if (uDef.archetype !== 'heal' && uDef.archetype !== 'shield' && dist <= 250) {
        return 3;
      }
    }

    // Ultimate (slot 5 / O)
    if (canActivateSkill(ai, 5) && dist <= 220) {
      const chance = diffId === 'HARD' ? 0.85 : 0.55;
      if (Math.random() < chance) return 5;
    }

    // Zone / Cone / Clone (slot 4 / I)
    if (canActivateSkill(ai, 4) && dist <= 210) {
      const chance = diffId === 'HARD' ? 0.78 : 0.52;
      if (Math.random() < chance) return 4;
    }

    // Dash / Blink gap-closer (slot 2 / L)
    if (canActivateSkill(ai, 2) && dist >= 95 && dist <= 265) {
      const chance = diffId === 'HARD' ? 0.75 : 0.55;
      if (Math.random() < chance) return 2;
    }

    // Mid/Long projectile poke (slot 1 / K)
    if (canActivateSkill(ai, 1) && dist >= 98 && dist <= 340) {
      return 1;
    }

    // Signature Skill 1 lunge (slot 0 / J)
    if (canActivateSkill(ai, 0) && dist <= 116) {
      return 0;
    }

    return null;
  }

  private planHardCombo(ai: Fighter, dist: number): void {
    if (ai.aiComboQueue.length > 0) return;
    if (dist <= 112 && canActivateSkill(ai, 0) && canActivateSkill(ai, 1)) {
      ai.aiComboQueue.push(0, 1); // J -> K
    } else if (dist >= 105 && dist <= 230 && canActivateSkill(ai, 2) && canActivateSkill(ai, 4)) {
      ai.aiComboQueue.push(2, 4); // L gap-close -> I zone/cone
    } else if (dist <= 160 && canActivateSkill(ai, 4) && canActivateSkill(ai, 5)) {
      ai.aiComboQueue.push(4, 5); // I -> O ultimate finisher
    }
  }

  public decide(world: ArenaWorld, dt: number, out: FighterCommand): void {
    out.moveX = 0;
    out.moveY = 0;
    out.attackQueued = false;
    out.normalAttackHeld = false;
    out.dodgeQueued = false;
    out.skillSlotsQueued.length = 0;

    const ai = world.enemy;
    const player = world.player;
    const diff = AI_DIFFICULTY_MAP[this.difficulty] || AI_DIFFICULTY_MAP.NORMAL;

    if (ai.stunTimer > 0 || ai.knockupTimer > 0 || ai.dashTimer > 0 || ai.castLockTimer > 0) {
      return;
    }

    const dx = player.x - ai.x;
    const dy = player.y - ai.y;
    const dist = Math.hypot(dx, dy) || 1;
    const dirX = dx / dist;
    const dirY = dy / dist;

    // 1. Visible world threat detection ONLY (no reading player keyboard input!)
    const bossThreat =
      world.boss.active &&
      world.boss.telegraphTimer > 0 &&
      world.boss.telegraphTimer < 0.36 &&
      Math.hypot(world.boss.telegraphX - ai.x, world.boss.telegraphY - ai.y) <= 130;

    const visibleThreat =
      bossThreat ||
      ((player.attackWindup > 0 || player.dashTimer > 0 || player.skillAnimTimer > 0.14) &&
        dist < 155) ||
      world.telegraphs.some(
        (t) => t.ownerId === 'player' && Math.hypot(t.x - ai.x, t.y - ai.y) <= t.radius + 24
      ) ||
      world.projectiles.some(
        (p) => p.ownerId === 'player' && Math.hypot(p.x - ai.x, p.y - ai.y) <= 105
      );

    if (visibleThreat) {
      ai.aiThreatSeenTimer += dt;
    } else {
      ai.aiThreatSeenTimer = Math.max(0, ai.aiThreatSeenTimer - dt * 2.5);
    }

    // Enforce human-like reaction delay + fair AI dodge interval (never spams infinite dodges)
    const dodgePaceGate =
      this.difficulty === 'HARD' ? 1.6 : this.difficulty === 'NORMAL' ? 1.05 : 0.25;
    if (
      visibleThreat &&
      ai.aiThreatSeenTimer >= diff.reactionDelaySec &&
      ai.dodgeGoldCooldown <= dodgePaceGate &&
      ai.dodgeTimer <= 0 &&
      ai.rootTimer <= 0
    ) {
      if (Math.random() < diff.dodgeChance) {
        ai.aiState = 'DODGE';
        ai.aiThreatSeenTimer = 0;
        const perpX = -dirY * ai.aiStrafeDir;
        const perpY = dirX * ai.aiStrafeDir;
        out.moveX = perpX - dirX * 0.35;
        out.moveY = perpY - dirY * 0.35;
        out.dodgeQueued = true;

        if (this.difficulty === 'HARD' && Math.random() < diff.comboChance) {
          if (canActivateSkill(ai, 2)) ai.aiComboQueue.push(2);
          else if (canActivateSkill(ai, 1)) ai.aiComboQueue.push(1);
        }
        ai.aiDecisionTimer = diff.decisionIntervalMin;
        return;
      }
      ai.aiThreatSeenTimer = diff.reactionDelaySec * 0.35;
    }

    // Drain any queued combo step cleanly on next open frame
    if (ai.aiComboQueue.length > 0 && ai.attackWindup <= 0 && ai.castLockTimer <= 0) {
      const nextSlot = ai.aiComboQueue.shift()!;
      if (canActivateSkill(ai, nextSlot)) {
        out.skillSlotsQueued.push(nextSlot);
        out.moveX = dirX * 0.5;
        out.moveY = dirY * 0.5;
        return;
      }
    }

    // Objective Priority for NORMAL / HARD: Collect nearby valuable Runes or contest Neutral Boss
    if (this.difficulty !== 'EASY' && dist > 118) {
      let bestRuneDist = 230;
      let targetRune = null;
      for (const r of world.runes) {
        const rd = Math.hypot(r.x - ai.x, r.y - ai.y);
        const priorityBonus = r.kind === 'heal' && ai.hp < ai.maxHp * 0.65 ? -75 : 0;
        if (rd + priorityBonus < bestRuneDist) {
          bestRuneDist = rd + priorityBonus;
          targetRune = r;
        }
      }
      if (targetRune) {
        const rdx = targetRune.x - ai.x;
        const rdy = targetRune.y - ai.y;
        const rlen = Math.hypot(rdx, rdy) || 1;
        out.moveX = rdx / rlen;
        out.moveY = rdy / rlen;
        return;
      }

      if (world.boss.active && world.boss.telegraphTimer <= 0) {
        const bDist = Math.hypot(world.boss.x - ai.x, world.boss.y - ai.y);
        const bossLow = world.boss.hp < world.boss.maxHp * 0.38;
        if ((bDist < 220 && dist > 145) || (bossLow && this.difficulty === 'HARD' && bDist < 260)) {
          const bdx = world.boss.x - ai.x;
          const bdy = world.boss.y - ai.y;
          const blen = Math.hypot(bdx, bdy) || 1;
          out.moveX = bdx / blen;
          out.moveY = bdy / blen;
          if (bDist <= 98) {
            out.normalAttackHeld = true;
            if (bossLow && canActivateSkill(ai, 0)) {
              out.skillSlotsQueued.push(0);
            }
          }
          return;
        }
      }
    }

    ai.aiDecisionTimer -= dt;
    const hpRatio = ai.hp / ai.maxHp;

    if (ai.aiDecisionTimer <= 0) {
      ai.aiDecisionTimer =
        diff.decisionIntervalMin +
        Math.random() * (diff.decisionIntervalMax - diff.decisionIntervalMin);

      if (Math.random() < (this.difficulty === 'EASY' ? 0.2 : 0.4)) {
        ai.aiStrafeDir *= -1;
      }

      if (this.difficulty === 'HARD' && Math.random() < diff.comboChance) {
        this.planHardCombo(ai, dist);
      }

      const chosenSkill = this.pickSkillSlot(ai, dist, this.difficulty, visibleThreat);

      if (chosenSkill !== null && Math.random() < diff.skillPrecision) {
        ai.aiState = 'SKILL';
        out.skillSlotsQueued.push(chosenSkill);
      } else if (
        this.difficulty !== 'EASY' &&
        hpRatio < 0.28 &&
        ai.attackCooldown > 0.1 &&
        dist < 175
      ) {
        ai.aiState = 'RETREAT';
      } else if (dist <= 104 && Math.random() < (this.difficulty === 'EASY' ? 0.6 : 0.92)) {
        ai.aiState = 'ATTACK';
      } else if (
        (this.difficulty === 'EASY' && dist > 165 && Math.random() < 0.42) ||
        (dist > 250 && Math.random() < 0.2)
      ) {
        ai.aiState = 'PATROL';
        ai.aiPatrolAngle = Math.atan2(dy, dx) + ai.aiStrafeDir * 0.85;
      } else {
        ai.aiState = 'APPROACH';
      }
    }

    // Wall-awareness pull so AI never gets stuck against the arena border
    const distCenter = Math.hypot(ai.x - ARENA_CENTER_X, ai.y - ARENA_CENTER_Y);
    const nearWall = distCenter > ARENA_RADIUS - 72;
    const toCenterX = nearWall ? (ARENA_CENTER_X - ai.x) / Math.max(1, distCenter) : 0;
    const toCenterY = nearWall ? (ARENA_CENTER_Y - ai.y) / Math.max(1, distCenter) : 0;

    switch (ai.aiState) {
      case 'SKILL': {
        ai.aiState = 'APPROACH';
        out.moveX = dirX * 0.75 + toCenterX * 0.35;
        out.moveY = dirY * 0.75 + toCenterY * 0.35;
        return;
      }
      case 'ATTACK': {
        if (dist <= 104) {
          if (this.difficulty === 'EASY') {
            out.attackQueued = Math.random() < 0.35;
          } else {
            out.normalAttackHeld = true;
            out.attackQueued = true;
          }
        }
        if (Math.random() < diff.aggression) {
          out.moveX = dirX * 0.55;
          out.moveY = dirY * 0.55;
        } else {
          out.moveX = -dirY * ai.aiStrafeDir * 0.65;
          out.moveY = dirX * ai.aiStrafeDir * 0.65;
        }
        return;
      }
      case 'RETREAT': {
        if (nearWall) {
          out.moveX = -dirY * ai.aiStrafeDir * 0.7 + toCenterX * 0.65;
          out.moveY = dirX * ai.aiStrafeDir * 0.7 + toCenterY * 0.65;
        } else {
          out.moveX = -dirX * 0.76 + -dirY * ai.aiStrafeDir * 0.52;
          out.moveY = -dirY * 0.76 + dirX * ai.aiStrafeDir * 0.52;
        }
        return;
      }
      case 'PATROL': {
        const targetX = ARENA_CENTER_X + Math.cos(ai.aiPatrolAngle) * (ARENA_RADIUS * 0.55);
        const targetY = ARENA_CENTER_Y + Math.sin(ai.aiPatrolAngle) * (ARENA_RADIUS * 0.55);
        const pdx = targetX - ai.x;
        const pdy = targetY - ai.y;
        const plen = Math.hypot(pdx, pdy) || 1;
        const speedScalar = this.difficulty === 'EASY' ? 0.65 : 0.85;
        out.moveX = (pdx / plen) * speedScalar;
        out.moveY = (pdy / plen) * speedScalar;
        return;
      }
      case 'DODGE':
      case 'APPROACH':
      default: {
        if (this.difficulty === 'EASY') {
          out.moveX = dirX * 0.78 + toCenterX * 0.25;
          out.moveY = dirY * 0.78 + toCenterY * 0.25;
          if (dist <= 94 && ai.aiDecisionTimer < 0.2) {
            out.attackQueued = true;
          }
          return;
        }

        const preferredMin = this.difficulty === 'HARD' ? 74 : 66;
        const strafeWeight = dist < 145 ? 0.64 : 0.26;
        const radialWeight = dist < preferredMin ? -0.25 : 1;
        const mx = dirX * radialWeight + -dirY * ai.aiStrafeDir * strafeWeight + toCenterX * 0.4;
        const my = dirY * radialWeight + dirX * ai.aiStrafeDir * strafeWeight + toCenterY * 0.4;
        const mlen = Math.hypot(mx, my) || 1;
        if (dist <= 102) {
          out.normalAttackHeld = true;
        }
        out.moveX = mx / mlen;
        out.moveY = my / mlen;
      }
    }
  }
}
