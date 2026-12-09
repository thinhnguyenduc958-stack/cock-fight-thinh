import {
  CharacterSkillDef,
  CharacterSkillSlotKey,
  Fighter,
  RoosterId,
  TelegraphEffect,
} from '../../types/game';
import {damageBoss} from '../mapObjectsSystem';
import {
  spawnFloatingText,
  spawnLightningBolt,
  spawnParticles,
  spawnShockwave,
  spawnSlash,
  triggerCameraZoom,
  triggerScreenFlash,
  triggerShake,
} from '../vfxEngine';
import {GALE_SKILLS} from './galeSkills';
import {IRON_SKILLS} from './ironSkills';
import {PYRO_SKILLS} from './pyroSkills';
import {SHADOW_SKILLS} from './shadowSkills';
import {SOLAR_SKILLS} from './solarSkills';
import {CharacterSkillModule, SkillExecutionContext} from './types';
import {VOLT_SKILLS} from './voltSkills';

export const SKILL_SLOT_KEYS: CharacterSkillSlotKey[] = ['J', 'K', 'L', 'U', 'I', 'O'];

export const ROOSTER_SKILL_MODULES: Record<RoosterId, CharacterSkillModule> = {
  pyro: PYRO_SKILLS,
  volt: VOLT_SKILLS,
  iron: IRON_SKILLS,
  gale: GALE_SKILLS,
  shadow: SHADOW_SKILLS,
  solar: SOLAR_SKILLS,
};

export const ALL_CHARACTER_SKILL_DEFS: Record<string, CharacterSkillDef> = (() => {
  const map: Record<string, CharacterSkillDef> = {};
  (Object.keys(ROOSTER_SKILL_MODULES) as RoosterId[]).forEach((rid) => {
    for (const def of ROOSTER_SKILL_MODULES[rid].defs) {
      map[def.id] = def;
    }
  });
  return map;
})();

export function getRoosterSkills(roosterId: RoosterId): CharacterSkillDef[] {
  return ROOSTER_SKILL_MODULES[roosterId]?.defs || PYRO_SKILLS.defs;
}

export function getRoosterSkillBySlot(
  roosterId: RoosterId,
  slotIndex: number
): CharacterSkillDef | undefined {
  return getRoosterSkills(roosterId)[slotIndex];
}

export function getRoosterSkillById(skillId: string): CharacterSkillDef | undefined {
  return ALL_CHARACTER_SKILL_DEFS[skillId];
}

export function executeCharacterSkill(ctx: SkillExecutionContext): void {
  const mod = ROOSTER_SKILL_MODULES[ctx.actor.rooster.id];
  mod.execute(ctx);
}

function pointToSegmentDist(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const wx = px - x1;
  const wy = py - y1;
  const c1 = vx * wx + vy * wy;
  if (c1 <= 0) return Math.hypot(px - x1, py - y1);
  const c2 = vx * vx + vy * vy;
  if (c2 <= c1) return Math.hypot(px - x2, py - y2);
  const b = c1 / c2;
  const bx = x1 + b * vx;
  const by = y1 + b * vy;
  return Math.hypot(px - bx, py - by);
}

