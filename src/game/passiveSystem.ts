import {soundEngine} from '../audio/soundEngine';
import {Fighter, Projectile} from '../types/game';
import {
  spawnFloatingText,
  spawnLightningBolt,
  spawnParticles,
  spawnShockwave,
} from './vfxEngine';
import {ArenaWorld} from './worldTypes';

/**
 * Exclusive Hero Passive Runtime System for all 6 Roosters.
 * Every passive has real mechanical effects synced with combat events and movement.
 */

export function updateFighterPassiveTimers(
  world: ArenaWorld,
  fighter: Fighter,
  target: Fighter,
  isMoving: boolean,
  dt: number
): void {
  const rid = fighter.rooster.id;

  fighter.passiveActiveTimer = Math.max(0, fighter.passiveActiveTimer - dt);

  switch (rid) {
    case 'pyro': {
      // Hỏa Hồn stacks decay gently after 5.5s out of combat
      if (fighter.passiveStacks > 0) {
        fighter.passiveTimer -= dt;
        if (fighter.passiveTimer <= 0) {
          fighter.passiveStacks = 0;
        }
      }
      break;
    }
    case 'volt': {
      // Tích Điện builds gradually when moving (+18/s)
      if (isMoving && fighter.passiveCharge < 100) {
        fighter.passiveCharge = Math.min(100, fighter.passiveCharge + 18 * dt);
      }
      break;
    }
    case 'iron': {
      // Giáp Thép Bền Bỉ: every 6.2s when not stunned, grants brief iron resilience + 3.5% HP regen
      fighter.passiveTimer -= dt;
      if (fighter.passiveTimer <= 0 && fighter.stunTimer <= 0 && fighter.hp > 0) {
        fighter.passiveTimer = 6.2;
        const healAmt = Math.min(
          fighter.maxHp - fighter.hp,
          Math.max(12, Math.round(fighter.maxHp * 0.035))
        );
        if (healAmt > 0) {
          fighter.hp += healAmt;
          spawnFloatingText(world, fighter.x, fighter.y - 12, `+${healAmt} THÉP`, '#93C5FD', 0.9);
        }
        fighter.passiveActiveTimer = 2.0;
        spawnShockwave(world, {
          x: fighter.x,
          y: fighter.y,
          startRadius: 12,
          maxRadius: 56,
          color: '#60A5FA',
          life: 0.24,
          lineWidth: 4,
        });
      }
      break;
    }
    case 'gale': {
      // Thuận Phong: moving steadily for >0.6s activates Tailwind (+10% MoveSpeed & +12% AtkSpeed)
      if (isMoving) {
        fighter.passiveTimer = Math.min(1.5, fighter.passiveTimer + dt);
        if (fighter.passiveTimer >= 0.55) {
          fighter.passiveActiveTimer = 1.1;
        }
      } else {
        fighter.passiveTimer = Math.max(0, fighter.passiveTimer - dt * 1.4);
      }
      break;
    }
    case 'shadow': {
      // Sát Ý Bóng Đêm decays via passiveActiveTimer
      break;
    }
    case 'solar': {
      // Ánh Dương Dẫn Lối: periodic solar radiance pulse every 4.5s
      fighter.passiveTimer -= dt;
      if (fighter.passiveTimer <= 0 && fighter.hp > 0) {
        fighter.passiveTimer = 4.5;
        const healAmt = Math.min(
          fighter.maxHp - fighter.hp,
          Math.max(10, Math.round(fighter.maxHp * 0.02))
        );
        if (healAmt > 0) {
          fighter.hp += healAmt;
          spawnFloatingText(world, fighter.x, fighter.y - 10, `+${healAmt} HP`, '#FDE047', 0.88);
        }
        fighter.energy = Math.min(fighter.maxEnergy, fighter.energy + 5);
        spawnParticles(
          world,
          fighter.x,
          fighter.y,
          5,
          ['#FDE047', '#FEF08A'],
          'star',
          28,
          75,
          3.5,
          6,
          0.32,
          {additive: true}
        );
      }
      // Keep unused target parameter clean
      if (target.hp < 0) fighter.passiveTimer = 4.5;
      break;
    }
  }
}

export function onFighterDodgePassive(world: ArenaWorld, fighter: Fighter): void {
  if (fighter.rooster.id === 'shadow') {
    // Sát Ý Bóng Đêm: +28% Crit & +18% Armor Pen for 2.2s after dodging
    fighter.passiveActiveTimer = Math.max(fighter.passiveActiveTimer, 2.2);
    spawnParticles(
      world,
      fighter.x,
      fighter.y,
      6,
      ['#A855F7', '#F472B6'],
      'shard',
      45,
      120,
      3.5,
      6,
      0.26
    );
  } else if (fighter.rooster.id === 'volt') {
    fighter.passiveCharge = Math.min(100, fighter.passiveCharge + 22);
  } else if (fighter.rooster.id === 'gale') {
    fighter.passiveActiveTimer = Math.max(fighter.passiveActiveTimer, 1.5);
  }
}

