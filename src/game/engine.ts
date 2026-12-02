import {soundEngine} from '../audio/soundEngine';
import {getEffectiveRoosterStats} from '../data/progression';
import {
  ArenaTier,
  Fighter,
  FloatingText,
  GraphicsQuality,
  MatchStats,
  Particle,
  RoosterDefinition,
  RoosterUpgrades,
  ShockwaveEffect,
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
  skillQueued: boolean;
}

export interface ArenaWorld {
  player: Fighter;
  enemy: Fighter;
  tier: ArenaTier;
  particles: Particle[];
  floatingTexts: FloatingText[];
  slashes: SlashEffect[];
  shockwaves: ShockwaveEffect[];
  shakeTimer: number;
  shakeIntensity: number;
  elapsedTime: number;
  stats: MatchStats;
  quality: GraphicsQuality;
  vibrationEnabled: boolean;
  winner: 'player' | 'enemy' | null;
}

function createFighter(
  id: 'player' | 'enemy',
  rooster: RoosterDefinition,
  upgrades: RoosterUpgrades,
  statScale: number,
  startX: number,
  startY: number,
  startAngle: number
): Fighter {
  const effective = getEffectiveRoosterStats(rooster.id, upgrades);
  const maxHp = Math.round((155 + effective.defense * 6.5) * statScale);
  const maxEnergy = Math.round(90 + effective.energy * 2.5);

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
    energy: Math.round(maxEnergy * 0.35),
    maxEnergy,
    computedStats: {
      attackDamage: Math.round((13 + effective.power * 1.15) * statScale),
      moveSpeed: 185 + effective.speed * 7.2,
      damageReduction: Math.min(0.45, effective.defense * 0.013),
      energyRegen: 6.5 + effective.energy * 0.35,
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

    skillCooldown: 0,
    skillCooldownMax: rooster.skill.cooldown,
    skillAnimTimer: 0,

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
  playerUpgrades: RoosterUpgrades,
  enemyRooster: RoosterDefinition,
  tier: ArenaTier,
  quality: GraphicsQuality,
  vibrationEnabled: boolean
): ArenaWorld {
  const zeroUpgrades: RoosterUpgrades = {power: 0, speed: 0, defense: 0, energy: 0};
  const player = createFighter(
    'player',
    playerRooster,
    playerUpgrades,
    1,
    ARENA_CENTER_X,
    ARENA_CENTER_Y + 175,
    -Math.PI / 2
  );
  const enemy = createFighter(
    'enemy',
    enemyRooster,
    zeroUpgrades,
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
  // Dodge i-frames avoid damage!
  if (defender.dodgeTimer > 0.03) {
    spawnFloatingText(world, defender.x, defender.y, 'NÉ!', '#38BDF8', 0.95);
    return false;
  }

  const isCrit = forceCrit || Math.random() < 0.16;
  const critMult = isCrit ? 1.45 : 1;
  const shieldMult = defender.shieldTimer > 0 ? 0.4 : 1;
  const dmg = Math.max(
    4,
    Math.round(rawDamage * critMult * (1 - defender.computedStats.damageReduction) * shieldMult)
  );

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

  // Combo tracking
  attacker.comboCount += 1;
  attacker.comboResetTimer = 2.0;

  if (attacker.id === 'player') {
    world.stats.damageDealt += dmg;
    world.stats.hitsLanded += 1;
    world.stats.maxCombo = Math.max(world.stats.maxCombo, attacker.comboCount);
  } else {
    world.stats.damageTaken += dmg;
  }

  // Cartoon comic hit visuals (no gore!)
  const comicLabel = defender.shieldTimer > 0
    ? `ĐỠ -${dmg}`
    : isCrit
      ? `CHÍ MẠNG -${dmg}!`
      : `-${dmg}`;
  const textColor = defender.shieldTimer > 0 ? '#93C5FD' : isCrit ? '#FACC15' : '#FFFFFF';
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

  // Cartoon feather puff + star sparks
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
  // Small forward lunge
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
  if (actor.dodgeCooldown > 0 || actor.dodgeTimer > 0 || actor.stunTimer > 0) {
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

function trySpecialSkill(world: ArenaWorld, actor: Fighter, target: Fighter): boolean {
  const skill = actor.rooster.skill;
  if (
    actor.skillCooldown > 0 ||
    actor.energy < skill.energyCost ||
    actor.stunTimer > 0
  ) {
    return false;
  }

  actor.energy -= skill.energyCost;
  actor.skillCooldown = skill.cooldown;
  actor.skillAnimTimer = 0.42;
  actor.squashTimer = 0.28;

  const dx = target.x - actor.x;
  const dy = target.y - actor.y;
  const dist = Math.hypot(dx, dy) || 1;
  actor.angle = Math.atan2(dy, dx);

  if (actor.id === 'player') {
    world.stats.skillsUsed += 1;
  }

  soundEngine.playSkill();
  spawnFloatingText(world, actor.x, actor.y - 12, skill.name.toUpperCase() + '!', actor.rooster.palette.accent, 1.15);
  triggerHaptic(world, 30);

  switch (skill.type) {
    case 'FLAME_WHIRL': {
      actor.vx += (dx / dist) * 340;
      actor.vy += (dy / dist) * 340;
      world.shockwaves.push({
        x: actor.x,
        y: actor.y,
        radius: 25,
        maxRadius: 145,
        color: '#F97316',
        life: 0.35,
        maxLife: 0.35,
        lineWidth: 10,
      });
      spawnParticles(world, actor.x, actor.y, 16, ['#F97316', '#EF4444', '#FDE047'], 'spark', 150, 320, 5, 11, 0.45);
      if (dist <= 155) {
        applyDamage(world, actor, target, actor.computedStats.attackDamage * 1.9, 430, true);
      }
      break;
    }
    case 'THUNDER_DASH': {
      const dashDist = Math.min(200, Math.max(60, dist - 28));
      actor.x += (dx / dist) * dashDist;
      actor.y += (dy / dist) * dashDist;
      world.slashes.push({
        x: actor.x,
        y: actor.y,
        angle: actor.angle,
        radius: 95,
        color: '#38BDF8',
        life: 0.3,
        maxLife: 0.3,
        arcSpan: Math.PI * 1.1,
      });
      world.shockwaves.push({
        x: actor.x,
        y: actor.y,
        radius: 20,
        maxRadius: 120,
        color: '#38BDF8',
        life: 0.3,
        maxLife: 0.3,
        lineWidth: 8,
      });
      spawnParticles(world, actor.x, actor.y, 14, ['#38BDF8', '#FDE047', '#FFFFFF'], 'spark', 180, 360, 4, 9, 0.4);
      const newDist = Math.hypot(target.x - actor.x, target.y - actor.y);
      if (newDist <= 130) {
        const hit = applyDamage(world, actor, target, actor.computedStats.attackDamage * 1.75, 290, true);
        if (hit) {
          target.stunTimer = 0.85;
          spawnFloatingText(world, target.x, target.y - 18, 'CHOÁNG!', '#7DD3FC', 1.05);
        }
      }
      break;
    }
    case 'TITAN_SLAM': {
      actor.shieldTimer = 3.5;
      world.shockwaves.push({
        x: actor.x,
        y: actor.y,
        radius: 25,
        maxRadius: 165,
        color: '#F59E0B',
        life: 0.4,
        maxLife: 0.4,
        lineWidth: 12,
      });
      spawnParticles(world, actor.x, actor.y, 16, ['#94A3B8', '#F59E0B', '#FDE68A'], 'star', 140, 290, 5, 10, 0.45);
      if (dist <= 165) {
        applyDamage(world, actor, target, actor.computedStats.attackDamage * 1.6, 520, true);
      }
      break;
    }
    case 'TORNADO_SPIN': {
      actor.speedBoostTimer = 3.0;
      world.shockwaves.push({
        x: actor.x,
        y: actor.y,
        radius: 24,
        maxRadius: 150,
        color: '#10B981',
        life: 0.38,
        maxLife: 0.38,
        lineWidth: 9,
      });
      world.slashes.push({
        x: actor.x,
        y: actor.y,
        angle: actor.angle,
        radius: 125,
        color: '#34D399',
        life: 0.34,
        maxLife: 0.34,
        arcSpan: Math.PI * 1.9,
      });
      spawnParticles(world, actor.x, actor.y, 16, ['#10B981', '#A7F3D0', '#38BDF8'], 'circle', 130, 300, 4, 10, 0.48);
      if (dist <= 155) {
        applyDamage(world, actor, target, actor.computedStats.attackDamage * 1.85, 330, true);
      }
      break;
    }
    case 'PHANTOM_STRIKE': {
      actor.stealthTimer = 1.2;
      actor.speedBoostTimer = 1.4;
      const behindX = target.x + (dx / dist) * 58;
      const behindY = target.y + (dy / dist) * 58;
      actor.x = behindX;
      actor.y = behindY;
      actor.angle = Math.atan2(target.y - actor.y, target.x - actor.x);
      world.slashes.push({
        x: target.x,
        y: target.y,
        angle: actor.angle,
        radius: 85,
        color: '#C084FC',
        life: 0.32,
        maxLife: 0.32,
        arcSpan: Math.PI * 1.2,
      });
      spawnParticles(world, actor.x, actor.y, 14, ['#A855F7', '#EC4899', '#DDD6FE'], 'spark', 150, 320, 4, 9, 0.45);
      applyDamage(world, actor, target, actor.computedStats.attackDamage * 1.75, 310, true, true);
      break;
    }
    case 'SOLAR_NOVA': {
      const healAmount = Math.round(actor.maxHp * 0.18);
      actor.hp = Math.min(actor.maxHp, actor.hp + healAmount);
      spawnFloatingText(world, actor.x, actor.y + 8, `+${healAmount} HP`, '#4ADE80', 1.1);
      world.shockwaves.push({
        x: actor.x,
        y: actor.y,
        radius: 30,
        maxRadius: 180,
        color: '#FACC15',
        life: 0.44,
        maxLife: 0.44,
        lineWidth: 13,
      });
      spawnParticles(world, actor.x, actor.y, 20, ['#FACC15', '#FEF08A', '#F97316'], 'star', 160, 350, 5, 11, 0.5);
      if (dist <= 185) {
        applyDamage(world, actor, target, actor.computedStats.attackDamage * 2.0, 460, true);
      }
      break;
    }
  }

  return true;
}

function updateFighterTimers(fighter: Fighter, dt: number): void {
  fighter.attackCooldown = Math.max(0, fighter.attackCooldown - dt);
  fighter.dodgeCooldown = Math.max(0, fighter.dodgeCooldown - dt);
  fighter.dodgeTimer = Math.max(0, fighter.dodgeTimer - dt);
  fighter.skillCooldown = Math.max(0, fighter.skillCooldown - dt);
  fighter.skillAnimTimer = Math.max(0, fighter.skillAnimTimer - dt);
  fighter.shieldTimer = Math.max(0, fighter.shieldTimer - dt);
  fighter.speedBoostTimer = Math.max(0, fighter.speedBoostTimer - dt);
  fighter.stealthTimer = Math.max(0, fighter.stealthTimer - dt);
  fighter.hitFlashTimer = Math.max(0, fighter.hitFlashTimer - dt);
  fighter.stunTimer = Math.max(0, fighter.stunTimer - dt);
  fighter.squashTimer = Math.max(0, fighter.squashTimer - dt);

  if (fighter.comboResetTimer > 0) {
    fighter.comboResetTimer -= dt;
    if (fighter.comboResetTimer <= 0) {
      fighter.comboCount = 0;
    }
  }

  // Passive energy regeneration
  fighter.energy = Math.min(
    fighter.maxEnergy,
    fighter.energy + fighter.computedStats.energyRegen * dt
  );
}

function updateAttackFrames(world: ArenaWorld, attacker: Fighter, defender: Fighter, dt: number): void {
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

function updateAI(world: ArenaWorld, dt: number): {moveX: number; moveY: number} {
  const ai = world.enemy;
  const player = world.player;
  const tier = world.tier;

  if (ai.stunTimer > 0) {
    return {moveX: 0, moveY: 0};
  }

  const dx = player.x - ai.x;
  const dy = player.y - ai.y;
  const dist = Math.hypot(dx, dy) || 1;
  const dirX = dx / dist;
  const dirY = dy / dist;

  // Reactive dodge if player winds up an attack nearby
  if (
    (player.attackWindup > 0 || player.skillAnimTimer > 0.2) &&
    dist < 125 &&
    ai.dodgeCooldown <= 0 &&
    ai.dodgeTimer <= 0 &&
    Math.random() < tier.aiReactionChance * dt * 12
  ) {
    ai.aiState = 'DODGE';
    const perpX = -dirY * ai.aiStrafeDir;
    const perpY = dirX * ai.aiStrafeDir;
    tryDodge(world, ai, perpX - dirX * 0.4, perpY - dirY * 0.4);
    ai.aiDecisionTimer = 0.3;
    return {moveX: 0, moveY: 0};
  }

  ai.aiDecisionTimer -= dt;
  const hpRatio = ai.hp / ai.maxHp;

  if (ai.aiDecisionTimer <= 0) {
    ai.aiDecisionTimer = 0.24 + Math.random() * 0.28;
    if (Math.random() < 0.32) {
      ai.aiStrafeDir *= -1;
    }

    // Decide AI state machine
    if (
      ai.energy >= ai.rooster.skill.energyCost &&
      ai.skillCooldown <= 0 &&
      dist <= 165 &&
      Math.random() < tier.aiSkillPrecision
    ) {
      ai.aiState = 'SKILL';
    } else if (hpRatio < 0.28 && ai.attackCooldown > 0.12 && dist < 155) {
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
      trySpecialSkill(world, ai, player);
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
      // Avoid backing straight into arena wall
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
      // Tactical strafing approach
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
    // Slide along wall smoothly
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

  // Process player queued actions
  if (input.skillQueued) {
    trySpecialSkill(world, player, enemy);
  }
  if (input.dodgeQueued) {
    tryDodge(world, player, input.moveX, input.moveY);
  }
  if (input.attackQueued) {
    tryBasicAttack(world, player, enemy);
  }

  // AI step
  const aiMove = updateAI(world, dt);

  // Movement integration
  integrateMovement(player, input.moveX, input.moveY, dt);
  integrateMovement(enemy, aiMove.moveX, aiMove.moveY, dt);
  resolveFighterCollision(player, enemy);

  // Attack hit checks
  updateAttackFrames(world, player, enemy, dt);
  updateAttackFrames(world, enemy, player, dt);

  // Effects update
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

  // Check victory/defeat
  if (enemy.hp <= 0) {
    world.winner = 'player';
    spawnParticles(world, enemy.x, enemy.y, 24, ['#FDE047', '#F97316', '#FFFFFF'], 'feather', 120, 340, 6, 13, 0.8);
  } else if (player.hp <= 0) {
    world.winner = 'enemy';
    spawnParticles(world, player.x, player.y, 24, ['#FDE047', '#94A3B8', '#FFFFFF'], 'feather', 120, 340, 6, 13, 0.8);
  }
}
