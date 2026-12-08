import {
  spawnFloatingText,
  spawnParticles,
  spawnShockwave,
  spawnSlash,
  spawnTrailNode,
  triggerCameraZoom,
  triggerScreenFlash,
  triggerShake,
} from '../vfxEngine';
import {CharacterSkillModule, SkillExecutionContext} from './types';

export const SHADOW_SKILLS: CharacterSkillModule = {
  defs: [
    {
      id: 'SHADOW_J_ANH_TRAO',
      roosterId: 'shadow',
      slotIndex: 0,
      key: 'J',
      name: 'Ảnh Trảo',
      shortDesc: 'Trảo bóng tối chí mạng cao',
      description: 'Vung trảo hắc ảnh sắc lẹm, tăng cơ hội chí mạng khi xuất kích từ trạng thái tàng hình.',
      archetype: 'melee',
      iconId: 'claw_shadow',
      energyCost: 0,
      energyGainOnHit: 10,
      cooldown: 0.4,
      telegraphDuration: 0.06,
      damageMultiplier: 1.0,
      accentColor: '#A855F7',
      secondaryColor: '#EC4899',
    },
    {
      id: 'SHADOW_K_HAC_CAU',
      roosterId: 'shadow',
      slotIndex: 1,
      key: 'K',
      name: 'Hắc Cầu',
      shortDesc: 'Cầu bóng tối làm chậm',
      description: 'Phóng quả cầu hư không gây sát thương và làm chậm đối thủ 1.1 giây khi phát nổ.',
      archetype: 'projectile',
      iconId: 'dark_orb',
      energyCost: 22,
      cooldown: 3.9,
      telegraphDuration: 0.09,
      damageMultiplier: 1.44,
      accentColor: '#7C3AED',
      secondaryColor: '#F472B6',
    },
    {
      id: 'SHADOW_L_ANH_BO',
      roosterId: 'shadow',
      slotIndex: 2,
      key: 'L',
      name: 'Ảnh Bộ',
      shortDesc: 'Tàng hình lướt ra sau lưng địch',
      description: 'Hóa sương tím lướt chớp nhoáng qua mục tiêu và kích hoạt ẩn thân ngắn 1.3 giây.',
      archetype: 'blink',
      iconId: 'shadow_step',
      energyCost: 25,
      cooldown: 5.5,
      telegraphDuration: 0.06,
      damageMultiplier: 1.35,
      accentColor: '#9333EA',
      secondaryColor: '#DDD6FE',
      legacyLink: 'FIRE_DASH',
    },
    {
      id: 'SHADOW_U_HAC_LAO',
      roosterId: 'shadow',
      slotIndex: 3,
      key: 'U',
      name: 'Hắc Lao',
      shortDesc: 'Phóng lao bóng tối xuyên phá',
      description: 'Ngắm đường thẳng rồi phóng ngọn lao hắc ám siêu tốc xuyên qua đối thủ và ghim choáng 0.55s.',
      archetype: 'projectile',
      iconId: 'shadow_spear',
      energyCost: 33,
      cooldown: 7.2,
      telegraphDuration: 0.28,
      damageMultiplier: 1.92,
      accentColor: '#EC4899',
      secondaryColor: '#6D28D9',
      legacyLink: 'THUNDER_STRIKE',
    },
    {
      id: 'SHADOW_I_PHAN_THAN',
      roosterId: 'shadow',
      slotIndex: 4,
      key: 'I',
      name: 'Phân Thân',
      shortDesc: 'Triệu hồi phân thân cùng chiến đấu',
      description: 'Tạo một Ảnh Phân Thân thực sự truy đuổi và tung trảo bóng tối tấn công đối thủ trong 4.6 giây.',
      archetype: 'summon',
      iconId: 'shadow_clone',
      energyCost: 40,
      cooldown: 10.0,
      telegraphDuration: 0.14,
      damageMultiplier: 0.54,
      accentColor: '#C084FC',
      secondaryColor: '#4C1D95',
    },
    {
      id: 'SHADOW_O_DIET_THE',
      roosterId: 'shadow',
      slotIndex: 5,
      key: 'O',
      name: 'Diệt Thế',
      shortDesc: 'Tuyệt kỹ hắc nguyệt bùng nổ',
      description: 'Mở vòng nhật thực hút nặng vào tâm rồi kích nổ vụ sụp đổ hư không gây sát thương cực lớn.',
      archetype: 'ultimate',
      iconId: 'eclipse',
      energyCost: 58,
      cooldown: 14.0,
      telegraphDuration: 0.44,
      damageMultiplier: 2.95,
      accentColor: '#EC4899',
      secondaryColor: '#312E81',
      legacyLink: 'THUNDER_STRIKE',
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
        // J: Ảnh Trảo
        if (dist < 180) actor.angle = aimAngle;
        actor.attackWindup = 0.05;
        actor.attackActive = 0.14;
        actor.attackHasHit = false;
        actor.vx += Math.cos(actor.angle) * 145;
        actor.vy += Math.sin(actor.angle) * 145;
        spawnSlash(world, {
          x: actor.x + Math.cos(actor.angle) * 26,
          y: actor.y + Math.sin(actor.angle) * 26,
          angle: actor.angle,
          radius: 64,
          color: '#A855F7',
          coreColor: '#FBCFE8',
          life: 0.16,
          arcSpan: Math.PI * 0.88,
          thickness: 10,
        });
        ctx.playSkillSfx('attack_shadow');
        break;
      }
      case 1: {
        // K: Hắc Cầu (dark void orb)
        actor.angle = aimAngle;
        actor.castLockTimer = 0.1;
        const speed = 460;
        ctx.spawnProjectile({
          ownerId: actor.id,
          skillId: skill.id,
          style: 'dark_orb',
          x: actor.x + Math.cos(aimAngle) * 30,
          y: actor.y + Math.sin(aimAngle) * 30,
          vx: Math.cos(aimAngle) * speed,
          vy: Math.sin(aimAngle) * speed,
          radius: 17,
          damage: baseDmg,
          knockback: 200,
          life: 1.4,
          maxLife: 1.4,
          color: '#7C3AED',
          coreColor: '#F472B6',
          homingTurnRate: 1.2,
          pierce: false,
          stunDuration: 0,
          slowDuration: 1.1,
          explodeRadius: 74,
        });
        ctx.playSkillSfx('shadow_orb');
        break;
      }
      case 2: {
        // L: Ảnh Bộ (stealth shadow step behind/flanking enemy)
        const startX = actor.x;
        const startY = actor.y;
        actor.angle = aimAngle;
        const stepDist = dist < 245 ? Math.min(245, dist + 58) : 175;
        let destX = actor.x + Math.cos(aimAngle) * stepDist;
        let destY = actor.y + Math.sin(aimAngle) * stepDist;
        const cdx = destX - world.arenaCenterX;
        const cdy = destY - world.arenaCenterY;
        const maxR = world.arenaRadius - actor.radius - 10;
        const cdist = Math.hypot(cdx, cdy);
        if (cdist > maxR) {
          destX = world.arenaCenterX + (cdx / cdist) * maxR;
          destY = world.arenaCenterY + (cdy / cdist) * maxR;
        }
        spawnTrailNode(world, {x: startX, y: startY, angle: actor.angle, radius: actor.radius, color: '#6D28D9', secondaryColor: '#EC4899', life: 0.34, maxLife: 0.34, kind: 'shadow'});
        actor.x = destX;
        actor.y = destY;
        actor.prevX = destX;
        actor.prevY = destY;
        actor.angle = Math.atan2(target.y - destY, target.x - destX);
        actor.stealthTimer = 1.3;
        actor.speedBoostTimer = 1.1;
        spawnParticles(world, startX, startY, 10, ['#4C1D95', '#EC4899'], 'smoke', 50, 140, 6, 11, 0.36);
        spawnParticles(world, destX, destY, 12, ['#A855F7', '#F472B6', '#DDD6FE'], 'shard', 90, 220, 4, 8, 0.34);
        if (Math.hypot(target.x - destX, target.y - destY) <= 106) {
          ctx.applyDamage(actor, target, baseDmg, 220, skill.id, true, true, 0, 0.5);
        }
        ctx.playSkillSfx('shadow_step');
        break;
      }
      case 3: {
        // U: Hắc Lao (telegraphed line -> shadow spear pierce)
        actor.angle = aimAngle;
        actor.castLockTimer = 0.2;
        ctx.spawnTelegraph({
          ownerId: actor.id,
          skillId: skill.id,
          shape: 'line',
          x: actor.x,
          y: actor.y,
          angle: aimAngle,
          radius: 26,
          length: 390,
          width: 32,
          life: skill.telegraphDuration,
          maxLife: skill.telegraphDuration,
          color: '#EC4899',
          payloadKind: 'SHADOW_SPEAR_FIRE',
          damage: baseDmg,
          knockback: 280,
          stunDuration: 0.55,
          followOwner: true,
          trackTarget: false,
          extraCount: 0,
        });
        ctx.playSkillSfx('charge_shadow');
        break;
      }
      case 4: {
        // I: Phân Thân (summons active fighting Shadow Clone!)
        actor.castLockTimer = 0.14;
        const sideAngle = aimAngle + (Math.random() < 0.5 ? 0.9 : -0.9);
        const cx = actor.x + Math.cos(sideAngle) * 52;
        const cy = actor.y + Math.sin(sideAngle) * 52;
        ctx.spawnClone({
          ownerId: actor.id,
          x: cx,
          y: cy,
          vx: 0,
          vy: 0,
          angle: Math.atan2(target.y - cy, target.x - cx),
          radius: actor.radius * 0.88,
          life: 4.6,
          maxLife: 4.6,
          attackCooldown: 0.35,
          walkCycle: 0,
          damagePerHit: baseDmg,
          color: '#6D28D9',
          accentColor: '#F472B6',
        });
        spawnShockwave(world, {x: cx, y: cy, startRadius: 10, maxRadius: 72, color: '#A855F7', life: 0.28, lineWidth: 5});
        spawnFloatingText(world, cx, cy - 22, 'PHÂN THÂN!', '#DDD6FE', 1.0);
        ctx.playSkillSfx('shadow_clone');
        break;
      }
      case 5: {
        // O: Diệt Thế (Eclipse Cataclysm ultimate)
        actor.angle = aimAngle;
        actor.castLockTimer = 0.26;
        const ex = actor.x + Math.cos(aimAngle) * Math.min(200, dist);
        const ey = actor.y + Math.sin(aimAngle) * Math.min(200, dist);
        triggerCameraZoom(world, 1.08, ex, ey, 0.48);
        ctx.spawnTelegraph({
          ownerId: actor.id,
          skillId: skill.id,
          shape: 'circle',
          x: ex,
          y: ey,
          angle: aimAngle,
          radius: 145,
          length: 0,
          width: 0,
          life: skill.telegraphDuration,
          maxLife: skill.telegraphDuration,
          color: '#EC4899',
          payloadKind: 'SHADOW_ECLIPSE_NOVA',
          damage: baseDmg,
          knockback: 380,
          stunDuration: 0.7,
          followOwner: false,
          trackTarget: false,
          extraCount: 0,
        });
        spawnFloatingText(world, actor.x, actor.y - 26, 'DIỆT THẾ!', '#F472B6', 1.18);
        triggerScreenFlash(world, '#4C1D95', 0.2, 0.14);
        triggerShake(world, 6, 0.2);
        ctx.playSkillSfx('ultimate_shadow');
        break;
      }
    }
  },
};
