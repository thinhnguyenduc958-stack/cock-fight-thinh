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

export const SOLAR_SKILLS: CharacterSkillModule = {
  defs: [
    {
      id: 'SOLAR_J_NHAT_TRAO',
      roosterId: 'solar',
      slotIndex: 0,
      key: 'J',
      name: 'Nhật Trảo',
      shortDesc: 'Trảo hoàng kim chói sáng, tích nội năng',
      description: 'Tung cú vung trảo ánh sáng vàng rực chuẩn xác, hồi +10 nội năng khi trúng.',
      archetype: 'melee',
      iconId: 'claw_solar',
      energyCost: 0,
      energyGainOnHit: 10,
      cooldown: 0.42,
      telegraphDuration: 0.06,
      damageMultiplier: 1.0,
      accentColor: '#F59E0B',
      secondaryColor: '#FEF08A',
    },
    {
      id: 'SOLAR_K_QUANG_CAU',
      roosterId: 'solar',
      slotIndex: 1,
      key: 'K',
      name: 'Quang Cầu',
      shortDesc: 'Cầu ánh sáng bùng nổ tia sao',
      description: 'Phóng cầu thái dương chói lòa phát nổ ánh sáng vàng khi va chạm mục tiêu.',
      archetype: 'projectile',
      iconId: 'solar_orb',
      energyCost: 22,
      cooldown: 3.9,
      telegraphDuration: 0.09,
      damageMultiplier: 1.46,
      accentColor: '#FBBF24',
      secondaryColor: '#FFFBEB',
    },
    {
      id: 'SOLAR_L_THAI_DUONG_BUOC',
      roosterId: 'solar',
      slotIndex: 2,
      key: 'L',
      name: 'Thái Dương Bước',
      shortDesc: 'Lướt ánh sáng + tăng tốc nhanh',
      description: 'Lướt nhanh trên tia nắng ban mai gây sát thương va chạm và tăng tốc độ chạy 1.5s.',
      archetype: 'dash',
      iconId: 'solar_step',
      energyCost: 24,
      cooldown: 5.2,
      telegraphDuration: 0.08,
      damageMultiplier: 1.4,
      accentColor: '#F59E0B',
      secondaryColor: '#FDE047',
      legacyLink: 'FIRE_DASH',
    },
    {
      id: 'SOLAR_U_HAO_QUANG',
      roosterId: 'solar',
      slotIndex: 3,
      key: 'U',
      name: 'Hào Quang',
      shortDesc: 'Hồi phục 16% HP (tối đa 3 lần/trận)',
      description: 'Tỏa vầng hào quang mặt trời hồi phục 16% HP theo 3 nhịp và đẩy nhẹ đối thủ áp sát.',
      archetype: 'heal',
      iconId: 'solar_halo',
      energyCost: 38,
      cooldown: 11.5,
      maxCharges: 3,
      telegraphDuration: 0.06,
      damageMultiplier: 0.65,
      accentColor: '#4ADE80',
      secondaryColor: '#FEF08A',
      legacyLink: 'HEALING_AURA',
    },
    {
      id: 'SOLAR_I_TIA_CUC_QUANG',
      roosterId: 'solar',
      slotIndex: 4,
      key: 'I',
      name: 'Tia Cực Quang',
      shortDesc: 'Chiếu luồng tia nắng xuyên thẳng',
      description: 'Tụ năng lượng mặt trời rồi bắn tia cực quang xuyên dọc đấu trường gây sát thương cao.',
      archetype: 'cone',
      iconId: 'aurora_beam',
      energyCost: 40,
      cooldown: 9.2,
      telegraphDuration: 0.34,
      damageMultiplier: 2.22,
      accentColor: '#FDE047',
      secondaryColor: '#FB923C',
      legacyLink: 'THUNDER_STRIKE',
    },
    {
      id: 'SOLAR_O_THAN_DIEU',
      roosterId: 'solar',
      slotIndex: 5,
      key: 'O',
      name: 'Thần Điểu',
      shortDesc: 'Tuyệt kỹ Nhật Viêm hoàng kim toàn diện',
      description: 'Triệu hồi ấn ký Vua Mặt Trời phát nổ ánh sáng cực đại kèm giáp ánh sáng 2 giây.',
      archetype: 'ultimate',
      iconId: 'sunbird_nova',
      energyCost: 58,
      cooldown: 14.0,
      telegraphDuration: 0.42,
      damageMultiplier: 2.9,
      accentColor: '#FACC15',
      secondaryColor: '#E11D48',
      legacyLink: 'IRON_SHIELD',
    },
  ],
  execute(ctx: SkillExecutionContext) {
    const {world, actor, target, skill, rankScale} = ctx;
    const dx = target.x - actor.x;
    const dy = target.y - actor.y;
    const dist = Math.hypot(dx, dy) || 1;
    const aimAngle = dist < 410 ? Math.atan2(dy, dx) : actor.angle;
    const baseDmg = actor.computedStats.attackDamage * skill.damageMultiplier * rankScale;

    switch (skill.slotIndex) {
      case 0: {
        // J: Nhật Trảo
        if (dist < 180) actor.angle = aimAngle;
        actor.attackWindup = 0.06;
        actor.attackActive = 0.14;
        actor.attackHasHit = false;
        actor.vx += Math.cos(actor.angle) * 138;
        actor.vy += Math.sin(actor.angle) * 138;
        spawnSlash(world, {
          x: actor.x + Math.cos(actor.angle) * 26,
          y: actor.y + Math.sin(actor.angle) * 26,
          angle: actor.angle,
          radius: 64,
          color: '#F59E0B',
          coreColor: '#FFFBEB',
          life: 0.17,
          arcSpan: Math.PI * 0.88,
          thickness: 11,
        });
        ctx.playSkillSfx('attack_solar');
        break;
      }
      case 1: {
        // K: Quang Cầu
        actor.angle = aimAngle;
        actor.castLockTimer = 0.1;
        const speed = 500;
        ctx.spawnProjectile({
          ownerId: actor.id,
          skillId: skill.id,
          style: 'solar_orb',
          x: actor.x + Math.cos(aimAngle) * 30,
          y: actor.y + Math.sin(aimAngle) * 30,
          vx: Math.cos(aimAngle) * speed,
          vy: Math.sin(aimAngle) * speed,
          radius: 17,
          damage: baseDmg,
          knockback: 230,
          life: 1.4,
          maxLife: 1.4,
          color: '#F59E0B',
          coreColor: '#FFFBEB',
          homingTurnRate: 1.1,
          pierce: false,
          stunDuration: 0,
          slowDuration: 0,
          explodeRadius: 76,
        });
        ctx.playSkillSfx('solar_orb');
        break;
      }
      case 2: {
        // L: Thái Dương Bước
        actor.angle = aimAngle;
        actor.dashTimer = 0.25;
        actor.dashDuration = 0.25;
        actor.dashDirX = Math.cos(aimAngle);
        actor.dashDirY = Math.sin(aimAngle);
        actor.dashSpeedMult = 2.8;
        actor.dashHasHit = false;
        actor.dashSkillId = skill.id;
        actor.dashDamageMult = skill.damageMultiplier * rankScale;
        actor.dashKnockback = 280;
        actor.dashColor = '#FBBF24';
        actor.dashSecondaryColor = '#FFFBEB';
        actor.dashLeaveFlameTrail = false;
        actor.dashTrailTimer = 0;
        actor.dashStunDuration = 0;
        actor.speedBoostTimer = 1.5;
        ctx.playSkillSfx('solar_dash');
        break;
      }
      case 3: {
        // U: Hào Quang (3-pulse heal + gentle knockback ring)
        const lv = actor.skills[3]?.level ?? 1;
        const healPct = 0.16 + (lv - 1) * 0.015;
        const totalHeal = Math.round(actor.maxHp * healPct);
        const firstPulse = Math.max(10, Math.round(totalHeal * 0.4));
        const remPulse = Math.max(10, Math.round((totalHeal - firstPulse) / 2));

        actor.healingAuraTimer = 1.05;
        actor.healPulsesRemaining = 2;
        actor.healPulseTimer = 0.32;
        actor.healAmountPerPulse = remPulse;
        ctx.applyHeal(actor, firstPulse);

        spawnShockwave(world, {x: actor.x, y: actor.y, startRadius: 16, maxRadius: 118, color: '#4ADE80', life: 0.4, lineWidth: 7});
        if (dist <= 118) {
          ctx.applyDamage(actor, target, baseDmg, 280, skill.id, true, false, 0, 0);
        }
        ctx.playSkillSfx('solar_heal');
        break;
      }
      case 4: {
        // I: Tia Cực Quang (telegraphed solar beam line)
        actor.angle = aimAngle;
        actor.castLockTimer = 0.34;
        ctx.spawnTelegraph({
          ownerId: actor.id,
          skillId: skill.id,
          shape: 'line',
          x: actor.x,
          y: actor.y,
          angle: aimAngle,
          radius: 42,
          length: 340,
          width: 68,
          life: skill.telegraphDuration,
          maxLife: skill.telegraphDuration,
          color: '#FDE047',
          payloadKind: 'SOLAR_AURORA_BEAM',
          damage: baseDmg,
          knockback: 310,
          stunDuration: 0.4,
          followOwner: true,
          trackTarget: false,
          extraCount: 0,
        });
        spawnParticles(world, actor.x, actor.y, 10, ['#FDE047', '#F59E0B'], 'star', 40, 110, 4, 8, 0.34, {additive: true});
        ctx.playSkillSfx('charge_solar');
        break;
      }
      case 5: {
        // O: Thần Điểu (Solar Sunbird Nova ultimate)
        actor.angle = aimAngle;
        actor.castLockTimer = 0.28;
        actor.shieldTimer = Math.max(actor.shieldTimer, 2.0);
        actor.shieldMaxTimer = Math.max(actor.shieldMaxTimer, 2.0);
        const sx = actor.x + Math.cos(aimAngle) * Math.min(180, dist * 0.8);
        const sy = actor.y + Math.sin(aimAngle) * Math.min(180, dist * 0.8);
        triggerCameraZoom(world, 1.08, sx, sy, 0.45);
        ctx.spawnTelegraph({
          ownerId: actor.id,
          skillId: skill.id,
          shape: 'circle',
          x: sx,
          y: sy,
          angle: aimAngle,
          radius: 152,
          length: 0,
          width: 0,
          life: skill.telegraphDuration,
          maxLife: skill.telegraphDuration,
          color: '#FACC15',
          payloadKind: 'SOLAR_SUNBIRD_NOVA',
          damage: baseDmg,
          knockback: 420,
          stunDuration: 0.7,
          followOwner: false,
          trackTarget: false,
          extraCount: 0,
        });
        spawnFloatingText(world, actor.x, actor.y - 26, 'THẦN ĐIỂU NHẬT VIÊM!', '#FEF08A', 1.15);
        triggerScreenFlash(world, '#FEF08A', 0.22, 0.12);
        triggerShake(world, 6, 0.2);
        ctx.playSkillSfx('ultimate_solar');
        break;
      }
    }
  },
};
