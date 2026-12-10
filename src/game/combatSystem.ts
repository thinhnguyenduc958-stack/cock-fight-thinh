import {soundEngine} from '../audio/soundEngine';
import {getHeroCombatProfile} from '../data/roosters';
import {
  Fighter,
  HazardZone,
  Projectile,
  ShadowClone,
  TelegraphEffect,
} from '../types/game';
import {
  awardFighterGold,
  hasEquipmentItem,
  recalculateFighterStats,
} from './equipmentSystem';
import {awardMatchExp} from './levelSystem';
import {
  damageBoss,
  resolveBossFighterCollision,
  resolveObstacleCollisions,
} from './mapObjectsSystem';
import {
  applyOffensiveHitPassive,
  onFighterDodgePassive,
  onFighterNormalFinisherPassive,
  onFighterSkillCastPassive,
  updateFighterPassiveTimers,
} from './passiveSystem';
import {
  executeCharacterSkill,
  getRoosterSkillBySlot,
  resolveTelegraphPayload,
} from './skills/registry';
import {
  spawnFloatingText,
  spawnLightningBolt,
  spawnParticles,
  spawnShockwave,
  spawnSlash,
  spawnTrailNode,
  triggerCameraZoom,
  triggerScreenFlash,
  triggerShake,
} from './vfxEngine';
import {
  ARENA_CENTER_X,
  ARENA_CENTER_Y,
  ARENA_RADIUS,
  ArenaWorld,
  FighterCommand,
} from './worldTypes';

function triggerHaptic(world: ArenaWorld, ms: number): void {
  if (!world.vibrationEnabled) return;
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(ms);
    } catch {
      // Ignore
    }
  }
}

export function spawnProjectilePooled(
  world: ArenaWorld,
  opts: Omit<Projectile, 'id' | 'prevX' | 'prevY' | 'hasHit' | 'trailTimer'>
): void {
  let pr: Projectile;
  if (world.projectiles.length >= 28) {
    pr = world.projectiles.shift()!;
  } else {
    pr = world.projectilePool.pop() || {
      id: 0,
      ownerId: 'player',
      skillId: '',
      style: 'fireball',
      x: 0,
      y: 0,
      prevX: 0,
      prevY: 0,
      vx: 0,
      vy: 0,
      radius: 12,
      damage: 20,
      knockback: 200,
      life: 1,
      maxLife: 1,
      color: '#FFFFFF',
      coreColor: '#FFFFFF',
      homingTurnRate: 0,
      pierce: false,
      hasHit: false,
      stunDuration: 0,
      slowDuration: 0,
      explodeRadius: 0,
      trailTimer: 0,
    };
  }
  pr.id = world.nextEntityId++;
  pr.ownerId = opts.ownerId;
  pr.skillId = opts.skillId;
  pr.style = opts.style;
  pr.x = opts.x;
  pr.y = opts.y;
  pr.prevX = opts.x;
  pr.prevY = opts.y;
  pr.vx = opts.vx;
  pr.vy = opts.vy;
  pr.radius = opts.radius;
  pr.damage = opts.damage;
  pr.knockback = opts.knockback;
  pr.life = opts.life;
  pr.maxLife = opts.maxLife;
  pr.color = opts.color;
  pr.coreColor = opts.coreColor;
  pr.homingTurnRate = opts.homingTurnRate;
  pr.pierce = opts.pierce;
  pr.hasHit = false;
  pr.stunDuration = opts.stunDuration;
  pr.slowDuration = opts.slowDuration;
  pr.rootDuration = opts.rootDuration ?? 0;
  pr.knockupDuration = opts.knockupDuration ?? 0;
  pr.explodeRadius = opts.explodeRadius;
  pr.trailTimer = 0;
  world.projectiles.push(pr);
}

export function spawnHazardZonePooled(
  world: ArenaWorld,
  opts: Omit<HazardZone, 'id' | 'tickTimer'>
): void {
  let hz: HazardZone;
  if (world.hazardZones.length >= 18) {
    hz = world.hazardZones.shift()!;
  } else {
    hz = world.hazardZonePool.pop() || {
      id: 0,
      ownerId: 'player',
      skillId: '',
      kind: 'flame_trail',
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      angle: 0,
      radius: 50,
      length: 0,
      life: 1,
      maxLife: 1,
      tickInterval: 0.4,
      tickTimer: 0,
      damagePerTick: 10,
      knockback: 40,
      pullForce: 0,
      slowDuration: 0,
      stunDuration: 0,
      rootDuration: 0,
      knockupDuration: 0,
      color: '#F97316',
      secondaryColor: '#FDE047',
    };
  }
  hz.id = world.nextEntityId++;
  hz.ownerId = opts.ownerId;
  hz.skillId = opts.skillId;
  hz.kind = opts.kind;
  hz.x = opts.x;
  hz.y = opts.y;
  hz.vx = opts.vx;
  hz.vy = opts.vy;
  hz.angle = opts.angle;
  hz.radius = opts.radius;
  hz.length = opts.length;
  hz.life = opts.life;
  hz.maxLife = opts.maxLife;
  hz.tickInterval = opts.tickInterval;
  hz.tickTimer = 0.08;
  hz.damagePerTick = opts.damagePerTick;
  hz.knockback = opts.knockback;
  hz.pullForce = opts.pullForce;
  hz.slowDuration = opts.slowDuration;
  hz.stunDuration = opts.stunDuration;
  hz.rootDuration = opts.rootDuration ?? 0;
  hz.knockupDuration = opts.knockupDuration ?? 0;
  hz.color = opts.color;
  hz.secondaryColor = opts.secondaryColor;
  world.hazardZones.push(hz);
}

export function spawnTelegraphPooled(
  world: ArenaWorld,
  opts: Omit<TelegraphEffect, 'id'>
): void {
  let tg: TelegraphEffect;
  if (world.telegraphs.length >= 14) {
    tg = world.telegraphs.shift()!;
  } else {
    tg = world.telegraphPool.pop() || {
      id: 0,
      ownerId: 'player',
      skillId: '',
      shape: 'circle',
      x: 0,
      y: 0,
      angle: 0,
      radius: 80,
      length: 0,
      width: 0,
      life: 0.3,
      maxLife: 0.3,
      color: '#F97316',
      payloadKind: '',
      damage: 30,
      knockback: 200,
      stunDuration: 0,
      rootDuration: 0,
      knockupDuration: 0,
      followOwner: false,
      trackTarget: false,
      extraCount: 0,
    };
  }
  tg.id = world.nextEntityId++;
  tg.ownerId = opts.ownerId;
  tg.skillId = opts.skillId;
  tg.shape = opts.shape;
  tg.x = opts.x;
  tg.y = opts.y;
  tg.angle = opts.angle;
  tg.radius = opts.radius;
  tg.length = opts.length;
  tg.width = opts.width;
  tg.life = opts.life;
  tg.maxLife = opts.maxLife;
  tg.color = opts.color;
  tg.payloadKind = opts.payloadKind;
  tg.damage = opts.damage;
  tg.knockback = opts.knockback;
  tg.stunDuration = opts.stunDuration;
  tg.rootDuration = opts.rootDuration ?? 0;
  tg.knockupDuration = opts.knockupDuration ?? 0;
  tg.followOwner = opts.followOwner;
  tg.trackTarget = opts.trackTarget;
  tg.extraCount = opts.extraCount;
  world.telegraphs.push(tg);
}

export function spawnCloneEntity(
  world: ArenaWorld,
  opts: Omit<ShadowClone, 'id' | 'prevX' | 'prevY'>
): void {
  if (world.clones.length >= 4) {
    world.clones.shift();
  }
  world.clones.push({
    ...opts,
    id: world.nextEntityId++,
    prevX: opts.x,
    prevY: opts.y,
  });
}

function resolveComboChainText(prevAction: string | null, nextAction: string): string {
  if (!prevAction) return '';
  if (prevAction === 'DODGE' && nextAction !== 'DODGE') return 'NÉ PHẢN CÔNG!';
  if (prevAction.includes('_J_') && !nextAction.includes('_J_')) return 'LIÊN KÍCH KỸ NĂNG!';
  if (prevAction !== nextAction) return 'LIÊN HOÀN!';
  return '';
}

