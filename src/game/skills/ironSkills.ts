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

export const IRON_SKILLS: CharacterSkillModule = {
  defs: [
    {
      id: 'IRON_J_THIET_TRAO',
      roosterId: 'iron',
      slotIndex: 0,
      key: 'J',
      name: 'Thiết Trảo',
      shortDesc: 'Đòn thép nặng, đẩy lùi & tích nội năng',
      description: 'Vung cánh bọc thép nện mạnh vào đối thủ, đẩy lùi tốt và hồi +11 nội năng.',
      archetype: 'melee',
      iconId: 'claw_iron',
      energyCost: 0,
      energyGainOnHit: 11,
      cooldown: 0.45,
      telegraphDuration: 0.08,
      damageMultiplier: 1.05,
      accentColor: '#94A3B8',
      secondaryColor: '#FDE68A',
    },
    {
      id: 'IRON_K_PHAO_THEP',
      roosterId: 'iron',
      slotIndex: 1,
      key: 'K',
      name: 'Pháo Thép',
      shortDesc: 'Bắn đạn thép nổ sóng xung kích',
      description: 'Khai hỏa viên đạn bọc thép bay thẳng, nổ sóng xung kích đẩy văng mục tiêu khi chạm.',
      archetype: 'projectile',
      iconId: 'steel_cannon',
      energyCost: 22,
      cooldown: 4.1,
      telegraphDuration: 0.11,
      damageMultiplier: 1.5,
      accentColor: '#64748B',
      secondaryColor: '#F59E0B',
    },
    {
      id: 'IRON_L_XUNG_KICH',
      roosterId: 'iron',
      slotIndex: 2,
      key: 'L',
      name: 'Xung Kích Khiên',
      shortDesc: 'Lao khiên sắt húc choáng nhẹ',
      description: 'Giơ khiên thép lao thẳng húc văng đối thủ, làm choáng 0.35s khi va chạm.',
      archetype: 'dash',
      iconId: 'shield_charge',
      energyCost: 25,
      cooldown: 5.6,
      telegraphDuration: 0.1,
      damageMultiplier: 1.48,
      accentColor: '#60A5FA',
      secondaryColor: '#CBD5E1',
      legacyLink: 'FIRE_DASH',
    },
    {
      id: 'IRON_U_PHAO_DAI',
      roosterId: 'iron',
      slotIndex: 3,
      key: 'U',
      name: 'Pháo Đài Thép',
      shortDesc: 'Khiên giảm 55% sát thương trong 3.8s',
      description: 'Kích hoạt giáp lục giác toàn thân giảm 55% sát thương nhận vào và đẩy nhẹ địch quanh.',
      archetype: 'shield',
      iconId: 'iron_fortress',
      energyCost: 28,
      cooldown: 8.2,
      telegraphDuration: 0.06,
      damageMultiplier: 0.75,
      accentColor: '#3B82F6',
      secondaryColor: '#DBEAFE',
      legacyLink: 'IRON_SHIELD',
    },
    {
      id: 'IRON_I_DIA_CHAN',
      roosterId: 'iron',
      slotIndex: 4,
      key: 'I',
      name: 'Địa Chấn',
      shortDesc: 'Nện đất rung chấn làm choáng',
      description: 'Dậm mạnh xuống mặt sân tạo sóng địa chấn diện rộng gây sát thương và choáng 0.65s.',
      archetype: 'zone',
      iconId: 'earth_slam',
      energyCost: 38,
      cooldown: 9.4,
      telegraphDuration: 0.32,
      damageMultiplier: 2.1,
      accentColor: '#D97706',
      secondaryColor: '#E2E8F0',
      legacyLink: 'THUNDER_STRIKE',
    },
    {
      id: 'IRON_O_THIET_HOANG',
      roosterId: 'iron',
      slotIndex: 5,
      key: 'O',
      name: 'Thiết Hoàng',
      shortDesc: 'Tuyệt kỹ 3 tầng địa chấn + giáp hoàng kim',
      description: 'Bật giáp Hoàng Kim 2.5s rồi giáng 3 vòng sóng xung kích thép liên hoàn nghiền nát đối thủ.',
      archetype: 'ultimate',
      iconId: 'iron_emperor',
      energyCost: 56,
      cooldown: 14.5,
      telegraphDuration: 0.4,
      damageMultiplier: 2.8,
      accentColor: '#F59E0B',
      secondaryColor: '#93C5FD',
      legacyLink: 'IRON_SHIELD',
    },
  ],
  execute(ctx: SkillExecutionContext) {
    const {world, actor, target, skill, rankScale} = ctx;
    const dx = target.x - actor.x;
    const dy = target.y - actor.y;
    const dist = Math.hypot(dx, dy) || 1;
    const aimAngle = dist < 390 ? Math.atan2(dy, dx) : actor.angle;
    const baseDmg = actor.computedStats.attackDamage * skill.damageMultiplier * rankScale;

    switch (skill.slotIndex) {
      case 0: {
        // J: Thiết Trảo
        if (dist < 175) actor.angle = aimAngle;
        actor.attackWindup = 0.07;
        actor.attackActive = 0.14;
        actor.attackHasHit = false;
        actor.vx += Math.cos(actor.angle) * 125;
        actor.vy += Math.sin(actor.angle) * 125;
        spawnSlash(world, {
          x: actor.x + Math.cos(actor.angle) * 26,
          y: actor.y + Math.sin(actor.angle) * 26,
          angle: actor.angle,
          radius: 62,
          color: '#94A3B8',
          coreColor: '#FEF3C7',
          life: 0.17,
          arcSpan: Math.PI * 0.84,
          thickness: 12,
        });
        ctx.playSkillSfx('attack_iron');
        break;
      }
      case 1: {
        // K: Pháo Thép
        actor.angle = aimAngle;
        actor.castLockTimer = 0.12;
        const speed = 475;
        ctx.spawnProjectile({
          ownerId: actor.id,
          skillId: skill.id,
          style: 'steel_cannon',
          x: actor.x + Math.cos(aimAngle) * 32,
          y: actor.y + Math.sin(aimAngle) * 32,
          vx: Math.cos(aimAngle) * speed,
          vy: Math.sin(aimAngle) * speed,
          radius: 19,
          damage: baseDmg,
          knockback: 350,
          life: 1.35,
          maxLife: 1.35,
          color: '#64748B',
          coreColor: '#FDE68A',
          homingTurnRate: 0,
          pierce: false,
          stunDuration: 0.18,
          slowDuration: 0,
          explodeRadius: 72,
        });
        ctx.playSkillSfx('iron_cannon');
        break;
      }
      case 2: {
        // L: Xung Kích Khiên
        actor.angle = aimAngle;
        actor.dashTimer = 0.27;
        actor.dashDuration = 0.27;
        actor.dashDirX = Math.cos(aimAngle);
        actor.dashDirY = Math.sin(aimAngle);
        actor.dashSpeedMult = 2.65;
        actor.dashHasHit = false;
        actor.dashSkillId = skill.id;
        actor.dashDamageMult = skill.damageMultiplier * rankScale;
        actor.dashKnockback = 420;
        actor.dashColor = '#60A5FA';
        actor.dashSecondaryColor = '#E2E8F0';
        actor.dashLeaveFlameTrail = false;
        actor.dashTrailTimer = 0;
        actor.dashStunDuration = 0.35;
        actor.shieldTimer = Math.max(actor.shieldTimer, 0.85);
        actor.shieldMaxTimer = Math.max(actor.shieldMaxTimer, 0.85);
        ctx.playSkillSfx('iron_shield');
        break;
      }
      case 3: {
        // U: Pháo Đài Thép
        const duration = 3.8 + (actor.skills[3]?.level ?? 1) * 0.2;
        actor.shieldTimer = duration;
        actor.shieldMaxTimer = duration;
        actor.shieldHitTimer = 0;
        spawnShockwave(world, {x: actor.x, y: actor.y, startRadius: 18, maxRadius: 112, color: '#60A5FA', life: 0.34, lineWidth: 8});
        spawnParticles(world, actor.x, actor.y, 14, ['#60A5FA', '#BFDBFE', '#FFFFFF'], 'shard', 90, 220, 4, 8.5, 0.42, {additive: true});
        if (dist <= 112) {
          ctx.applyDamage(actor, target, baseDmg, 320, skill.id, true, false, 0, 0);
        }
        ctx.playSkillSfx('iron_shield');
        break;
      }
      case 4: {
        // I: Địa Chấn (telegraphed seismic slam around caster)
        actor.castLockTimer = 0.32;
        ctx.spawnTelegraph({
          ownerId: actor.id,
          skillId: skill.id,
          shape: 'circle',
          x: actor.x,
          y: actor.y,
          angle: actor.angle,
          radius: 158,
          length: 0,
          width: 0,
          life: skill.telegraphDuration,
          maxLife: skill.telegraphDuration,
          color: '#F59E0B',
          payloadKind: 'IRON_EARTH_SLAM',
          damage: baseDmg,
          knockback: 390,
          stunDuration: 0.65,
          followOwner: true,
          trackTarget: false,
          extraCount: 0,
        });
        ctx.playSkillSfx('charge_iron');
        break;
      }
      case 5: {
        // O: Thiết Hoàng (shield + triple seismic shockwave ultimate)
        actor.castLockTimer = 0.3;
        actor.shieldTimer = Math.max(actor.shieldTimer, 2.5);
        actor.shieldMaxTimer = Math.max(actor.shieldMaxTimer, 2.5);
        triggerCameraZoom(world, 1.07, actor.x, actor.y, 0.45);
        ctx.spawnTelegraph({
          ownerId: actor.id,
          skillId: skill.id,
          shape: 'circle',
          x: actor.x,
          y: actor.y,
          angle: aimAngle,
          radius: 182,
          length: 0,
          width: 0,
          life: skill.telegraphDuration,
          maxLife: skill.telegraphDuration,
          color: '#FACC15',
          payloadKind: 'IRON_EMPEROR_NOVA',
          damage: baseDmg,
          knockback: 460,
          stunDuration: 0.75,
          followOwner: true,
          trackTarget: false,
          extraCount: 3,
        });
        spawnFloatingText(world, actor.x, actor.y - 26, 'THIẾT HOÀNG!', '#FDE68A', 1.15);
        triggerScreenFlash(world, '#DBEAFE', 0.2, 0.12);
        triggerShake(world, 7, 0.22);
        ctx.playSkillSfx('ultimate_iron');
        break;
      }
    }
  },
};
