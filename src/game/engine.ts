import {AI_DIFFICULTY_MAP, getHeroCombatProfile} from '../data/roosters';
import {createEmptySkillTree, getEffectiveCombatStats} from '../data/progression';
import {
  AIDifficulty,
  ArenaMapId,
  ArenaTier,
  CombatSkillId,
  Fighter,
  GameMode,
  GraphicsQuality,
  RoosterDefinition,
  RoosterSkillTree,
  SkillSlotRuntime,
} from '../types/game';
import {AIController} from './aiController';
import {
  applyBossDamageToFighter,
  applyFighterCommand,
  canActivateSkill,
  integrateMovement,
  resolveFighterCollision,
  spawnHazardZonePooled,
  stepClones,
  stepHazardZones,
  stepProjectiles,
  stepTelegraphs,
  updateAttackFrames,
  updateFighterAnimState,
  updateFighterTimers,
} from './combatSystem';
import {
  recalculateFighterStats,
  stepAiEquipmentShopping,
  stepAutoBuyEquipment,
} from './equipmentSystem';
import {getMatchExpForNextLevel, stepAiSkillUpgrades} from './levelSystem';
import {
  createInitialBoss,
  createMapObstacles,
  stepMapInteractiveFeatures,
} from './mapObjectsSystem';
import {PlayerController} from './playerController';
import {getRoosterSkills} from './skills/registry';
import {createInitialCamera, spawnParticles, stepVfxWorld} from './vfxEngine';
import {
  ARENA_CENTER_X,
  ARENA_CENTER_Y,
  ARENA_RADIUS,
  ArenaWorld,
  FIGHTER_RADIUS,
  FighterCommand,
  InputState,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './worldTypes';

export {
  ARENA_CENTER_X,
  ARENA_CENTER_Y,
  ARENA_RADIUS,
  canActivateSkill,
  FIGHTER_RADIUS,
  WORLD_HEIGHT,
  WORLD_WIDTH,
};
export type {ArenaWorld, FighterCommand, InputState};

function createSkillSlots(
  rooster: RoosterDefinition,
  characterSkillLevels?: Partial<Record<string, number>>,
  legacySkillLevels?: Partial<Record<CombatSkillId, number>>
): SkillSlotRuntime[] {
  const defs = getRoosterSkills(rooster.id);
  return defs.map((def) => {
    const savedLv =
      characterSkillLevels?.[def.id] ??
      (def.legacyLink ? legacySkillLevels?.[def.legacyLink] : undefined) ??
      1;
    const lv = Math.max(1, Math.min(5, savedLv));
    return {
      id: def.id,
      key: def.key,
      name: def.name,
      iconId: def.iconId,
      accentColor: def.accentColor,
      cooldown: 0,
      cooldownMax: def.cooldown,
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
  characterSkillLevels: Partial<Record<string, number>> | undefined,
  legacySkillLevels: Partial<Record<CombatSkillId, number>> | undefined,
  statScale: number,
  startX: number,
  startY: number,
  startAngle: number,
  autoBuyEnabled: boolean
): Fighter {
  const effective = getEffectiveCombatStats(rooster.id, skillTree);
  const profile = getHeroCombatProfile(rooster.id);
  const maxHp = Math.round(effective.maxHp * statScale);
  const maxEnergy = effective.maxEnergy;
  const slots = createSkillSlots(rooster, characterSkillLevels, legacySkillLevels);
  const baseAttack = Math.round(effective.attackDamage * (0.85 + statScale * 0.15));
  const baseArmor = Math.round(effective.armor * (0.85 + statScale * 0.15));

  const fighter: Fighter = {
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
    displayHp: maxHp,
    displayHpDelayTimer: 0,
    maxHp,
    energy: Math.round(maxEnergy * 0.55),
    maxEnergy,
    rage: 0,
    maxRage: 100,
    rageHitCooldown: 0,
    rageHurtCooldown: 0,
    perfectDodgeCooldown: 0,
    baseCombatStats: {
      attackDamage: baseAttack,
      maxHp,
      armor: baseArmor,
      moveSpeed: effective.moveSpeed,
      damageReduction: effective.damageReduction,
      energyRegen: effective.energyRegen,
      maxEnergy,
      critChance: effective.critChance,
    },
    computedStats: {
      attackDamage: baseAttack,
      maxHp,
      armor: baseArmor,
      moveSpeed: effective.moveSpeed,
      damageReduction: effective.damageReduction,
      energyRegen: effective.energyRegen,
      maxEnergy,
      critChance: effective.critChance,
      attackSpeedBonus: 0,
      armorPenetration: 0,
      lifesteal: 0,
      cooldownReduction: 0,
      skillDamageBonus: 0,
      flatSkillDamage: 0,
      magicResist: 0,
      reflectRatio: 0,
    },

    matchLevel: 1,
    matchExp: 0,
    matchExpToNext: getMatchExpForNextLevel(1),
    skillPoints: 0,

    gold: 400,
    goldEarnedTotal: 400,
    goldRemainder: 0,
    passiveGoldTimer: 0.5,
    dodgeGoldCooldown: 0,
    achievedMilestones: [],
    inventory: [],
    autoBuyEnabled,

    immortalShieldCooldown: 0,
    phoenixReviveCooldown: 0,
    lightningProcCooldown: 0,
    soulHarvestCooldown: 0,
    reflectCooldown: 0,
    invulnerableTimer: 0,
    lastPurchasedItemName: '',
    lastPurchasedBannerTimer: 0,

    passiveStacks: 0,
    passiveCharge: 0,
    passiveTimer: rooster.id === 'iron' ? 7.0 : rooster.id === 'solar' ? 4.5 : 0,
    passiveActiveTimer: 0,

    recentDamageTaken: 0,
    comboDecayTimer: 0,
    attackCooldown: 0,
    attackCooldownMax: profile.attackCycleSec,
    attackWindup: 0,
    attackActive: 0,
    attackHasHit: false,
    normalAttackStep: 0,
    normalComboResetTimer: 0,
    normalAttackCycleDuration: profile.attackCycleSec,
    comboCount: 0,
    comboResetTimer: 0,
    lastComboAction: null,
    comboChainLabel: '',
    dustTimer: 0,

    dodgeCooldown: 0,
    dodgeCooldownMax: 0,
    dodgeTimer: 0,
    dodgeInvulnTimer: 0,
    dodgeIFrameCooldown: 0,
    dodgeCounterTimer: 0,
    dodgeDirX: 0,
    dodgeDirY: 0,

    skills: slots,
    skillBaseCooldowns: slots.map((s) => s.cooldownMax),
    skillAnimTimer: 0,
    activeSkillSlot: null,
    activeSkillName: '',
    activeSkillBannerTimer: 0,
    activeSkillBannerColor: rooster.palette.accent,
    animState: 'idle',
    animTimer: 0,

    dashTimer: 0,
    dashDuration: 0.25,
    dashDirX: 0,
    dashDirY: 0,
    dashSpeedMult: 2.7,
    dashHasHit: false,
    dashSkillId: '',
    dashDamageMult: 1.4,
    dashKnockback: 300,
    dashColor: rooster.palette.accent,
    dashSecondaryColor: '#FFFFFF',
    dashLeaveFlameTrail: false,
    dashTrailTimer: 0,
    dashStunDuration: 0,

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
    slowTimer: 0,
    rootTimer: 0,
    knockupTimer: 0,
    knockupZ: 0,
    knockupVz: 0,
    knockbackTimer: 0,
    ccDiminishTimer: 0,
    ccChainCount: 0,
    ccImmuneTimer: 0,
    stealthTimer: 0,
    inBush: false,
    bossBuffTimer: 0,
    hitFlashTimer: 0,
    hitFlashColor: '#FFFFFF',
    recoilX: 0,
    recoilY: 0,
    stunTimer: 0,
    squashTimer: 0,
    walkCycle: 0,
    castLockTimer: 0,

    aiState: 'PATROL',
    aiDecisionTimer: 0.25,
    aiShopTimer: 1.8,
    aiStrafeDir: Math.random() < 0.5 ? 1 : -1,
    aiPatrolAngle: Math.random() * Math.PI * 2,
    aiThreatSeenTimer: 0,
    aiComboQueue: [],
    aiPreferredRange: 90,
  };

  recalculateFighterStats(fighter);
  return fighter;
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
  reduceFlash = false,
  playerCharacterSkillLevels?: Partial<Record<string, number>>,
  mode: GameMode = 'AI',
  aiDifficulty: AIDifficulty = 'NORMAL'
): ArenaWorld {
  const isLocal2P = mode === 'LOCAL_2P';
  const diffDef = AI_DIFFICULTY_MAP[aiDifficulty] || AI_DIFFICULTY_MAP.NORMAL;

  // In Local 2P, both players start with symmetric fair stats so matchups depend purely on skill
  const p1Tree = isLocal2P ? createEmptySkillTree() : playerSkillTree;
  const p1SkillLvs = isLocal2P ? undefined : playerSkillLevels;
  const p1CharSkillLvs = isLocal2P ? undefined : playerCharacterSkillLevels;

  const aiTree = createEmptySkillTree();
  if (!isLocal2P) {
    const aiTreeRank = aiDifficulty === 'HARD' ? 4 : aiDifficulty === 'NORMAL' ? 2 : 0;
    aiTree.attack = aiTreeRank;
    aiTree.defense = aiTreeRank;
    aiTree.speed = aiTreeRank;
    aiTree.stamina = aiTreeRank;
    aiTree.critical = aiDifficulty === 'HARD' ? 3 : aiDifficulty === 'NORMAL' ? 1 : 0;
    aiTree.recovery = aiTreeRank;
  }

  const p2StatScale = isLocal2P ? 1 : diffDef.enemyStatMultiplier;

  // In Local 2P spawn horizontally facing each other (Left vs Right) for intuitive side-by-side keyboard play;
  // in 1P vs AI keep classic vertical top/bottom layout for mobile portrait readability.
  const p1StartX = isLocal2P ? ARENA_CENTER_X - 165 : ARENA_CENTER_X;
  const p1StartY = isLocal2P ? ARENA_CENTER_Y : ARENA_CENTER_Y + 175;
  const p1StartAngle = isLocal2P ? 0 : -Math.PI / 2;

  const p2StartX = isLocal2P ? ARENA_CENTER_X + 165 : ARENA_CENTER_X;
  const p2StartY = isLocal2P ? ARENA_CENTER_Y : ARENA_CENTER_Y - 175;
  const p2StartAngle = isLocal2P ? Math.PI : Math.PI / 2;

  const player = createFighter(
    'player',
    playerRooster,
    p1Tree,
    p1CharSkillLvs,
    p1SkillLvs,
    1,
    p1StartX,
    p1StartY,
    p1StartAngle,
    mode !== 'TRAINING'
  );

  const enemy = createFighter(
    'enemy',
    enemyRooster,
    aiTree,
    undefined,
    undefined,
    p2StatScale,
    p2StartX,
    p2StartY,
    p2StartAngle,
    mode === 'LOCAL_2P'
  );

  if (mode === 'TRAINING') {
    player.gold = 9999;
    enemy.gold = 9999;
    enemy.aiShopTimer = 9999;
  }

  return {
    mode,
    aiDifficulty,
    player,
    enemy,
    tier,
    mapId,
    arenaCenterX: ARENA_CENTER_X,
    arenaCenterY: ARENA_CENTER_Y,
    arenaRadius: ARENA_RADIUS,
    nextEntityId: 1,
    boss: createInitialBoss(),
    bossRespawnTimer: 26,
    runes: [],
    runeSpawnTimer: 10,
    mapHazardTimer: 8,
    obstacles: createMapObstacles(mapId),
    projectiles: [],
    projectilePool: [],
    hazardZones: [],
    hazardZonePool: [],
    telegraphs: [],
    telegraphPool: [],
    clones: [],
    particles: [],
    particlePool: [],
    trails: [],
    trailPool: [],
    floatingTexts: [],
    floatingTextPool: [],
    slashes: [],
    shockwaves: [],
    shockwavePool: [],
    lightningBolts: [],
    screenFlash: null,
    camera: createInitialCamera(ARENA_CENTER_X, ARENA_CENTER_Y),
    shakeTimer: 0,
    shakeIntensity: 0,
    hitStopTimer: 0,
    slowMoTimer: 0,
    crowdExcitementTimer: 0,
    koPendingWinner: null,
    elapsedTime: 0,
    stats: {
      damageDealt: 0,
      damageTaken: 0,
      hitsLanded: 0,
      attacksAttempted: 0,
      ultimatesUsed: 0,
      dodgesDone: 0,
      skillsUsed: 0,
      maxCombo: 0,
      perfectDodges: 0,
      bossSlain: 0,
      runesCollected: 0,
      p2DamageDealt: 0,
      p2HitsLanded: 0,
      p2AttacksAttempted: 0,
      p2UltimatesUsed: 0,
      p2DodgesDone: 0,
      p2SkillsUsed: 0,
      p2MaxCombo: 0,
      p2PerfectDodges: 0,
      p2BossSlain: 0,
      p2RunesCollected: 0,
      durationSec: 0,
    },
    quality,
    adaptiveScale: 1,
    reduceShake,
    reduceFlash,
    screenShakeEnabled: !reduceShake,
    reducedMotion: false,
    hitFlashIntensity: reduceFlash ? 0.35 : 1,
    vibrationEnabled,
    trainingDummyMode: mode === 'TRAINING' ? 'IDLE' : undefined,
    showHitboxes: false,
    winner: null,
  };
}

const p1CmdScratch: FighterCommand = {
  moveX: 0,
  moveY: 0,
  attackQueued: false,
  normalAttackHeld: false,
  dodgeQueued: false,
  dodgeHeld: false,
  skillSlotsQueued: [],
};

const p2CmdScratch: FighterCommand = {
  moveX: 0,
  moveY: 0,
  attackQueued: false,
  normalAttackHeld: false,
  dodgeQueued: false,
  dodgeHeld: false,
  skillSlotsQueued: [],
};

const aiControllers: Record<AIDifficulty, AIController> = {
  EASY: new AIController('EASY'),
  NORMAL: new AIController('NORMAL'),
  HARD: new AIController('HARD'),
};

export function stepArenaWorld(
  world: ArenaWorld,
  input: InputState,
  rawDt: number,
  p2Input?: InputState | null
): void {
  if (world.winner) return;

  const baseDt = Math.min(0.05, Math.max(0, rawDt));
  const {player, enemy} = world;

  player.prevX = player.x;
  player.prevY = player.y;
  player.prevAngle = player.angle;
  enemy.prevX = enemy.x;
  enemy.prevY = enemy.y;
  enemy.prevAngle = enemy.angle;

  if (world.koPendingWinner) {
    world.slowMoTimer = Math.max(0, world.slowMoTimer - baseDt);
    const dt = baseDt * 0.28;
    world.elapsedTime += dt;
    if (world.shakeTimer > 0) {
      world.shakeTimer = Math.max(0, world.shakeTimer - baseDt);
      if (world.shakeTimer === 0) world.shakeIntensity = 0;
    }
    updateFighterAnimState(world, player);
    updateFighterAnimState(world, enemy);
    stepVfxWorld(world, dt, ARENA_CENTER_X, ARENA_CENTER_Y);

    if (world.slowMoTimer <= 0) {
      world.winner = world.koPendingWinner;
      updateFighterAnimState(world, player);
      updateFighterAnimState(world, enemy);
      const defeated = world.winner === 'player' ? world.enemy : world.player;
      spawnParticles(
        world,
        defeated.x,
        defeated.y,
        22,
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

  // Hit-Stop (tactile impact freeze <= 115ms) pauses combat simulation while keeping shake/flash responsive
  if (world.hitStopTimer > 0) {
    world.hitStopTimer = Math.max(0, world.hitStopTimer - baseDt);
    if (world.shakeTimer > 0) {
      world.shakeTimer = Math.max(0, world.shakeTimer - baseDt);
      if (world.shakeTimer === 0) world.shakeIntensity = 0;
    }
    if (world.screenFlash) {
      world.screenFlash.life -= baseDt;
      if (world.screenFlash.life <= 0) world.screenFlash = null;
    }
    return;
  }

  let dt = baseDt;
  if (world.slowMoTimer > 0) {
    world.slowMoTimer = Math.max(0, world.slowMoTimer - baseDt);
    dt = baseDt * 0.45;
  }
  world.elapsedTime += dt;
  world.stats.durationSec = world.elapsedTime;
  world.crowdExcitementTimer = Math.max(0, world.crowdExcitementTimer - dt);

  updateFighterTimers(world, player, dt);
  updateFighterTimers(world, enemy, dt);

  // Player 1 controller -> CombatSystem + Auto Buy
  PlayerController.fromInputState(input, p1CmdScratch);
  applyFighterCommand(world, player, enemy, p1CmdScratch);
  stepAutoBuyEquipment(world, player);

  // Player 2 (Local 2P) OR Training Dummy OR AIController (Player vs AI) -> Shared CombatSystem
  if (world.mode === 'LOCAL_2P') {
    PlayerController.fromInputState(p2Input, p2CmdScratch);
    stepAutoBuyEquipment(world, enemy);
  } else if (world.mode === 'TRAINING') {
    const dummyMode = world.trainingDummyMode ?? 'IDLE';
    if (dummyMode === 'AI') {
      aiControllers.NORMAL.decide(world, dt, p2CmdScratch);
    } else if (dummyMode === 'MOVE') {
      const targetX = ARENA_CENTER_X + 125 + Math.cos(world.elapsedTime * 1.4) * 55;
      const targetY = ARENA_CENTER_Y + Math.sin(world.elapsedTime * 2.1) * 145;
      const mdx = targetX - enemy.x;
      const mdy = targetY - enemy.y;
      const mdist = Math.hypot(mdx, mdy);
      p2CmdScratch.moveX = mdist > 8 ? mdx / mdist : 0;
      p2CmdScratch.moveY = mdist > 8 ? mdy / mdist : 0;
      p2CmdScratch.attackQueued = false;
      p2CmdScratch.normalAttackHeld = false;
      p2CmdScratch.dodgeQueued = false;
      p2CmdScratch.dodgeHeld = false;
      p2CmdScratch.skillSlotsQueued.length = 0;
    } else {
      p2CmdScratch.moveX = 0;
      p2CmdScratch.moveY = 0;
      p2CmdScratch.attackQueued = false;
      p2CmdScratch.normalAttackHeld = false;
      p2CmdScratch.dodgeQueued = false;
      p2CmdScratch.dodgeHeld = false;
      p2CmdScratch.skillSlotsQueued.length = 0;
    }
    if (enemy.hp < enemy.maxHp && enemy.comboDecayTimer <= 0 && enemy.recentDamageTaken <= 0) {
      enemy.hp = Math.min(enemy.maxHp, enemy.hp + enemy.maxHp * 0.45 * dt);
    }
  } else {
    aiControllers[world.aiDifficulty].decide(world, dt, p2CmdScratch);
    stepAiEquipmentShopping(world, world.aiDifficulty);
    stepAiSkillUpgrades(world, world.aiDifficulty);
  }
  applyFighterCommand(world, enemy, player, p2CmdScratch);

  integrateMovement(world, player, p1CmdScratch.moveX, p1CmdScratch.moveY, dt);
  integrateMovement(world, enemy, p2CmdScratch.moveX, p2CmdScratch.moveY, dt);
  resolveFighterCollision(player, enemy);

  stepMapInteractiveFeatures(world, dt, spawnHazardZonePooled, applyBossDamageToFighter);

  updateAttackFrames(world, player, enemy, dt);
  updateAttackFrames(world, enemy, player, dt);

  stepTelegraphs(world, dt);
  stepProjectiles(world, dt);
  stepHazardZones(world, dt);
  stepClones(world, dt);

  updateFighterAnimState(world, player);
  updateFighterAnimState(world, enemy);

  if (world.shakeTimer > 0) {
    world.shakeTimer = Math.max(0, world.shakeTimer - dt);
    if (world.shakeTimer === 0) world.shakeIntensity = 0;
  }

  stepVfxWorld(world, dt, ARENA_CENTER_X, ARENA_CENTER_Y);

  if (world.mode !== 'TRAINING' && !world.koPendingWinner && (enemy.hp <= 0 || player.hp <= 0)) {
    world.koPendingWinner = enemy.hp <= 0 ? 'player' : 'enemy';
    world.slowMoTimer = 0.48;
  }
}