function emitImpactEffect(
  world: ArenaWorld,
  attacker: Fighter,
  defender: Fighter,
  actionTag: string,
  dmg: number,
  isCrit: boolean,
  isSkill: boolean,
  knockbackForce: number
): void {
  const dx = defender.x - attacker.x;
  const dy = defender.y - attacker.y;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = dx / dist;
  const ny = dy / dist;
  const impactAngle = Math.atan2(ny, nx);
  const contactX = (attacker.x + defender.x) * 0.5;
  const contactY = (attacker.y + defender.y) * 0.5;

  defender.vx += nx * knockbackForce;
  defender.vy += ny * knockbackForce;
  if (knockbackForce >= 120) {
    defender.knockbackTimer = Math.max(
      defender.knockbackTimer,
      knockbackForce >= 180 ? 0.15 : 0.1
    );
  }
  defender.recoilX = nx * (isSkill || isCrit ? 9.5 : 5);
  defender.recoilY = ny * (isSkill || isCrit ? 9.5 : 5);

  defender.hitFlashTimer = isSkill || isCrit ? 0.095 : 0.055;
  defender.squashTimer = 0.12;
  defender.hitFlashColor =
    actionTag.includes('VOLT')
      ? '#7DD3FC'
      : actionTag.includes('PYRO')
        ? '#FDBA74'
        : actionTag.includes('GALE')
          ? '#A7F3D0'
          : actionTag.includes('SHADOW')
            ? '#E9D5FF'
            : actionTag.includes('SOLAR')
              ? '#FEF08A'
              : '#FFFFFF';

  if (defender.shieldTimer > 0) {
    defender.shieldHitTimer = 0.26;
    defender.shieldHitAngle = Math.atan2(attacker.y - defender.y, attacker.x - defender.x);
    spawnShockwave(world, {
      x: defender.x + Math.cos(defender.shieldHitAngle) * (defender.radius + 8),
      y: defender.y + Math.sin(defender.shieldHitAngle) * (defender.radius + 8),
      startRadius: 8,
      maxRadius: 54,
      color: '#93C5FD',
      life: 0.22,
      lineWidth: 5,
    });
    soundEngine.playShieldBlock();
  }

  const isHeavy = isSkill || isCrit;
  spawnShockwave(world, {
    x: contactX,
    y: contactY,
    startRadius: isHeavy ? 14 : 9,
    maxRadius: isHeavy ? 78 : 48,
    color: isCrit ? '#FACC15' : attacker.rooster.palette.accent,
    life: isHeavy ? 0.25 : 0.17,
    lineWidth: isHeavy ? 6.5 : 4,
  });

  spawnParticles(
    world,
    defender.x,
    defender.y,
    isHeavy ? 8 : 5,
    [defender.rooster.palette.body, defender.rooster.palette.belly, defender.rooster.palette.accent],
    'feather',
    85,
    220,
    5,
    10,
    0.5,
    {angleCenter: impactAngle, spread: 2.0, drag: 0.06}
  );
  spawnParticles(
    world,
    contactX,
    contactY,
    isHeavy ? 8 : 4,
    ['#FDE047', attacker.rooster.palette.accent, '#FFFFFF'],
    'star',
    100,
    240,
    3.5,
    7.5,
    0.28,
    {angleCenter: impactAngle, spread: 2.2, additive: true}
  );

  const label =
    defender.shieldTimer > 0
      ? `KHIÊN -${dmg}`
      : isCrit
        ? `CHÍ MẠNG -${dmg}!`
        : `-${dmg}`;
  const textColor =
    defender.shieldTimer > 0 ? '#93C5FD' : isCrit ? '#FACC15' : '#FFFFFF';
  spawnFloatingText(
    world,
    defender.x,
    defender.y,
    label,
    textColor,
    isCrit ? 1.24 : isSkill ? 1.08 : 0.96
  );

  if (attacker.comboCount >= 2) {
    const comboColor =
      attacker.comboCount >= 4
        ? '#38BDF8'
        : attacker.comboCount === 3
          ? '#F97316'
          : '#FDE047';
    const comboText = attacker.comboChainLabel
      ? `${attacker.comboChainLabel} x${attacker.comboCount}`
      : `COMBO x${attacker.comboCount}!`;
    spawnFloatingText(
      world,
      attacker.x,
      attacker.y - 32,
      comboText,
      comboColor,
      Math.min(1.32, 1.02 + (attacker.comboCount - 2) * 0.07),
      {isCombo: true}
    );
    soundEngine.playCombo(attacker.comboCount);
  }

  if (isCrit || knockbackForce >= 260) {
    soundEngine.playHeavyHit();
  } else {
    soundEngine.playHit(false);
  }
  triggerShake(world, isCrit || isSkill ? 7.5 : 2.5, isCrit || isSkill ? 0.18 : 0.08);

  if (isCrit) {
    triggerScreenFlash(world, '#FEF08A', 0.14, 0.07);
  }
  if (!world.koPendingWinner && !world.reducedMotion) {
    const hitStopDur = isCrit ? 0.085 : isSkill ? 0.055 : 0.032;
    world.hitStopTimer = Math.min(0.115, Math.max(world.hitStopTimer, hitStopDur));
  }

  if (isCrit || attacker.comboCount >= 3 || isSkill) {
    world.crowdExcitementTimer = Math.max(world.crowdExcitementTimer, 1.4);
  }
  if (defender.id === 'player' || world.mode === 'LOCAL_2P' || isCrit) {
    triggerHaptic(world, isCrit ? 32 : 16);
  }
}

const BASE_COMBAT_DAMAGE_SCALE = 0.35;

