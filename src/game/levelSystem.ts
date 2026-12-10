import {soundEngine} from '../audio/soundEngine';
import {AIDifficulty, Fighter, RoosterId} from '../types/game';
import {recalculateFighterStats} from './equipmentSystem';
import {spawnFloatingText, spawnParticles, spawnShockwave} from './vfxEngine';
import {ArenaWorld} from './worldTypes';

export const MAX_MATCH_LEVEL = 15;
export const MAX_INGAME_SKILL_RANK = 5;

/**
 * EXP required to advance from `level` to `level + 1` (Levels 1..15).
 */
export function getMatchExpForNextLevel(level: number): number {
  if (level >= MAX_MATCH_LEVEL) return 9999;
  return 90 + (level - 1) * 32;
}

/**
 * Stat scaling from Hero Match Level (Lv 1 = baseline, Lv 15 = strong late-game power).
 * Purely derived from `matchLevel` inside `recalculateFighterStats` so stats never duplicate.
 */
export function getLevelStatBonus(level: number): {
  attackPct: number;
  hpPct: number;
  armorFlat: number;
  speedFlat: number;
  energyFlat: number;
} {
  const ranks = Math.max(0, Math.min(MAX_MATCH_LEVEL - 1, level - 1));
  return {
    attackPct: ranks * 0.042, // +58.8% AD by Lv 15
    hpPct: ranks * 0.036, // +50.4% HP by Lv 15
    armorFlat: ranks * 2.2, // +30.8 Armor by Lv 15
    speedFlat: ranks * 1.8, // +25 MoveSpeed by Lv 15
    energyFlat: ranks * 2, // +28 Max Energy by Lv 15
  };
}

export function awardMatchExp(
  world: ArenaWorld,
  fighter: Fighter,
  expAmount: number,
  showText = false
): number {
  if (expAmount <= 0 || fighter.matchLevel >= MAX_MATCH_LEVEL) return 0;
  fighter.matchExp += expAmount;

  let levelsGained = 0;
  while (
    fighter.matchLevel < MAX_MATCH_LEVEL &&
    fighter.matchExp >= fighter.matchExpToNext
  ) {
    fighter.matchExp -= fighter.matchExpToNext;
    fighter.matchLevel += 1;
    fighter.skillPoints += 1;
    fighter.matchExpToNext = getMatchExpForNextLevel(fighter.matchLevel);
    levelsGained += 1;
  }

  if (fighter.matchLevel >= MAX_MATCH_LEVEL) {
    fighter.matchExp = fighter.matchExpToNext;
  }

  if (levelsGained > 0) {
    recalculateFighterStats(fighter);
    const healAmt = Math.round(fighter.maxHp * 0.07);
    fighter.hp = Math.min(fighter.maxHp, fighter.hp + healAmt);
    fighter.displayHp = Math.max(fighter.displayHp, fighter.hp);
    fighter.energy = Math.min(fighter.maxEnergy, fighter.energy + 18);

    spawnShockwave(world, {
      x: fighter.x,
      y: fighter.y,
      startRadius: 14,
      maxRadius: 96,
      color: '#FACC15',
      life: 0.34,
      lineWidth: 6,
    });
    spawnParticles(
      world,
      fighter.x,
      fighter.y,
      12,
      ['#FACC15', '#FEF08A', '#FFFFFF'],
      'star',
      85,
      220,
      4,
      8.5,
      0.42,
      {additive: true}
    );
    spawnFloatingText(
      world,
      fighter.x,
      fighter.y - 34,
      `THĂNG CẤP LV.${fighter.matchLevel}!`,
      '#FACC15',
      1.18,
      {isCombo: true}
    );
    if (fighter.id === 'player' || world.mode === 'LOCAL_2P') {
      soundEngine.playPurchase();
    }
    applyAutoSkillUpgrades(world, fighter);
  } else if (showText && expAmount >= 12) {
    spawnFloatingText(
      world,
      fighter.x,
      fighter.y - 16,
      `+${Math.round(expAmount)} EXP`,
      '#38BDF8',
      0.86
    );
  }

  return levelsGained;
}

