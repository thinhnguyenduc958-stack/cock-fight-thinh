import {soundEngine} from '../audio/soundEngine';
import {createEmptySkillTree, getEffectiveCombatStats} from '../data/progression';
import {ALL_COMBAT_SKILL_ORDER, COMBAT_SKILLS} from '../data/roosters';
import {
  ArenaMapId,
  ArenaTier,
  CameraState,
  CombatSkillId,
  Fighter,
  FloatingText,
  GraphicsQuality,
  LightningBoltEffect,
  MatchStats,
  Particle,
  RoosterDefinition,
  RoosterSkillTree,
  ScreenFlashEffect,
  ShockwaveEffect,
  SkillSlotRuntime,
  SlashEffect,
  TrailNode,
} from '../types/game';
import {
  createInitialCamera,
  spawnFloatingText,
  spawnLightningBolt,
  spawnParticles,
  spawnShockwave,
  spawnSlash,
  spawnTrailNode,
  stepVfxWorld,
  triggerCameraZoom,
  triggerScreenFlash,
  triggerShake,
  VfxWorld,
} from './vfxEngine';

export const WORLD_WIDTH = 720;
export const WORLD_HEIGHT = 820;
export const ARENA_CENTER_X = WORLD_WIDTH / 2;
export const ARENA_CENTER_Y = WORLD_HEIGHT / 2;
export const ARENA_RADIUS = 305;
export const FIGHTER_RADIUS = 30;

export interface InputState {
  moveX: number;
  moveY: number;
  attackQueued: boolean;
  dodgeQueued: boolean;
  skillSlotQueued: number | null; // 0..4 (K, L, U, I, O)
  skillSlotsQueued?: number[];
}

export interface ArenaWorld extends VfxWorld {
  player: Fighter;
  enemy: Fighter;
  tier: ArenaTier;
  mapId: ArenaMapId;
  particles: Particle[];
  particlePool: Particle[];
  trails: TrailNode[];
  trailPool: TrailNode[];
  floatingTexts: FloatingText[];
  slashes: SlashEffect[];
  shockwaves: ShockwaveEffect[];
  shockwavePool: ShockwaveEffect[];
  lightningBolts: LightningBoltEffect[];
  screenFlash: ScreenFlashEffect | null;
  camera: CameraState;
  shakeTimer: number;
  shakeIntensity: number;
  slowMoTimer: number;
  crowdExcitementTimer: number;
  koPendingWinner: 'player' | 'enemy' | null;
  elapsedTime: number;
  stats: MatchStats;
  quality: GraphicsQuality;
  adaptiveScale: number;
  reduceShake: boolean;
  reduceFlash: boolean;
  vibrationEnabled: boolean;
  winner: 'player' | 'enemy' | null;
}

function createSkillSlots(
  skillIds: CombatSkillId[],
  skillLevels?: Partial<Record<CombatSkillId, number>>
): SkillSlotRuntime[] {
  return skillIds.map((id) => {
    const def = COMBAT_SKILLS[id];
    const lv = skillLevels?.[id] ?? 1;
    const cooldownMax = Math.max(def.cooldown * 0.78, def.cooldown - (lv - 1) * 0.2);
    return {
      id,
      cooldown: 0,
      cooldownMax,
      energyCost: def.energyCost,
      chargesRemaining: def.maxCharges ?? null,
      maxCharges: def.maxCharges ?? null,
      level: lv,
    };
  });
}

function createFighter(
  id: 'player' | 'enemy',
  rooster: RoosterDefinition,
  skillTree: RoosterSkillTree,
  skillLevels: Partial<Record<CombatSkillId, number>> | undefined,
  statScale: number,
  startX: number,
  startY: number,
  startAngle: number
): Fighter {
  const effective = getEffectiveCombatStats(rooster.id, skillTree);
  const maxHp = Math.round(effective.maxHp * statScale);
  const maxEnergy = effective.maxEnergy;

  return {
    id,
    rooster,
    x: startX,
    y: startY,
    prevX: startX,
    prevY: startY,
    vx: 0,
    vy: 0,
    angle: startAngle,
    prevAngle: startAngle,
    radius: FIGHTER_RADIUS,
    hp: maxHp,
    maxHp,
    energy: Math.round(maxEnergy * 0.55),
    maxEnergy,
    computedStats: {
      attackDamage: Math.round(effective.attackDamage * statScale),
      moveSpeed: effective.moveSpeed,
      damageReduction: effective.damageReduction,
      energyRegen: effective.energyRegen,
      critChance: effective.critChance,
    },
    attackCooldown: 0,
    attackCooldownMax: 0.42,
    attackWindup: 0,
    attackActive: 0,
    attackHasHit: false,
    comboCount: 0,
    comboResetTimer: 0,
    lastComboAction: null,
    comboChainLabel: '',
    dustTimer: 0,

    dodgeCooldown: 0,
    dodgeCooldownMax: 1.45,
    dodgeTimer: 0,
    dodgeDirX: 0,
    dodgeDirY: 0,

    skills: createSkillSlots(ALL_COMBAT_SKILL_ORDER, skillLevels),
    skillAnimTimer: 0,
    fireDashChargeTimer: 0,
    fireDashTimer: 0,
    fireDashDirX: 0,
    fireDashDirY: 0,
    fireDashHasHit: false,
    windSpinTimer: 0,
    windSpinDuration: 0.48,
    spinAngle: startAngle,
    healingAuraTimer: 0,
    healPulsesRemaining: 0,
    healPulseTimer: 0,
    healAmountPerPulse: 0,

    shieldTimer: 0,
    shieldMaxTimer: 3.5,
    shieldHitTimer: 0,
    shieldHitAngle: 0,
    speedBoostTimer: 0,
    stealthTimer: 0,
    hitFlashTimer: 0,
    hitFlashColor: '#FFFFFF',
    recoilX: 0,
    recoilY: 0,
    stunTimer: 0,
    squashTimer: 0,
    walkCycle: 0,

    aiState: 'PATROL',
    aiDecisionTimer: 0.22,
    aiStrafeDir: Math.random() < 0.5 ? 1 : -1,
    aiPatrolAngle: Math.random() * Math.PI * 2,
  };
}