export function applyDamage(
  world: ArenaWorld,
  attacker: Fighter,
  defender: Fighter,
  rawDamage: number,
  knockbackForce: number,
  actionTag: string,
  isSkill = false,
  forceCrit = false,
  stunDuration = 0,
  slowDuration = 0,
  isProc = false,
  rootDuration = 0,
  knockupDuration = 0,
  isNormalFinisher = false
): boolean {
  if (defender.invulnerableTimer > 0) {
    spawnFloatingText(world, defender.x, defender.y, 'MIỄN THƯƠNG!', '#FDE047', 0.95);
    return false;
  }
  if (defender.dodgeInvulnTimer > 0) {
    if (defender.perfectDodgeCooldown <= 0) {
      defender.perfectDodgeCooldown = 1.25;
      defender.dodgeCounterTimer = 1.8;
      defender.rage = Math.min(defender.maxRage, defender.rage + 22);
      if (defender.id === 'player') {
        world.stats.perfectDodges += 1;
      } else {
        world.stats.p2PerfectDodges += 1;
      }
      awardMatchExp(world, defender, 12, false);
      spawnFloatingText(world, defender.x, defender.y - 18, 'NÉ HOÀN HẢO!', '#38BDF8', 1.1, {
        isCombo: true,
      });
      spawnShockwave(world, {
        x: defender.x,
        y: defender.y,
        startRadius: 14,
        maxRadius: 88,
        color: '#38BDF8',
        life: 0.24,
        lineWidth: 5,
      });
      soundEngine.playPerfectDodge();
      if (!world.koPendingWinner && !world.reducedMotion) {
        world.slowMoTimer = Math.max(world.slowMoTimer, 0.14);
      }
    }
    return false;
  }

  let passiveBonuses = {damageMultBonus: 0, extraCritChance: 0, extraArmorPen: 0};
  if (!isProc) {
    passiveBonuses = applyOffensiveHitPassive(
      world,
      attacker,
      defender,
      isSkill,
      isNormalFinisher,
      (procRaw, procTag, procStun) => {
        applyDamage(
          world,
          attacker,
          defender,
          procRaw,
          75,
          procTag,
          true,
          false,
          procStun,
          0,
          true
        );
      }
    );
  }

  let counterMult = 1;
  if (!isProc && attacker.dodgeCounterTimer > 0) {
    counterMult = 1.22;
    attacker.dodgeCounterTimer = 0;
    spawnFloatingText(world, attacker.x, attacker.y - 24, 'PHẢN CÔNG!', '#FACC15', 1.08);
  }

  const shadowStealthCrit =
    attacker.rooster.id === 'shadow' && attacker.stealthTimer > 0 ? 0.25 : 0;
  const isCrit =
    !isProc &&
    (forceCrit ||
      Math.random() <
        attacker.computedStats.critChance + shadowStealthCrit + passiveBonuses.extraCritChance);
  const critMult = isCrit ? 1.42 : 1;
  const shieldMult = defender.shieldTimer > 0 ? 0.45 : 1;
  // Hero Passive: Iron Armor takes 8% less damage from skills
  const ironSkillMitigation = isSkill && defender.rooster.id === 'iron' ? 0.92 : 1;

  const chainText =
    !isProc && attacker.comboResetTimer > 0
      ? resolveComboChainText(attacker.lastComboAction, actionTag)
      : '';
  const comboStep = attacker.comboResetTimer > 0 ? attacker.comboCount + 1 : 1;
  const comboMult = !isProc && comboStep >= 2 ? Math.min(1.2, 1 + (comboStep - 1) * 0.05) : 1;

  const recentRatio = defender.recentDamageTaken / Math.max(1, defender.maxHp);
  const comboDamping =
    recentRatio > 0.3
      ? 0.5
      : recentRatio > 0.2
        ? 0.68
        : recentRatio > 0.12
          ? 0.85
          : 1;

  // Apply flat & percentage skill damage bonuses from equipment + hero passive bonus
  const scaledRaw =
    (rawDamage + (isSkill && !isProc ? attacker.computedStats.flatSkillDamage : 0)) *
    BASE_COMBAT_DAMAGE_SCALE *
    (1 + passiveBonuses.damageMultBonus) *
    counterMult *
    (isSkill ? 1 + attacker.computedStats.skillDamageBonus : 1);

  // Armor & Armor Penetration calculation
  const effectiveArmorPen = Math.min(
    0.72,
    attacker.computedStats.armorPenetration + passiveBonuses.extraArmorPen
  );
  const effectiveArmor = Math.max(0, defender.computedStats.armor * (1 - effectiveArmorPen));
  const armorFactor = 100 / (100 + effectiveArmor);
  const magicResistFactor = isSkill ? 1 - defender.computedStats.magicResist * 0.45 : 1;

  const uncappedDmg = Math.round(
    scaledRaw *
      critMult *
      comboMult *
      comboDamping *
      armorFactor *
      magicResistFactor *
      ironSkillMitigation *
      (1 - defender.computedStats.damageReduction) *
      shieldMult
  );
  const maxSingleHitCap = Math.round(defender.maxHp * 0.18);
  const dmg = Math.min(maxSingleHitCap, Math.max(6, uncappedDmg));

  defender.hp = Math.max(0, defender.hp - dmg);
  defender.displayHpDelayTimer = 0.3;
  defender.recentDamageTaken += dmg;
  defender.comboDecayTimer = 2.6;

  // Crowd Control & Anti-Stunlock Diminishing Returns
  const ccScale = Math.max(0.45, 1 - defender.computedStats.magicResist);
  const hasHardCc = stunDuration > 0 || rootDuration > 0 || knockupDuration > 0;
  if (hasHardCc) {
    if (defender.ccImmuneTimer > 0) {
      spawnFloatingText(world, defender.x, defender.y - 18, 'KHÁNG KHỐNG CHẾ!', '#E2E8F0', 0.92);
    } else {
      const diminishFactor =
        defender.ccChainCount === 0 ? 1 : defender.ccChainCount === 1 ? 0.72 : 0.45;
      const shieldCcFactor = defender.shieldTimer > 0 ? 0.45 : 1;
      const finalScale = ccScale * diminishFactor * shieldCcFactor;

      if (stunDuration > 0) {
        defender.stunTimer = Math.max(defender.stunTimer, stunDuration * finalScale);
      }
      if (rootDuration > 0) {
        defender.rootTimer = Math.max(defender.rootTimer, rootDuration * finalScale);
        spawnFloatingText(world, defender.x, defender.y - 14, 'TRÓI CHÂN!', '#C084FC', 0.94);
      }
      if (knockupDuration > 0) {
        const kDur = Math.max(0.24, knockupDuration * finalScale);
        defender.knockupTimer = Math.max(defender.knockupTimer, kDur);
        defender.knockupVz = Math.max(defender.knockupVz, 210 + kDur * 210);
        spawnFloatingText(world, defender.x, defender.y - 20, 'HẤT TUNG!', '#FACC15', 0.98);
      }

      defender.ccChainCount += 1;
      defender.ccDiminishTimer = 4.0;
      if (defender.ccChainCount >= 3) {
        defender.ccImmuneTimer = 1.6;
        defender.ccChainCount = 0;
      }
    }
  }
  if (slowDuration > 0) {
    defender.slowTimer = Math.max(defender.slowTimer, slowDuration * ccScale);
  }

  const gain = isProc ? 0 : isSkill ? 3 : isNormalFinisher ? 14 : 10;
  if (gain > 0) {
    attacker.energy = Math.min(attacker.maxEnergy, attacker.energy + gain);
  }
  defender.energy = Math.min(defender.maxEnergy, defender.energy + 5);

  const isUltimateHit =
    actionTag.includes('_O_') ||
    actionTag.includes('PHOENIX') ||
    actionTag.includes('THUNDER_GOD') ||
    actionTag.includes('IRON_EMPEROR') ||
    actionTag.includes('TEMPEST_GOD') ||
    actionTag.includes('ECLIPSE') ||
    actionTag.includes('SUNBIRD');
  if (!isProc && !isUltimateHit && attacker.rageHitCooldown <= 0 && dmg > 0) {
    attacker.rageHitCooldown = 0.25;
    const rageGain = isNormalFinisher ? 14 : isSkill ? 11 : 10;
    attacker.rage = Math.min(attacker.maxRage, attacker.rage + rageGain);
  }
  if (defender.rageHurtCooldown <= 0 && dmg > 0) {
    defender.rageHurtCooldown = 0.35;
    defender.rage = Math.min(defender.maxRage, defender.rage + 7);
  }

  if (!isProc) {
    if (attacker.comboResetTimer > 0) {
      attacker.comboCount += 1;
    } else {
      attacker.comboCount = 1;
    }
    attacker.comboResetTimer = 2.3;
    attacker.lastComboAction = actionTag;
    attacker.comboChainLabel = chainText;
  }

  // Lifesteal heal on real combat hits
  if (!isProc && attacker.computedStats.lifesteal > 0 && attacker.hp > 0 && attacker.hp < attacker.maxHp) {
    const lifestealAmt = Math.min(
      attacker.maxHp - attacker.hp,
      Math.max(1, Math.round(dmg * attacker.computedStats.lifesteal))
    );
    if (lifestealAmt > 0) {
      attacker.hp += lifestealAmt;
      if (lifestealAmt >= 6) {
        spawnFloatingText(world, attacker.x, attacker.y + 6, `+${lifestealAmt}`, '#4ADE80', 0.85);
      }
    }
  }

  // Passive: Lưỡi Hái Linh Hồn (+7 Energy per hit, 0.5s ICD)
  if (!isProc && attacker.soulHarvestCooldown <= 0 && hasEquipmentItem(attacker, 'luoi_hai_linh_hon')) {
    attacker.soulHarvestCooldown = 0.5;
    attacker.energy = Math.min(attacker.maxEnergy, attacker.energy + 7);
  }

  // Track match stats & award damage gold + Match EXP
  if (attacker.id === 'player') {
    world.stats.damageDealt += dmg;
    if (!isProc) world.stats.hitsLanded += 1;
    world.stats.maxCombo = Math.max(world.stats.maxCombo, attacker.comboCount);
  } else {
    world.stats.damageTaken += dmg;
    world.stats.p2DamageDealt += dmg;
    if (!isProc) world.stats.p2HitsLanded += 1;
    world.stats.p2MaxCombo = Math.max(world.stats.p2MaxCombo, attacker.comboCount);
  }

  awardFighterGold(attacker, dmg * 0.44);
  if (!isProc) {
    awardMatchExp(world, attacker, dmg * 0.08 + (isSkill ? 12 : 7), false);
  }

  // One-time combat gold milestones
  const dmgSoFar = attacker.id === 'player' ? world.stats.damageDealt : world.stats.p2DamageDealt;
  if (dmgSoFar >= 800 && !attacker.achievedMilestones.includes('dmg800')) {
    attacker.achievedMilestones.push('dmg800');
    awardFighterGold(attacker, 100);
    spawnFloatingText(world, attacker.x, attacker.y - 24, '+100 VÀNG!', '#FACC15', 1.0);
  }
  if (dmgSoFar >= 1600 && !attacker.achievedMilestones.includes('dmg1600')) {
    attacker.achievedMilestones.push('dmg1600');
    awardFighterGold(attacker, 120);
    spawnFloatingText(world, attacker.x, attacker.y - 24, '+120 VÀNG!', '#FACC15', 1.04);
  }
  if (attacker.comboCount >= 4 && !attacker.achievedMilestones.includes('combo4')) {
    attacker.achievedMilestones.push('combo4');
    awardFighterGold(attacker, 80);
    spawnFloatingText(world, attacker.x, attacker.y - 28, 'LIÊN KÍCH +80G!', '#FACC15', 1.0);
  }

  emitImpactEffect(world, attacker, defender, actionTag, dmg, isCrit, isSkill, knockbackForce);

  // Passive: Cung Sấm Sét (28% chance chain lightning bonus hit, 1.2s ICD, non-recursive)
  if (
    !isProc &&
    defender.hp > 0 &&
    attacker.lightningProcCooldown <= 0 &&
    hasEquipmentItem(attacker, 'cung_sam_set') &&
    Math.random() < 0.28
  ) {
    attacker.lightningProcCooldown = 1.2;
    spawnLightningBolt(world, attacker.x, attacker.y, defender.x, defender.y, '#38BDF8', 0.26, 4.5, 18, 1);
    spawnShockwave(world, {
      x: defender.x,
      y: defender.y,
      startRadius: 10,
      maxRadius: 56,
      color: '#7DD3FC',
      life: 0.2,
      lineWidth: 4,
    });
    soundEngine.playSkillSfx('lightning');
    applyDamage(world, attacker, defender, 88, 70, 'ITEM_CUNG_SAM_SET', true, false, 0.15, 0, true);
  }

  // Passive: Giáp Gai (reflect % damage to attacker on non-proc hit, 0.25s ICD)
  if (
    !isProc &&
    defender.computedStats.reflectRatio > 0 &&
    defender.reflectCooldown <= 0 &&
    attacker.hp > 0 &&
    attacker.invulnerableTimer <= 0
  ) {
    defender.reflectCooldown = 0.25;
    const reflectDmg = Math.min(32, Math.max(4, Math.round(dmg * defender.computedStats.reflectRatio)));
    attacker.hp = Math.max(1, attacker.hp - reflectDmg);
    spawnFloatingText(world, attacker.x, attacker.y - 12, `PHẢN -${reflectDmg}`, '#C084FC', 0.88);
    spawnParticles(world, attacker.x, attacker.y, 4, ['#C084FC', '#F472B6'], 'spark', 40, 120, 3, 5, 0.22);
  }

  // Passive: Áo Choàng Bất Diệt (auto shield when HP drops <= 35%, 28s ICD)
  if (
    defender.hp > 0 &&
    defender.hp <= defender.maxHp * 0.35 &&
    defender.immortalShieldCooldown <= 0 &&
    hasEquipmentItem(defender, 'ao_choang_bat_diet')
  ) {
    defender.immortalShieldCooldown = 28;
    defender.shieldTimer = Math.max(defender.shieldTimer, 3.0);
    defender.shieldMaxTimer = Math.max(defender.shieldMaxTimer, 3.0);
    spawnShockwave(world, {
      x: defender.x,
      y: defender.y,
      startRadius: 18,
      maxRadius: 112,
      color: '#60A5FA',
      life: 0.32,
      lineWidth: 6,
    });
    spawnFloatingText(world, defender.x, defender.y - 26, 'LÁ CHẮN BẤT DIỆT!', '#93C5FD', 1.15);
    soundEngine.playShieldBlock();
  }

  // Passive: Phượng Hoàng Tái Sinh (revive once per 95s cooldown on lethal hit)
  if (
    defender.hp <= 0 &&
    defender.phoenixReviveCooldown <= 0 &&
    hasEquipmentItem(defender, 'phuong_hoang_tai_sinh')
  ) {
    defender.phoenixReviveCooldown = 95;
    defender.hp = Math.max(1, Math.round(defender.maxHp * 0.42));
    defender.displayHp = defender.hp;
    defender.energy = Math.min(defender.maxEnergy, Math.round(defender.maxEnergy * 0.5));
    defender.invulnerableTimer = 1.0;
    defender.stunTimer = 0;
    defender.slowTimer = 0;

    // Knock attacker back cleanly during rebirth burst
    const pdx = attacker.x - defender.x;
    const pdy = attacker.y - defender.y;
    const pdist = Math.hypot(pdx, pdy) || 1;
    attacker.vx += (pdx / pdist) * 340;
    attacker.vy += (pdy / pdist) * 340;

    // Award takedown bounty to attacker
    awardFighterGold(attacker, 180);

    spawnShockwave(world, {
      x: defender.x,
      y: defender.y,
      startRadius: 20,
      maxRadius: 155,
      color: '#FB923C',
      life: 0.42,
      lineWidth: 8,
    });
    spawnParticles(
      world,
      defender.x,
      defender.y,
      20,
      ['#F97316', '#FDE047', '#FFFFFF'],
      'ember',
      110,
      280,
      5,
      11,
      0.55,
      {additive: true}
    );
    spawnFloatingText(world, defender.x, defender.y - 34, 'PHƯỢNG HOÀNG TÁI SINH!', '#FACC15', 1.32, {
      isCombo: true,
    });
    triggerScreenFlash(world, '#FDE047', 0.25, 0.18);
    triggerShake(world, 10, 0.24);
    soundEngine.playSkillSfx('fire');
    return true;
  }

  if (defender.hp <= 0 && !world.koPendingWinner) {
    if (world.mode === 'TRAINING') {
      defender.hp = defender.maxHp;
      defender.displayHp = defender.maxHp;
      defender.displayHpDelayTimer = 0;
      defender.stunTimer = 0;
      defender.rootTimer = 0;
      defender.slowTimer = 0;
      spawnShockwave(world, {
        x: defender.x,
        y: defender.y,
        startRadius: 16,
        maxRadius: 96,
        color: '#4ADE80',
        life: 0.28,
        lineWidth: 5,
      });
      spawnFloatingText(world, defender.x, defender.y - 28, 'HỒI PHỤC TẬP LUYỆN!', '#4ADE80', 1.15, {
        isCombo: true,
      });
      return true;
    }
    awardFighterGold(attacker, 180);
    awardMatchExp(world, attacker, 140, true);
    world.koPendingWinner = attacker.id;
    world.hitStopTimer = 0;
    world.slowMoTimer = 0.72;
    world.crowdExcitementTimer = 2.6;
    soundEngine.playKnockout();
    triggerShake(world, 13, 0.3);
    triggerScreenFlash(world, '#FFFFFF', 0.3, 0.16);
    triggerCameraZoom(world, 1.13, defender.x, defender.y, 0.55);
    spawnFloatingText(world, defender.x, defender.y - 38, 'K.O!', '#FACC15', 1.5, {
      isCombo: true,
    });
  }

  return true;
}

