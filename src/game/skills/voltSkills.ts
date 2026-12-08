import {
  spawnFloatingText,
  spawnLightningBolt,
  spawnParticles,
  spawnShockwave,
  spawnSlash,
  spawnTrailNode,
  triggerCameraZoom,
  triggerScreenFlash,
  triggerShake,
} from '../vfxEngine';
import {CharacterSkillModule, SkillExecutionContext} from './types';

export const VOLT_SKILLS: CharacterSkillModule = {
  defs: [
    {
      id: 'VOLT_J_DIEN_TRAO',
      roosterId: 'volt',
      slotIndex: 0,
      key: 'J',
      name: 'Điện Trảo',
      shortDesc: 'Đánh điện tốc độ cao, tích nội năng',
      description: 'Tung cú mổ chớp giật tốc độ cao, tích +10 nội năng mỗi lần đánh trúng.',
      archetype: 'melee',
      iconId: 'claw_volt',
      energyCost: 0,
      energyGainOnHit: 10,
      cooldown: 0.39,
      telegraphDuration: 0.06,
      damageMultiplier: 0.96,
      accentColor: '#38BDF8',
      secondaryColor: '#FDE047',
    },
    {
      id: 'VOLT_K_LOI_CAU',
      roosterId: 'volt',
      slotIndex: 1,
      key: 'K',
      name: 'Lôi Cầu',
      shortDesc: 'Cầu sét bám nhẹ + gây tê nhẹ',
      description: 'Phóng quả cầu điện cao áp tự điều chỉnh hướng nhẹ, làm choáng 0.25s khi trúng.',
      archetype: 'projectile',
      iconId: 'lightning_orb',
      energyCost: 22,
      cooldown: 3.9,
      telegraphDuration: 0.08,
      damageMultiplier: 1.42,
      accentColor: '#0EA5E9',
      secondaryColor: '#FEF08A',
      legacyLink: 'THUNDER_STRIKE',
    },
    {
      id: 'VOLT_L_TOC_BIEN',
      roosterId: 'volt',
      slotIndex: 2,
      key: 'L',
      name: 'Tốc Biến',
      shortDesc: 'Dịch chuyển chớp nhoáng gây nổ điện',
      description: 'Biến thành tia sét dịch chuyển tức thời qua khoảng cách ngắn, phóng xung điện tại điểm đến.',
      archetype: 'blink',
      iconId: 'blink_volt',
      energyCost: 25,
      cooldown: 5.2,
      telegraphDuration: 0.05,
      damageMultiplier: 1.38,
      accentColor: '#7DD3FC',
      secondaryColor: '#FACC15',
      legacyLink: 'FIRE_DASH',
    },
    {
      id: 'VOLT_U_THIEN_LOI',
      roosterId: 'volt',
      slotIndex: 3,
      key: 'U',
      name: 'Thiên Lôi',
      shortDesc: 'Triệu hồi cột sét giáng từ trời',
      description: 'Đánh dấu vị trí đối thủ rồi giáng cột Thiên Lôi từ bầu trời, gây sát thương cao và choáng 0.65s.',
      archetype: 'zone',
      iconId: 'sky_thunder',
      energyCost: 34,
      cooldown: 7.4,
      telegraphDuration: 0.34,
      damageMultiplier: 1.95,
      accentColor: '#38BDF8',
      secondaryColor: '#FFFFFF',
      legacyLink: 'THUNDER_STRIKE',
    },
    {
      id: 'VOLT_I_LOI_VUC',
      roosterId: 'volt',
      slotIndex: 4,
      key: 'I',
      name: 'Lôi Vực',
      shortDesc: 'Từ trường sét giật liên tục',
      description: 'Tạo vùng Lôi Vực tồn tại 3.2 giây trên sân, giật điện định kỳ và làm chậm đối thủ.',
      archetype: 'zone',
      iconId: 'thunder_field',
      energyCost: 38,
      cooldown: 9.0,
      telegraphDuration: 0.18,
      damageMultiplier: 0.56,
      accentColor: '#0284C7',
      secondaryColor: '#FDE047',
      legacyLink: 'WIND_SPIN',
    },
    {
      id: 'VOLT_O_LOI_THAN',
      roosterId: 'volt',
      slotIndex: 5,
      key: 'O',
      name: 'Lôi Thần',
      shortDesc: 'Tuyệt kỹ bão sét khóa mục tiêu',
      description: 'Triệu hồi Lôi Thần giáng liên hoàn 3 tia sét hủy diệt kèm vụ nổ từ trường cực đại.',
      archetype: 'ultimate',
      iconId: 'thunder_god',
      energyCost: 58,
      cooldown: 14.0,
      telegraphDuration: 0.4,
      damageMultiplier: 2.85,
      accentColor: '#FDE047',
      secondaryColor: '#38BDF8',
      legacyLink: 'THUNDER_STRIKE',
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
        // J: Điện Trảo
        if (dist < 175) actor.angle = aimAngle;
        actor.attackWindup = 0.05;
        actor.attackActive = 0.13;
        actor.attackHasHit = false;
        actor.vx += Math.cos(actor.angle) * 145;
        actor.vy += Math.sin(actor.angle) * 145;
        spawnSlash(world, {
          x: actor.x + Math.cos(actor.angle) * 26,
          y: actor.y + Math.sin(actor.angle) * 26,
          angle: actor.angle,
          radius: 60,
          color: '#38BDF8',
          coreColor: '#FFFFFF',
          life: 0.15,
          arcSpan: Math.PI * 0.82,
          thickness: 10,
        });
        spawnParticles(world, actor.x + Math.cos(actor.angle) * 26, actor.y + Math.sin(actor.angle) * 26, 4, ['#38BDF8', '#FDE047'], 'spark', 70, 175, 3, 6, 0.2, {additive: true});
        ctx.playSkillSfx('attack_volt');
        break;
      }
      case 1: {
        // K: Lôi Cầu (homing lightning orb)
        actor.angle = aimAngle;
        actor.castLockTimer = 0.1;
        const speed = 470;
        ctx.spawnProjectile({
          ownerId: actor.id,
          skillId: skill.id,
          style: 'lightning_orb',
          x: actor.x + Math.cos(aimAngle) * 30,
          y: actor.y + Math.sin(aimAngle) * 30,
          vx: Math.cos(aimAngle) * speed,
          vy: Math.sin(aimAngle) * speed,
          radius: 15,
          damage: baseDmg,
          knockback: 210,
          life: 1.5,
          maxLife: 1.5,
          color: '#38BDF8',
          coreColor: '#FEF08A',
          homingTurnRate: 2.3,
          pierce: false,
          stunDuration: 0.25,
          slowDuration: 0,
          explodeRadius: 56,
        });
        ctx.playSkillSfx('volt_orb');
        break;
      }
      case 2: {
        // L: Tốc Biến (blink + departure/arrival shock burst)
        const startX = actor.x;
        const startY = actor.y;
        actor.angle = aimAngle;
        const blinkDist = dist < 240 ? Math.max(95, dist - 34) : 165;
        let destX = actor.x + Math.cos(aimAngle) * blinkDist;
        let destY = actor.y + Math.sin(aimAngle) * blinkDist;
        const cdx = destX - world.arenaCenterX;
        const cdy = destY - world.arenaCenterY;
        const maxR = world.arenaRadius - actor.radius - 10;
        const cdist = Math.hypot(cdx, cdy);
        if (cdist > maxR) {
          destX = world.arenaCenterX + (cdx / cdist) * maxR;
          destY = world.arenaCenterY + (cdy / cdist) * maxR;
        }

        spawnTrailNode(world, {x: startX, y: startY, angle: actor.angle, radius: actor.radius, color: '#38BDF8', secondaryColor: '#FDE047', life: 0.28, maxLife: 0.28, kind: 'volt'});
        actor.x = destX;
        actor.y = destY;
        actor.prevX = destX;
        actor.prevY = destY;
        actor.speedBoostTimer = 1.4;

        spawnLightningBolt(world, startX, startY, destX, destY, '#38BDF8', 0.28, 5, 18, 2);
        spawnShockwave(world, {x: destX, y: destY, startRadius: 14, maxRadius: 96, color: '#7DD3FC', life: 0.26, lineWidth: 7});
        spawnParticles(world, destX, destY, 12, ['#38BDF8', '#FDE047', '#FFFFFF'], 'spark', 120, 290, 3.5, 7.5, 0.3, {additive: true});

        if (Math.hypot(target.x - destX, target.y - destY) <= 102) {
          ctx.applyDamage(actor, target, baseDmg, 240, skill.id, true, false, 0.2, 0);
        }
        ctx.playSkillSfx('volt_blink');
        break;
      }
      case 3: {
        // U: Thiên Lôi (targeted sky lightning pillar)
        actor.angle = aimAngle;
        actor.castLockTimer = 0.14;
        const tx = actor.x + Math.cos(aimAngle) * Math.min(230, Math.max(60, dist));
        const ty = actor.y + Math.sin(aimAngle) * Math.min(230, Math.max(60, dist));
        ctx.spawnTelegraph({
          ownerId: actor.id,
          skillId: skill.id,
          shape: 'circle',
          x: tx,
          y: ty,
          angle: aimAngle,
          radius: 96,
          length: 0,
          width: 0,
          life: skill.telegraphDuration,
          maxLife: skill.telegraphDuration,
          color: '#38BDF8',
          payloadKind: 'VOLT_SKY_PILLAR',
          damage: baseDmg,
          knockback: 260,
          stunDuration: 0.65,
          followOwner: false,
          trackTarget: false,
          extraCount: 0,
        });
        ctx.playSkillSfx('charge_volt');
        break;
      }
      case 4: {
        // I: Lôi Vực (static electric field zone)
        actor.castLockTimer = 0.15;
        const fx = (actor.x + target.x) * 0.5;
        const fy = (actor.y + target.y) * 0.5;
        ctx.spawnHazardZone({
          ownerId: actor.id,
          skillId: skill.id,
          kind: 'thunder_field',
          x: fx,
          y: fy,
          vx: 0,
          vy: 0,
          angle: 0,
          radius: 122,
          length: 0,
          life: 3.2,
          maxLife: 3.2,
          tickInterval: 0.55,
          damagePerTick: baseDmg,
          knockback: 70,
          pullForce: 0,
          slowDuration: 0.8,
          stunDuration: 0.12,
          color: '#38BDF8',
          secondaryColor: '#FDE047',
        });
        spawnShockwave(world, {x: fx, y: fy, startRadius: 20, maxRadius: 126, color: '#38BDF8', life: 0.34, lineWidth: 6});
        ctx.playSkillSfx('volt_field');
        break;
      }
      case 5: {
        // O: Lôi Thần (multi-strike storm ultimate)
        actor.angle = aimAngle;
        actor.castLockTimer = 0.28;
        triggerCameraZoom(world, 1.07, target.x, target.y, 0.45);
        ctx.spawnTelegraph({
          ownerId: actor.id,
          skillId: skill.id,
          shape: 'circle',
          x: target.x,
          y: target.y,
          angle: aimAngle,
          radius: 124,
          length: 0,
          width: 0,
          life: skill.telegraphDuration,
          maxLife: skill.telegraphDuration,
          color: '#FDE047',
          payloadKind: 'VOLT_THUNDER_GOD',
          damage: baseDmg,
          knockback: 360,
          stunDuration: 0.75,
          followOwner: false,
          trackTarget: true,
          extraCount: 3,
        });
        spawnFloatingText(world, actor.x, actor.y - 26, 'LÔI THẦN GIÁNG THẾ!', '#FDE047', 1.15);
        triggerScreenFlash(world, '#BAE6FD', 0.22, 0.12);
        triggerShake(world, 6, 0.2);
        ctx.playSkillSfx('ultimate_volt');
        break;
      }
    }
  },
};