export function createArenaWorld(
  playerRooster: RoosterDefinition,
  playerSkillTree: RoosterSkillTree,
  playerSkillLevels: Partial<Record<CombatSkillId, number>> | undefined,
  enemyRooster: RoosterDefinition,
  tier: ArenaTier,
  quality: GraphicsQuality,
  vibrationEnabled: boolean,
  mapId: ArenaMapId = 'farm',
  reduceShake = false,
  reduceFlash = false
): ArenaWorld {
  const aiTree = createEmptySkillTree();
  const aiTreeRank = Math.max(0, (tier.difficultyOrder - 1) * 2);
  aiTree.attack = aiTreeRank;
  aiTree.defense = aiTreeRank;
  aiTree.speed = Math.min(6, aiTreeRank);
  aiTree.stamina = aiTreeRank;
  aiTree.critical = Math.min(5, tier.difficultyOrder - 1);
  aiTree.recovery = Math.min(6, aiTreeRank);

  const player = createFighter(
    'player',
    playerRooster,
    playerSkillTree,
    playerSkillLevels,
    1,
    ARENA_CENTER_X,
    ARENA_CENTER_Y + 175,
    -Math.PI / 2
  );
  const enemy = createFighter(
    'enemy',
    enemyRooster,
    aiTree,
    undefined,
    tier.enemyStatMultiplier,
    ARENA_CENTER_X,
    ARENA_CENTER_Y - 175,
    Math.PI / 2
  );

  return {
    player,
    enemy,
    tier,
    mapId,
    particles: [],
    particlePool: [],
    trails: [],
    trailPool: [],
    floatingTexts: [],
    slashes: [],
    shockwaves: [],
    shockwavePool: [],
    lightningBolts: [],
    screenFlash: null,
    camera: createInitialCamera(ARENA_CENTER_X, ARENA_CENTER_Y),
    shakeTimer: 0,
    shakeIntensity: 0,
    slowMoTimer: 0,
    crowdExcitementTimer: 0,
    koPendingWinner: null,
    elapsedTime: 0,
    stats: {
      damageDealt: 0,
      damageTaken: 0,
      hitsLanded: 0,
      dodgesDone: 0,
      skillsUsed: 0,
      maxCombo: 0,
      durationSec: 0,
    },
    quality,
    adaptiveScale: 1,
    reduceShake,
    reduceFlash,
    vibrationEnabled,
    winner: null,
  };
}

function triggerHaptic(world: ArenaWorld, ms: number): void {
  if (!world.vibrationEnabled) return;
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(ms);
    } catch {
      // Ignore unsupported environments
    }
  }
}

function resolveComboChainText(prevAction: string | null, nextAction: string): string {
  if (!prevAction) return '';
  if (prevAction === 'ATTACK' && nextAction === 'FIRE_DASH') return 'ĐÁNH → HỎA TỐC!';
  if (prevAction === 'DODGE' && nextAction === 'THUNDER_STRIKE') return 'NÉ → SẤM SÉT!';
  if (prevAction === 'DODGE' && nextAction === 'ATTACK') return 'NÉ PHẢN ĐÒN!';
  if (prevAction === 'WIND_SPIN' && nextAction === 'ATTACK') return 'PHONG BÃO → MỔ!';
  if (prevAction === 'FIRE_DASH' && nextAction === 'WIND_SPIN') return 'HỎA TỐC → PHONG BÃO!';
  if (prevAction === 'THUNDER_STRIKE' && nextAction === 'ATTACK') return 'SẤM SÉT → DỨT ĐIỂM!';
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

  // Directional knockback & defender hit recoil
  defender.vx += nx * knockbackForce;
  defender.vy += ny * knockbackForce;
  defender.recoilX = nx * (isSkill || isCrit ? 11 : 6);
  defender.recoilY = ny * (isSkill || isCrit ? 11 : 6);

  // Hit flash color per skill element
  defender.hitFlashTimer = isSkill || isCrit ? 0.18 : 0.14;
  defender.squashTimer = isSkill || isCrit ? 0.22 : 0.16;
  defender.hitFlashColor =
    actionTag === 'THUNDER_STRIKE'
      ? '#7DD3FC'
      : actionTag === 'FIRE_DASH'
        ? '#FDBA74'
        : actionTag === 'WIND_SPIN'
          ? '#A7F3D0'
          : '#FFFFFF';

  // Shield hit flare & ripple when defender is shielded
  if (defender.shieldTimer > 0) {
    defender.shieldHitTimer = 0.28;
    defender.shieldHitAngle = Math.atan2(attacker.y - defender.y, attacker.x - defender.x);
    spawnShockwave(world, {
      x: defender.x + Math.cos(defender.shieldHitAngle) * (defender.radius + 8),
      y: defender.y + Math.sin(defender.shieldHitAngle) * (defender.radius + 8),
      startRadius: 8,
      maxRadius: 56,
      color: '#93C5FD',
      life: 0.24,
      lineWidth: 5,
    });
    spawnParticles(
      world,
      defender.x + Math.cos(defender.shieldHitAngle) * (defender.radius + 6),
      defender.y + Math.sin(defender.shieldHitAngle) * (defender.radius + 6),
      8,
      ['#60A5FA', '#DBEAFE', '#FFFFFF'],
      'shard',
      90,
      230,
      4,
      8,
      0.32,
      {angleCenter: defender.shieldHitAngle, spread: 1.8}
    );
    soundEngine.playShieldBlock();
  }

  // Shockwave & directional particles scaled by action power
  const isHeavy = isSkill || isCrit;
  spawnShockwave(world, {
    x: actionTag === 'FIRE_DASH' ? defender.x : contactX,
    y: actionTag === 'FIRE_DASH' ? defender.y : contactY,
    startRadius: isHeavy ? 16 : 10,
    maxRadius: actionTag === 'FIRE_DASH' ? 125 : isHeavy ? 88 : 54,
    color:
      actionTag === 'FIRE_DASH'
        ? '#FB923C'
        : actionTag === 'THUNDER_STRIKE'
          ? '#38BDF8'
          : actionTag === 'WIND_SPIN'
            ? '#34D399'
            : isCrit
              ? '#FACC15'
              : '#FFFFFF',
    life: isHeavy ? 0.28 : 0.18,
    lineWidth: isHeavy ? 7.5 : 4.5,
  });

  if (actionTag === 'FIRE_DASH') {
    // Stage 3: Fire Dash explosion ring + burst flash
    spawnShockwave(world, {
      x: defender.x,
      y: defender.y,
      startRadius: 20,
      maxRadius: 145,
      color: '#EF4444',
      life: 0.34,
      lineWidth: 10,
    });
    spawnParticles(
      world,
      defender.x,
      defender.y,
      18,
      ['#F97316', '#EF4444', '#FDE047', '#FFFFFF'],
      'ember',
      150,
      360,
      5,
      11,
      0.44,
      {drag: 0.05, additive: true}
    );
    triggerScreenFlash(world, '#FED7AA', 0.26, 0.11);
    soundEngine.playFireImpact();
  }

  // Feathers & sparks spray along impact vector
  spawnParticles(
    world,
    defender.x,
    defender.y,
    isHeavy ? 10 : 6,
    [defender.rooster.palette.body, defender.rooster.palette.belly, defender.rooster.palette.accent],
    'feather',
    95,
    255,
    6,
    11,
    0.55,
    {angleCenter: impactAngle, spread: 2.1, drag: 0.06}
  );
  spawnParticles(
    world,
    contactX,
    contactY,
    isHeavy ? 10 : 5,
    ['#FDE047', '#FB923C', '#FFFFFF'],
    'star',
    120,
    290,
    4,
    8.5,
    0.32,
    {angleCenter: impactAngle, spread: 2.4, additive: true}
  );

  // Floating damage number
  const comicLabel =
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
    comicLabel,
    textColor,
    isCrit ? 1.28 : isSkill ? 1.12 : 1
  );

  // Combo banner & light flare when combo >= 2
  if (attacker.comboCount >= 2) {
    const comboColor =
      attacker.comboCount >= 4
        ? '#38BDF8'
        : attacker.comboCount === 3
          ? '#F97316'
          : '#FDE047';
    const label = attacker.comboChainLabel
      ? `${attacker.comboChainLabel} x${attacker.comboCount}`
      : `COMBO x${attacker.comboCount}!`;
    spawnFloatingText(
      world,
      attacker.x,
      attacker.y - 32,
      label,
      comboColor,
      Math.min(1.36, 1.04 + (attacker.comboCount - 2) * 0.08),
      {isCombo: true}
    );
    soundEngine.playCombo(attacker.comboCount);
    if (attacker.comboCount >= 3) {
      spawnParticles(
        world,
        attacker.x,
        attacker.y,
        8,
        [comboColor, '#FFFFFF'],
        'spark',
        70,
        175,
        3.5,
        7,
        0.34,
        {additive: true}
      );
    }
  } else if (isCrit && Math.random() < 0.7) {
    const words = ['BỐP!', 'CỤC TÁC!', 'XOẸT!'];
    spawnFloatingText(
      world,
      defender.x + 12,
      defender.y - 18,
      words[Math.floor(Math.random() * words.length)],
      '#F97316',
      0.95
    );
  }

  soundEngine.playHit(isCrit);
  triggerShake(
    world,
    actionTag === 'FIRE_DASH' || actionTag === 'THUNDER_STRIKE'
      ? 10
      : isCrit || isSkill
        ? 8.5
        : 4.2,
    isCrit || isSkill ? 0.17 : 0.1
  );

  if (isCrit || (isSkill && actionTag !== 'FIRE_DASH')) {
    const flashColor =
      actionTag === 'THUNDER_STRIKE'
        ? '#BAE6FD'
        : isCrit
          ? '#FEF08A'
          : '#FFFFFF';
    triggerScreenFlash(world, flashColor, isCrit ? 0.2 : 0.14, 0.1);
  }

  if (isCrit || attacker.comboCount >= 3 || isSkill) {
    world.crowdExcitementTimer = Math.max(world.crowdExcitementTimer, 1.45);
  }
  if (defender.id === 'player' || isCrit) {
    triggerHaptic(world, isCrit ? 35 : 18);
  }
}