export function applyBossDamageToFighter(
  world: ArenaWorld,
  defender: Fighter,
  rawDmg: number,
  knockbackForce: number
): void {
  if (defender.hp <= 0 || defender.invulnerableTimer > 0) return;
  if (defender.dodgeInvulnTimer > 0) {
    if (defender.perfectDodgeCooldown <= 0) {
      defender.perfectDodgeCooldown = 1.25;
      defender.dodgeCounterTimer = 1.6;
      defender.rage = Math.min(defender.maxRage, defender.rage + 15);
      soundEngine.playPerfectDodge();
      spawnFloatingText(world, defender.x, defender.y - 16, 'NÉ ĐÒN BOSS!', '#38BDF8', 0.96);
    }
    return;
  }
  const shieldMult = defender.shieldTimer > 0 ? 0.45 : 1;
  const dmg = Math.max(8, Math.round(rawDmg * (1 - defender.computedStats.damageReduction) * shieldMult));
  defender.hp = Math.max(1, defender.hp - dmg);
  const dx = defender.x - world.boss.x;
  const dy = defender.y - world.boss.y;
  const dist = Math.hypot(dx, dy) || 1;
  defender.vx += (dx / dist) * knockbackForce;
  defender.vy += (dy / dist) * knockbackForce;
  defender.hitFlashTimer = 0.14;
  defender.hitFlashColor = '#F97316';
  spawnFloatingText(world, defender.x, defender.y - 12, `BOSS -${dmg}`, '#FB923C', 1.0);
}

export function applyHealPulse(world: ArenaWorld, actor: Fighter, amountWanted: number): void {
  const missing = Math.max(0, actor.maxHp - actor.hp);
  const actualHeal = Math.min(missing, Math.max(0, amountWanted));
  if (actualHeal > 0) {
    actor.hp = Math.min(actor.maxHp, actor.hp + actualHeal);
    spawnFloatingText(world, actor.x, actor.y + 4, `+${actualHeal} HP`, '#4ADE80', 1.06);
  } else {
    spawnFloatingText(world, actor.x, actor.y + 4, 'ĐẦY HP!', '#86EFAC', 0.95);
  }
  spawnParticles(
    world,
    actor.x,
    actor.y + 6,
    6,
    ['#4ADE80', '#BBF7D0', '#FEF08A'],
    'plus',
    35,
    95,
    5,
    9,
    0.6,
    {angleCenter: -Math.PI / 2, spread: 1.5, gravity: -90, drag: 0.25, additive: true}
  );
}

function buildSkillContext(
  world: ArenaWorld,
  actor: Fighter,
  target: Fighter,
  skillSlotIndex: number
) {
  const def = getRoosterSkillBySlot(actor.rooster.id, skillSlotIndex)!;
  const runtimeSlot = actor.skills[skillSlotIndex];
  const lv = runtimeSlot?.level ?? 1;
  const rankScale = 1 + (lv - 1) * 0.07;

  return {
    world,
    actor,
    target,
    skill: def,
    rankScale,
    applyDamage: (
      atk: Fighter,
      dfn: Fighter,
      raw: number,
      kb: number,
      tag: string,
      isSkill: boolean,
      forceCrit = false,
      stunDur = 0,
      slowDur = 0,
      rootDur = 0,
      knockupDur = 0
    ) =>
      applyDamage(
        world,
        atk,
        dfn,
        raw,
        kb,
        tag,
        isSkill,
        forceCrit,
        stunDur,
        slowDur,
        false,
        rootDur,
        knockupDur
      ),
    applyHeal: (a: Fighter, amt: number) => applyHealPulse(world, a, amt),
    spawnProjectile: (opts: Omit<Projectile, 'id' | 'prevX' | 'prevY' | 'hasHit' | 'trailTimer'>) =>
      spawnProjectilePooled(world, opts),
    spawnHazardZone: (opts: Omit<HazardZone, 'id' | 'tickTimer'>) =>
      spawnHazardZonePooled(world, opts),
    spawnTelegraph: (opts: Omit<TelegraphEffect, 'id'>) =>
      spawnTelegraphPooled(world, opts),
    spawnClone: (opts: Omit<ShadowClone, 'id' | 'prevX' | 'prevY'>) =>
      spawnCloneEntity(world, opts),
    playSkillSfx: (kind: string) => soundEngine.playSkillSfx(kind),
  };
}

export function canActivateSkill(actor: Fighter, slotIndex: number): boolean {
  const slot = actor.skills[slotIndex];
  if (!slot) return false;
  if (actor.stunTimer > 0 || actor.knockupTimer > 0 || actor.dashTimer > 0 || actor.dodgeTimer > 0) {
    return false;
  }
  const def = getRoosterSkillBySlot(actor.rooster.id, slotIndex);
  if (actor.rootTimer > 0 && def && (def.archetype === 'dash' || def.archetype === 'blink')) {
    return false;
  }
  if (slot.cooldown > 0) return false;
  if (slotIndex === 4 && actor.rage < actor.maxRage) return false;
  if (actor.energy < slot.energyCost) return false;
  if (slot.chargesRemaining !== null && slot.chargesRemaining <= 0) return false;
  return true;
}

/**
 * 4-Hit Zero-Cooldown Normal Attack Chain (P1 J, Mobile Attack Button, or P2 Numpad1/M).
 * Paced smoothly by animation cycle & attackSpeedBonus (NO skill cooldown), with hero-distinct Hit-4 flair.
 */
