import {soundEngine} from '../audio/soundEngine';
import {
  ArenaBoss,
  ArenaMapId,
  ArenaObstacle,
  ArenaRune,
  Fighter,
  RuneKind,
} from '../types/game';
import {awardFighterGold, recalculateFighterStats} from './equipmentSystem';
import {awardMatchExp} from './levelSystem';
import {
  spawnFloatingText,
  spawnLightningBolt,
  spawnParticles,
  spawnShockwave,
  triggerScreenFlash,
  triggerShake,
} from './vfxEngine';
import {ARENA_CENTER_X, ARENA_CENTER_Y, ArenaWorld} from './worldTypes';

export function createInitialBoss(): ArenaBoss {
  return {
    active: false,
    name: 'Hộ Vệ Kỳ Lân Gà',
    x: ARENA_CENTER_X,
    y: ARENA_CENTER_Y,
    prevX: ARENA_CENTER_X,
    prevY: ARENA_CENTER_Y,
    hp: 1150,
    maxHp: 1150,
    radius: 38,
    angle: Math.PI / 2,
    attackCooldown: 1.5,
    telegraphTimer: 0,
    telegraphMaxTimer: 0.9,
    telegraphX: ARENA_CENTER_X,
    telegraphY: ARENA_CENTER_Y,
    hitFlashTimer: 0,
    walkCycle: 0,
    lastAttackerId: null,
  };
}

export function createMapObstacles(mapId: ArenaMapId): ArenaObstacle[] {
  if (mapId === 'farm') {
    return [
      {id: 'farm_bush_l', x: ARENA_CENTER_X - 185, y: ARENA_CENTER_Y, radius: 52, kind: 'bush'},
      {id: 'farm_bush_r', x: ARENA_CENTER_X + 185, y: ARENA_CENTER_Y, radius: 52, kind: 'bush'},
    ];
  }
  if (mapId === 'thunder') {
    return [
      {id: 'thunder_node_l', x: ARENA_CENTER_X - 175, y: ARENA_CENTER_Y, radius: 44, kind: 'storm_node'},
      {id: 'thunder_node_r', x: ARENA_CENTER_X + 175, y: ARENA_CENTER_Y, radius: 44, kind: 'storm_node'},
    ];
  }
  if (mapId === 'ice') {
    return [
      {id: 'ice_pad_l', x: ARENA_CENTER_X - 165, y: ARENA_CENTER_Y, radius: 52, kind: 'frost_pad'},
      {id: 'ice_pad_r', x: ARENA_CENTER_X + 165, y: ARENA_CENTER_Y, radius: 52, kind: 'frost_pad'},
    ];
  }
  if (mapId === 'legendary') {
    return [
      {id: 'leg_pillar_l', x: ARENA_CENTER_X - 165, y: ARENA_CENTER_Y, radius: 24, kind: 'pillar'},
      {id: 'leg_pillar_r', x: ARENA_CENTER_X + 165, y: ARENA_CENTER_Y, radius: 24, kind: 'pillar'},
    ];
  }
  return [];
}

export function resolveObstacleCollisions(fighter: Fighter, obstacles: ArenaObstacle[]): void {
  for (let i = 0; i < obstacles.length; i++) {
    const ob = obstacles[i];
    if (ob.kind !== 'pillar') continue;
    const dx = fighter.x - ob.x;
    const dy = fighter.y - ob.y;
    const minDist = fighter.radius + ob.radius;
    const distSq = dx * dx + dy * dy;
    if (distSq < minDist * minDist && distSq > 0.0001) {
      const dist = Math.sqrt(distSq);
      const nx = dx / dist;
      const ny = dy / dist;
      fighter.x = ob.x + nx * minDist;
      fighter.y = ob.y + ny * minDist;
      const inward = fighter.vx * nx + fighter.vy * ny;
      if (inward < 0) {
        fighter.vx -= inward * nx;
        fighter.vy -= inward * ny;
      }
    }
  }
}

export function resolveBossFighterCollision(world: ArenaWorld, fighter: Fighter): void {
  const b = world.boss;
  if (!b.active) return;
  const dx = fighter.x - b.x;
  const dy = fighter.y - b.y;
  const minDist = fighter.radius + b.radius - 2;
  const distSq = dx * dx + dy * dy;
  if (distSq < minDist * minDist && distSq > 0.0001) {
    const dist = Math.sqrt(distSq);
    const nx = dx / dist;
    const ny = dy / dist;
    fighter.x = b.x + nx * minDist;
    fighter.y = b.y + ny * minDist;
  }
}

