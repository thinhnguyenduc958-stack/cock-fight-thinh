import {soundEngine} from '../audio/soundEngine';
import {
  EQUIPMENT_MAP,
  MAX_INVENTORY_SLOTS,
  ROOSTER_RECOMMENDED_BUILD,
  SELL_REFUND_RATE,
  SUGGESTED_BUILDS,
} from '../data/equipment';
import {getHeroCombatProfile} from '../data/roosters';
import {AIDifficulty, EquipmentIconId, Fighter} from '../types/game';
import {getLevelStatBonus} from './levelSystem';
import {spawnFloatingText, spawnShockwave} from './vfxEngine';
import {ArenaWorld} from './worldTypes';

export const EQUIPMENT_STAT_CAPS = {
  maxSpeedBonus: 0.45,
  maxAttackSpeedBonus: 0.55,
  maxCritChance: 0.65,
  maxLifesteal: 0.3,
  maxCdr: 0.35,
  maxArmorPen: 0.5,
  maxDamageReduction: 0.35,
  maxMagicResist: 0.55,
  maxReflect: 0.35,
};

/**
 * Pure deterministic stat recalculation from immutable `baseCombatStats + matchLevel + inventory + passive`.
 * Guarantees zero duplicate stat stacking across renders, level-ups, shop opens, buys, and sells.
 */