export function performNormalAttack(
  world: ArenaWorld,
  actor: Fighter,
  target: Fighter
): boolean {
  if (
    actor.attackCooldown > 0 ||
    actor.attackWindup > 0 ||
    actor.stunTimer > 0 ||
    actor.knockupTimer > 0 ||
    actor.dashTimer > 0 ||
    actor.dodgeTimer > 0 ||
    actor.castLockTimer > 0
  ) {
    return false;
  }

  const dx = target.x - actor.x;
  const dy = target.y - actor.y;
  const dist = Math.hypot(dx, dy) || 1;
  if (dist < 220) {
    actor.angle = Math.atan2(dy, dx);
  }

  const step = actor.normalAttackStep % 4;
  actor.normalAttackStep = (step + 1) % 4;
  actor.normalComboResetTimer = 1.45;

  const aspScale = 1 + actor.computedStats.attackSpeedBonus;
  const profile = getHeroCombatProfile(actor.rooster.id);
  const cycleDur = Math.max(0.2, profile.attackCycleSec / aspScale);
  actor.attackCooldown = cycleDur;
  actor.attackCooldownMax = cycleDur;
  actor.normalAttackCycleDuration = cycleDur;
  actor.attackWindup = Math.max(0.024, (step === 3 ? 0.052 : 0.038) / aspScale);
  actor.attackActive = Math.max(0.08, 0.11 / aspScale);
  actor.attackHasHit = false;
  actor.squashTimer = 0.12;
  if (actor.id === 'player') {
    world.stats.attacksAttempted += 1;
  } else {
    world.stats.p2AttacksAttempted += 1;
  }

  const lunge = step === 3 ? 165 : 95;
  actor.vx += Math.cos(actor.angle) * lunge;
  actor.vy += Math.sin(actor.angle) * lunge;

  const swingOffsets = [-0.26, 0.26, -0.34, 0];
  const isFinisher = step === 3;
  const heroId = actor.rooster.id;
  const baseArc = heroId === 'iron' ? 0.92 : 0.78;
  spawnSlash(world, {
    x: actor.x + Math.cos(actor.angle) * (isFinisher ? 30 : 24),
    y: actor.y + Math.sin(actor.angle) * (isFinisher ? 30 : 24),
    angle: actor.angle + swingOffsets[step],
    radius: isFinisher ? 78 : 58,
    color: actor.rooster.palette.accent,
    coreColor: isFinisher ? '#FEF08A' : '#FFFFFF',
    life: isFinisher ? 0.22 : 0.14,
    arcSpan: isFinisher ? Math.PI * 1.18 : Math.PI * baseArc,
    thickness: isFinisher ? 15 : 9,
  });

  if (world.quality !== 'low') {
    const pKind =
      heroId === 'pyro'
        ? 'ember'
        : heroId === 'volt'
          ? 'spark'
          : heroId === 'gale'
            ? 'leaf'
            : heroId === 'solar'
              ? 'star'
              : 'shard';
    spawnParticles(
      world,
      actor.x + Math.cos(actor.angle) * 28,
      actor.y + Math.sin(actor.angle) * 28,
      isFinisher ? 6 : 2,
      [actor.rooster.palette.accent, actor.rooster.palette.comb, '#FFFFFF'],
      pKind,
      45,
      145,
      3,
      6.5,
      isFinisher ? 0.28 : 0.18,
      {angleCenter: actor.angle, spread: 1.4, additive: pKind !== 'leaf'}
    );
  }

  if (isFinisher) {
    spawnShockwave(world, {
      x: actor.x + Math.cos(actor.angle) * 24,
      y: actor.y + Math.sin(actor.angle) * 24,
      startRadius: 10,
      maxRadius: 64,
      color: actor.rooster.palette.accent,
      life: 0.2,
      lineWidth: 5,
    });
    if (heroId === 'gale') {
      actor.speedBoostTimer = Math.max(actor.speedBoostTimer, 0.75);
    }
    onFighterNormalFinisherPassive(world, actor, target, (opts) =>
      spawnProjectilePooled(world, opts)
    );
  }

  soundEngine.playSkillSfx(`attack_${actor.rooster.id}`);
  return true;
}

export function tryDodge(
  world: ArenaWorld,
  actor: Fighter,
  dirX: number,
  dirY: number
): boolean {
  // Dodge has ZERO cooldown (dodgeCooldownMax = 0) and supports tap or hold,
  // while invulnerability frames are gated by dodgeIFrameCooldown to prevent infinite invincibility abuse.
  if (
    actor.dodgeTimer > 0 ||
    actor.dashTimer > 0 ||
    actor.stunTimer > 0 ||
    actor.rootTimer > 0 ||
    actor.knockupTimer > 0
  ) {
    return false;
  }
  let dx = dirX;
  let dy = dirY;
  const len = Math.hypot(dx, dy);
  if (len < 0.15) {
    dx = Math.cos(actor.angle);
    dy = Math.sin(actor.angle);
  } else {
    dx /= len;
    dy /= len;
  }

  actor.dodgeDirX = dx;
  actor.dodgeDirY = dy;
  actor.dodgeTimer = 0.2;
  if (actor.dodgeIFrameCooldown <= 0) {
    actor.dodgeInvulnTimer = 0.14;
    actor.dodgeIFrameCooldown = 0.48;
  } else {
    actor.dodgeInvulnTimer = 0;
  }
  actor.dodgeCooldown = 0;
  actor.dodgeCooldownMax = 0;
  actor.castLockTimer = 0;
  actor.angle = Math.atan2(dy, dx);
  actor.squashTimer = 0.2;

  actor.lastComboAction = 'DODGE';
  actor.comboResetTimer = Math.max(actor.comboResetTimer, 1.8);

  if (actor.dodgeGoldCooldown <= 0) {
    actor.dodgeGoldCooldown = 2.5;
    awardFighterGold(actor, 12);
  }
  awardMatchExp(world, actor, 6, false);
  onFighterDodgePassive(world, actor);

  if (hasEquipmentItem(actor, 'giay_anh_bo')) {
    actor.speedBoostTimer = Math.max(actor.speedBoostTimer, 1.5);
  }

  if (actor.id === 'player') {
    world.stats.dodgesDone += 1;
  } else {
    world.stats.p2DodgesDone += 1;
  }

  spawnTrailNode(world, {
    x: actor.x,
    y: actor.y,
    angle: actor.angle,
    radius: actor.radius,
    color: '#38BDF8',
    life: 0.2,
    maxLife: 0.2,
    kind: 'dodge',
  });
  spawnParticles(
    world,
    actor.x,
    actor.y,
    7,
    ['#E2E8F0', actor.rooster.palette.accent],
    'circle',
    55,
    135,
    4,
    8,
    0.3
  );
  soundEngine.playDodge();
  return true;
}

export function tryActivateSkillSlot(
  world: ArenaWorld,
  actor: Fighter,
  target: Fighter,
  slotIndex: number
): boolean {
  if (!canActivateSkill(actor, slotIndex)) return false;
  const slot = actor.skills[slotIndex];
  const def = getRoosterSkillBySlot(actor.rooster.id, slotIndex);
  if (!def) return false;

  actor.energy -= slot.energyCost;
  slot.cooldown = slot.cooldownMax;
  if (slotIndex === 4) {
    actor.rage = 0;
    if (actor.id === 'player') {
      world.stats.ultimatesUsed += 1;
    } else {
      world.stats.p2UltimatesUsed += 1;
    }
    soundEngine.playUltimate();
  }
  if (slot.chargesRemaining !== null) {
    slot.chargesRemaining = Math.max(0, slot.chargesRemaining - 1);
  }

  actor.skillAnimTimer = 0.42;
  actor.activeSkillSlot = slotIndex;
  actor.activeSkillName = def.name;
  actor.activeSkillBannerTimer = 1.45;
  actor.activeSkillBannerColor = def.accentColor;
  if (actor.id === 'player') {
    world.stats.skillsUsed += 1;
  } else {
    world.stats.p2SkillsUsed += 1;
  }
  spawnFloatingText(world, actor.x, actor.y - 16, `${def.name.toUpperCase()}!`, def.accentColor, 1.08);
  triggerHaptic(world, 24);
  actor.squashTimer = 0.22;

  onFighterSkillCastPassive(world, actor, slotIndex);
  awardMatchExp(world, actor, 6, false);

  const ctx = buildSkillContext(world, actor, target, slotIndex);
  executeCharacterSkill(ctx);
  return true;
}

/**
 * Shared CombatSystem command executor used identically by Player 1, Player 2, and AIController.
 */
export function applyFighterCommand(
  world: ArenaWorld,
  actor: Fighter,
  target: Fighter,
  cmd: FighterCommand
): void {
  for (let i = 0; i < cmd.skillSlotsQueued.length; i++) {
    tryActivateSkillSlot(world, actor, target, cmd.skillSlotsQueued[i]);
  }
  if (cmd.attackQueued || cmd.normalAttackHeld) {
    performNormalAttack(world, actor, target);
  }
  if (cmd.dodgeQueued || cmd.dodgeHeld) {
    tryDodge(world, actor, cmd.moveX, cmd.moveY);
  }
}

