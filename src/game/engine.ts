import {soundEngine} from '../audio/soundEngine';
import {createEmptySkillTree, getEffectiveCombatStats} from '../data/progression';
import {COMBAT_SKILLS} from '../data/roosters';
import {
  ArenaTier,
  CombatSkillId,
  Fighter,
  FloatingText,
  GraphicsQuality,
  LightningBoltEffect,
  MatchStats,
  Particle,
  RoosterDefinition,
  RoosterSkillTree,
  ShockwaveEffect,
  SkillSlotRuntime,
  SlashEffect,
} from '../types/game';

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
  skillSlotQueued: number | null; // 0, 1, or 2
}

export interface ArenaWorld {
  player: Fighter;
  enemy: Fighter;
  tier: ArenaTier;
  particles: Particle[];
  floatingTexts: FloatingText[];
  slashes: SlashEffect[];
  shockwaves: ShockwaveEffect[];
  lightningBolts: LightningBoltEffect[];
  shakeTimer: number;
  shakeIntensity: number;
  elapsedTime: number;
  stats: MatchStats;
  quality: GraphicsQuality;
  vibrationEnabled: boolean;
  winner: 'player' | 'enemy' | null;
}

function createSkillSlots(
  skillIds: [CombatSkillId, CombatSkillId, CombatSkillId],
  skillLevels?: Partial<Record<CombatSkillId, number>>
): SkillSlotRuntime[] {
  return skillIds.map((id) => {
    const def = COMBAT_SKILLS[id];
    const lv = skillLevels?.[id] ?? 1;
    // Slight cooldown refinement per rank, clamped for balance
    const cooldownMax = Math.max(def.cooldown * 0.8, def.cooldown - (lv - 1) * 0.2);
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
    vx: 0,
    vy: 0,
    angle: startAngle,
    radius: FIGHTER_RADIUS,
    hp: maxHp,
    maxHp,
    energy: Math.round(maxEnergy * 0.45),
    maxEnergy,
    computedStats: {
      attackDamage: Math.round(effective.attackDamage * statScale),
      moveSpeed: effective.moveSpeed,
      damageReduction: effective.damageReduction,
      energyRegen: effective.energyRegen,
      critChance: effective.critChance,
    },
    attackCooldown: 0,
    attackCooldownMax: 0.44,
    attackWindup: 0,
    attackActive: 0,
    attackHasHit: false,
    comboCount: 0,
    comboResetTimer: 0,

    dodgeCooldown: 0,
    dodgeCooldownMax: 1.5,
    dodgeTimer: 0,
    dodgeDirX: 0,
    dodgeDirY: 0,

    skills: createSkillSlots(rooster.combatSkills, skillLevels),
    skillAnimTimer: 0,
    fireDashTimer: 0,
    fireDashDirX: 0,
    fireDashDirY: 0,
    fireDashHasHit: false,
    healingAuraTimer: 0,

    shieldTimer: 0,
    speedBoostTimer: 0,
    stealthTimer: 0,
    hitFlashTimer: 0,
    stunTimer: 0,
    squashTimer: 0,
    walkCycle: 0,

    aiState: 'PATROL',
    aiDecisionTimer: 0.25,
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
  vibrationEnabled: boolean
): ArenaWorld {
  const aiTree = createEmptySkillTree();
  // AI gets modest skill tree scaling based on tier difficulty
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
    particles: [],
    floatingTexts: [],
    slashes: [],
    shockwaves: [],
    lightningBolts: [],
    shakeTimer: 0,
    shakeIntensity: 0,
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
    vibrationEnabled,
    winner: null,
  };
}

function getParticleMultiplier(quality: GraphicsQuality): number {
  if (quality === 'low') return 0.45;
  if (quality === 'medium') return 0.75;
  return 1;
}

function spawnParticles(
  world: ArenaWorld,
  x: number,
  y: number,
  count: number,
  colors: string[],
  kind: Particle['kind'],
  speedMin: number,
  speedMax: number,
  sizeMin: number,
  sizeMax: number,
  life = 0.45
): void {
  const scaledCount = Math.max(1, Math.round(count * getParticleMultiplier(world.quality)));
  for (let i = 0; i < scaledCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const spd = speedMin + Math.random() * (speedMax - speedMin);
    world.particles.push({
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      size: sizeMin + Math.random() * (sizeMax - sizeMin),
      color: colors[i % colors.length],
      alpha: 1,
      life,
      maxLife: life,
      kind,
      rotation: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 10,
    });
  }
}

function spawnFloatingText(
  world: ArenaWorld,
  x: number,
  y: number,
  text: string,
  color: string,
  scale = 1
): void {
  world.floatingTexts.push({
    x: x + (Math.random() - 0.5) * 20,
    y: y - 24,
    vy: -58,
    text,
    color,
    scale,
    life: 0.78,
    maxLife: 0.78,
  });
}

function triggerShake(world: ArenaWorld, intensity: number, duration: number): void {
  if (world.quality === 'low') return;
  world.shakeIntensity = Math.max(world.shakeIntensity, intensity);
  world.shakeTimer = Math.max(world.shakeTimer, duration);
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

function applyDamage(
  world: ArenaWorld,
  attacker: Fighter,
  defender: Fighter,
  rawDamage: number,
  knockbackForce: number,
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
  const shieldMult = defender.shieldTimer > 0 ? 0.45 : 1; // Iron Shield reduces 55% damage
  const uncappedDmg = Math.round(
    rawDamage * critMult * (1 - defender.computedStats.damageReduction) * shieldMult
  );
  // Balance safeguard: single hit damage cap so no one-shot kills happen
  const maxSingleHitCap = Math.round(defender.maxHp * 0.45);
  const dmg = Math.min(maxSingleHitCap, Math.max(4, uncappedDmg));

  defender.hp = Math.max(0, defender.hp - dmg);
  defender.hitFlashTimer = 0.16;
  defender.squashTimer = 0.18;

  const dx = defender.x - attacker.x;
  const dy = defender.y - attacker.y;
  const dist = Math.hypot(dx, dy) || 1;
  defender.vx += (dx / dist) * knockbackForce;
  defender.vy += (dy / dist) * knockbackForce;

  // Gain energy on hit / taking hit
  attacker.energy = Math.min(attacker.maxEnergy, attacker.energy + (isSkill ? 4 : 11));
  defender.energy = Math.min(defender.maxEnergy, defender.energy + 6);

  attacker.comboCount += 1;
  attacker.comboResetTimer = 2.0;

  if (attacker.id === 'player') {
    world.stats.damageDealt += dmg;
    world.stats.hitsLanded += 1;
    world.stats.maxCombo = Math.max(world.stats.maxCombo, attacker.comboCount);
  } else {
    world.stats.damageTaken += dmg;
  }

  const comicLabel =
    defender.shieldTimer > 0
      ? `KHIÊN -${dmg}`
      : isCrit
        ? `CHÍ MẠNG -${dmg}!`
        : `-${dmg}`;
  const textColor =
    defender.shieldTimer > 0 ? '#93C5FD' : isCrit ? '#FACC15' : '#FFFFFF';
  spawnFloatingText(world, defender.x, defender.y, comicLabel, textColor, isCrit ? 1.25 : 1);

  if (isCrit && Math.random() < 0.7) {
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

  spawnParticles(
    world,
    defender.x,
    defender.y,
    isCrit ? 10 : 6,
    [defender.rooster.palette.body, defender.rooster.palette.belly, defender.rooster.palette.accent],
    'feather',
    90,
    240,
    6,
    11,
    0.55
  );
  spawnParticles(
    world,
    defender.x,
    defender.y,
    isCrit ? 8 : 4,
    ['#FDE047', '#FB923C', '#FFFFFF'],
    'star',
    120,
    260,
    4,
    8,
    0.32
  );

  soundEngine.playHit(isCrit);
  triggerShake(world, isCrit ? 8 : 4.5, isCrit ? 0.16 : 0.1);
  if (defender.id === 'player' || isCrit) {
    triggerHaptic(world, isCrit ? 35 : 18);
  }

  return true;
}

function tryBasicAttack(world: ArenaWorld, actor: Fighter, target: Fighter): void {
  if (
    actor.attackCooldown > 0 ||
    actor.attackWindup > 0 ||
    actor.dodgeTimer > 0 ||
    actor.fireDashTimer > 0 ||
    actor.stunTimer > 0
  ) {
    return;
  }
  const dx = target.x - actor.x;
  const dy = target.y - actor.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 145) {
    actor.angle = Math.atan2(dy, dx);
  }
  actor.attackWindup = 0.08;
  actor.attackActive = 0.14;
  actor.attackHasHit = false;
  actor.attackCooldown = actor.attackCooldownMax;
  actor.squashTimer = 0.14;
  actor.vx += Math.cos(actor.angle) * 140;
  actor.vy += Math.sin(actor.angle) * 140;
  soundEngine.playAttack();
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

  if (actor.id === 'player') {
    world.stats.dodgesDone += 1;
  }

  spawnParticles(
    world,
    actor.x,
    actor.y,
    6,
    ['#E2E8F0', actor.rooster.palette.accent],
    'circle',
    50,
    130,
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
  if (actor.stunTimer > 0 || actor.fireDashTimer > 0) return false;
  if (slot.cooldown > 0) return false;
  if (actor.energy < slot.energyCost) return false;
  if (slot.chargesRemaining !== null && slot.chargesRemaining <= 0) return false;
  return true;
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

  actor.skillAnimTimer = 0.42;
  actor.squashTimer = 0.26;

  const dx = target.x - actor.x;
  const dy = target.y - actor.y;
  const dist = Math.hypot(dx, dy) || 1;
  const rankScale = 1 + (slot.level - 1) * 0.08; // +8% potency per skill rank (Lv 1..5)

  if (actor.id === 'player') {
    world.stats.skillsUsed += 1;
  }

  soundEngine.playSkill();
  spawnFloatingText(world, actor.x, actor.y - 14, `${def.name.toUpperCase()}!`, def.accentColor, 1.12);
  triggerHaptic(world, 30);

  switch (slot.id) {
    case 'FIRE_DASH': {
      const dirX = dist < 340 ? dx / dist : Math.cos(actor.angle);
      const dirY = dist < 340 ? dy / dist : Math.sin(actor.angle);
      actor.angle = Math.atan2(dirY, dirX);
      actor.fireDashDirX = dirX;
      actor.fireDashDirY = dirY;
      actor.fireDashTimer = 0.28;
      actor.fireDashHasHit = false;
      spawnParticles(
        world,
        actor.x,
        actor.y,
        12,
        ['#F97316', '#EF4444', '#FDE047'],
        'spark',
        120,
        260,
        5,
        10,
        0.38
      );
      break;
    }
    case 'THUNDER_STRIKE': {
      actor.angle = Math.atan2(dy, dx);
      const strikeX = actor.x + Math.cos(actor.angle) * Math.min(115, dist * 0.85 + 25);
      const strikeY = actor.y + Math.sin(actor.angle) * Math.min(115, dist * 0.85 + 25);

      world.lightningBolts.push({
        x1: strikeX - 18,
        y1: strikeY - 190,
        x2: strikeX,
        y2: strikeY,
        color: '#38BDF8',
        life: 0.34,
        maxLife: 0.34,
      });
      world.shockwaves.push({
        x: strikeX,
        y: strikeY,
        radius: 18,
        maxRadius: 118,
        color: '#38BDF8',
        life: 0.32,
        maxLife: 0.32,
        lineWidth: 9,
      });
      spawnParticles(
        world,
        strikeX,
        strikeY,
        16,
        ['#38BDF8', '#FDE047', '#FFFFFF'],
        'spark',
        160,
        340,
        4,
        9,
        0.42
      );
      triggerShake(world, 7, 0.16);

      const hitDist = Math.hypot(target.x - strikeX, target.y - strikeY);
      if (hitDist <= 120) {
        const hit = applyDamage(
          world,
          actor,
          target,
          actor.computedStats.attackDamage * 1.78 * rankScale,
          290,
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
      actor.shieldTimer = 3.5 + (slot.level - 1) * 0.25;
      world.shockwaves.push({
        x: actor.x,
        y: actor.y,
        radius: 22,
        maxRadius: 96,
        color: '#60A5FA',
        life: 0.35,
        maxLife: 0.35,
        lineWidth: 8,
      });
      spawnParticles(
        world,
        actor.x,
        actor.y,
        12,
        ['#60A5FA', '#BFDBFE', '#FFFFFF'],
        'star',
        90,
        210,
        4,
        8,
        0.45
      );
      break;
    }
    case 'WIND_SPIN': {
      world.shockwaves.push({
        x: actor.x,
        y: actor.y,
        radius: 26,
        maxRadius: 165,
        color: '#10B981',
        life: 0.38,
        maxLife: 0.38,
        lineWidth: 10,
      });
      world.slashes.push({
        x: actor.x,
        y: actor.y,
        angle: actor.angle,
        radius: 132,
        color: '#34D399',
        life: 0.34,
        maxLife: 0.34,
        arcSpan: Math.PI * 1.95,
      });
      spawnParticles(
        world,
        actor.x,
        actor.y,
        18,
        ['#10B981', '#A7F3D0', '#38BDF8'],
        'circle',
        140,
        310,
        4,
        10,
        0.48
      );
      if (dist <= 165) {
        applyDamage(
          world,
          actor,
          target,
          actor.computedStats.attackDamage * 1.52 * rankScale,
          540,
          true
        );
      }
      break;
    }
    case 'HEALING_AURA': {
      const healPct = 0.22 + (slot.level - 1) * 0.02;
      const healAmount = Math.round(actor.maxHp * healPct);
      actor.hp = Math.min(actor.maxHp, actor.hp + healAmount);
      actor.healingAuraTimer = 0.75;
      spawnFloatingText(world, actor.x, actor.y + 8, `+${healAmount} HP`, '#4ADE80', 1.15);
      world.shockwaves.push({
        x: actor.x,
        y: actor.y,
        radius: 20,
        maxRadius: 115,
        color: '#4ADE80',
        life: 0.45,
        maxLife: 0.45,
        lineWidth: 9,
      });
      spawnParticles(
        world,
        actor.x,
        actor.y,
        16,
        ['#4ADE80', '#FEF08A', '#FFFFFF'],
        'star',
        90,
        220,
        4,
        9,
        0.55
      );
      break;
    }
  }

  return true;
}

function updateFighterTimers(fighter: Fighter, dt: number): void {
  fighter.attackCooldown = Math.max(0, fighter.attackCooldown - dt);
  fighter.dodgeCooldown = Math.max(0, fighter.dodgeCooldown - dt);
  fighter.dodgeTimer = Math.max(0, fighter.dodgeTimer - dt);
  fighter.skillAnimTimer = Math.max(0, fighter.skillAnimTimer - dt);
  fighter.fireDashTimer = Math.max(0, fighter.fireDashTimer - dt);
  fighter.healingAuraTimer = Math.max(0, fighter.healingAuraTimer - dt);
  fighter.shieldTimer = Math.max(0, fighter.shieldTimer - dt);
  fighter.speedBoostTimer = Math.max(0, fighter.speedBoostTimer - dt);
  fighter.stealthTimer = Math.max(0, fighter.stealthTimer - dt);
  fighter.hitFlashTimer = Math.max(0, fighter.hitFlashTimer - dt);
  fighter.stunTimer = Math.max(0, fighter.stunTimer - dt);
  fighter.squashTimer = Math.max(0, fighter.squashTimer - dt);

  for (const s of fighter.skills) {
    s.cooldown = Math.max(0, s.cooldown - dt);
  }

  if (fighter.comboResetTimer > 0) {
    fighter.comboResetTimer -= dt;
    if (fighter.comboResetTimer <= 0) {
      fighter.comboCount = 0;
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
  // Fire Dash collision & flame trail
  if (attacker.fireDashTimer > 0) {
    spawnParticles(
      world,
      attacker.x - attacker.fireDashDirX * 18,
      attacker.y - attacker.fireDashDirY * 18,
      2,
      ['#F97316', '#EF4444', '#FDE047'],
      'spark',
      40,
      110,
      5,
      10,
      0.26
    );
    if (!attacker.fireDashHasHit) {
      const dist = Math.hypot(defender.x - attacker.x, defender.y - attacker.y);
      if (dist <= attacker.radius + defender.radius + 16) {
        attacker.fireDashHasHit = true;
        const fireSlot = attacker.skills.find((s) => s.id === 'FIRE_DASH');
        const rankScale = 1 + ((fireSlot?.level ?? 1) - 1) * 0.08;
        applyDamage(
          world,
          attacker,
          defender,
          attacker.computedStats.attackDamage * 1.55 * rankScale,
          360,
          true
        );
      }
    }
  }

  if (attacker.attackWindup > 0) {
    attacker.attackWindup -= dt;
    if (attacker.attackWindup <= 0) {
      attacker.attackWindup = 0;
      world.slashes.push({
        x: attacker.x + Math.cos(attacker.angle) * 26,
        y: attacker.y + Math.sin(attacker.angle) * 26,
        angle: attacker.angle,
        radius: 62,
        color: attacker.rooster.palette.accent,
        life: 0.16,
        maxLife: 0.16,
        arcSpan: Math.PI * 0.78,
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
          applyDamage(world, attacker, defender, attacker.computedStats.attackDamage, 250, false);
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
    if (id === 'HEALING_AURA' && aiHpRatio < 0.58) return i;
    if (id === 'IRON_SHIELD' && dist < 145 && ai.shieldTimer <= 0) return i;
    if (id === 'WIND_SPIN' && dist <= 155) return i;
    if (id === 'THUNDER_STRIKE' && dist <= 175) return i;
    if (id === 'FIRE_DASH' && dist >= 85 && dist <= 260) return i;
  }
  return null;
}

function updateAI(world: ArenaWorld, dt: number): {moveX: number; moveY: number} {
  const ai = world.enemy;
  const player = world.player;
  const tier = world.tier;

  if (ai.stunTimer > 0 || ai.fireDashTimer > 0) {
    return {moveX: 0, moveY: 0};
  }

  const dx = player.x - ai.x;
  const dy = player.y - ai.y;
  const dist = Math.hypot(dx, dy) || 1;
  const dirX = dx / dist;
  const dirY = dy / dist;

  // Reactive dodge if player winds up an attack or Fire Dash nearby
  if (
    (player.attackWindup > 0 || player.fireDashTimer > 0 || player.skillAnimTimer > 0.2) &&
    dist < 140 &&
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
    ai.aiDecisionTimer = 0.22 + Math.random() * 0.26;
    if (Math.random() < 0.34) {
      ai.aiStrafeDir *= -1;
    }

    if (readySkillIndex !== null && Math.random() < tier.aiSkillPrecision) {
      ai.aiState = 'SKILL';
    } else if (hpRatio < 0.26 && ai.attackCooldown > 0.12 && dist < 155) {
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
  fighter: Fighter,
  moveX: number,
  moveY: number,
  dt: number
): void {
  if (fighter.stunTimer > 0) {
    fighter.vx *= Math.pow(0.01, dt);
    fighter.vy *= Math.pow(0.01, dt);
  } else if (fighter.fireDashTimer > 0) {
    const dashSpeed = fighter.computedStats.moveSpeed * 2.85;
    fighter.x += fighter.fireDashDirX * dashSpeed * dt;
    fighter.y += fighter.fireDashDirY * dashSpeed * dt;
  } else if (fighter.dodgeTimer > 0) {
    const dashSpeed = fighter.computedStats.moveSpeed * 2.55;
    fighter.x += fighter.dodgeDirX * dashSpeed * dt;
    fighter.y += fighter.dodgeDirY * dashSpeed * dt;
  } else {
    const speedMult = fighter.speedBoostTimer > 0 ? 1.38 : 1;
    const targetVx = moveX * fighter.computedStats.moveSpeed * speedMult;
    const targetVy = moveY * fighter.computedStats.moveSpeed * speedMult;
    const blend = 1 - Math.exp(-14 * dt);
    fighter.vx += (targetVx - fighter.vx) * blend;
    fighter.vy += (targetVy - fighter.vy) * blend;

    const moveMag = Math.hypot(moveX, moveY);
    if (moveMag > 0.12 && fighter.attackWindup <= 0 && fighter.attackActive <= 0) {
      const targetAngle = Math.atan2(moveY, moveX);
      let diff = targetAngle - fighter.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      fighter.angle += diff * Math.min(1, dt * 16);
      fighter.walkCycle += dt * (11 + moveMag * 5);
    }
  }

  fighter.x += fighter.vx * dt;
  fighter.y += fighter.vy * dt;

  // Keep inside circular arena
  const dx = fighter.x - ARENA_CENTER_X;
  const dy = fighter.y - ARENA_CENTER_Y;
  const dist = Math.hypot(dx, dy);
  const maxAllowed = ARENA_RADIUS - fighter.radius - 6;
  if (dist > maxAllowed && dist > 0) {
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

function resolveFighterCollision(a: Fighter, b: Fighter): void {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const minDist = a.radius + b.radius - 4;
  if (dist < minDist && dist > 0.001) {
    const overlap = (minDist - dist) * 0.5;
    const nx = dx / dist;
    const ny = dy / dist;
    a.x -= nx * overlap;
    a.y -= ny * overlap;
    b.x += nx * overlap;
    b.y += ny * overlap;
  }
}

export function stepArenaWorld(
  world: ArenaWorld,
  input: InputState,
  rawDt: number
): void {
  if (world.winner) return;

  const dt = Math.min(0.05, Math.max(0, rawDt));
  world.elapsedTime += dt;
  world.stats.durationSec = world.elapsedTime;

  const {player, enemy} = world;

  updateFighterTimers(player, dt);
  updateFighterTimers(enemy, dt);

  if (input.skillSlotQueued !== null) {
    tryActivateSkillSlot(world, player, enemy, input.skillSlotQueued);
  }
  if (input.dodgeQueued) {
    tryDodge(world, player, input.moveX, input.moveY);
  }
  if (input.attackQueued) {
    tryBasicAttack(world, player, enemy);
  }

  const aiMove = updateAI(world, dt);

  integrateMovement(player, input.moveX, input.moveY, dt);
  integrateMovement(enemy, aiMove.moveX, aiMove.moveY, dt);
  resolveFighterCollision(player, enemy);

  updateAttackFrames(world, player, enemy, dt);
  updateAttackFrames(world, enemy, player, dt);

  if (world.shakeTimer > 0) {
    world.shakeTimer = Math.max(0, world.shakeTimer - dt);
    if (world.shakeTimer === 0) world.shakeIntensity = 0;
  }

  for (let i = world.particles.length - 1; i >= 0; i--) {
    const p = world.particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      world.particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.pow(0.08, dt);
    p.vy *= Math.pow(0.08, dt);
    p.rotation += p.vRot * dt;
    p.alpha = Math.max(0, p.life / p.maxLife);
  }

  for (let i = world.floatingTexts.length - 1; i >= 0; i--) {
    const ft = world.floatingTexts[i];
    ft.life -= dt;
    if (ft.life <= 0) {
      world.floatingTexts.splice(i, 1);
      continue;
    }
    ft.y += ft.vy * dt;
    ft.vy *= Math.pow(0.25, dt);
  }

  for (let i = world.slashes.length - 1; i >= 0; i--) {
    const s = world.slashes[i];
    s.life -= dt;
    if (s.life <= 0) world.slashes.splice(i, 1);
  }

  for (let i = world.shockwaves.length - 1; i >= 0; i--) {
    const sw = world.shockwaves[i];
    sw.life -= dt;
    if (sw.life <= 0) {
      world.shockwaves.splice(i, 1);
      continue;
    }
    const progress = 1 - sw.life / sw.maxLife;
    sw.radius = 20 + (sw.maxRadius - 20) * progress;
  }

  for (let i = world.lightningBolts.length - 1; i >= 0; i--) {
    const lb = world.lightningBolts[i];
    lb.life -= dt;
    if (lb.life <= 0) world.lightningBolts.splice(i, 1);
  }

  if (enemy.hp <= 0) {
    world.winner = 'player';
    spawnParticles(world, enemy.x, enemy.y, 24, ['#FDE047', '#F97316', '#FFFFFF'], 'feather', 120, 340, 6, 13, 0.8);
  } else if (player.hp <= 0) {
    world.winner = 'enemy';
    spawnParticles(world, player.x, player.y, 24, ['#FDE047', '#94A3B8', '#FFFFFF'], 'feather', 120, 340, 6, 13, 0.8);
  }
}