export function recalculateFighterStats(fighter: Fighter): void {
  const base = fighter.baseCombatStats;
  const lvBonus = getLevelStatBonus(fighter.matchLevel || 1);
  const oldMaxHp = fighter.maxHp;
  const oldMaxEnergy = fighter.maxEnergy;

  let bonusAttack = 0;
  let bonusHp = 0;
  let bonusArmor = 0;
  let bonusEnergy = 0;
  let bonusEnergyRegen = 0;
  let bonusMoveSpeedPct = 0;
  let bonusAttackSpeedPct = 0;
  let bonusCritPct = 0;
  let bonusArmorPenPct = 0;
  let bonusLifestealPct = 0;
  let bonusCdrPct = 0;
  let bonusDamageReductionPct = 0;
  let bonusSkillDamagePct = 0;
  let bonusFlatSkillDamage = 0;
  let bonusMagicResistPct = 0;
  let bonusReflectPct = 0;

  for (let i = 0; i < fighter.inventory.length; i++) {
    const def = EQUIPMENT_MAP[fighter.inventory[i].itemId];
    if (!def) continue;
    const s = def.stats;
    if (s.attack) bonusAttack += s.attack;
    if (s.hp) bonusHp += s.hp;
    if (s.armor) bonusArmor += s.armor;
    if (s.energy) bonusEnergy += s.energy;
    if (s.energyRegen) bonusEnergyRegen += s.energyRegen;
    if (s.moveSpeedPct) bonusMoveSpeedPct += s.moveSpeedPct;
    if (s.attackSpeedPct) bonusAttackSpeedPct += s.attackSpeedPct;
    if (s.critPct) bonusCritPct += s.critPct;
    if (s.armorPenPct) bonusArmorPenPct += s.armorPenPct;
    if (s.lifestealPct) bonusLifestealPct += s.lifestealPct;
    if (s.cdrPct) bonusCdrPct += s.cdrPct;
    if (s.damageReductionPct) bonusDamageReductionPct += s.damageReductionPct;
    if (s.skillDamagePct) bonusSkillDamagePct += s.skillDamagePct;
    if (s.flatSkillDamage) bonusFlatSkillDamage += s.flatSkillDamage;
    if (s.magicResistPct) bonusMagicResistPct += s.magicResistPct;
    if (s.reflectPct) bonusReflectPct += s.reflectPct;
  }

  // Hero Passive: Gale Tailwind (+10% MoveSpeed & +12% AttackSpeed while active)
  const galeTailwindActive = fighter.rooster.id === 'gale' && fighter.passiveActiveTimer > 0;
  if (galeTailwindActive) {
    bonusMoveSpeedPct += 0.1;
    bonusAttackSpeedPct += 0.12;
  }

  // Neutral Boss / Fury Rune buff (+18% Attack, +18% AtkSpd, +10% Lifesteal)
  const bossBuffActive = fighter.bossBuffTimer > 0;
  const bossAtkMult = bossBuffActive ? 1.18 : 1;
  if (bossBuffActive) {
    bonusAttackSpeedPct += 0.18;
    bonusLifestealPct += 0.1;
  }

  const clampedSpeedBonus = Math.min(EQUIPMENT_STAT_CAPS.maxSpeedBonus, bonusMoveSpeedPct);
  const clampedAttackSpeed = Math.min(EQUIPMENT_STAT_CAPS.maxAttackSpeedBonus, bonusAttackSpeedPct);
  const clampedCrit = Math.min(EQUIPMENT_STAT_CAPS.maxCritChance, base.critChance + bonusCritPct);
  const clampedLifesteal = Math.min(EQUIPMENT_STAT_CAPS.maxLifesteal, bonusLifestealPct);
  const clampedCdr = Math.min(EQUIPMENT_STAT_CAPS.maxCdr, bonusCdrPct);
  const clampedArmorPen = Math.min(EQUIPMENT_STAT_CAPS.maxArmorPen, bonusArmorPenPct);
  const clampedDr = Math.min(
    EQUIPMENT_STAT_CAPS.maxDamageReduction,
    base.damageReduction + bonusDamageReductionPct
  );
  const clampedMagicResist = Math.min(EQUIPMENT_STAT_CAPS.maxMagicResist, bonusMagicResistPct);
  const clampedReflect = Math.min(EQUIPMENT_STAT_CAPS.maxReflect, bonusReflectPct);

  const finalMaxHp = Math.round(base.maxHp * (1 + lvBonus.hpPct) + bonusHp);
  const finalMaxEnergy = Math.round(base.maxEnergy + lvBonus.energyFlat + bonusEnergy);
  const finalBaseSpeed = base.moveSpeed + lvBonus.speedFlat;

  fighter.computedStats = {
    attackDamage: Math.round((base.attackDamage * (1 + lvBonus.attackPct) + bonusAttack) * bossAtkMult),
    maxHp: finalMaxHp,
    armor: Math.round(base.armor + lvBonus.armorFlat + bonusArmor),
    moveSpeed: Math.round(finalBaseSpeed * (1 + clampedSpeedBonus)),
    damageReduction: clampedDr,
    energyRegen: Number((base.energyRegen + bonusEnergyRegen).toFixed(1)),
    maxEnergy: finalMaxEnergy,
    critChance: clampedCrit,
    attackSpeedBonus: clampedAttackSpeed,
    armorPenetration: clampedArmorPen,
    lifesteal: clampedLifesteal,
    cooldownReduction: clampedCdr,
    skillDamageBonus: bonusSkillDamagePct,
    flatSkillDamage: bonusFlatSkillDamage,
    magicResist: clampedMagicResist,
    reflectRatio: clampedReflect,
  };

  fighter.maxHp = finalMaxHp;
  if (finalMaxHp > oldMaxHp) {
    fighter.hp = Math.min(finalMaxHp, fighter.hp + (finalMaxHp - oldMaxHp));
    fighter.displayHp = Math.max(fighter.displayHp, fighter.hp);
  } else if (finalMaxHp < oldMaxHp) {
    fighter.hp = Math.max(1, Math.min(fighter.hp, finalMaxHp));
    fighter.displayHp = Math.min(fighter.displayHp, finalMaxHp);
  }

  fighter.maxEnergy = finalMaxEnergy;
  if (finalMaxEnergy > oldMaxEnergy) {
    fighter.energy = Math.min(finalMaxEnergy, fighter.energy + (finalMaxEnergy - oldMaxEnergy));
  } else if (finalMaxEnergy < oldMaxEnergy) {
    fighter.energy = Math.min(fighter.energy, finalMaxEnergy);
  }

  // Update all 5 skill cooldownMax values cleanly from immutable skillBaseCooldowns + rank + CDR
  for (let i = 0; i < fighter.skills.length; i++) {
    const slot = fighter.skills[i];
    const baseCd = fighter.skillBaseCooldowns[i] ?? slot.cooldownMax;
    const rankReduction = 1 - Math.max(0, (slot.level || 1) - 1) * 0.04;
    const nextCdMax = Math.max(0.8, Number((baseCd * rankReduction * (1 - clampedCdr)).toFixed(2)));
    slot.cooldownMax = nextCdMax;
    slot.cooldown = Math.min(slot.cooldown, nextCdMax);
  }

  // Normal attack animation cycle (NO skill cooldown) scales smoothly with hero profile & attackSpeedBonus
  const baseCycle = getHeroCombatProfile(fighter.rooster.id).attackCycleSec;
  const cycleDur = Math.max(0.19, Number((baseCycle / (1 + clampedAttackSpeed)).toFixed(3)));
  fighter.normalAttackCycleDuration = cycleDur;
  fighter.attackCooldownMax = cycleDur;
  fighter.attackCooldown = Math.min(fighter.attackCooldown, cycleDur);
}