export function onFighterSkillCastPassive(
  _world: ArenaWorld,
  fighter: Fighter,
  slotIndex: number
): void {
  if (fighter.rooster.id === 'volt') {
    fighter.passiveCharge = Math.min(100, fighter.passiveCharge + 26);
  } else if (fighter.rooster.id === 'shadow' && slotIndex === 1) {
    fighter.passiveActiveTimer = Math.max(fighter.passiveActiveTimer, 2.4);
  } else if (fighter.rooster.id === 'pyro') {
    fighter.passiveStacks = Math.min(5, fighter.passiveStacks + 1);
    fighter.passiveTimer = 5.5;
  }
}

export function onFighterNormalFinisherPassive(
  world: ArenaWorld,
  attacker: Fighter,
  target: Fighter,
  spawnProj: (
    opts: Omit<Projectile, 'id' | 'prevX' | 'prevY' | 'hasHit' | 'trailTimer'>
  ) => void
): void {
  if (attacker.rooster.id === 'gale') {
    // Thuận Phong: Hit 4 fires an extra cutting wind crescent
    const aim = Math.atan2(target.y - attacker.y, target.x - attacker.x);
    const speed = 590;
    spawnProj({
      ownerId: attacker.id,
      skillId: 'PASSIVE_GALE_WAVE',
      style: 'wind_blade',
      x: attacker.x + Math.cos(aim) * 28,
      y: attacker.y + Math.sin(aim) * 28,
      vx: Math.cos(aim) * speed,
      vy: Math.sin(aim) * speed,
      radius: 17,
      damage: attacker.computedStats.attackDamage * 0.72,
      knockback: 185,
      life: 0.55,
      maxLife: 0.55,
      color: '#10B981',
      coreColor: '#ECFDF5',
      homingTurnRate: 0,
      pierce: false,
      stunDuration: 0,
      slowDuration: 0.3,
      explodeRadius: 0,
    });
    spawnFloatingText(world, attacker.x, attacker.y - 22, 'THUẬN PHONG!', '#6EE7B7', 0.92);
  }
}

export function applyOffensiveHitPassive(
  world: ArenaWorld,
  attacker: Fighter,
  defender: Fighter,
  isSkill: boolean,
  isFinisher: boolean,
  applyExtraProcDamage: (raw: number, tag: string, stun: number) => void
): {
  damageMultBonus: number;
  extraCritChance: number;
  extraArmorPen: number;
} {
  let damageMultBonus = 0;
  let extraCritChance = 0;
  let extraArmorPen = 0;

  switch (attacker.rooster.id) {
    case 'pyro': {
      attacker.passiveTimer = 5.5;
      damageMultBonus += attacker.passiveStacks * 0.04;
      if (attacker.passiveStacks >= 5) {
        attacker.passiveStacks = 0;
        spawnParticles(
          world,
          defender.x,
          defender.y,
          10,
          ['#F97316', '#FDE047', '#EF4444'],
          'ember',
          75,
          190,
          4,
          8,
          0.34,
          {additive: true}
        );
        spawnFloatingText(world, defender.x, defender.y - 24, 'HỎA HỒN BÙNG CHÁY!', '#FB923C', 1.0);
        applyExtraProcDamage(attacker.computedStats.attackDamage * 0.65, 'PASSIVE_PYRO_BURN', 0);
      } else {
        attacker.passiveStacks = Math.min(5, attacker.passiveStacks + 1);
      }
      break;
    }
    case 'volt': {
      attacker.passiveCharge = Math.min(100, attacker.passiveCharge + (isSkill ? 18 : 16));
      if (attacker.passiveCharge >= 100 && defender.hp > 0) {
        attacker.passiveCharge = 0;
        spawnLightningBolt(
          world,
          attacker.x,
          attacker.y,
          defender.x,
          defender.y,
          '#38BDF8',
          0.25,
          4.5,
          16,
          1
        );
        soundEngine.playSkillSfx('volt_strike');
        spawnFloatingText(world, defender.x, defender.y - 22, 'TÍCH ĐIỆN GIẬT!', '#7DD3FC', 0.96);
        applyExtraProcDamage(attacker.computedStats.attackDamage * 0.68, 'PASSIVE_VOLT_SHOCK', 0.25);
      }
      break;
    }
    case 'iron': {
      // Giáp Thép Bền Bỉ: Finisher adds bonus damage scaling with Armor
      if (isFinisher) {
        const armorBonus = attacker.computedStats.armor * 1.15;
        applyExtraProcDamage(armorBonus, 'PASSIVE_IRON_CRUSH', 0);
      }
      break;
    }
    case 'gale': {
      attacker.passiveActiveTimer = Math.max(attacker.passiveActiveTimer, 1.4);
      break;
    }
    case 'shadow': {
      if (attacker.passiveActiveTimer > 0) {
        extraCritChance += 0.28;
        extraArmorPen += 0.18;
        attacker.passiveActiveTimer = 0; // Consumed on next hit
      }
      break;
    }
    case 'solar': {
      if (isSkill && attacker.hp > 0) {
        const healAmt = Math.min(
          attacker.maxHp - attacker.hp,
          Math.max(8, Math.round(attacker.maxHp * 0.018))
        );
        if (healAmt > 0) {
          attacker.hp += healAmt;
        }
        attacker.energy = Math.min(attacker.maxEnergy, attacker.energy + 4);
      }
      break;
    }
  }

  return {damageMultBonus, extraCritChance, extraArmorPen};
}