export function triggerSkill1LungeStrike(
  ctx: SkillExecutionContext,
  opts: {
    reach: number;
    lungeImpulse: number;
    knockback: number;
    slashColor: string;
    coreColor: string;
    particleKind: 'ember' | 'spark' | 'shard' | 'leaf' | 'star';
    sfx: string;
    slowDuration?: number;
    stunDuration?: number;
    rootDuration?: number;
    forceCrit?: boolean;
  }
): boolean {
  const {world, actor, target, skill, rankScale} = ctx;
  const dx = target.x - actor.x;
  const dy = target.y - actor.y;
  const dist = Math.hypot(dx, dy) || 1;
  const aimAngle = dist < 290 ? Math.atan2(dy, dx) : actor.angle;
  actor.angle = aimAngle;
  actor.castLockTimer = 0.08;
  actor.vx += Math.cos(aimAngle) * opts.lungeImpulse;
  actor.vy += Math.sin(aimAngle) * opts.lungeImpulse;

  spawnSlash(world, {
    x: actor.x + Math.cos(aimAngle) * 30,
    y: actor.y + Math.sin(aimAngle) * 30,
    angle: aimAngle,
    radius: opts.reach * 0.72,
    color: opts.slashColor,
    coreColor: opts.coreColor,
    life: 0.2,
    arcSpan: Math.PI * 0.96,
    thickness: 13,
  });
  spawnShockwave(world, {
    x: actor.x + Math.cos(aimAngle) * 24,
    y: actor.y + Math.sin(aimAngle) * 24,
    startRadius: 10,
    maxRadius: 56,
    color: opts.slashColor,
    life: 0.18,
    lineWidth: 5,
  });
  spawnParticles(
    world,
    actor.x + Math.cos(aimAngle) * 34,
    actor.y + Math.sin(aimAngle) * 34,
    7,
    [opts.slashColor, opts.coreColor, '#FFFFFF'],
    opts.particleKind,
    70,
    185,
    3.5,
    7.5,
    0.26,
    {angleCenter: aimAngle, spread: 1.5, additive: opts.particleKind !== 'leaf'}
  );
  ctx.playSkillSfx(opts.sfx);

  let hit = false;
  if (dist <= opts.reach + target.radius * 0.45) {
    const angleToDef = Math.atan2(dy, dx);
    let diff = angleToDef - aimAngle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) <= 1.38) {
      const dmg = actor.computedStats.attackDamage * skill.damageMultiplier * rankScale;
      hit = ctx.applyDamage(
        actor,
        target,
        dmg,
        opts.knockback,
        skill.id,
        true,
        Boolean(opts.forceCrit),
        opts.stunDuration ?? 0,
        opts.slowDuration ?? 0,
        opts.rootDuration ?? 0,
        0
      );
      if (hit && skill.energyGainOnHit) {
        actor.energy = Math.min(actor.maxEnergy, actor.energy + skill.energyGainOnHit);
      }
    }
  }
  if (!hit && world.boss.active) {
    const bDist = Math.hypot(world.boss.x - actor.x, world.boss.y - actor.y);
    if (bDist <= opts.reach + world.boss.radius) {
      damageBoss(world, actor, actor.computedStats.attackDamage * skill.damageMultiplier * rankScale, true);
    }
  }
  return hit;
}

/**
 * Resolves the actual impact / payload when a skill's telegraph warning completes.
 */