export function hasEquipmentItem(fighter: Fighter, itemId: EquipmentIconId): boolean {
  for (let i = 0; i < fighter.inventory.length; i++) {
    if (fighter.inventory[i].itemId === itemId) return true;
  }
  return false;
}

export function getSellValue(purchasePrice: number): number {
  return Math.round(purchasePrice * SELL_REFUND_RATE);
}

export function buyEquipmentItem(
  fighter: Fighter,
  itemId: EquipmentIconId,
  matchElapsedSec: number
): {ok: boolean; reason?: 'UNKNOWN' | 'OWNED' | 'FULL' | 'NO_GOLD'} {
  const def = EQUIPMENT_MAP[itemId];
  if (!def) return {ok: false, reason: 'UNKNOWN'};
  if (hasEquipmentItem(fighter, itemId)) return {ok: false, reason: 'OWNED'};
  if (fighter.inventory.length >= MAX_INVENTORY_SLOTS) return {ok: false, reason: 'FULL'};
  if (fighter.gold < def.price) return {ok: false, reason: 'NO_GOLD'};

  fighter.gold -= def.price;
  fighter.inventory.push({
    itemId: def.id,
    boughtAtSec: matchElapsedSec,
    purchasePrice: def.price,
  });
  fighter.lastPurchasedItemName = def.name;
  fighter.lastPurchasedBannerTimer = 2.0;

  recalculateFighterStats(fighter);
  return {ok: true};
}

export function sellEquipmentItem(
  fighter: Fighter,
  slotIndex: number
): {ok: boolean; refund: number} {
  if (slotIndex < 0 || slotIndex >= fighter.inventory.length) {
    return {ok: false, refund: 0};
  }
  const [removed] = fighter.inventory.splice(slotIndex, 1);
  const refund = getSellValue(removed.purchasePrice);
  fighter.gold += refund;
  recalculateFighterStats(fighter);
  return {ok: true, refund};
}

export function toggleAutoBuy(fighter: Fighter): boolean {
  fighter.autoBuyEnabled = !fighter.autoBuyEnabled;
  return fighter.autoBuyEnabled;
}

/**
 * Automatically buys the next unowned item from the fighter's recommended build order
 * when Auto Buy is ON, gold is sufficient, and inventory has < 6 slots.
 */
export function stepAutoBuyEquipment(
  world: ArenaWorld,
  fighter: Fighter
): EquipmentIconId | null {
  if (!fighter.autoBuyEnabled) return null;
  if (fighter.inventory.length >= MAX_INVENTORY_SLOTS) return null;

  const arch = ROOSTER_RECOMMENDED_BUILD[fighter.rooster.id] || 'fighter';
  const buildIds = SUGGESTED_BUILDS[arch]?.itemIds || [];

  for (let i = 0; i < buildIds.length; i++) {
    const itemId = buildIds[i];
    if (hasEquipmentItem(fighter, itemId)) continue;
    const def = EQUIPMENT_MAP[itemId];
    if (!def) continue;

    if (fighter.gold < def.price) {
      // Wait cleanly for the next recommended item in build order
      return null;
    }

    const res = buyEquipmentItem(fighter, itemId, world.elapsedTime);
    if (res.ok) {
      spawnShockwave(world, {
        x: fighter.x,
        y: fighter.y,
        startRadius: 12,
        maxRadius: 72,
        color: '#FACC15',
        life: 0.28,
        lineWidth: 5,
      });
      spawnFloatingText(
        world,
        fighter.x,
        fighter.y - 24,
        `TỰ MUA: ${def.name.toUpperCase()}`,
        '#FACC15',
        1.0
      );
      if (fighter.id === 'player' || world.mode === 'LOCAL_2P') {
        soundEngine.playPurchase();
      }
      return itemId;
    }
    return null;
  }

  return null;
}