const HERO_SKILL_UPGRADE_ORDER: Record<RoosterId, number[]> = {
  pyro: [0, 1, 3, 2],
  volt: [0, 3, 1, 2],
  iron: [2, 3, 1, 0],
  gale: [0, 1, 3, 2],
  shadow: [1, 2, 3, 0],
  solar: [2, 3, 1, 0],
};

export function canUpgradeSkillSlot(
  fighter: Pick<Fighter, 'matchLevel' | 'skillPoints' | 'skills'>,
  slotIndex: number
): boolean {
  if (fighter.skillPoints <= 0) return false;
  const slot = fighter.skills[slotIndex];
  if (!slot) return false;
  if (slot.level >= MAX_INGAME_SKILL_RANK) return false;
  // Ultimate (slot 4 / O) unlocks stronger cap progressively: Lv 1-3 -> cap 2, Lv 4 -> 3, Lv 8 -> 4, Lv 11 -> 5
  if (slotIndex === 4) {
    const maxAllowedUlt =
      fighter.matchLevel >= 11 ? 5 : fighter.matchLevel >= 8 ? 4 : fighter.matchLevel >= 4 ? 3 : 2;
    if (slot.level >= maxAllowedUlt) return false;
  }
  return true;
}

export function upgradeInMatchSkillSlot(
  world: ArenaWorld,
  fighter: Fighter,
  slotIndex: number
): boolean {
  if (!canUpgradeSkillSlot(fighter, slotIndex)) return false;
  const slot = fighter.skills[slotIndex];
  slot.level += 1;
  fighter.skillPoints -= 1;

  recalculateFighterStats(fighter);

  spawnShockwave(world, {
    x: fighter.x,
    y: fighter.y,
    startRadius: 12,
    maxRadius: 68,
    color: slot.accentColor,
    life: 0.26,
    lineWidth: 5,
  });
  spawnFloatingText(
    world,
    fighter.x,
    fighter.y - 26,
    `TỰ NÂNG [${slot.key}] ${slot.name} CẤP ${slot.level}!`,
    slot.accentColor,
    1.02
  );
  if (fighter.id === 'player' || world.mode === 'LOCAL_2P') {
    soundEngine.playClick();
  }
  return true;
}

/**
 * Automatically upgrades the highest-priority eligible skill slot whenever skillPoints > 0.
 * Prioritizes Ultimate (slot 4 / O) when its level gate allows, then balances slots 0..3 by hero role.
 */
export function applyAutoSkillUpgrades(world: ArenaWorld, fighter: Fighter): number[] {
  const upgradedSlots: number[] = [];
  const roleOrder = HERO_SKILL_UPGRADE_ORDER[fighter.rooster.id] || [0, 1, 2, 3];

  while (fighter.skillPoints > 0) {
    let chosenSlot: number | null = null;
    if (canUpgradeSkillSlot(fighter, 4)) {
      chosenSlot = 4;
    } else {
      let lowestLv = Infinity;
      for (let i = 0; i < roleOrder.length; i++) {
        const idx = roleOrder[i];
        if (!canUpgradeSkillSlot(fighter, idx)) continue;
        const lv = fighter.skills[idx]?.level ?? MAX_INGAME_SKILL_RANK;
        if (lv < lowestLv) {
          lowestLv = lv;
          chosenSlot = idx;
        }
      }
    }
    if (chosenSlot === null) break;
    if (!upgradeInMatchSkillSlot(world, fighter, chosenSlot)) break;
    upgradedSlots.push(chosenSlot);
  }

  return upgradedSlots;
}

/**
 * AI automatically invests its earned skill points on level-up.
 */
export function stepAiSkillUpgrades(world: ArenaWorld, _difficulty: AIDifficulty): void {
  if (world.enemy.skillPoints <= 0) return;
  applyAutoSkillUpgrades(world, world.enemy);
}