export function updateFighterTimers(world: ArenaWorld, fighter: Fighter, dt: number): void {
  const prevShield = fighter.shieldTimer;
  const prevWindSpin = fighter.windSpinTimer;

  const wasGaleTailwind = fighter.rooster.id === 'gale' && fighter.passiveActiveTimer > 0;

  fighter.attackCooldown = Math.max(0, fighter.attackCooldown - dt);
  if (fighter.normalComboResetTimer > 0) {
    fighter.normalComboResetTimer -= dt;
    if (fighter.normalComboResetTimer <= 0) {
      fighter.normalAttackStep = 0;
    }
  }
  fighter.dodgeCooldown = 0;
  fighter.dodgeTimer = Math.max(0, fighter.dodgeTimer - dt);
  fighter.dodgeInvulnTimer = Math.max(0, fighter.dodgeInvulnTimer - dt);
  fighter.dodgeIFrameCooldown = Math.max(0, fighter.dodgeIFrameCooldown - dt);
  fighter.dodgeCounterTimer = Math.max(0, fighter.dodgeCounterTimer - dt);
  fighter.skillAnimTimer = Math.max(0, fighter.skillAnimTimer - dt);
  fighter.activeSkillBannerTimer = Math.max(0, fighter.activeSkillBannerTimer - dt);
  if (fighter.skillAnimTimer === 0) {
    fighter.activeSkillSlot = null;
  }
  fighter.castLockTimer = Math.max(0, fighter.castLockTimer - dt);
  fighter.dashTimer = Math.max(0, fighter.dashTimer - dt);
  fighter.fireDashChargeTimer = Math.max(0, fighter.fireDashChargeTimer - dt);
  fighter.fireDashTimer = Math.max(0, fighter.fireDashTimer - dt);

  fighter.rageHitCooldown = Math.max(0, fighter.rageHitCooldown - dt);
  fighter.rageHurtCooldown = Math.max(0, fighter.rageHurtCooldown - dt);
  fighter.perfectDodgeCooldown = Math.max(0, fighter.perfectDodgeCooldown - dt);

  if (fighter.displayHp > fighter.hp) {
    if (fighter.displayHpDelayTimer > 0) {
      fighter.displayHpDelayTimer = Math.max(0, fighter.displayHpDelayTimer - dt);
    } else {
      const drain = Math.max(55 * dt, (fighter.displayHp - fighter.hp) * Math.min(1, dt * 7));
      fighter.displayHp = Math.max(fighter.hp, fighter.displayHp - drain);
    }
  } else {
    fighter.displayHp = fighter.hp;
    fighter.displayHpDelayTimer = 0;
  }

  if (fighter.comboDecayTimer > 0) {
    fighter.comboDecayTimer -= dt;
    if (fighter.comboDecayTimer <= 0) {
      fighter.recentDamageTaken = 0;
    }
  } else if (fighter.recentDamageTaken > 0) {
    fighter.recentDamageTaken = Math.max(0, fighter.recentDamageTaken - fighter.maxHp * 0.14 * dt);
  }

  if (fighter.windSpinTimer > 0) {
    fighter.windSpinTimer = Math.max(0, fighter.windSpinTimer - dt);
    fighter.spinAngle += dt * 28;
    if (world.quality !== 'low') {
      spawnTrailNode(world, {
        x: fighter.x,
        y: fighter.y,
        angle: fighter.spinAngle,
        radius: fighter.radius + 26,
        color: '#10B981',
        secondaryColor: '#A7F3D0',
        life: 0.16,
        maxLife: 0.16,
        kind: 'wind',
      });
    }
    if (prevWindSpin > 0.12 && fighter.windSpinTimer <= 0.12) {
      spawnShockwave(world, {
        x: fighter.x,
        y: fighter.y,
        startRadius: 120,
        maxRadius: 120,
        color: '#34D399',
        life: 0.16,
        lineWidth: 6,
        contract: true,
      });
    }
  }

  if (fighter.healPulsesRemaining > 0) {
    fighter.healPulseTimer -= dt;
    if (fighter.healPulseTimer <= 0) {
      fighter.healPulsesRemaining -= 1;
      fighter.healPulseTimer = 0.32;
      applyHealPulse(world, fighter, fighter.healAmountPerPulse);
      soundEngine.playHealPulse();
    }
  }
  fighter.healingAuraTimer = Math.max(0, fighter.healingAuraTimer - dt);

  fighter.shieldTimer = Math.max(0, fighter.shieldTimer - dt);
  fighter.shieldHitTimer = Math.max(0, fighter.shieldHitTimer - dt);
  if (prevShield > 0 && fighter.shieldTimer === 0) {
    spawnShockwave(world, {
      x: fighter.x,
      y: fighter.y,
      startRadius: fighter.radius + 10,
      maxRadius: 84,
      color: '#93C5FD',
      life: 0.24,
      lineWidth: 4,
      dashed: true,
    });
    soundEngine.playShieldShatter();
  }

  fighter.speedBoostTimer = Math.max(0, fighter.speedBoostTimer - dt);
  fighter.slowTimer = Math.max(0, fighter.slowTimer - dt);
  fighter.rootTimer = Math.max(0, fighter.rootTimer - dt);
  fighter.knockbackTimer = Math.max(0, fighter.knockbackTimer - dt);
  fighter.ccImmuneTimer = Math.max(0, fighter.ccImmuneTimer - dt);
  if (fighter.ccDiminishTimer > 0) {
    fighter.ccDiminishTimer -= dt;
    if (fighter.ccDiminishTimer <= 0) {
      fighter.ccChainCount = 0;
    }
  }
  if (fighter.knockupTimer > 0 || fighter.knockupZ > 0) {
    fighter.knockupTimer = Math.max(0, fighter.knockupTimer - dt);
    fighter.knockupZ += fighter.knockupVz * dt;
    fighter.knockupVz -= 1350 * dt;
    if (fighter.knockupZ <= 0) {
      fighter.knockupZ = 0;
      fighter.knockupVz = 0;
    }
  }

  fighter.stealthTimer = Math.max(0, fighter.stealthTimer - dt);
  fighter.hitFlashTimer = Math.max(0, fighter.hitFlashTimer - dt);
  fighter.stunTimer = Math.max(0, fighter.stunTimer - dt);
  fighter.squashTimer = Math.max(0, fighter.squashTimer - dt);
  fighter.dustTimer = Math.max(0, fighter.dustTimer - dt);
  fighter.animTimer += dt;

  // Equipment & gold timers
  fighter.immortalShieldCooldown = Math.max(0, fighter.immortalShieldCooldown - dt);
  fighter.phoenixReviveCooldown = Math.max(0, fighter.phoenixReviveCooldown - dt);
  fighter.lightningProcCooldown = Math.max(0, fighter.lightningProcCooldown - dt);
  fighter.soulHarvestCooldown = Math.max(0, fighter.soulHarvestCooldown - dt);
  fighter.reflectCooldown = Math.max(0, fighter.reflectCooldown - dt);
  fighter.invulnerableTimer = Math.max(0, fighter.invulnerableTimer - dt);
  fighter.dodgeGoldCooldown = Math.max(0, fighter.dodgeGoldCooldown - dt);
  fighter.lastPurchasedBannerTimer = Math.max(0, fighter.lastPurchasedBannerTimer - dt);
  fighter.aiShopTimer = Math.max(0, fighter.aiShopTimer - dt);

  fighter.passiveGoldTimer -= dt;
  if (fighter.passiveGoldTimer <= 0) {
    fighter.passiveGoldTimer += 0.5;
    awardFighterGold(fighter, 5); // +10 Gold/sec
    awardMatchExp(world, fighter, 6.75, false); // +13.5 EXP/sec passive trickle
  }

  const target = fighter.id === 'player' ? world.enemy : world.player;
  const isMoving = Math.hypot(fighter.vx, fighter.vy) > 35;
  updateFighterPassiveTimers(world, fighter, target, isMoving, dt);

  const isGaleTailwind = fighter.rooster.id === 'gale' && fighter.passiveActiveTimer > 0;
  if (wasGaleTailwind !== isGaleTailwind) {
    recalculateFighterStats(fighter);
  }

  const recoilDecay = Math.exp(-18 * dt);
  fighter.recoilX *= recoilDecay;
  fighter.recoilY *= recoilDecay;

  for (const s of fighter.skills) {
    s.cooldown = Math.max(0, s.cooldown - dt);
  }

  if (fighter.comboResetTimer > 0) {
    fighter.comboResetTimer -= dt;
    if (fighter.comboResetTimer <= 0) {
      fighter.comboCount = 0;
      fighter.lastComboAction = null;
      fighter.comboChainLabel = '';
    }
  }

  fighter.energy = Math.min(
    fighter.maxEnergy,
    fighter.energy + fighter.computedStats.energyRegen * dt
  );
}

export function updateAttackFrames(
  world: ArenaWorld,
  attacker: Fighter,
  defender: Fighter,
  dt: number
): void {
  if (attacker.dashTimer > 0) {
    if (world.quality !== 'low') {
      spawnTrailNode(world, {
        x: attacker.x,
        y: attacker.y,
        angle: attacker.angle,
        radius: attacker.radius,
        color: attacker.dashColor,
        secondaryColor: attacker.dashSecondaryColor,
        life: 0.2,
        maxLife: 0.2,
        kind: attacker.dashLeaveFlameTrail ? 'flame' : 'dodge',
      });
    }
    if (attacker.dashLeaveFlameTrail) {
      attacker.dashTrailTimer -= dt;
      if (attacker.dashTrailTimer <= 0) {
        attacker.dashTrailTimer = 0.085;
        spawnHazardZonePooled(world, {
          ownerId: attacker.id,
          skillId: attacker.dashSkillId,
          kind: 'flame_trail',
          x: attacker.x,
          y: attacker.y,
          vx: 0,
          vy: 0,
          angle: attacker.angle,
          radius: 44,
          length: 0,
          life: 1.5,
          maxLife: 1.5,
          tickInterval: 0.45,
          damagePerTick: attacker.computedStats.attackDamage * 0.36,
          knockback: 25,
          pullForce: 0,
          slowDuration: 0,
          stunDuration: 0,
          color: '#F97316',
          secondaryColor: '#FDE047',
        });
      }
    }

    if (!attacker.dashHasHit) {
      const dist = Math.hypot(defender.x - attacker.x, defender.y - attacker.y);
      if (dist <= attacker.radius + defender.radius + 16) {
        attacker.dashHasHit = true;
        applyDamage(
          world,
          attacker,
          defender,
          attacker.computedStats.attackDamage * attacker.dashDamageMult,
          attacker.dashKnockback,
          attacker.dashSkillId,
          true,
          false,
          attacker.dashStunDuration,
          0
        );
      } else if (
        world.boss.active &&
        Math.hypot(world.boss.x - attacker.x, world.boss.y - attacker.y) <=
          attacker.radius + world.boss.radius + 16
      ) {
        attacker.dashHasHit = true;
        damageBoss(
          world,
          attacker,
          attacker.computedStats.attackDamage * attacker.dashDamageMult,
          true
        );
      }
    }
  }

  if (attacker.attackWindup > 0) {
    attacker.attackWindup -= dt;
    if (attacker.attackWindup <= 0) {
      attacker.attackWindup = 0;
    }
    return;
  }

  if (attacker.attackActive > 0) {
    const prevActive = attacker.attackActive;
    attacker.attackActive = Math.max(0, attacker.attackActive - dt);
    if (!attacker.attackHasHit) {
      const executedStep = (attacker.normalAttackStep + 3) % 4;
      const isFinisher = executedStep === 3;
      const stepMults = [0.88, 0.96, 1.06, 1.38];
      const profile = getHeroCombatProfile(attacker.rooster.id);
      const dx = defender.x - attacker.x;
      const dy = defender.y - attacker.y;
      const dist = Math.hypot(dx, dy);
      const reach = profile.attackReach + (isFinisher ? 16 : 0);
      if (dist <= reach) {
        const angleToDef = Math.atan2(dy, dx);
        let diff = angleToDef - attacker.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) <= (isFinisher ? 1.5 : 1.32)) {
          attacker.attackHasHit = true;
          const heroId = attacker.rooster.id;
          const kb =
            profile.knockbackBase +
            (isFinisher ? (heroId === 'iron' ? 200 : 135) : 0);
          const forceCrit =
            isFinisher &&
            heroId === 'shadow' &&
            (attacker.stealthTimer > 0 || attacker.passiveActiveTimer > 0);
          const slowDur = isFinisher && heroId === 'volt' ? 0.35 : 0;
          const hitOk = applyDamage(
            world,
            attacker,
            defender,
            attacker.computedStats.attackDamage * stepMults[executedStep],
            kb,
            `NORMAL_HIT_${executedStep + 1}`,
            false,
            forceCrit,
            0,
            slowDur,
            false,
            0,
            0,
            isFinisher
          );
          if (hitOk && isFinisher && heroId === 'solar' && attacker.hp > 0) {
            const solarHeal = Math.max(10, Math.round(attacker.maxHp * 0.02));
            applyHealPulse(world, attacker, solarHeal);
          }
        }
      }
      if (!attacker.attackHasHit && world.boss.active) {
        const bdx = world.boss.x - attacker.x;
        const bdy = world.boss.y - attacker.y;
        const bDist = Math.hypot(bdx, bdy);
        if (bDist <= reach + 18) {
          attacker.attackHasHit = true;
          damageBoss(world, attacker, attacker.computedStats.attackDamage * stepMults[executedStep], false);
        }
      }
    }
    if (
      prevActive > 0 &&
      attacker.attackActive <= 0 &&
      !attacker.attackHasHit &&
      (attacker.id === 'player' || world.mode === 'LOCAL_2P')
    ) {
      soundEngine.playMiss();
    }
  }
}