function applyDamage(
  world: ArenaWorld,
  attacker: Fighter,
  defender: Fighter,
  rawDamage: number,
  knockbackForce: number,
  actionTag: string,
  isSkill = false,
  forceCrit = false
): boolean {
  // Dodge i-frames avoid damage
  if (defender.dodgeTimer > 0.03) {
    spawnFloatingText(world, defender.x, defender.y, 'NÉ!', '#38BDF8', 0.95);
    return false;
  }

  const isCrit = forceCrit || Math.random() < attacker.computedStats.critChance;
  const critMult = isCrit ? 1.45 : 1;
  const shieldMult = defender.shieldTimer > 0 ? 0.45 : 1;

  // Combo chain bonus (+6% per chain up to +24%)
  const chainText =
    attacker.comboResetTimer > 0
      ? resolveComboChainText(attacker.lastComboAction, actionTag)
      : '';
  const comboStep = attacker.comboResetTimer > 0 ? attacker.comboCount + 1 : 1;
  const comboMult = comboStep >= 2 ? Math.min(1.24, 1 + (comboStep - 1) * 0.06) : 1;

  const uncappedDmg = Math.round(
    rawDamage * critMult * comboMult * (1 - defender.computedStats.damageReduction) * shieldMult
  );
  const maxSingleHitCap = Math.round(defender.maxHp * 0.45);
  const dmg = Math.min(maxSingleHitCap, Math.max(4, uncappedDmg));

  defender.hp = Math.max(0, defender.hp - dmg);

  attacker.energy = Math.min(attacker.maxEnergy, attacker.energy + (isSkill ? 4 : 11));
  defender.energy = Math.min(defender.maxEnergy, defender.energy + 6);

  // Genuine action-triggered combo tracking (only increments when a hit connects!)
  if (attacker.comboResetTimer > 0) {
    attacker.comboCount += 1;
  } else {
    attacker.comboCount = 1;
  }
  attacker.comboResetTimer = 2.2;
  attacker.lastComboAction = actionTag;
  attacker.comboChainLabel = chainText;

  if (attacker.id === 'player') {
    world.stats.damageDealt += dmg;
    world.stats.hitsLanded += 1;
    world.stats.maxCombo = Math.max(world.stats.maxCombo, attacker.comboCount);
  } else {
    world.stats.damageTaken += dmg;
  }

  emitImpactEffect(world, attacker, defender, actionTag, dmg, isCrit, isSkill, knockbackForce);

  // Trigger brief KO slow-motion & dramatic zoom when decisive blow drops HP to 0
  if (defender.hp <= 0 && !world.koPendingWinner) {
    world.koPendingWinner = attacker.id;
    world.slowMoTimer = 0.68;
    world.crowdExcitementTimer = 2.6;
    triggerShake(world, 13, 0.3);
    triggerScreenFlash(world, '#FFFFFF', 0.32, 0.16);
    triggerCameraZoom(world, 1.13, defender.x, defender.y, 0.55);
    spawnFloatingText(world, defender.x, defender.y - 38, 'K.O!', '#FACC15', 1.5, {
      isCombo: true,
    });
  }

  return true;
}

