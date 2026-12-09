import {ROOSTER_MAP} from '../data/roosters';
import {Fighter} from '../types/game';
import {NetFighterSnapshot, NetWorldSnapshot} from './netTypes';
import {ArenaWorld} from './worldTypes';

function applyFighterSnapshot(target: Fighter, snap: NetFighterSnapshot): void {
  const prevX = target.x;
  const prevY = target.y;
  const prevAngle = target.angle;

  if (target.rooster.id !== snap.roosterId && ROOSTER_MAP[snap.roosterId]) {
    target.rooster = ROOSTER_MAP[snap.roosterId];
  }
  target.skinId = snap.skinId;
  target.prevX = prevX;
  target.prevY = prevY;
  target.x = snap.x;
  target.y = snap.y;
  target.prevAngle = prevAngle;
  target.angle = snap.angle;
  target.radius = snap.radius;
  target.hp = snap.hp;
  target.displayHp = snap.displayHp;
  target.maxHp = snap.maxHp;
  target.energy = snap.energy;
  target.maxEnergy = snap.maxEnergy;
  target.matchLevel = snap.matchLevel;
  target.matchExp = snap.matchExp;
  target.matchExpToNext = snap.matchExpToNext;
  target.skillPoints = snap.skillPoints;
  target.gold = snap.gold;
  target.goldEarnedTotal = snap.goldEarnedTotal;
  target.inventory = snap.inventory;
  target.computedStats = snap.computedStats;
  target.passiveStacks = snap.passiveStacks;
  target.passiveCharge = snap.passiveCharge;
  target.passiveActiveTimer = snap.passiveActiveTimer;
  target.normalAttackStep = snap.normalAttackStep;
  target.attackActive = snap.attackActive;
  target.attackCooldown = snap.attackCooldown;
  target.attackCooldownMax = snap.attackCooldownMax;
  target.dodgeCooldown = snap.dodgeCooldown;
  target.dodgeCooldownMax = snap.dodgeCooldownMax;
  target.dodgeTimer = snap.dodgeTimer;
  target.dodgeDirX = snap.dodgeDirX;
  target.dodgeDirY = snap.dodgeDirY;
  target.dodgeCounterTimer = snap.dodgeCounterTimer;
  target.skills = snap.skills;
  target.skillAnimTimer = snap.skillAnimTimer;
  target.activeSkillName = snap.activeSkillName;
  target.activeSkillBannerTimer = snap.activeSkillBannerTimer;
  target.activeSkillBannerColor = snap.activeSkillBannerColor;
  target.lastPurchasedItemName = snap.lastPurchasedItemName;
  target.lastPurchasedBannerTimer = snap.lastPurchasedBannerTimer;
  target.animState = snap.animState;
  target.walkCycle = snap.walkCycle;
  target.comboCount = snap.comboCount;
  target.comboChainLabel = snap.comboChainLabel;
  target.dashTimer = snap.dashTimer;
  target.dashLeaveFlameTrail = snap.dashLeaveFlameTrail;
  target.windSpinTimer = snap.windSpinTimer;
  target.windSpinDuration = snap.windSpinDuration;
  target.spinAngle = snap.spinAngle;
  target.healingAuraTimer = snap.healingAuraTimer;
  target.shieldTimer = snap.shieldTimer;
  target.shieldMaxTimer = snap.shieldMaxTimer;
  target.shieldHitTimer = snap.shieldHitTimer;
  target.shieldHitAngle = snap.shieldHitAngle;
  target.invulnerableTimer = snap.invulnerableTimer;
  target.ccImmuneTimer = snap.ccImmuneTimer;
  target.rootTimer = snap.rootTimer;
  target.stunTimer = snap.stunTimer;
  target.knockupZ = snap.knockupZ;
  target.stealthTimer = snap.stealthTimer;
  target.inBush = snap.inBush;
  target.bossBuffTimer = snap.bossBuffTimer;
  target.hitFlashTimer = snap.hitFlashTimer;
  target.hitFlashColor = snap.hitFlashColor;
  target.recoilX = snap.recoilX;
  target.recoilY = snap.recoilY;
  target.squashTimer = snap.squashTimer;
  target.castLockTimer = snap.castLockTimer;
}

export function applyNetSnapshotToWorld(world: ArenaWorld, snap: NetWorldSnapshot): void {
  world.mapId = snap.mapId;
  world.elapsedTime = snap.elapsedTime;
  world.winner = snap.winner;
  world.stats = snap.stats;

  applyFighterSnapshot(world.player, snap.player);
  applyFighterSnapshot(world.enemy, snap.enemy);

  const prevBossX = world.boss.x;
  const prevBossY = world.boss.y;
  world.boss = {
    ...snap.boss,
    prevX: snap.boss.active ? prevBossX : snap.boss.x,
    prevY: snap.boss.active ? prevBossY : snap.boss.y,
  };
  world.bossRespawnTimer = snap.bossRespawnTimer;
  world.runes = snap.runes;
  world.obstacles = snap.obstacles;
  world.projectiles = snap.projectiles;
  world.hazardZones = snap.hazardZones;
  world.telegraphs = snap.telegraphs;
  world.clones = snap.clones;
  world.floatingTexts = snap.floatingTexts;
  world.slashes = snap.slashes;
  world.shockwaves = snap.shockwaves;
  world.lightningBolts = snap.lightningBolts;
  world.screenFlash = snap.screenFlash;
  world.shakeTimer = snap.shakeTimer;
  world.shakeIntensity = snap.shakeIntensity;
  world.slowMoTimer = snap.slowMoTimer;
  world.crowdExcitementTimer = snap.crowdExcitementTimer;
}