export function damageBoss(
  world: ArenaWorld,
  attacker: Fighter,
  rawDamage: number,
  isSkill: boolean
): boolean {
  const b = world.boss;
  if (!b.active || b.hp <= 0) return false;

  const scaled = Math.max(8, Math.round(rawDamage * 0.48 * (isSkill ? 1.15 : 1)));
  b.hp = Math.max(0, b.hp - scaled);
  b.hitFlashTimer = 0.14;
  b.lastAttackerId = attacker.id;

  awardFighterGold(attacker, Math.min(28, scaled * 0.2));
  awardMatchExp(world, attacker, 5, false);

  spawnFloatingText(world, b.x, b.y - 26, `-${scaled}`, '#FDBA74', 0.96);
  spawnParticles(world, b.x, b.y, 4, ['#FACC15', '#F97316', '#FFFFFF'], 'spark', 60, 150, 3, 6, 0.25);

  if (b.hp <= 0) {
    b.active = false;
    b.telegraphTimer = 0;
    world.bossRespawnTimer = 40;

    if (attacker.id === 'player') {
      world.stats.bossSlain += 1;
    } else {
      world.stats.p2BossSlain += 1;
    }

    awardFighterGold(attacker, 240);
    awardMatchExp(world, attacker, 190, true);
    const healAmt = Math.round(attacker.maxHp * 0.16);
    attacker.hp = Math.min(attacker.maxHp, attacker.hp + healAmt);
    attacker.displayHp = Math.max(attacker.displayHp, attacker.hp);
    attacker.bossBuffTimer = 18;
    recalculateFighterStats(attacker);

    spawnShockwave(world, {
      x: b.x,
      y: b.y,
      startRadius: 24,
      maxRadius: 175,
      color: '#FACC15',
      life: 0.45,
      lineWidth: 10,
    });
    spawnParticles(
      world,
      b.x,
      b.y,
      24,
      ['#FACC15', '#F97316', '#FFFFFF'],
      'star',
      110,
      320,
      5,
      11,
      0.6,
      {additive: true}
    );
    spawnFloatingText(
      world,
      attacker.x,
      attacker.y - 38,
      'HẠ BOSS! +240G & BÙA ĐẤU SĨ!',
      '#FACC15',
      1.22,
      {isCombo: true}
    );
    triggerScreenFlash(world, '#FDE047', 0.22, 0.14);
    triggerShake(world, 10, 0.22);
    soundEngine.playVictory();
  }
  return true;
}

const RUNE_COLORS: Record<RuneKind, {color: string; label: string}> = {
  heal: {color: '#4ADE80', label: '+SINH LỰC'},
  fury: {color: '#FB923C', label: '+CUỒNG NỘ'},
  haste: {color: '#38BDF8', label: '+TỐC BIẾN & KHIÊN'},
  gold: {color: '#FACC15', label: '+85 VÀNG'},
};

function spawnArenaRune(world: ArenaWorld): void {
  const kinds: RuneKind[] = ['heal', 'fury', 'haste', 'gold'];
  const kind = kinds[Math.floor(Math.random() * kinds.length)];

  // Spawn evenly on left or right flank away from central boss altar
  const side = Math.random() < 0.5 ? -1 : 1;
  const rx = ARENA_CENTER_X + side * (115 + Math.random() * 65);
  const ry = ARENA_CENTER_Y + (Math.random() - 0.5) * 210;

  const rune: ArenaRune = {
    id: world.nextEntityId++,
    kind,
    x: rx,
    y: ry,
    radius: 20,
    life: 16,
    maxLife: 16,
  };
  world.runes.push(rune);

  spawnShockwave(world, {
    x: rx,
    y: ry,
    startRadius: 6,
    maxRadius: 48,
    color: RUNE_COLORS[kind].color,
    life: 0.3,
    lineWidth: 4,
  });
}

function collectRune(world: ArenaWorld, fighter: Fighter, rune: ArenaRune): void {
  if (fighter.id === 'player') {
    world.stats.runesCollected += 1;
  } else {
    world.stats.p2RunesCollected += 1;
  }

  const info = RUNE_COLORS[rune.kind];
  if (rune.kind === 'heal') {
    const heal = Math.round(fighter.maxHp * 0.14);
    fighter.hp = Math.min(fighter.maxHp, fighter.hp + heal);
    fighter.displayHp = Math.max(fighter.displayHp, fighter.hp);
    fighter.energy = Math.min(fighter.maxEnergy, fighter.energy + 25);
    awardMatchExp(world, fighter, 25, false);
  } else if (rune.kind === 'fury') {
    fighter.bossBuffTimer = Math.max(fighter.bossBuffTimer, 9);
    recalculateFighterStats(fighter);
    awardMatchExp(world, fighter, 25, false);
  } else if (rune.kind === 'haste') {
    fighter.speedBoostTimer = Math.max(fighter.speedBoostTimer, 5);
    fighter.shieldTimer = Math.max(fighter.shieldTimer, 3.0);
    fighter.shieldMaxTimer = Math.max(fighter.shieldMaxTimer, 3.0);
    awardMatchExp(world, fighter, 25, false);
  } else {
    awardFighterGold(fighter, 85);
    awardMatchExp(world, fighter, 45, false);
  }

  spawnFloatingText(world, rune.x, rune.y - 20, info.label, info.color, 1.05);
  spawnParticles(world, rune.x, rune.y, 10, [info.color, '#FFFFFF'], 'star', 70, 180, 4, 8, 0.35, {
    additive: true,
  });
  soundEngine.playPurchase();
}