function tryBasicAttack(world: ArenaWorld, actor: Fighter, target: Fighter): boolean {
  if (
    actor.attackCooldown > 0 ||
    actor.attackWindup > 0 ||
    actor.dodgeTimer > 0 ||
    actor.fireDashChargeTimer > 0 ||
    actor.fireDashTimer > 0 ||
    actor.stunTimer > 0
  ) {
    return false;
  }
  const dx = target.x - actor.x;
  const dy = target.y - actor.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 155) {
    actor.angle = Math.atan2(dy, dx);
  }
  actor.attackWindup = 0.08;
  actor.attackActive = 0.15;
  actor.attackHasHit = false;
  actor.attackCooldown = actor.attackCooldownMax;
  actor.squashTimer = 0.15;

  // Preparation pull-back feel + dust puff under feet
  actor.recoilX = -Math.cos(actor.angle) * 5;
  actor.recoilY = -Math.sin(actor.angle) * 5;
  spawnParticles(
    world,
    actor.x - Math.cos(actor.angle) * 14,
    actor.y - Math.sin(actor.angle) * 14 + 10,
    3,
    ['#FDE68A', '#E2E8F0'],
    'smoke',
    25,
    65,
    4,
    7.5,
    0.26,
    {angleCenter: actor.angle + Math.PI, spread: 1.1}
  );
  soundEngine.playAttack();
  return true;
}

