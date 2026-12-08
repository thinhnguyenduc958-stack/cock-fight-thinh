import {
  spawnFloatingText,
  spawnParticles,
  spawnShockwave,
  spawnSlash,
  triggerCameraZoom,
  triggerScreenFlash,
  triggerShake,
} from '../vfxEngine';
import {CharacterSkillModule, SkillExecutionContext} from './types';

export const PYRO_SKILLS: CharacterSkillModule = {
  defs: [
    {
      id: 'PYRO_J_HOA_TRAO',
      roosterId: 'pyro',
      slotIndex: 0,
      key: 'J',
      name: 'Hỏa Trảo',
      shortDesc: 'Vung trảo lửa cận chiến, tích nội năng',
      description: 'Tung cú mổ trảo rực lửa cự ly gần, đốt cháy nhẹ và hồi +11 nội năng khi trúng.',
      archetype: 'melee',
      iconId: 'claw_fire',
      energyCost: 0,
      energyGainOnHit: 11,
      cooldown: 0.44,
      telegraphDuration: 0.07,
      damageMultiplier: 1.02,
      accentColor: '#F97316',
      secondaryColor: '#FDE047',
    },
    {
      id: 'PYRO_K_HOA_CAU',
      roosterId: 'pyro',
      slotIndex: 1,
      key: 'K',
      name: 'Hỏa Cầu',
      shortDesc: 'Bắn cầu lửa nổ lan',
      description: 'Phóng quả cầu lửa rực cháy bay nhanh về phía đối thủ, phát nổ khi va chạm.',
      archetype: 'projectile',
      iconId: 'fireball',
      energyCost: 22,
      cooldown: 3.8,
      telegraphDuration: 0.1,
      damageMultiplier: 1.48,
      accentColor: '#FB923C',
      secondaryColor: '#EF4444',
      legacyLink: 'FIRE_DASH',
    },
    {
      id: 'PYRO_L_LIET_DIEM',
      roosterId: 'pyro',
      slotIndex: 2,
      key: 'L',
      name: 'Liệt Diệm',
      shortDesc: 'Lao rực lửa để lại thảm cháy',
      description: 'Hóa ngọn lửa lao vút về phía mục tiêu, để lại vệt lửa đốt cháy sân đấu phía sau.',
      archetype: 'dash',
      iconId: 'flame_dash',
      energyCost: 26,
      cooldown: 5.4,
      telegraphDuration: 0.12,
      damageMultiplier: 1.56,
      accentColor: '#EF4444',
      secondaryColor: '#FDE047',
      legacyLink: 'FIRE_DASH',
    },
    {
      id: 'PYRO_U_HOA_VU',
      roosterId: 'pyro',
      slotIndex: 3,
      key: 'U',
      name: 'Hỏa Vũ',
      shortDesc: 'Mưa lông vũ thiên thạch vùng rộng',
      description: 'Cảnh báo vòng lửa rồi giáng cơn mưa thiên thạch lửa đốt cháy đối thủ liên tục trong 2.4 giây.',
      archetype: 'zone',
      iconId: 'meteor_rain',
      energyCost: 34,
      cooldown: 7.8,
      telegraphDuration: 0.36,
      damageMultiplier: 0.62,
      accentColor: '#EA580C',
      secondaryColor: '#FACC15',
    },
    {
      id: 'PYRO_I_LONG_VIEM',
      roosterId: 'pyro',
      slotIndex: 4,
      key: 'I',
      name: 'Long Viêm',
      shortDesc: 'Hơi thở rồng lửa hình nón',
      description: 'Tụ hỏa khí rồi phun luồng lửa hình nón tầm trung cực mạnh thiêu đốt mọi đối thủ phía trước.',
      archetype: 'cone',
      iconId: 'dragon_flame',
      energyCost: 40,
      cooldown: 9.2,
      telegraphDuration: 0.3,
      damageMultiplier: 2.15,
      accentColor: '#DC2626',
      secondaryColor: '#FDBA74',
      legacyLink: 'WIND_SPIN',
    },
    {
      id: 'PYRO_O_PHUONG_HOANG',
      roosterId: 'pyro',
      slotIndex: 5,
      key: 'O',
      name: 'Phượng Hoàng',
      shortDesc: 'Tuyệt kỹ lao bùng nổ + tái sinh nhẹ',
      description: 'Dang cánh Phượng Hoàng lao xuống tạo đại vụ nổ lửa khổng lồ và hồi 10% máu tối đa.',
      archetype: 'ultimate',
      iconId: 'phoenix_dive',
      energyCost: 58,
      cooldown: 14.0,
      telegraphDuration: 0.42,
      damageMultiplier: 2.95,
      accentColor: '#F59E0B',
      secondaryColor: '#EF4444',
      legacyLink: 'THUNDER_STRIKE',
    },
  ],
  execute(ctx: SkillExecutionContext) {
    const {world, actor, target, skill, rankScale} = ctx;
    const dx = target.x - actor.x;
    const dy = target.y - actor.y;
    const dist = Math.hypot(dx, dy) || 1;
    const aimAngle = dist < 380 ? Math.atan2(dy, dx) : actor.angle;
    const baseDmg = actor.computedStats.attackDamage * skill.damageMultiplier * rankScale;

    switch (skill.slotIndex) {
      case 0: {
        // J: Hỏa Trảo (melee claw)
        if (dist < 175) actor.angle = aimAngle;
        actor.attackWindup = 0.06;
        actor.attackActive = 0.14;
        actor.attackHasHit = false;
        actor.vx += Math.cos(actor.angle) * 130;
        actor.vy += Math.sin(actor.angle) * 130;
        const swingBias = actor.comboCount % 2 === 1 ? -0.15 : 0.15;
        spawnSlash(world, {
          x: actor.x + Math.cos(actor.angle) * 26,
          y: actor.y + Math.sin(actor.angle) * 26,
          angle: actor.angle + swingBias,
          radius: 62,
          color: '#F97316',
          coreColor: '#FEF08A',
          life: 0.17,
          arcSpan: Math.PI * 0.85,
          thickness: 11,
        });
        spawnParticles(world, actor.x + Math.cos(actor.angle) * 28, actor.y + Math.sin(actor.angle) * 28, 5, ['#F97316', '#FDE047'], 'ember', 55, 140, 3.5, 6.5, 0.25, {additive: true});
        ctx.playSkillSfx('attack_fire');
        break;
      }
      case 1: {
        // K: Hỏa Cầu (fireball projectile)
        actor.angle = aimAngle;
        actor.castLockTimer = 0.12;
        const speed = 510;
        ctx.spawnProjectile({
          ownerId: actor.id,
          skillId: skill.id,
          style: 'fireball',
          x: actor.x + Math.cos(aimAngle) * 32,
          y: actor.y + Math.sin(aimAngle) * 32,
          vx: Math.cos(aimAngle) * speed,
          vy: Math.sin(aimAngle) * speed,
          radius: 17,
          damage: baseDmg,
          knockback: 260,
          life: 1.35,
          maxLife: 1.35,
          color: '#F97316',
          coreColor: '#FEF08A',
          homingTurnRate: 0.8,
          pierce: false,
          stunDuration: 0,
          slowDuration: 0,
          explodeRadius: 84,
        });
        spawnShockwave(world, {x: actor.x + Math.cos(aimAngle) * 26, y: actor.y + Math.sin(aimAngle) * 26, startRadius: 8, maxRadius: 46, color: '#FB923C', life: 0.18, lineWidth: 5});
        ctx.playSkillSfx('fire_orb');
        break;
      }
      case 2: {
        // L: Liệt Diệm (flame dash leaving burning trail)
        actor.angle = aimAngle;
        actor.dashTimer = 0.28;
        actor.dashDuration = 0.28;
        actor.dashDirX = Math.cos(aimAngle);
        actor.dashDirY = Math.sin(aimAngle);
        actor.dashSpeedMult = 2.85;
        actor.dashHasHit = false;
        actor.dashSkillId = skill.id;
        actor.dashDamageMult = skill.damageMultiplier * rankScale;
        actor.dashKnockback = 310;
        actor.dashColor = '#F97316';
        actor.dashSecondaryColor = '#FDE047';
        actor.dashLeaveFlameTrail = true;
        actor.dashTrailTimer = 0;
        actor.dashStunDuration = 0;
        triggerCameraZoom(world, 1.04, actor.x, actor.y, 0.2);
        spawnShockwave(world, {x: actor.x, y: actor.y, startRadius: 16, maxRadius: 72, color: '#EF4444', life: 0.22, lineWidth: 6});
        ctx.playSkillSfx('fire_dash');
        break;
      }
      case 3: {
        // U: Hỏa Vũ (telegraphed meteor rain zone)
        actor.angle = aimAngle;
        actor.castLockTimer = 0.16;
        const tx = actor.x + Math.cos(aimAngle) * Math.min(220, Math.max(70, dist));
        const ty = actor.y + Math.sin(aimAngle) * Math.min(220, Math.max(70, dist));
        ctx.spawnTelegraph({
          ownerId: actor.id,
          skillId: skill.id,
          shape: 'circle',
          x: tx,
          y: ty,
          angle: aimAngle,
          radius: 105,
          length: 0,
          width: 0,
          life: skill.telegraphDuration,
          maxLife: skill.telegraphDuration,
          color: '#FB923C',
          payloadKind: 'PYRO_METEOR_ZONE',
          damage: baseDmg,
          knockback: 140,
          stunDuration: 0,
          followOwner: false,
          trackTarget: false,
          extraCount: 4,
        });
        ctx.playSkillSfx('charge_fire');
        break;
      }
      case 4: {
        // I: Long Viêm (telegraphed dragon flame cone)
        actor.angle = aimAngle;
        actor.castLockTimer = 0.34;
        ctx.spawnTelegraph({
          ownerId: actor.id,
          skillId: skill.id,
          shape: 'cone',
          x: actor.x,
          y: actor.y,
          angle: aimAngle,
          radius: 195,
          length: 195,
          width: 1.05, // half-cone angle in radians
          life: skill.telegraphDuration,
          maxLife: skill.telegraphDuration,
          color: '#EF4444',
          payloadKind: 'PYRO_DRAGON_CONE',
          damage: baseDmg,
          knockback: 340,
          stunDuration: 0.35,
          followOwner: true,
          trackTarget: false,
          extraCount: 0,
        });
        spawnParticles(world, actor.x, actor.y, 10, ['#F97316', '#FDE047'], 'ember', 40, 120, 4, 8, 0.3, {additive: true});
        ctx.playSkillSfx('charge_fire');
        break;
      }
      case 5: {
        // O: Phượng Hoàng (ultimate dive + rebirth explosion)
        actor.angle = aimAngle;
        actor.castLockTimer = 0.25;
        const landX = actor.x + Math.cos(aimAngle) * Math.min(210, dist);
        const landY = actor.y + Math.sin(aimAngle) * Math.min(210, dist);
        triggerCameraZoom(world, 1.08, landX, landY, 0.45);
        ctx.spawnTelegraph({
          ownerId: actor.id,
          skillId: skill.id,
          shape: 'circle',
          x: landX,
          y: landY,
          angle: aimAngle,
          radius: 138,
          length: 0,
          width: 0,
          life: skill.telegraphDuration,
          maxLife: skill.telegraphDuration,
          color: '#FACC15',
          payloadKind: 'PYRO_PHOENIX_NOVA',
          damage: baseDmg,
          knockback: 420,
          stunDuration: 0.65,
          followOwner: false,
          trackTarget: false,
          extraCount: 1,
        });
        spawnShockwave(world, {x: actor.x, y: actor.y, startRadius: 68, maxRadius: 68, color: '#FDE047', life: 0.28, lineWidth: 6, contract: true});
        spawnFloatingText(world, actor.x, actor.y - 26, 'PHƯỢNG HOÀNG!', '#FDE047', 1.15);
        triggerScreenFlash(world, '#FED7AA', 0.2, 0.14);
        triggerShake(world, 6, 0.2);
        ctx.playSkillSfx('ultimate_fire');
        break;
      }
    }
  },
};