export function awardFighterGold(fighter: Fighter, rawAmount: number): number {
  if (rawAmount <= 0) return 0;
  fighter.goldRemainder += rawAmount;
  const whole = Math.floor(fighter.goldRemainder);
  if (whole <= 0) return 0;
  fighter.goldRemainder -= whole;
  fighter.gold += whole;
  fighter.goldEarnedTotal += whole;
  return whole;
}

/**
 * AI tactical item buyer. Reads ONLY AI's own visible state (own HP, recent damage, gold, rooster, distance to target).
 * Never inspects player's equipped items or cheats gold.
 */
export function stepAiEquipmentShopping(world: ArenaWorld, difficulty: AIDifficulty): void {
  const ai = world.enemy;
  if (ai.inventory.length >= MAX_INVENTORY_SLOTS) return;
  if (ai.aiShopTimer > 0) return;

  // Higher difficulty evaluates & buys more crisply
  ai.aiShopTimer = difficulty === 'HARD' ? 1.4 : difficulty === 'NORMAL' ? 2.2 : 3.4;

  const hpRatio = ai.hp / Math.max(1, ai.maxHp);
  const recentLossRatio = ai.recentDamageTaken / Math.max(1, ai.maxHp);
  const distToTarget = Math.hypot(world.player.x - ai.x, world.player.y - ai.y);

  const recommendedArch = ROOSTER_RECOMMENDED_BUILD[ai.rooster.id] || 'fighter';
  const basePlan = [...SUGGESTED_BUILDS[recommendedArch].itemIds];

  // Tactical priority queue adjusted dynamically by battle situation
  const priorityList: EquipmentIconId[] = [];

  // 1. Boots early for positioning/kiting if none owned yet
  const hasAnyBoots =
    hasEquipmentItem(ai, 'giay_cuong_phong') ||
    hasEquipmentItem(ai, 'giay_than_toc') ||
    hasEquipmentItem(ai, 'giay_anh_bo');
  if (!hasAnyBoots) {
    if (distToTarget > 175 || difficulty === 'HARD') {
      priorityList.push(basePlan[0]);
    } else {
      priorityList.push('giay_cuong_phong', 'giay_than_toc');
    }
  }

  // 2. Taking heavy damage / low HP -> prioritize defensive sustain
  if (hpRatio < 0.56 || recentLossRatio > 0.14) {
    priorityList.push(
      'giap_thien_thach',
      'khien_ho_menh',
      'ao_choang_bat_diet',
      'giap_gai',
      'huyet_kiem'
    );
  }

  // 3. Need burst/damage or ahead on tempo -> offensive & penetration items
  if (ai.inventory.length >= 1 && (hpRatio >= 0.5 || difficulty === 'HARD')) {
    priorityList.push(
      'kiem_cuong_phong',
      'riu_hoa_long',
      'thuong_xuyen_giap',
      'cung_sam_set',
      'linh_thach_huy_diet'
    );
  }

  // 4. Fill remaining slots from recommended build & late-game revive
  for (const id of basePlan) {
    priorityList.push(id);
  }
  if (difficulty === 'HARD' && ai.inventory.length >= 4) {
    priorityList.push('phuong_hoang_tai_sinh');
  }

  // Easy AI buys greedily as soon as it can afford simple items; Hard AI saves briefly for stronger Tier-3 pieces
  for (const itemId of priorityList) {
    if (hasEquipmentItem(ai, itemId)) continue;
    const def = EQUIPMENT_MAP[itemId];
    if (!def) continue;

    if (ai.gold >= def.price) {
      // Easy AI occasionally skips smart defensive picks to stay approachable
      if (difficulty === 'EASY' && def.tier === 3 && Math.random() < 0.45) {
        continue;
      }
      const res = buyEquipmentItem(ai, itemId, world.elapsedTime);
      if (res.ok) return;
    } else if (difficulty === 'HARD' && ai.gold >= def.price * 0.72) {
      // Save gold briefly for a core priority Tier-3 item rather than settling
      return;
    }
  }
}
