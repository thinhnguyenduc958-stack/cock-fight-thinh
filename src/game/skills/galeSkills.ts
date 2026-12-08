import {
  spawnFloatingText,
  spawnParticles,
  spawnShockwave,
  spawnSlash,
  triggerCameraZoom,
  triggerShake,
} from '../vfxEngine';
import {CharacterSkillModule, SkillExecutionContext} from './types';

export const GALE_SKILLS: CharacterSkillModule = {
  defs: [
    {
      id: 'GALE_J_PHONG_TRAO',
      roosterId: 'gale',
      slotIndex: 0,
      key: 'J',
      name: 'Phong Trảo',
      shortDesc: 'Trảo gió tầm rộng, tích nội năng',
      description: 'Quạt đôi cánh sắc bén tạo luồng gió trảo tầm đánh rộng, hồi +10 nội năng khi trúng.',
      archetype: 'melee',
      iconId: 'claw_gale',
      energyCost: 0,
      energyGainOnHit: 10,
      cooldown: 0.41,
      telegraphDuration: 0.06,
      damageMultiplier: 0.98,
      accentColor: '#10B981',
      secondaryColor: '#A7F3D0',
    },
    {
      id: 'GALE_K_PHONG_NHAN',
      roosterId: 'gale',
      slotIndex: 1,
      key: 'K',
      name: 'Phong Nhận',
      shortDesc: 'Phóng lưỡi gió xuyên phá',
      description: 'Tung lưỡi liềm gió sắc bén bay nhanh cắt ngang đấu trường, gây sát thương và đẩy nhẹ.',
      archetype: 'projectile',
      iconId: 'wind_blade',
      energyCost: 20,
      cooldown: 3.6,
      telegraphDuration: 0.08,
      damageMultiplier: 1.44,
      accentColor: '#34D399',
      secondaryColor: '#ECFDF5',
    },
    {
      id: 'GALE_L_CUONG_PHONG',
      roosterId: 'gale',
      slotIndex: 2,
      key: 'L',
      name: 'Cuồng Phong',
      shortDesc: 'Lướt gió đẩy văng + tăng tốc',
      description: 'Lao theo luồng gió xoáy đẩy lùi kẻ địch khi va chạm và tăng tốc độ di chuyển 1.8 giây.',
      archetype: 'dash',
      iconId: 'gale_dash',
      energyCost: 24,
      cooldown: 5.0,
      telegraphDuration: 0.09,
      damageMultiplier: 1.38,
      accentColor: '#059669',
      secondaryColor: '#A7F3D0',
      legacyLink: 'WIND_SPIN',
    },
    {
      id: 'GALE_U_THIEN_VU',
      roosterId: 'gale',
      slotIndex: 3,
      key: 'U',
      name: 'Thiên Vũ',
      shortDesc: 'Bắn loạt 5 lông vũ hình quạt',
      description: 'Phóng 5 phi tiêu lông vũ ngọc lục bảo tỏa hình quạt kiểm soát tầm trung.',
      archetype: 'projectile',
      iconId: 'feather_barrage',
      energyCost: 30,
      cooldown: 6.8,
      telegraphDuration: 0.14,
      damageMultiplier: 0.56,
      accentColor: '#10B981',
      secondaryColor: '#6EE7B7',
    },
    {
      id: 'GALE_I_BAO_TO',
      roosterId: 'gale',
      slotIndex: 4,
      key: 'I',
      name: 'Bão Tố',
      shortDesc: 'Triệu hồi lốc xoáy hút & cắt',
      description: 'Gọi cơn lốc xoáy di chuyển chậm hút đối thủ vào tâm bão và gây sát thương liên tiếp.',
      archetype: 'zone',
      iconId: 'tornado',
      energyCost: 38,
      cooldown: 8.8,
      telegraphDuration: 0.18,
      damageMultiplier: 0.62,
      accentColor: '#0D9488',
      secondaryColor: '#A7F3D0',
      legacyLink: 'WIND_SPIN',
    },
    {
      id: 'GALE_O_PHONG_THAN',
      roosterId: 'gale',
      slotIndex: 5,
      key: 'O',
      name: 'Phong Thần',
      shortDesc: 'Tuyệt kỹ bão tố hút vào & nổ văng',
      description: 'Tạo mắt bão hút mạnh đối thủ về tâm rồi kích nổ luồng khí quyển khổng lồ.',
      archetype: 'ultimate',
      iconId: 'tempest_god',
      energyCost: 56,
      cooldown: 13.5,
      telegraphDuration: 0.42,
      damageMultiplier: 2.8,
      accentColor: '#34D399',
      secondaryColor: '#38BDF8',
      legacyLink: 'WIND_SPIN',
    },
  ],
  execute(ctx: SkillExecutionContext) {
    const {world, actor, target, skill, rankScale} = ctx;
    const dx = target.x - actor.x;
    const dy = target.y - actor.y;
    const dist = Math.hypot(dx, dy) || 1;
    const aimAngle = dist < 400 ? Math.atan2(dy, dx) : actor.angle;
    const baseDmg = actor.computedStats.attackDamage * skill.damageMultiplier * rankScale;

    switch (skill.slotIndex) {
      case 0: {
        // J: Phong Trảo
        if (dist < 185) actor.angle = aimAngle;
        actor.attackWindup = 0.06;
        actor.attackActive = 0.15;
        actor.attackHasHit = false;
        actor.vx += Math.cos(actor.angle) * 140;
        actor.vy += Math.sin(actor.angle) * 140;
        spawnSlash(world, {
          x: actor.x + Math.cos(actor.angle) * 28,
          y: actor.y + Math.sin(actor.angle) * 28,
          angle: actor.angle,
          radius: 68,
          color: '#10B981',
          coreColor: '#ECFDF5',
          life: 0.17,
          arcSpan: Math.PI * 0.96,
          thickness: 10,
        });
        ctx.playSkillSfx('attack_gale');
        break;
      }
      case 1: {
        // K: Phong Nhận (crescent wind blade)
        actor.angle = aimAngle;
        actor.castLockTimer = 0.1;
        const speed = 560;
        ctx.spawnProjectile({
          ownerId: actor.id,
          skillId: skill.id,
          style: 'wind_blade',
          x: actor.x + Math.cos(aimAngle) * 30,
          y: actor.y + Math.sin(aimAngle) * 30,
          vx: Math.cos(aimAngle) * speed,
          vy: Math.sin(aimAngle) * speed,
          radius: 22,
          damage: baseDmg,
          knockback: 250,
          life: 1.25,
          maxLife: 1.25,
          color: '#10B981',
          coreColor: '#ECFDF5',
          homingTurnRate: 0,
          pierce: false,
          stunDuration: 0,
          slowDuration: 0,
          explodeRadius: 0,
        });
        ctx.playSkillSfx('gale_blade');
        break;
      }
      case 2: {
        // L: Cuồng Phong (gale dash + speed boost)
        actor.angle = aimAngle;
        actor.dashTimer = 0.26;
        actor.dashDuration = 0.26;
        actor.dashDirX = Math.cos(aimAngle);
        actor.dashDirY = Math.sin(aimAngle);
        actor.dashSpeedMult = 2.95;
        actor.dashHasHit = false;
        actor.dashSkillId = skill.id;
        actor.dashDamageMult = skill.damageMultiplier * rankScale;
        actor.dashKnockback = 430;
        actor.dashColor = '#10B981';
        actor.dashSecondaryColor = '#A7F3D0';
        actor.dashLeaveFlameTrail = false;
        actor.dashTrailTimer = 0;
        actor.dashStunDuration = 0;
        actor.speedBoostTimer = 1.8;
        spawnShockwave(world, {x: actor.x, y: actor.y, startRadius: 16, maxRadius: 82, color: '#34D399', life: 0.22, lineWidth: 5, dashed: true});
        ctx.playSkillSfx('gale_dash');
        break;
      }
      case 3: {
        // U: Thiên Vũ (5-feather fan barrage)
        actor.angle = aimAngle;
        actor.castLockTimer = 0.14;
        const speed = 500;
        const spreads = [-0.38, -0.19, 0, 0.19, 0.38];
        for (const offset of spreads) {
          const a = aimAngle + offset;
          ctx.spawnProjectile({
            ownerId: actor.id,
            skillId: skill.id,
            style: 'feather',
            x: actor.x + Math.cos(a) * 26,
            y: actor.y + Math.sin(a) * 26,
            vx: Math.cos(a) * speed,
            vy: Math.sin(a) * speed,
            radius: 11,
            damage: baseDmg,
            knockback: 130,
            life: 1.05,
            maxLife: 1.05,
            color: '#10B981',
            coreColor: '#A7F3D0',
            homingTurnRate: 0,
            pierce: false,
            stunDuration: 0,
            slowDuration: 0.4,
            explodeRadius: 0,
          });
        }
        spawnParticles(world, actor.x, actor.y, 10, ['#10B981', '#A7F3D0'], 'leaf', 85, 195, 5, 9, 0.4);
        ctx.playSkillSfx('gale_feathers');
        break;
      }
      case 4: {
        // I: Bão Tố (moving pulling tornado cyclone)
        actor.angle = aimAngle;
        actor.castLockTimer = 0.16;
        const spawnX = actor.x + Math.cos(aimAngle) * 58;
        const spawnY = actor.y + Math.sin(aimAngle) * 58;
        ctx.spawnHazardZone({
          ownerId: actor.id,
          skillId: skill.id,
          kind: 'tornado',
          x: spawnX,
          y: spawnY,
          vx: Math.cos(aimAngle) * 115,
          vy: Math.sin(aimAngle) * 115,
          angle: aimAngle,
          radius: 96,
          length: 0,
          life: 3.1,
          maxLife: 3.1,
          tickInterval: 0.48,
          damagePerTick: baseDmg,
          knockback: 60,
          pullForce: 215,
          slowDuration: 0.5,
          stunDuration: 0,
          color: '#10B981',
          secondaryColor: '#A7F3D0',
        });
        ctx.playSkillSfx('gale_tornado');
        break;
      }
      case 5: {
        // O: Phong Thần (vacuum tempest + massive burst)
        actor.angle = aimAngle;
        actor.castLockTimer = 0.24;
        actor.windSpinDuration = 0.52;
        actor.windSpinTimer = 0.52;
        actor.spinAngle = actor.angle;
        const eyeX = actor.x + Math.cos(aimAngle) * Math.min(130, dist * 0.65);
        const eyeY = actor.y + Math.sin(aimAngle) * Math.min(130, dist * 0.65);
        triggerCameraZoom(world, 1.07, eyeX, eyeY, 0.42);
        ctx.spawnTelegraph({
          ownerId: actor.id,
          skillId: skill.id,
          shape: 'circle',
          x: eyeX,
          y: eyeY,
          angle: aimAngle,
          radius: 152,
          length: 0,
          width: 0,
          life: skill.telegraphDuration,
          maxLife: skill.telegraphDuration,
          color: '#34D399',
          payloadKind: 'GALE_TEMPEST_GOD',
          damage: baseDmg,
          knockback: 540,
          stunDuration: 0.55,
          followOwner: false,
          trackTarget: false,
          extraCount: 0,
        });
        spawnFloatingText(world, actor.x, actor.y - 26, 'PHONG THẦN!', '#A7F3D0', 1.15);
        triggerShake(world, 6, 0.2);
        ctx.playSkillSfx('ultimate_gale');
        break;
      }
    }
  },
};