export function stepMapInteractiveFeatures(
  world: ArenaWorld,
  dt: number,
  spawnHazardZoneFn: (
    w: ArenaWorld,
    opts: Parameters<typeof import('./combatSystem').spawnHazardZonePooled>[1]
  ) => void,
  applyBossHitFn: (w: ArenaWorld, fighter: Fighter, dmg: number, kb: number) => void
): void {
  const fighters: [Fighter, Fighter] = [world.player, world.enemy];

  // 1. Obstacles passive effects (Farm Bushes stealth, Thunder Storm Nodes energy regen, Ice Frost Pads speed boost)
  for (const f of fighters) {
    let insideBush = false;
    const prevBossBuff = f.bossBuffTimer;
    f.bossBuffTimer = Math.max(0, f.bossBuffTimer - dt);
    if (prevBossBuff > 0 && f.bossBuffTimer === 0) {
      recalculateFighterStats(f);
    }

    for (const ob of world.obstacles) {
      const dist = Math.hypot(f.x - ob.x, f.y - ob.y);
      if (dist <= ob.radius + f.radius * 0.45) {
        if (ob.kind === 'bush') {
          insideBush = true;
          if (f.attackActive <= 0 && f.skillAnimTimer <= 0) {
            f.stealthTimer = Math.max(f.stealthTimer, 0.16);
          }
        } else if (ob.kind === 'storm_node') {
          f.energy = Math.min(f.maxEnergy, f.energy + 4.5 * dt);
        } else if (ob.kind === 'frost_pad') {
          f.speedBoostTimer = Math.max(f.speedBoostTimer, 0.35);
        }
      }
    }
    f.inBush = insideBush;
  }

  // 2. Map-specific periodic environmental hazards (Volcanic lava pools, Thunder storm strikes)
  if (world.mapId === 'volcanic' || world.mapId === 'thunder') {
    world.mapHazardTimer -= dt;
    if (world.mapHazardTimer <= 0) {
      world.mapHazardTimer = world.mapId === 'volcanic' ? 9.5 : 10.5;
      const angle = Math.random() * Math.PI * 2;
      const dist = 95 + Math.random() * 145;
      const hx = ARENA_CENTER_X + Math.cos(angle) * dist;
      const hy = ARENA_CENTER_Y + Math.sin(angle) * dist;

      if (world.mapId === 'volcanic') {
        spawnHazardZoneFn(world, {
          ownerId: 'enemy',
          skillId: 'ENV_VOLCANIC_LAVA',
          kind: 'flame_trail',
          x: hx,
          y: hy,
          vx: 0,
          vy: 0,
          angle: 0,
          radius: 56,
          length: 0,
          life: 3.4,
          maxLife: 3.4,
          tickInterval: 0.75,
          damagePerTick: 28,
          knockback: 45,
          pullForce: 0,
          slowDuration: 0.25,
          stunDuration: 0,
          color: '#EA580C',
          secondaryColor: '#FDE047',
        });
        spawnFloatingText(world, hx, hy - 18, 'PHUN TRÀO!', '#FB923C', 0.92);
      } else {
        spawnLightningBolt(world, hx, hy - 220, hx, hy, '#38BDF8', 0.38, 6, 22, 2);
        spawnHazardZoneFn(world, {
          ownerId: 'enemy',
          skillId: 'ENV_THUNDER_NODE',
          kind: 'thunder_field',
          x: hx,
          y: hy,
          vx: 0,
          vy: 0,
          angle: 0,
          radius: 58,
          length: 0,
          life: 2.8,
          maxLife: 2.8,
          tickInterval: 0.7,
          damagePerTick: 24,
          knockback: 35,
          pullForce: 0,
          slowDuration: 0.35,
          stunDuration: 0,
          color: '#38BDF8',
          secondaryColor: '#BAE6FD',
        });
        spawnFloatingText(world, hx, hy - 18, 'SÉT ĐÁNH!', '#7DD3FC', 0.92);
      }
    }
  }

  // 3. Map Runes Spawning & Pickup
  world.runeSpawnTimer -= dt;
  if (world.runeSpawnTimer <= 0) {
    world.runeSpawnTimer = 17;
    if (world.runes.length < 2) {
      spawnArenaRune(world);
    }
  }
  for (let i = world.runes.length - 1; i >= 0; i--) {
    const r = world.runes[i];
    r.life -= dt;
    if (r.life <= 0) {
      world.runes.splice(i, 1);
      continue;
    }
    let collected = false;
    for (const f of fighters) {
      if (f.hp <= 0) continue;
      if (Math.hypot(f.x - r.x, f.y - r.y) <= f.radius + r.radius + 6) {
        collectRune(world, f, r);
        world.runes.splice(i, 1);
        collected = true;
        break;
      }
    }
    if (collected) continue;
  }

  // 4. Neutral Arena Boss ("Hộ Vệ Kỳ Lân Gà") Lifecycle & Combat
  const boss = world.boss;
  if (!boss.active) {
    world.bossRespawnTimer -= dt;
    if (world.bossRespawnTimer <= 0) {
      boss.active = true;
      boss.x = ARENA_CENTER_X;
      boss.y = ARENA_CENTER_Y;
      boss.prevX = ARENA_CENTER_X;
      boss.prevY = ARENA_CENTER_Y;
      boss.maxHp = 1150 + Math.round(world.elapsedTime * 5.5);
      boss.hp = boss.maxHp;
      boss.attackCooldown = 1.8;
      boss.telegraphTimer = 0;
      boss.hitFlashTimer = 0;
      boss.lastAttackerId = null;

      spawnShockwave(world, {
        x: boss.x,
        y: boss.y,
        startRadius: 16,
        maxRadius: 150,
        color: '#F59E0B',
        life: 0.42,
        lineWidth: 8,
      });
      spawnFloatingText(
        world,
        boss.x,
        boss.y - 44,
        'BOSS XUẤT HIỆN!',
        '#FACC15',
        1.25,
        {isCombo: true}
      );
    }
    return;
  }

  boss.prevX = boss.x;
  boss.prevY = boss.y;
  boss.hitFlashTimer = Math.max(0, boss.hitFlashTimer - dt);
  boss.attackCooldown = Math.max(0, boss.attackCooldown - dt);
  boss.walkCycle += dt * 5;

  // Pick nearest fighter within 190px to face & contest
  const dP1 = Math.hypot(world.player.x - boss.x, world.player.y - boss.y);
  const dP2 = Math.hypot(world.enemy.x - boss.x, world.enemy.y - boss.y);
  const aggroTarget = dP1 <= dP2 ? world.player : world.enemy;
  const aggroDist = Math.min(dP1, dP2);

  boss.angle = Math.atan2(aggroTarget.y - boss.y, aggroTarget.x - boss.x);

  if (boss.telegraphTimer > 0) {
    boss.telegraphTimer -= dt;
    if (boss.telegraphTimer <= 0) {
      boss.telegraphTimer = 0;
      boss.attackCooldown = 2.6;
      const slamRadius = 122;
      spawnShockwave(world, {
        x: boss.telegraphX,
        y: boss.telegraphY,
        startRadius: 14,
        maxRadius: slamRadius,
        color: '#EF4444',
        life: 0.3,
        lineWidth: 7,
      });
      spawnParticles(
        world,
        boss.telegraphX,
        boss.telegraphY,
        14,
        ['#F97316', '#FACC15', '#EF4444'],
        'ember',
        80,
        220,
        4,
        9,
        0.38
      );
      triggerShake(world, 6, 0.14);

      for (const f of fighters) {
        if (Math.hypot(f.x - boss.telegraphX, f.y - boss.telegraphY) <= slamRadius + f.radius * 0.65) {
          applyBossHitFn(world, f, 65 + Math.round(world.elapsedTime * 0.35), 240);
        }
      }
    }
  } else if (aggroDist <= 155 && boss.attackCooldown <= 0) {
    boss.telegraphMaxTimer = 0.9;
    boss.telegraphTimer = 0.9;
    boss.telegraphX = boss.x;
    boss.telegraphY = boss.y;
  } else if (aggroDist > 75 && aggroDist <= 195) {
    // Leash gently around center altar
    const stepSpeed = 48;
    const nx = boss.x + ((aggroTarget.x - boss.x) / Math.max(1, aggroDist)) * stepSpeed * dt;
    const ny = boss.y + ((aggroTarget.y - boss.y) / Math.max(1, aggroDist)) * stepSpeed * dt;
    if (Math.hypot(nx - ARENA_CENTER_X, ny - ARENA_CENTER_Y) <= 68) {
      boss.x = nx;
      boss.y = ny;
    }
  } else {
    // Drift calmly back toward altar center
    const cdx = ARENA_CENTER_X - boss.x;
    const cdy = ARENA_CENTER_Y - boss.y;
    const cdist = Math.hypot(cdx, cdy);
    if (cdist > 4) {
      boss.x += (cdx / cdist) * 40 * dt;
      boss.y += (cdy / cdist) * 40 * dt;
    }
  }
}