export function resolveTelegraphPayload(
  ctx: Omit<SkillExecutionContext, 'skill' | 'rankScale'>,
  tg: TelegraphEffect
): void {
  const {world, actor, target} = ctx;
  const distToTarget = Math.hypot(target.x - tg.x, target.y - tg.y);
  const rootDur = tg.rootDuration ?? 0;
  const knockupDur = tg.knockupDuration ?? 0;

  switch (tg.payloadKind) {
    case 'PYRO_METEOR_ZONE': {
      ctx.spawnHazardZone({
        ownerId: actor.id,
        skillId: tg.skillId,
        kind: 'meteor_rain',
        x: tg.x,
        y: tg.y,
        vx: 0,
        vy: 0,
        angle: 0,
        radius: tg.radius,
        length: 0,
        life: 2.35,
        maxLife: 2.35,
        tickInterval: 0.46,
        damagePerTick: tg.damage,
        knockback: tg.knockback,
        pullForce: 0,
        slowDuration: 0.3,
        stunDuration: 0,
        color: '#F97316',
        secondaryColor: '#FDE047',
      });
      spawnShockwave(world, {x: tg.x, y: tg.y, startRadius: 12, maxRadius: tg.radius + 16, color: '#F97316', life: 0.3, lineWidth: 7});
      spawnParticles(world, tg.x, tg.y, 16, ['#F97316', '#EF4444', '#FDE047'], 'ember', 90, 260, 4, 9, 0.45, {additive: true});
      ctx.playSkillSfx('fire_impact');
      break;
    }
    case 'PYRO_DRAGON_CONE': {
      spawnShockwave(world, {x: tg.x + Math.cos(tg.angle) * 60, y: tg.y + Math.sin(tg.angle) * 60, startRadius: 18, maxRadius: 132, color: '#EF4444', life: 0.32, lineWidth: 9});
      spawnSlash(world, {x: tg.x + Math.cos(tg.angle) * 35, y: tg.y + Math.sin(tg.angle) * 35, angle: tg.angle, radius: 135, color: '#EF4444', coreColor: '#FEF08A', life: 0.32, arcSpan: tg.width * 1.9, thickness: 18});
      spawnParticles(world, tg.x + Math.cos(tg.angle) * 55, tg.y + Math.sin(tg.angle) * 55, 22, ['#EF4444', '#F97316', '#FDE047'], 'ember', 160, 380, 5, 11, 0.42, {angleCenter: tg.angle, spread: tg.width * 1.4, additive: true});
      const angleToDef = Math.atan2(target.y - tg.y, target.x - tg.x);
      let diff = angleToDef - tg.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.hypot(target.x - tg.x, target.y - tg.y) <= tg.radius + target.radius && Math.abs(diff) <= tg.width) {
        ctx.applyDamage(actor, target, tg.damage, tg.knockback, tg.skillId, true, false, tg.stunDuration, 0, rootDur, knockupDur);
      }
      triggerShake(world, 7.5, 0.18);
      ctx.playSkillSfx('fire_impact');
      break;
    }
    case 'PYRO_PHOENIX_NOVA': {
      const cdx = tg.x - world.arenaCenterX;
      const cdy = tg.y - world.arenaCenterY;
      const maxR = world.arenaRadius - actor.radius - 8;
      const cdist = Math.hypot(cdx, cdy);
      actor.x = cdist > maxR ? world.arenaCenterX + (cdx / cdist) * maxR : tg.x;
      actor.y = cdist > maxR ? world.arenaCenterY + (cdy / cdist) * maxR : tg.y;

      spawnShockwave(world, {x: tg.x, y: tg.y, startRadius: 20, maxRadius: tg.radius + 32, color: '#FACC15', life: 0.42, lineWidth: 11});
      spawnShockwave(world, {x: tg.x, y: tg.y, startRadius: 16, maxRadius: tg.radius, color: '#EF4444', life: 0.34, lineWidth: 8});
      spawnParticles(world, tg.x, tg.y, 26, ['#FDE047', '#F97316', '#EF4444', '#FFFFFF'], 'ember', 140, 390, 5, 11, 0.54, {additive: true});
      spawnParticles(world, tg.x, tg.y, 14, ['#F97316', '#FDE047'], 'feather', 110, 290, 6, 12, 0.62);
      ctx.applyHeal(actor, Math.round(actor.maxHp * 0.1));
      if (distToTarget <= tg.radius + target.radius) {
        ctx.applyDamage(actor, target, tg.damage, tg.knockback, tg.skillId, true, true, tg.stunDuration, 0, rootDur, knockupDur);
      }
      triggerScreenFlash(world, '#FED7AA', 0.28, 0.14);
      triggerShake(world, 11, 0.25);
      ctx.playSkillSfx('fire_impact');
      break;
    }
    case 'VOLT_SKY_PILLAR': {
      spawnLightningBolt(world, tg.x + (Math.random() - 0.5) * 28, tg.y - 240, tg.x, tg.y, '#38BDF8', 0.42, 7, 28, 3);
      for (let c = 0; c < 4; c++) {
        const ca = (c / 4) * Math.PI * 2 + 0.35;
        spawnLightningBolt(world, tg.x, tg.y, tg.x + Math.cos(ca) * 72, tg.y + Math.sin(ca) * 72, '#7DD3FC', 0.32, 3.2, 12, 0);
      }
      spawnShockwave(world, {x: tg.x, y: tg.y, startRadius: 14, maxRadius: tg.radius + 14, color: '#38BDF8', life: 0.34, lineWidth: 9});
      spawnParticles(world, tg.x, tg.y, 18, ['#38BDF8', '#FDE047', '#FFFFFF'], 'spark', 150, 350, 4, 9, 0.42, {additive: true});
      if (distToTarget <= tg.radius + target.radius * 0.8) {
        ctx.applyDamage(actor, target, tg.damage, tg.knockback, tg.skillId, true, false, tg.stunDuration, 0, rootDur, knockupDur);
        spawnFloatingText(world, target.x, target.y - 24, 'CHOÁNG!', '#7DD3FC', 1.05);
      }
      triggerScreenFlash(world, '#BAE6FD', 0.22, 0.1);
      triggerShake(world, 8.5, 0.18);
      ctx.playSkillSfx('volt_strike');
      break;
    }
    case 'VOLT_THUNDER_GOD': {
      for (let i = 0; i < 3; i++) {
        const ox = tg.x + (i - 1) * 32;
        const oy = tg.y + (i === 1 ? -18 : 16);
        spawnLightningBolt(world, ox + (Math.random() - 0.5) * 36, oy - 250, ox, oy, i === 1 ? '#FDE047' : '#38BDF8', 0.46, 7.5, 30, 3);
      }
      spawnShockwave(world, {x: tg.x, y: tg.y, startRadius: 18, maxRadius: tg.radius + 26, color: '#FDE047', life: 0.4, lineWidth: 10});
      spawnShockwave(world, {x: tg.x, y: tg.y, startRadius: 12, maxRadius: tg.radius, color: '#38BDF8', life: 0.3, lineWidth: 6});
      spawnParticles(world, tg.x, tg.y, 26, ['#38BDF8', '#FDE047', '#FFFFFF'], 'spark', 170, 410, 4.5, 10, 0.48, {additive: true});
      if (distToTarget <= tg.radius + target.radius) {
        ctx.applyDamage(actor, target, tg.damage, tg.knockback, tg.skillId, true, true, tg.stunDuration, 0, rootDur, knockupDur);
      }
      triggerScreenFlash(world, '#E0F2FE', 0.28, 0.14);
      triggerShake(world, 11, 0.24);
      ctx.playSkillSfx('volt_strike');
      break;
    }
    case 'GALE_TEMPEST_GOD': {
      const pdx = tg.x - target.x;
      const pdy = tg.y - target.y;
      const pdist = Math.hypot(pdx, pdy) || 1;
      if (pdist <= tg.radius + 75) {
        target.x += (pdx / pdist) * Math.min(48, pdist * 0.45);
        target.y += (pdy / pdist) * Math.min(48, pdist * 0.45);
      }
      spawnShockwave(world, {x: tg.x, y: tg.y, startRadius: 24, maxRadius: tg.radius + 36, color: '#34D399', life: 0.42, lineWidth: 11});
      spawnShockwave(world, {x: tg.x, y: tg.y, startRadius: 18, maxRadius: tg.radius, color: '#A7F3D0', life: 0.32, lineWidth: 7, dashed: true});
      spawnSlash(world, {x: tg.x, y: tg.y, angle: actor.angle, radius: tg.radius * 0.85, color: '#10B981', coreColor: '#ECFDF5', life: 0.36, arcSpan: Math.PI * 1.9, thickness: 14});
      spawnParticles(world, tg.x, tg.y, 22, ['#10B981', '#A7F3D0', '#FFFFFF'], 'leaf', 160, 380, 6, 11, 0.56);
      if (Math.hypot(target.x - tg.x, target.y - tg.y) <= tg.radius + target.radius) {
        ctx.applyDamage(actor, target, tg.damage, tg.knockback, tg.skillId, true, false, tg.stunDuration, 0, rootDur, knockupDur);
      }
      triggerShake(world, 9.5, 0.22);
      ctx.playSkillSfx('gale_tornado');
      break;
    }
    case 'SHADOW_SPEAR_FIRE': {
      const speed = 780;
      ctx.spawnProjectile({
        ownerId: actor.id,
        skillId: tg.skillId,
        style: 'shadow_spear',
        x: tg.x + Math.cos(tg.angle) * 28,
        y: tg.y + Math.sin(tg.angle) * 28,
        vx: Math.cos(tg.angle) * speed,
        vy: Math.sin(tg.angle) * speed,
        radius: 16,
        damage: tg.damage,
        knockback: tg.knockback,
        life: 0.72,
        maxLife: 0.72,
        color: '#EC4899',
        coreColor: '#DDD6FE',
        homingTurnRate: 0,
        pierce: true,
        stunDuration: tg.stunDuration,
        slowDuration: 0.9,
        rootDuration: rootDur,
        knockupDuration: knockupDur,
        explodeRadius: 48,
      });
      spawnShockwave(world, {x: tg.x + Math.cos(tg.angle) * 24, y: tg.y + Math.sin(tg.angle) * 24, startRadius: 8, maxRadius: 56, color: '#EC4899', life: 0.2, lineWidth: 6});
      ctx.playSkillSfx('shadow_spear');
      break;
    }
    case 'SHADOW_ECLIPSE_NOVA': {
      spawnShockwave(world, {x: tg.x, y: tg.y, startRadius: tg.radius, maxRadius: tg.radius, color: '#7C3AED', life: 0.24, lineWidth: 9, contract: true});
      spawnShockwave(world, {x: tg.x, y: tg.y, startRadius: 16, maxRadius: tg.radius + 26, color: '#EC4899', life: 0.42, lineWidth: 11});
      spawnParticles(world, tg.x, tg.y, 24, ['#6D28D9', '#EC4899', '#DDD6FE', '#FFFFFF'], 'shard', 140, 380, 5, 11, 0.5, {additive: true});
      if (distToTarget <= tg.radius + target.radius) {
        ctx.applyDamage(actor, target, tg.damage, tg.knockback, tg.skillId, true, true, tg.stunDuration, 1.2, rootDur, knockupDur);
      }
      triggerScreenFlash(world, '#A855F7', 0.24, 0.14);
      triggerShake(world, 10.5, 0.24);
      ctx.playSkillSfx('shadow_spear');
      break;
    }
    case 'IRON_EARTH_SLAM': {
      spawnShockwave(world, {x: tg.x, y: tg.y, startRadius: 20, maxRadius: tg.radius + 16, color: '#F59E0B', life: 0.36, lineWidth: 11});
      spawnShockwave(world, {x: tg.x, y: tg.y, startRadius: 14, maxRadius: tg.radius * 0.72, color: '#94A3B8', life: 0.28, lineWidth: 7, dashed: true});
      spawnParticles(world, tg.x, tg.y, 20, ['#94A3B8', '#F59E0B', '#FDE68A'], 'shard', 140, 320, 5, 10, 0.46);
      if (distToTarget <= tg.radius + target.radius * 0.85) {
        ctx.applyDamage(actor, target, tg.damage, tg.knockback, tg.skillId, true, false, tg.stunDuration, 0, rootDur, knockupDur);
      }
      triggerShake(world, 10, 0.24);
      ctx.playSkillSfx('iron_slam');
      break;
    }
    case 'IRON_EMPEROR_NOVA': {
      for (let r = 0; r < 3; r++) {
        spawnShockwave(world, {
          x: tg.x,
          y: tg.y,
          startRadius: 18 + r * 14,
          maxRadius: tg.radius - r * 24,
          color: r === 0 ? '#FACC15' : '#60A5FA',
          life: 0.42 - r * 0.06,
          lineWidth: 10 - r * 2,
        });
      }
      spawnParticles(world, tg.x, tg.y, 26, ['#FACC15', '#60A5FA', '#E2E8F0', '#FFFFFF'], 'shard', 150, 380, 5, 11, 0.5, {additive: true});
      if (distToTarget <= tg.radius + target.radius) {
        ctx.applyDamage(actor, target, tg.damage, tg.knockback, tg.skillId, true, true, tg.stunDuration, 0, rootDur, knockupDur);
      }
      triggerScreenFlash(world, '#FDE68A', 0.24, 0.14);
      triggerShake(world, 11.5, 0.26);
      ctx.playSkillSfx('iron_slam');
      break;
    }
    case 'SOLAR_AURORA_BEAM': {
      const endX = tg.x + Math.cos(tg.angle) * tg.length;
      const endY = tg.y + Math.sin(tg.angle) * tg.length;
      spawnLightningBolt(world, tg.x, tg.y, endX, endY, '#FDE047', 0.34, 14, 6, 0);
      for (let k = 1; k <= 5; k++) {
        const px = tg.x + Math.cos(tg.angle) * (tg.length * (k / 5));
        const py = tg.y + Math.sin(tg.angle) * (tg.length * (k / 5));
        spawnParticles(world, px, py, 5, ['#FDE047', '#F59E0B', '#FFFFFF'], 'star', 70, 190, 4, 8.5, 0.34, {additive: true});
      }
      const lineDist = pointToSegmentDist(target.x, target.y, tg.x, tg.y, endX, endY);
      if (lineDist <= tg.width * 0.55 + target.radius) {
        ctx.applyDamage(actor, target, tg.damage, tg.knockback, tg.skillId, true, false, tg.stunDuration, 0, rootDur, knockupDur);
      }
      triggerScreenFlash(world, '#FEF9C3', 0.22, 0.1);
      triggerShake(world, 8, 0.18);
      ctx.playSkillSfx('solar_beam');
      break;
    }
    case 'SOLAR_SUNBIRD_NOVA': {
      spawnShockwave(world, {x: tg.x, y: tg.y, startRadius: 18, maxRadius: tg.radius + 32, color: '#FACC15', life: 0.44, lineWidth: 11});
      spawnShockwave(world, {x: tg.x, y: tg.y, startRadius: 14, maxRadius: tg.radius * 0.72, color: '#FB7185', life: 0.32, lineWidth: 7});
      spawnParticles(world, tg.x, tg.y, 26, ['#FDE047', '#F59E0B', '#FB7185', '#FFFFFF'], 'star', 140, 390, 5, 11, 0.52, {additive: true});
      ctx.applyHeal(actor, Math.round(actor.maxHp * 0.08));
      if (distToTarget <= tg.radius + target.radius) {
        ctx.applyDamage(actor, target, tg.damage, tg.knockback, tg.skillId, true, true, tg.stunDuration, 0, rootDur, knockupDur);
      }
      triggerScreenFlash(world, '#FEF08A', 0.28, 0.15);
      triggerShake(world, 11, 0.24);
      ctx.playSkillSfx('solar_beam');
      break;
    }
  }

  // Also damage Neutral Arena Boss if caught inside telegraph explosion/strike
  if (world.boss.active && tg.shape !== 'line') {
    const bDist = Math.hypot(world.boss.x - tg.x, world.boss.y - tg.y);
    if (bDist <= tg.radius + world.boss.radius) {
      damageBoss(world, actor, tg.damage, true);
    }
  }
}

export function clearUnusedExportCheck(_f: Fighter): void {
  // Keeps Fighter type bound cleanly
}