export function stepTelegraphs(world: ArenaWorld, dt: number): void {
  const telegraphs = world.telegraphs;
  for (let i = telegraphs.length - 1; i >= 0; i--) {
    const tg = telegraphs[i];
    const owner = tg.ownerId === 'player' ? world.player : world.enemy;
    const target = tg.ownerId === 'player' ? world.enemy : world.player;

    if (tg.followOwner) {
      tg.x = owner.x;
      tg.y = owner.y;
    } else if (tg.trackTarget) {
      const rate = Math.min(1, dt * 4.5);
      tg.x += (target.x - tg.x) * rate;
      tg.y += (target.y - tg.y) * rate;
    }

    tg.life -= dt;
    if (tg.life <= 0) {
      const last = telegraphs[telegraphs.length - 1];
      telegraphs[i] = last;
      telegraphs.pop();

      const ctx = buildSkillContext(world, owner, target, 0);
      resolveTelegraphPayload(
        {
          world: ctx.world,
          actor: ctx.actor,
          target: ctx.target,
          applyDamage: ctx.applyDamage,
          applyHeal: ctx.applyHeal,
          spawnProjectile: ctx.spawnProjectile,
          spawnHazardZone: ctx.spawnHazardZone,
          spawnTelegraph: ctx.spawnTelegraph,
          spawnClone: ctx.spawnClone,
          playSkillSfx: ctx.playSkillSfx,
        },
        tg
      );

      if (world.telegraphPool.length < 18) {
        world.telegraphPool.push(tg);
      }
    }
  }
}

export function stepProjectiles(world: ArenaWorld, dt: number): void {
  const projectiles = world.projectiles;
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const pr = projectiles[i];
    const owner = pr.ownerId === 'player' ? world.player : world.enemy;
    const target = pr.ownerId === 'player' ? world.enemy : world.player;

    pr.prevX = pr.x;
    pr.prevY = pr.y;
    pr.life -= dt;

    if (pr.homingTurnRate > 0 && pr.life > 0.15) {
      const curSpeed = Math.hypot(pr.vx, pr.vy) || 1;
      const desired = Math.atan2(target.y - pr.y, target.x - pr.x);
      let curAngle = Math.atan2(pr.vy, pr.vx);
      let diff = desired - curAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const maxTurn = pr.homingTurnRate * dt;
      curAngle += Math.max(-maxTurn, Math.min(maxTurn, diff));
      pr.vx = Math.cos(curAngle) * curSpeed;
      pr.vy = Math.sin(curAngle) * curSpeed;
    }

    pr.x += pr.vx * dt;
    pr.y += pr.vy * dt;

    pr.trailTimer -= dt;
    if (pr.trailTimer <= 0 && world.quality !== 'low') {
      pr.trailTimer = 0.045;
      spawnParticles(
        world,
        pr.x,
        pr.y,
        1,
        [pr.color, pr.coreColor],
        pr.style === 'fireball' ? 'ember' : pr.style === 'feather' ? 'leaf' : 'spark',
        12,
        48,
        3.5,
        6.5,
        0.22,
        {additive: pr.style !== 'feather'}
      );
    }

    let expired = pr.life <= 0;
    const distFromCenter = Math.hypot(pr.x - ARENA_CENTER_X, pr.y - ARENA_CENTER_Y);
    if (distFromCenter > ARENA_RADIUS + 18) {
      expired = true;
    }

    if (!pr.hasHit && !expired) {
      for (let k = 0; k < world.obstacles.length; k++) {
        const ob = world.obstacles[k];
        if (ob.kind === 'pillar' && Math.hypot(ob.x - pr.x, ob.y - pr.y) <= ob.radius + pr.radius) {
          spawnParticles(world, pr.x, pr.y, 4, [pr.color, '#FDE047'], 'spark', 50, 120, 3, 5, 0.2);
          expired = true;
          break;
        }
      }
    }

    if (!pr.hasHit && !expired) {
      const distToTarget = Math.hypot(target.x - pr.x, target.y - pr.y);
      if (distToTarget <= pr.radius + target.radius) {
        pr.hasHit = true;
        applyDamage(
          world,
          owner,
          target,
          pr.damage,
          pr.knockback,
          pr.skillId,
          true,
          false,
          pr.stunDuration,
          pr.slowDuration,
          false,
          pr.rootDuration ?? 0,
          pr.knockupDuration ?? 0
        );
        if (pr.explodeRadius > 0) {
          spawnShockwave(world, {
            x: pr.x,
            y: pr.y,
            startRadius: 10,
            maxRadius: pr.explodeRadius,
            color: pr.color,
            life: 0.25,
            lineWidth: 6,
          });
          spawnParticles(
            world,
            pr.x,
            pr.y,
            10,
            [pr.color, pr.coreColor, '#FFFFFF'],
            pr.style === 'fireball' ? 'ember' : 'spark',
            80,
            230,
            4,
            8,
            0.32,
            {additive: true}
          );
        }
        if (!pr.pierce) {
          expired = true;
        }
      } else if (
        world.boss.active &&
        Math.hypot(world.boss.x - pr.x, world.boss.y - pr.y) <= pr.radius + world.boss.radius
      ) {
        pr.hasHit = true;
        damageBoss(world, owner, pr.damage, true);
        if (!pr.pierce) {
          expired = true;
        }
      }
    }

    if (expired) {
      const last = projectiles[projectiles.length - 1];
      projectiles[i] = last;
      projectiles.pop();
      if (world.projectilePool.length < 32) {
        world.projectilePool.push(pr);
      }
    }
  }
}

export function stepHazardZones(world: ArenaWorld, dt: number): void {
  const zones = world.hazardZones;
  for (let i = zones.length - 1; i >= 0; i--) {
    const hz = zones[i];
    const owner = hz.ownerId === 'player' ? world.player : world.enemy;
    const target = hz.ownerId === 'player' ? world.enemy : world.player;

    hz.x += hz.vx * dt;
    hz.y += hz.vy * dt;
    const cdx = hz.x - ARENA_CENTER_X;
    const cdy = hz.y - ARENA_CENTER_Y;
    const cdist = Math.hypot(cdx, cdy);
    if (cdist > ARENA_RADIUS - 35 && cdist > 0) {
      hz.vx *= -0.7;
      hz.vy *= -0.7;
      hz.x = ARENA_CENTER_X + (cdx / cdist) * (ARENA_RADIUS - 36);
      hz.y = ARENA_CENTER_Y + (cdy / cdist) * (ARENA_RADIUS - 36);
    }

    hz.life -= dt;
    if (hz.life <= 0) {
      const last = zones[zones.length - 1];
      zones[i] = last;
      zones.pop();
      if (world.hazardZonePool.length < 24) {
        world.hazardZonePool.push(hz);
      }
      continue;
    }

    const dx = hz.x - target.x;
    const dy = hz.y - target.y;
    const dist = Math.hypot(dx, dy) || 1;
    if (hz.pullForce > 0 && dist <= hz.radius + 55 && target.dodgeTimer <= 0) {
      target.vx += (dx / dist) * hz.pullForce * dt;
      target.vy += (dy / dist) * hz.pullForce * dt;
    }

    hz.tickTimer -= dt;
    if (hz.tickTimer <= 0) {
      hz.tickTimer = hz.tickInterval;
      if (world.quality !== 'low') {
        const rx = hz.x + (Math.random() - 0.5) * hz.radius * 0.9;
        const ry = hz.y + (Math.random() - 0.5) * hz.radius * 0.9;
        spawnParticles(
          world,
          rx,
          ry,
          3,
          [hz.color, hz.secondaryColor],
          hz.kind === 'tornado' ? 'leaf' : hz.kind === 'thunder_field' ? 'spark' : 'ember',
          40,
          120,
          4,
          8,
          0.34,
          {additive: hz.kind !== 'tornado'}
        );
      }

      if (dist <= hz.radius + target.radius * 0.75) {
        applyDamage(
          world,
          owner,
          target,
          hz.damagePerTick,
          hz.knockback,
          hz.skillId,
          true,
          false,
          hz.stunDuration,
          hz.slowDuration,
          false,
          hz.rootDuration ?? 0,
          hz.knockupDuration ?? 0
        );
      }
      if (
        world.boss.active &&
        !hz.skillId.startsWith('ENV_') &&
        Math.hypot(hz.x - world.boss.x, hz.y - world.boss.y) <= hz.radius + world.boss.radius * 0.8
      ) {
        damageBoss(world, owner, hz.damagePerTick, true);
      }
    }
  }
}