function tryDodge(
  world: ArenaWorld,
  actor: Fighter,
  dirX: number,
  dirY: number
): boolean {
  if (
    actor.dodgeCooldown > 0 ||
    actor.dodgeTimer > 0 ||
    actor.fireDashChargeTimer > 0 ||
    actor.fireDashTimer > 0 ||
    actor.stunTimer > 0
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
  actor.dodgeTimer = 0.24;
  actor.dodgeCooldown = actor.dodgeCooldownMax;
  actor.angle = Math.atan2(dy, dx);
  actor.squashTimer = 0.2;

  actor.lastComboAction = 'DODGE';
  actor.comboResetTimer = Math.max(actor.comboResetTimer, 1.75);

  if (actor.id === 'player') {
    world.stats.dodgesDone += 1;
  }

  spawnTrailNode(world, {
    x: actor.x,
    y: actor.y,
    angle: actor.angle,
    radius: actor.radius,
    color: '#38BDF8',
    life: 0.22,
    maxLife: 0.22,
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

export function canActivateSkill(actor: Fighter, slotIndex: number): boolean {
  const slot = actor.skills[slotIndex];
  if (!slot) return false;
  if (actor.stunTimer > 0 || actor.fireDashTimer > 0 || actor.fireDashChargeTimer > 0) return false;
  if (slot.cooldown > 0) return false;
  if (actor.energy < slot.energyCost) return false;
  if (slot.chargesRemaining !== null && slot.chargesRemaining <= 0) return false;
  return true;
}

function applyHealPulse(world: ArenaWorld, actor: Fighter, amountWanted: number): void {
  const missing = Math.max(0, actor.maxHp - actor.hp);
  const actualHeal = Math.min(missing, Math.max(0, amountWanted));
  if (actualHeal > 0) {
    actor.hp = Math.min(actor.maxHp, actor.hp + actualHeal);
    spawnFloatingText(world, actor.x, actor.y + 4, `+${actualHeal} HP`, '#4ADE80', 1.08);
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
    0.65,
    {angleCenter: -Math.PI / 2, spread: 1.5, gravity: -90, drag: 0.25, additive: true}
  );
  spawnParticles(
    world,
    actor.x,
    actor.y + 10,
    5,
    ['#86EFAC', '#FFFFFF'],
    'star',
    40,
    110,
    4,
    7.5,
    0.55,
    {angleCenter: -Math.PI / 2, spread: 1.8, gravity: -70, drag: 0.2, additive: true}
  );
}

function tryActivateSkillSlot(
  world: ArenaWorld,
  actor: Fighter,
  target: Fighter,
  slotIndex: number
): boolean {
  if (!canActivateSkill(actor, slotIndex)) return false;
  const slot = actor.skills[slotIndex];
  const def = COMBAT_SKILLS[slot.id];

  actor.energy -= slot.energyCost;
  slot.cooldown = slot.cooldownMax;
  if (slot.chargesRemaining !== null) {
    slot.chargesRemaining = Math.max(0, slot.chargesRemaining - 1);
  }

  actor.skillAnimTimer = 0.46;
  actor.squashTimer = 0.26;

  const dx = target.x - actor.x;
  const dy = target.y - actor.y;
  const dist = Math.hypot(dx, dy) || 1;
  const signatureBonus = actor.rooster.combatSkills.includes(slot.id) ? 1.08 : 1;
  const rankScale = (1 + (slot.level - 1) * 0.08) * signatureBonus;

  if (actor.id === 'player') {
    world.stats.skillsUsed += 1;
  }

  soundEngine.playSkill(slot.id);
  spawnFloatingText(world, actor.x, actor.y - 16, `${def.name.toUpperCase()}!`, def.accentColor, 1.1);
  triggerHaptic(world, 28);

  switch (slot.id) {
    case 'FIRE_DASH': {
      // Stage 1: Charge (crouch + orange-red under-foot energy ring + ember buildup)
      const dirX = dist < 360 ? dx / dist : Math.cos(actor.angle);
      const dirY = dist < 360 ? dy / dist : Math.sin(actor.angle);
      actor.angle = Math.atan2(dirY, dirX);
      actor.fireDashDirX = dirX;
      actor.fireDashDirY = dirY;
      actor.fireDashChargeTimer = 0.11;
      actor.fireDashTimer = 0;
      actor.fireDashHasHit = false;
      triggerCameraZoom(world, 1.05, actor.x, actor.y, 0.22);
      spawnShockwave(world, {
        x: actor.x,
        y: actor.y,
        startRadius: 56,
        maxRadius: 56,
        color: '#F97316',
        life: 0.15,
        lineWidth: 5,
        contract: true,
      });
      spawnParticles(
        world,
        actor.x,
        actor.y + 8,
        12,
        ['#F97316', '#EF4444', '#FDE047'],
        'ember',
        65,
        145,
        4.5,
        8.5,
        0.28,
        {additive: true}
      );
      break;
    }
    case 'THUNDER_STRIKE': {
      actor.angle = Math.atan2(dy, dx);
      const strikeX = actor.x + Math.cos(actor.angle) * Math.min(115, dist * 0.85 + 25);
      const strikeY = actor.y + Math.sin(actor.angle) * Math.min(115, dist * 0.85 + 25);

      // Electric buildup arcs around caster + subtle zoom
      triggerCameraZoom(world, 1.06, strikeX, strikeY, 0.24);
      triggerScreenFlash(world, '#BAE6FD', 0.25, 0.1);
      spawnLightningBolt(
        world,
        actor.x - 16,
        actor.y - 24,
        actor.x + 16,
        actor.y + 18,
        '#7DD3FC',
        0.2,
        3,
        12,
        1
      );

      // Main multi-branch lightning strike from sky with controlled randomness
      spawnLightningBolt(
        world,
        strikeX + (Math.random() - 0.5) * 32,
        strikeY - 220,
        strikeX,
        strikeY,
        '#38BDF8',
        0.38,
        6.5,
        28,
        3
      );

      // Ground electric cracks radiating outward
      const crackCount = world.quality === 'low' ? 2 : 4;
      for (let c = 0; c < crackCount; c++) {
        const crackAngle = (c / crackCount) * Math.PI * 2 + Math.random() * 0.65;
        const crackLen = 48 + Math.random() * 34;
        spawnLightningBolt(
          world,
          strikeX,
          strikeY,
          strikeX + Math.cos(crackAngle) * crackLen,
          strikeY + Math.sin(crackAngle) * crackLen,
          '#7DD3FC',
          0.32,
          3.2,
          12,
          0
        );
      }

      spawnShockwave(world, {
        x: strikeX,
        y: strikeY,
        startRadius: 16,
        maxRadius: 126,
        color: '#38BDF8',
        life: 0.34,
        lineWidth: 9.5,
      });
      spawnShockwave(world, {
        x: strikeX,
        y: strikeY,
        startRadius: 10,
        maxRadius: 85,
        color: '#E0F2FE',
        life: 0.24,
        lineWidth: 5,
      });
      spawnParticles(
        world,
        strikeX,
        strikeY,
        18,
        ['#38BDF8', '#FDE047', '#FFFFFF'],
        'spark',
        160,
        360,
        4,
        9.5,
        0.44,
        {additive: true}
      );
      triggerShake(world, 8.5, 0.18);

      const hitDist = Math.hypot(target.x - strikeX, target.y - strikeY);
      if (hitDist <= 122) {
        const hit = applyDamage(
          world,
          actor,
          target,
          actor.computedStats.attackDamage * 1.78 * rankScale,
          290,
          'THUNDER_STRIKE',
          true
        );
        if (hit) {
          target.stunTimer = 0.75;
          spawnFloatingText(world, target.x, target.y - 22, 'CHOÁNG!', '#7DD3FC', 1.05);
        }
      }
      break;
    }
    case 'IRON_SHIELD': {
      const duration = 3.5 + (slot.level - 1) * 0.25;
      actor.shieldTimer = duration;
      actor.shieldMaxTimer = duration;
      actor.shieldHitTimer = 0;
      actor.lastComboAction = 'IRON_SHIELD';
      spawnShockwave(world, {
        x: actor.x,
        y: actor.y,
        startRadius: 18,
        maxRadius: 96,
        color: '#60A5FA',
        life: 0.34,
        lineWidth: 8,
      });
      spawnShockwave(world, {
        x: actor.x,
        y: actor.y,
        startRadius: 24,
        maxRadius: 68,
        color: '#DBEAFE',
        life: 0.28,
        lineWidth: 4,
        dashed: true,
      });
      spawnParticles(
        world,
        actor.x,
        actor.y,
        14,
        ['#60A5FA', '#BFDBFE', '#FFFFFF'],
        'star',
        85,
        215,
        4,
        8.5,
        0.46,
        {additive: true}
      );
      break;
    }
    case 'WIND_SPIN': {
      actor.windSpinDuration = 0.48;
      actor.windSpinTimer = 0.48;
      actor.spinAngle = actor.angle;
      triggerCameraZoom(world, 1.05, actor.x, actor.y, 0.24);
      spawnShockwave(world, {
        x: actor.x,
        y: actor.y,
        startRadius: 24,
        maxRadius: 168,
        color: '#10B981',
        life: 0.36,
        lineWidth: 10,
      });
      spawnShockwave(world, {
        x: actor.x,
        y: actor.y,
        startRadius: 18,
        maxRadius: 122,
        color: '#A7F3D0',
        life: 0.28,
        lineWidth: 6,
        dashed: true,
      });
      spawnSlash(world, {
        x: actor.x,
        y: actor.y,
        angle: actor.angle,
        radius: 132,
        color: '#34D399',
        coreColor: '#ECFDF5',
        life: 0.36,
        arcSpan: Math.PI * 1.92,
        thickness: 12,
      });
      spawnParticles(
        world,
        actor.x,
        actor.y,
        14,
        ['#10B981', '#A7F3D0', '#4ADE80'],
        'leaf',
        145,
        320,
        5,
        10,
        0.52,
        {drag: 0.06}
      );
      spawnParticles(
        world,
        actor.x,
        actor.y,
        10,
        ['#E2E8F0', '#CCFBF1'],
        'smoke',
        110,
        245,
        6,
        12,
        0.45
      );
      if (dist <= 165) {
        applyDamage(
          world,
          actor,
          target,
          actor.computedStats.attackDamage * 1.52 * rankScale,
          540,
          'WIND_SPIN',
          true
        );
      }
      break;
    }
    case 'HEALING_AURA': {
      const healPct = 0.22 + (slot.level - 1) * 0.02;
      const totalWanted = Math.round(actor.maxHp * healPct);
      const firstPulse = Math.max(1, Math.round(totalWanted * 0.4));
      const remainingPerPulse = Math.max(1, Math.round((totalWanted - firstPulse) / 2));

      actor.healingAuraTimer = 0.95;
      actor.healPulsesRemaining = 2;
      actor.healPulseTimer = 0.3;
      actor.healAmountPerPulse = remainingPerPulse;

      if (actor.hp >= actor.maxHp) {
        spawnFloatingText(world, actor.x, actor.y + 4, 'ĐẦY HP!', '#86EFAC', 1.05);
      }
      applyHealPulse(world, actor, firstPulse);

      spawnShockwave(world, {
        x: actor.x,
        y: actor.y,
        startRadius: 18,
        maxRadius: 112,
        color: '#4ADE80',
        life: 0.45,
        lineWidth: 8,
      });
      break;
    }
  }

  return true;
}

function updateFighterTimers(world: ArenaWorld, fighter: Fighter, dt: number): void {
  const prevShield = fighter.shieldTimer;
  const prevWindSpin = fighter.windSpinTimer;

  fighter.attackCooldown = Math.max(0, fighter.attackCooldown - dt);
  fighter.dodgeCooldown = Math.max(0, fighter.dodgeCooldown - dt);
  fighter.dodgeTimer = Math.max(0, fighter.dodgeTimer - dt);
  fighter.skillAnimTimer = Math.max(0, fighter.skillAnimTimer - dt);

  // Fire Dash 3-Stage transition: Stage 1 (Charge) -> Stage 2 (Dash)
  if (fighter.fireDashChargeTimer > 0) {
    fighter.fireDashChargeTimer = Math.max(0, fighter.fireDashChargeTimer - dt);
    if (fighter.fireDashChargeTimer === 0) {
      fighter.fireDashTimer = 0.26;
      spawnShockwave(world, {
        x: fighter.x,
        y: fighter.y,
        startRadius: 16,
        maxRadius: 82,
        color: '#F97316',
        life: 0.22,
        lineWidth: 6,
      });
      spawnParticles(
        world,
        fighter.x,
        fighter.y,
        10,
        ['#F97316', '#FDE047', '#FFFFFF'],
        'ember',
        120,
        240,
        4,
        8,
        0.3,
        {
          angleCenter: Math.atan2(-fighter.fireDashDirY, -fighter.fireDashDirX),
          spread: 1.2,
          additive: true,
        }
      );
    }
  }

  fighter.fireDashTimer = Math.max(0, fighter.fireDashTimer - dt);

  // Wind Spin synchronized character rotation + spiral trail & collapse ring
  if (fighter.windSpinTimer > 0) {
    fighter.windSpinTimer = Math.max(0, fighter.windSpinTimer - dt);
    fighter.spinAngle += dt * 30;
    if (world.quality !== 'low') {
      spawnTrailNode(world, {
        x: fighter.x,
        y: fighter.y,
        angle: fighter.spinAngle,
        radius: fighter.radius + 30,
        color: '#10B981',
        secondaryColor: '#A7F3D0',
        life: 0.16,
        maxLife: 0.16,
        kind: 'wind',
      });
    }
    if (prevWindSpin > 0.12 && fighter.windSpinTimer <= 0.12) {
      // Collapse vortex inward cleanly at end
      spawnShockwave(world, {
        x: fighter.x,
        y: fighter.y,
        startRadius: 132,
        maxRadius: 132,
        color: '#34D399',
        life: 0.16,
        lineWidth: 6,
        contract: true,
      });
    }
  }

  // Healing Aura rhythmic pulses (strictly capped at maxHp)
  if (fighter.healPulsesRemaining > 0) {
    fighter.healPulseTimer -= dt;
    if (fighter.healPulseTimer <= 0) {
      fighter.healPulsesRemaining -= 1;
      fighter.healPulseTimer = 0.3;
      applyHealPulse(world, fighter, fighter.healAmountPerPulse);
      soundEngine.playHealPulse();
    }
  }
  fighter.healingAuraTimer = Math.max(0, fighter.healingAuraTimer - dt);

  // Iron Shield countdown + crack/shatter on expiration
  fighter.shieldTimer = Math.max(0, fighter.shieldTimer - dt);
  fighter.shieldHitTimer = Math.max(0, fighter.shieldHitTimer - dt);
  if (prevShield > 0 && fighter.shieldTimer === 0) {
    spawnShockwave(world, {
      x: fighter.x,
      y: fighter.y,
      startRadius: fighter.radius + 10,
      maxRadius: 88,
      color: '#93C5FD',
      life: 0.25,
      lineWidth: 4,
      dashed: true,
    });
    spawnParticles(
      world,
      fighter.x,
      fighter.y,
      12,
      ['#60A5FA', '#BFDBFE', '#FFFFFF'],
      'shard',
      110,
      260,
      4,
      9,
      0.38,
      {additive: true}
    );
    soundEngine.playShieldShatter();
  }

  fighter.speedBoostTimer = Math.max(0, fighter.speedBoostTimer - dt);
  fighter.stealthTimer = Math.max(0, fighter.stealthTimer - dt);
  fighter.hitFlashTimer = Math.max(0, fighter.hitFlashTimer - dt);
  fighter.stunTimer = Math.max(0, fighter.stunTimer - dt);
  fighter.squashTimer = Math.max(0, fighter.squashTimer - dt);
  fighter.dustTimer = Math.max(0, fighter.dustTimer - dt);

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

function updateAttackFrames(
  world: ArenaWorld,
  attacker: Fighter,
  defender: Fighter,
  dt: number
): void {
  if (attacker.fireDashTimer > 0) {
    // Stage 2: Flame motion trail + reverse flying ember particles
    spawnTrailNode(world, {
      x: attacker.x,
      y: attacker.y,
      angle: attacker.angle,
      radius: attacker.radius,
      color: '#F97316',
      secondaryColor: '#FDE047',
      life: 0.22,
      maxLife: 0.22,
      kind: 'flame',
    });
    spawnParticles(
      world,
      attacker.x - attacker.fireDashDirX * 20,
      attacker.y - attacker.fireDashDirY * 20,
      3,
      ['#F97316', '#EF4444', '#FDE047'],
      'ember',
      110,
      240,
      4.5,
      9.5,
      0.28,
      {
        angleCenter: Math.atan2(-attacker.fireDashDirY, -attacker.fireDashDirX),
        spread: 0.9,
        additive: true,
      }
    );

    if (!attacker.fireDashHasHit) {
      const dist = Math.hypot(defender.x - attacker.x, defender.y - attacker.y);
      if (dist <= attacker.radius + defender.radius + 16) {
        attacker.fireDashHasHit = true;
        const fireSlot = attacker.skills.find((s) => s.id === 'FIRE_DASH');
        const signatureBonus = attacker.rooster.combatSkills.includes('FIRE_DASH') ? 1.08 : 1;
        const rankScale = (1 + ((fireSlot?.level ?? 1) - 1) * 0.08) * signatureBonus;
        applyDamage(
          world,
          attacker,
          defender,
          attacker.computedStats.attackDamage * 1.55 * rankScale,
          360,
          'FIRE_DASH',
          true
        );
      }
    }
  }

  if (attacker.attackWindup > 0) {
    attacker.attackWindup -= dt;
    if (attacker.attackWindup <= 0) {
      attacker.attackWindup = 0;
      // Forward lunge + directional crescent slash ribbon
      attacker.vx += Math.cos(attacker.angle) * 145;
      attacker.vy += Math.sin(attacker.angle) * 145;
      const swingBias = attacker.comboCount % 2 === 1 ? -0.14 : 0.14;
      spawnSlash(world, {
        x: attacker.x + Math.cos(attacker.angle) * 28,
        y: attacker.y + Math.sin(attacker.angle) * 28,
        angle: attacker.angle + swingBias,
        radius: 64,
        color: attacker.rooster.palette.accent,
        coreColor: '#FFFFFF',
        life: 0.17,
        arcSpan: Math.PI * 0.84,
        thickness: 11,
      });
    }
    return;
  }

  if (attacker.attackActive > 0) {
    attacker.attackActive -= dt;
    if (!attacker.attackHasHit) {
      const dx = defender.x - attacker.x;
      const dy = defender.y - attacker.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= 92) {
        const angleToDef = Math.atan2(dy, dx);
        let diff = angleToDef - attacker.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) <= 1.28) {
          attacker.attackHasHit = true;
          applyDamage(
            world,
            attacker,
            defender,
            attacker.computedStats.attackDamage,
            250,
            'ATTACK',
            false
          );
        }
      }
    }
  }
}

function pickAISkillSlot(ai: Fighter, player: Fighter, dist: number): number | null {
  const aiHpRatio = ai.hp / ai.maxHp;
  for (let i = 0; i < ai.skills.length; i++) {
    if (!canActivateSkill(ai, i)) continue;
    const id = ai.skills[i].id;
    const isSignature = ai.rooster.combatSkills.includes(id);
    if (id === 'HEALING_AURA' && aiHpRatio < 0.56) return i;
    if (id === 'IRON_SHIELD' && dist < 145 && ai.shieldTimer <= 0 && (isSignature || player.energy >= 40)) {
      return i;
    }
    if (id === 'WIND_SPIN' && dist <= 155 && (isSignature || aiHpRatio < 0.7)) return i;
    if (id === 'THUNDER_STRIKE' && dist <= 175 && (isSignature || Math.random() < 0.55)) return i;
    if (id === 'FIRE_DASH' && dist >= 95 && dist <= 265 && (isSignature || Math.random() < 0.55)) {
      return i;
    }
  }
  return null;
}

function updateAI(world: ArenaWorld, dt: number): {moveX: number; moveY: number} {
  const ai = world.enemy;
  const player = world.player;
  const tier = world.tier;

  if (ai.stunTimer > 0 || ai.fireDashTimer > 0 || ai.fireDashChargeTimer > 0) {
    return {moveX: 0, moveY: 0};
  }

  const dx = player.x - ai.x;
  const dy = player.y - ai.y;
  const dist = Math.hypot(dx, dy) || 1;
  const dirX = dx / dist;
  const dirY = dy / dist;

  if (
    (player.attackWindup > 0 || player.fireDashTimer > 0 || player.fireDashChargeTimer > 0 || player.skillAnimTimer > 0.2) &&
    dist < 145 &&
    ai.dodgeCooldown <= 0 &&
    ai.dodgeTimer <= 0 &&
    Math.random() < tier.aiReactionChance * dt * 12
  ) {
    ai.aiState = 'DODGE';
    const perpX = -dirY * ai.aiStrafeDir;
    const perpY = dirX * ai.aiStrafeDir;
    tryDodge(world, ai, perpX - dirX * 0.4, perpY - dirY * 0.4);
    ai.aiDecisionTimer = 0.28;
    return {moveX: 0, moveY: 0};
  }

  ai.aiDecisionTimer -= dt;
  const hpRatio = ai.hp / ai.maxHp;
  const readySkillIndex = pickAISkillSlot(ai, player, dist);

  if (ai.aiDecisionTimer <= 0) {
    ai.aiDecisionTimer = 0.2 + Math.random() * 0.24;
    if (Math.random() < 0.34) {
      ai.aiStrafeDir *= -1;
    }

    if (readySkillIndex !== null && Math.random() < tier.aiSkillPrecision) {
      ai.aiState = 'SKILL';
    } else if (hpRatio < 0.28 && ai.attackCooldown > 0.12 && dist < 165) {
      ai.aiState = 'RETREAT';
    } else if (dist <= 86 && ai.attackCooldown <= 0.05) {
      ai.aiState = 'ATTACK';
    } else if (dist > 220 && Math.random() < 0.22 && ai.aiState !== 'APPROACH') {
      ai.aiState = 'PATROL';
      ai.aiPatrolAngle = Math.atan2(dy, dx) + ai.aiStrafeDir * 0.9;
    } else {
      ai.aiState = 'APPROACH';
    }
  }

  switch (ai.aiState) {
    case 'SKILL': {
      if (readySkillIndex !== null) {
        tryActivateSkillSlot(world, ai, player, readySkillIndex);
      }
      ai.aiState = 'APPROACH';
      return {moveX: dirX, moveY: dirY};
    }
    case 'ATTACK': {
      tryBasicAttack(world, ai, player);
      if (Math.random() < tier.aiAggression) {
        return {moveX: dirX * 0.5, moveY: dirY * 0.5};
      }
      return {moveX: -dirY * ai.aiStrafeDir * 0.6, moveY: dirX * ai.aiStrafeDir * 0.6};
    }
    case 'RETREAT': {
      const distFromCenter = Math.hypot(ai.x - ARENA_CENTER_X, ai.y - ARENA_CENTER_Y);
      if (distFromCenter > ARENA_RADIUS - 75) {
        return {moveX: -dirY * ai.aiStrafeDir, moveY: dirX * ai.aiStrafeDir};
      }
      return {
        moveX: -dirX * 0.8 + -dirY * ai.aiStrafeDir * 0.5,
        moveY: -dirY * 0.8 + dirX * ai.aiStrafeDir * 0.5,
      };
    }
    case 'PATROL': {
      const targetX = ARENA_CENTER_X + Math.cos(ai.aiPatrolAngle) * (ARENA_RADIUS * 0.55);
      const targetY = ARENA_CENTER_Y + Math.sin(ai.aiPatrolAngle) * (ARENA_RADIUS * 0.55);
      const pdx = targetX - ai.x;
      const pdy = targetY - ai.y;
      const plen = Math.hypot(pdx, pdy) || 1;
      return {moveX: (pdx / plen) * 0.85, moveY: (pdy / plen) * 0.85};
    }
    case 'DODGE':
    case 'APPROACH':
    default: {
      const strafeWeight = dist < 130 ? 0.55 : 0.25;
      const mx = dirX + -dirY * ai.aiStrafeDir * strafeWeight;
      const my = dirY + dirX * ai.aiStrafeDir * strafeWeight;
      const mlen = Math.hypot(mx, my) || 1;
      if (dist <= 84 && ai.attackCooldown <= 0) {
        tryBasicAttack(world, ai, player);
      }
      return {moveX: mx / mlen, moveY: my / mlen};
    }
  }
}

function integrateMovement(
  world: ArenaWorld,
  fighter: Fighter,
  rawMoveX: number,
  rawMoveY: number,
  dt: number
): void {
  const rawLen = Math.hypot(rawMoveX, rawMoveY);
  const moveX = rawLen > 1 ? rawMoveX / rawLen : rawMoveX;
  const moveY = rawLen > 1 ? rawMoveY / rawLen : rawMoveY;

  if (fighter.stunTimer > 0 || fighter.fireDashChargeTimer > 0) {
    fighter.vx *= Math.pow(0.01, dt);
    fighter.vy *= Math.pow(0.01, dt);
  } else if (fighter.fireDashTimer > 0) {
    const dashSpeed = fighter.computedStats.moveSpeed * 2.95;
    fighter.x += fighter.fireDashDirX * dashSpeed * dt;
    fighter.y += fighter.fireDashDirY * dashSpeed * dt;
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
  } else {
    const speedMult = fighter.speedBoostTimer > 0 ? 1.38 : 1;
    const targetVx = moveX * fighter.computedStats.moveSpeed * speedMult;
    const targetVy = moveY * fighter.computedStats.moveSpeed * speedMult;
    const moveMagSq = moveX * moveX + moveY * moveY;
    const isMovingInput = moveMagSq > 0.01;

    // Ultra-crisp start & stop response for player controls while preserving knockback during hitFlash
    const responseRate =
      fighter.hitFlashTimer > 0 ? 11 : isMovingInput ? 44 : 38;
    const blend = 1 - Math.exp(-responseRate * dt);
    fighter.vx += (targetVx - fighter.vx) * blend;
    fighter.vy += (targetVy - fighter.vy) * blend;

    if (!isMovingInput && fighter.hitFlashTimer <= 0 && Math.abs(fighter.vx) + Math.abs(fighter.vy) < 10) {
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
          0.28
        );
        if (fighter.id === 'player') {
          soundEngine.playStep();
        }
      }
    }
  }

  fighter.x += fighter.vx * dt;
  fighter.y += fighter.vy * dt;

  // Keep inside circular arena (squared-distance fast path)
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
}

function resolveFighterCollision(world: ArenaWorld, a: Fighter, b: Fighter): void {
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

  if ((a.fireDashTimer > 0 || b.fireDashTimer > 0) && world.quality !== 'low') {
    spawnParticles(
      world,
      (a.x + b.x) * 0.5,
      (a.y + b.y) * 0.5,
      5,
      ['#FACC15', '#FFFFFF'],
      'spark',
      65,
      160,
      3.5,
      6.5,
      0.22,
      {additive: true}
    );
  }
}

export function stepArenaWorld(
  world: ArenaWorld,
  input: InputState,
  rawDt: number
): void {
  if (world.winner) return;

  const baseDt = Math.min(0.05, Math.max(0, rawDt));
  const {player, enemy} = world;

  // Snapshot previous state for sub-frame render interpolation (60/120/144Hz smooth)
  player.prevX = player.x;
  player.prevY = player.y;
  player.prevAngle = player.angle;
  enemy.prevX = enemy.x;
  enemy.prevY = enemy.y;
  enemy.prevAngle = enemy.angle;

  // KO slow-motion sequence before latching winner
  if (world.koPendingWinner) {
    world.slowMoTimer = Math.max(0, world.slowMoTimer - baseDt);
    const dt = baseDt * 0.28;
    world.elapsedTime += dt;
    if (world.shakeTimer > 0) {
      world.shakeTimer = Math.max(0, world.shakeTimer - baseDt);
      if (world.shakeTimer === 0) world.shakeIntensity = 0;
    }
    stepVfxWorld(world, dt, ARENA_CENTER_X, ARENA_CENTER_Y);

    if (world.slowMoTimer <= 0) {
      world.winner = world.koPendingWinner;
      const defeated = world.winner === 'player' ? world.enemy : world.player;
      spawnParticles(
        world,
        defeated.x,
        defeated.y,
        24,
        ['#FDE047', '#F97316', '#FFFFFF'],
        'feather',
        120,
        340,
        6,
        13,
        0.8
      );
    }
    return;
  }

  const dt = baseDt;
  world.elapsedTime += dt;
  world.stats.durationSec = world.elapsedTime;
  world.crowdExcitementTimer = Math.max(0, world.crowdExcitementTimer - dt);

  updateFighterTimers(world, player, dt);
  updateFighterTimers(world, enemy, dt);

  // Process multi-key skill queue without drops
  if (input.skillSlotsQueued && input.skillSlotsQueued.length > 0) {
    for (let i = 0; i < input.skillSlotsQueued.length; i++) {
      tryActivateSkillSlot(world, player, enemy, input.skillSlotsQueued[i]);
    }
  } else if (input.skillSlotQueued !== null) {
    tryActivateSkillSlot(world, player, enemy, input.skillSlotQueued);
  }
  if (input.dodgeQueued) {
    tryDodge(world, player, input.moveX, input.moveY);
  }
  if (input.attackQueued) {
    tryBasicAttack(world, player, enemy);
  }

  const aiMove = updateAI(world, dt);

  integrateMovement(world, player, input.moveX, input.moveY, dt);
  integrateMovement(world, enemy, aiMove.moveX, aiMove.moveY, dt);
  resolveFighterCollision(world, player, enemy);

  updateAttackFrames(world, player, enemy, dt);
  updateAttackFrames(world, enemy, player, dt);

  if (world.shakeTimer > 0) {
    world.shakeTimer = Math.max(0, world.shakeTimer - dt);
    if (world.shakeTimer === 0) world.shakeIntensity = 0;
  }

  stepVfxWorld(world, dt, ARENA_CENTER_X, ARENA_CENTER_Y);

  if (!world.koPendingWinner && (enemy.hp <= 0 || player.hp <= 0)) {
    world.koPendingWinner = enemy.hp <= 0 ? 'player' : 'enemy';
    world.slowMoTimer = 0.45;
  }
}