export function stepClones(world: ArenaWorld, dt: number): void {
  const clones = world.clones;
  for (let i = clones.length - 1; i >= 0; i--) {
    const cl = clones[i];
    const owner = cl.ownerId === 'player' ? world.player : world.enemy;
    const target = cl.ownerId === 'player' ? world.enemy : world.player;

    cl.prevX = cl.x;
    cl.prevY = cl.y;
    cl.life -= dt;
    if (cl.life <= 0) {
      spawnParticles(world, cl.x, cl.y, 10, [cl.color, cl.accentColor], 'smoke', 40, 120, 5, 10, 0.35);
      clones.splice(i, 1);
      continue;
    }

    const dx = target.x - cl.x;
    const dy = target.y - cl.y;
    const dist = Math.hypot(dx, dy) || 1;
    cl.angle = Math.atan2(dy, dx);
    cl.attackCooldown = Math.max(0, cl.attackCooldown - dt);

    if (dist > 54) {
      const speed = owner.computedStats.moveSpeed * 1.12;
      cl.vx = (dx / dist) * speed;
      cl.vy = (dy / dist) * speed;
      cl.x += cl.vx * dt;
      cl.y += cl.vy * dt;
      cl.walkCycle += dt * 14;
    } else {
      cl.vx *= 0.85;
      cl.vy *= 0.85;
      if (cl.attackCooldown <= 0) {
        cl.attackCooldown = 0.72;
        applyDamage(
          world,
          owner,
          target,
          cl.damagePerHit,
          135,
          'SHADOW_I_PHAN_THAN',
          true,
          false,
          0,
          0.35
        );
        spawnParticles(world, target.x, target.y, 6, [cl.color, cl.accentColor], 'shard', 70, 170, 3.5, 6.5, 0.28);
      }
    }
  }
}

export function integrateMovement(
  world: ArenaWorld,
  fighter: Fighter,
  rawMoveX: number,
  rawMoveY: number,
  dt: number
): void {
  const rawLen = Math.hypot(rawMoveX, rawMoveY);
  const moveX = rawLen > 1 ? rawMoveX / rawLen : rawMoveX;
  const moveY = rawLen > 1 ? rawMoveY / rawLen : rawMoveY;

  if (fighter.stunTimer > 0 || fighter.knockupTimer > 0 || fighter.castLockTimer > 0) {
    fighter.vx *= Math.pow(0.02, dt);
    fighter.vy *= Math.pow(0.02, dt);
  } else if (fighter.rootTimer > 0) {
    fighter.vx *= Math.pow(0.015, dt);
    fighter.vy *= Math.pow(0.015, dt);
    if (moveX * moveX + moveY * moveY > 0.0144) {
      const targetAngle = Math.atan2(moveY, moveX);
      let diff = targetAngle - fighter.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      fighter.angle += diff * Math.min(1, dt * 26);
    }
  } else if (fighter.dashTimer > 0) {
    const dashSpeed = fighter.computedStats.moveSpeed * fighter.dashSpeedMult;
    fighter.x += fighter.dashDirX * dashSpeed * dt;
    fighter.y += fighter.dashDirY * dashSpeed * dt;
  } else if (fighter.dodgeTimer > 0) {
    const dashSpeed = fighter.computedStats.moveSpeed * 2.55;
    fighter.x += fighter.dodgeDirX * dashSpeed * dt;
    fighter.y += fighter.dodgeDirY * dashSpeed * dt;
    if (world.quality !== 'low') {
      spawnTrailNode(world, {
        x: fighter.x,
        y: fighter.y,
        angle: fighter.angle,
        radius: fighter.radius,
        color: '#38BDF8',
        life: 0.16,
        maxLife: 0.16,
        kind: 'dodge',
      });
    }
  } else if (fighter.knockbackTimer > 0) {
    const kbDamp = Math.pow(0.045, dt);
    fighter.vx *= kbDamp;
    fighter.vy *= kbDamp;
  } else {
    const speedMult =
      (fighter.speedBoostTimer > 0 ? 1.35 : 1) * (fighter.slowTimer > 0 ? 0.65 : 1);
    const targetVx = moveX * fighter.computedStats.moveSpeed * speedMult;
    const targetVy = moveY * fighter.computedStats.moveSpeed * speedMult;
    const moveMagSq = moveX * moveX + moveY * moveY;
    const isMovingInput = moveMagSq > 0.01;

    const responseRate =
      fighter.hitFlashTimer > 0 ? 14 : isMovingInput ? 44 : 38;
    const blend = 1 - Math.exp(-responseRate * dt);
    fighter.vx += (targetVx - fighter.vx) * blend;
    fighter.vy += (targetVy - fighter.vy) * blend;

    if (
      !isMovingInput &&
      fighter.hitFlashTimer <= 0 &&
      Math.abs(fighter.vx) + Math.abs(fighter.vy) < 10
    ) {
      fighter.vx = 0;
      fighter.vy = 0;
    }

    if (moveMagSq > 0.0144) {
      const moveMag = Math.sqrt(moveMagSq);
      if (fighter.attackWindup <= 0 && fighter.attackActive <= 0) {
        const targetAngle = Math.atan2(moveY, moveX);
        let diff = targetAngle - fighter.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        fighter.angle += diff * Math.min(1, dt * 28);
      }
      fighter.walkCycle += dt * (11 + moveMag * 5);

      if (fighter.dustTimer <= 0 && world.quality !== 'low') {
        fighter.dustTimer = 0.16;
        const dustColor =
          world.mapId === 'ice'
            ? '#E0F2FE'
            : world.mapId === 'volcanic'
              ? '#A8A29E'
              : world.mapId === 'thunder'
                ? '#94A3B8'
                : '#FDE68A';
        spawnParticles(
          world,
          fighter.x - moveX * 14,
          fighter.y - moveY * 14 + 10,
          2,
          [dustColor, '#FFFFFF'],
          'circle',
          16,
          48,
          3,
          6,
          0.26
        );
        if (fighter.id === 'player' || world.mode === 'LOCAL_2P') {
          soundEngine.playStep();
        }
      }
    }
  }

  fighter.x += fighter.vx * dt;
  fighter.y += fighter.vy * dt;

  const dx = fighter.x - ARENA_CENTER_X;
  const dy = fighter.y - ARENA_CENTER_Y;
  const maxAllowed = ARENA_RADIUS - fighter.radius - 6;
  const distSq = dx * dx + dy * dy;
  if (distSq > maxAllowed * maxAllowed && distSq > 0) {
    const dist = Math.sqrt(distSq);
    const nx = dx / dist;
    const ny = dy / dist;
    fighter.x = ARENA_CENTER_X + nx * maxAllowed;
    fighter.y = ARENA_CENTER_Y + ny * maxAllowed;
    const outwardDot = fighter.vx * nx + fighter.vy * ny;
    if (outwardDot > 0) {
      fighter.vx -= outwardDot * nx;
      fighter.vy -= outwardDot * ny;
    }
  }

  resolveObstacleCollisions(fighter, world.obstacles);
  resolveBossFighterCollision(world, fighter);
}

export function resolveFighterCollision(a: Fighter, b: Fighter): void {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const minDist = a.radius + b.radius - 4;
  const distSq = dx * dx + dy * dy;
  if (distSq >= minDist * minDist || distSq <= 0.0001) return;

  const dist = Math.sqrt(distSq);
  const overlap = (minDist - dist) * 0.5;
  const nx = dx / dist;
  const ny = dy / dist;
  a.x -= nx * overlap;
  a.y -= ny * overlap;
  b.x += nx * overlap;
  b.y += ny * overlap;
}

export function updateFighterAnimState(world: ArenaWorld, f: Fighter): void {
  if (world.winner) {
    f.animState = world.winner === f.id ? 'victory' : 'defeat';
    return;
  }
  if (world.koPendingWinner) {
    f.animState = world.koPendingWinner === f.id ? 'victory' : 'defeat';
    return;
  }
  if (f.knockupTimer > 0 || f.hp <= 0) {
    f.animState = 'knockdown';
    return;
  }
  if (f.knockbackTimer > 0) {
    f.animState = 'knockback';
    return;
  }
  if (f.dodgeTimer > 0) {
    f.animState = 'dodge';
    return;
  }
  if (f.hitFlashTimer > 0.04 || f.stunTimer > 0 || f.rootTimer > 0) {
    f.animState = 'hit';
    return;
  }
  if (f.skillAnimTimer > 0 || f.dashTimer > 0 || f.castLockTimer > 0 || f.windSpinTimer > 0) {
    f.animState = 'skill';
    return;
  }
  if (f.attackWindup > 0 || f.attackActive > 0) {
    f.animState = 'attack';
    return;
  }
  if (Math.hypot(f.vx, f.vy) > 30) {
    f.animState = 'run';
    return;
  }
  f.animState = 'idle';
}
