export type ScreenId =
  | 'MENU'
  | 'MODE_SELECT'
  | 'LOCAL_2P_SETUP'
  | 'PLAY'
  | 'ROOSTER_SELECT'
  | 'SKILL_UPGRADE'
  | 'SHOP'
  | 'COLLECTION'
  | 'MISSIONS'
  | 'HOW_TO_PLAY'
  | 'SETTINGS';

export type GameMode = 'AI' | 'LOCAL_2P' | 'TRAINING';

export type AIDifficulty = 'EASY' | 'NORMAL' | 'HARD';

export interface AIDifficultyDef {
  id: AIDifficulty;
  name: string;
  englishName: string;
  subtitle: string;
  tierId: string;
  enemyStatMultiplier: number;
  reactionDelaySec: number;
  dodgeChance: number;
  skillPrecision: number;
  aggression: number;
  decisionIntervalMin: number;
  decisionIntervalMax: number;
  comboChance: number;
  rewardCoins: number;
  rewardXp: number;
  accentColor: string;
}

export type MatchPhase = 'COUNTDOWN' | 'FIGHTING' | 'PAUSED' | 'FINISHED';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type LayoutMode = 'auto' | 'desktop' | 'mobile';

export type ArenaMapId = 'farm' | 'volcanic' | 'thunder' | 'ice' | 'legendary';

export interface ArenaMapDef {
  id: ArenaMapId;
  name: string;
  englishName: string;
  subtitle: string;
  badgeColor: string;
  floorPrimary: string;
  floorSecondary: string;
  outerBg: string;
}

export type AIState =
  | 'PATROL'
  | 'APPROACH'
  | 'ATTACK'
  | 'DODGE'
  | 'RETREAT'
  | 'SKILL';

export type RoosterId = 'pyro' | 'volt' | 'iron' | 'gale' | 'shadow' | 'solar';

export type StatKey = 'power' | 'speed' | 'defense' | 'energy';

export type SkillStatKey =
  | 'attack'
  | 'defense'
  | 'speed'
  | 'stamina'
  | 'critical'
  | 'recovery';

// Legacy 5-skill IDs preserved for backward-compatible saved progress migration
export type CombatSkillId =
  | 'FIRE_DASH'
  | 'THUNDER_STRIKE'
  | 'IRON_SHIELD'
  | 'WIND_SPIN'
  | 'HEALING_AURA';

export interface CombatSkillDef {
  id: CombatSkillId;
  codeName: string;
  name: string;
  description: string;
  energyCost: number;
  cooldown: number;
  maxCharges?: number;
  accentColor: string;
}

// V7 Per-Rooster 5-Skill Architecture (K, L, U, I = 4 Skills, O = Ultimate; J = Normal Attack)
export type CharacterSkillSlotKey = 'K' | 'L' | 'U' | 'I' | 'O';

export type SkillVisualIconId =
  | 'claw_fire'
  | 'fireball'
  | 'flame_dash'
  | 'meteor_rain'
  | 'dragon_flame'
  | 'phoenix_dive'
  | 'claw_volt'
  | 'lightning_orb'
  | 'blink_volt'
  | 'sky_thunder'
  | 'thunder_field'
  | 'thunder_god'
  | 'claw_gale'
  | 'wind_blade'
  | 'gale_dash'
  | 'feather_barrage'
  | 'tornado'
  | 'tempest_god'
  | 'claw_shadow'
  | 'dark_orb'
  | 'shadow_step'
  | 'shadow_spear'
  | 'shadow_clone'
  | 'eclipse'
  | 'claw_iron'
  | 'steel_cannon'
  | 'shield_charge'
  | 'iron_fortress'
  | 'earth_slam'
  | 'iron_emperor'
  | 'claw_solar'
  | 'solar_orb'
  | 'solar_step'
  | 'solar_halo'
  | 'aurora_beam'
  | 'sunbird_nova';

export type SkillArchetype =
  | 'melee'
  | 'projectile'
  | 'dash'
  | 'blink'
  | 'zone'
  | 'cone'
  | 'shield'
  | 'heal'
  | 'summon'
  | 'ultimate';

export interface CharacterSkillDef {
  id: string;
  roosterId: RoosterId;
  slotIndex: number; // 0..4 -> K, L, U, I, O
  key: CharacterSkillSlotKey;
  name: string;
  shortDesc: string;
  description: string;
  archetype: SkillArchetype;
  iconId: SkillVisualIconId;
  energyCost: number;
  energyGainOnHit?: number;
  cooldown: number;
  telegraphDuration: number;
  damageMultiplier: number;
  maxCharges?: number;
  accentColor: string;
  secondaryColor: string;
  legacyLink?: CombatSkillId;
}

export type FighterAnimState =
  | 'idle'
  | 'run'
  | 'attack'
  | 'dodge'
  | 'skill'
  | 'hit'
  | 'knockback'
  | 'knockdown'
  | 'victory'
  | 'defeat';

export type HeroRole =
  | 'Fighter'
  | 'Assassin'
  | 'Tank'
  | 'Mage'
  | 'Marksman'
  | 'Support';

export interface HeroPassiveDef {
  id: string;
  name: string;
  description: string;
  accentColor: string;
}

export interface RoosterStats {
  power: number;
  speed: number;
  defense: number;
  energy: number;
}

export interface RoosterPalette {
  body: string;
  belly: string;
  wing: string;
  comb: string;
  tail: string;
  beak: string;
  accent: string;
  glow: string;
}

export type SkillType =
  | 'FLAME_WHIRL'
  | 'THUNDER_DASH'
  | 'TITAN_SLAM'
  | 'TORNADO_SPIN'
  | 'PHANTOM_STRIKE'
  | 'SOLAR_NOVA';

export interface RoosterSkill {
  type: SkillType;
  name: string;
  description: string;
  energyCost: number;
  cooldown: number;
}

export interface HeroCombatProfile {
  attackCycleSec: number;
  attackReach: number;
  knockbackBase: number;
}

export interface RoosterDefinition {
  id: RoosterId;
  name: string;
  title: string;
  role: HeroRole;
  roleLabel: string;
  element: string;
  lore: string;
  strengths: string[];
  weaknesses: string[];
  signatureCombo: string;
  passive: HeroPassiveDef;
  combatProfile?: HeroCombatProfile;
  unlockCost: number;
  palette: RoosterPalette;
  combStyle: 'flame' | 'lightning' | 'horned' | 'crest' | 'crescent' | 'crown';
  baseStats: RoosterStats;
  skill: RoosterSkill;
  combatSkills: [CombatSkillId, CombatSkillId, CombatSkillId];
}

export interface ArenaTier {
  id: string;
  name: string;
  subtitle: string;
  difficultyOrder: number;
  enemyStatMultiplier: number;
  aiReactionChance: number;
  aiSkillPrecision: number;
  aiAggression: number;
  rewardCoins: number;
  rewardXp: number;
  recommendedLevel: number;
}

export interface RoosterUpgrades {
  power: number;
  speed: number;
  defense: number;
  energy: number;
}

export type RoosterSkillTree = Record<SkillStatKey, number>;

export interface GameSettings {
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  vibration: boolean;
  quality: GraphicsQuality;
  layoutMode: LayoutMode;
  reduceShake: boolean;
  reduceFlash: boolean;
  screenShakeEnabled: boolean;
  reducedMotion: boolean;
  hitFlashIntensity: number;
  lowHpWarningEnabled: boolean;
  showPerformanceHud: boolean;
  p2KeyScheme?: 'numpad' | 'compact';
}

export interface DailyMissionProgress {
  dateKey: string;
  matchesPlayed: number;
  matchesWon: number;
  hitsLanded: number;
  skillsUsed: number;
  dodgesDone: number;
  bossSlain: number;
  runesCollected: number;
  claimedIds: string[];
}

export interface CareerStats {
  totalMatches: number;
  totalWins: number;
  totalHits: number;
  totalSkills: number;
  totalDodges: number;
  maxComboEver: number;
  flawlessWins: number;
  bossSlainTotal: number;
  runesCollectedTotal: number;
  onlineWins?: number;
  claimedAchievements: string[];
}

export interface MatchHistoryEntry {
  id: string;
  playedAt: string;
  tierName: string;
  playerRoosterId: RoosterId;
  enemyRoosterId: RoosterId;
  enemyRoosterName: string;
  victory: boolean;
  damageDealt: number;
  hitsLanded: number;
  coinsEarned: number;
  xpEarned: number;
  durationSec: number;
}

export interface PlayerProfileSummary {
  id: string;
  username: string;
  level: number;
  coins: number;
  totalWins: number;
  totalMatches: number;
  updatedAt: string;
}

export interface PlayerProgress {
  schemaVersion: number;
  id: string;
  username: string;
  hasSeenTutorial: boolean;
  coins: number;
  xp: number;
  level: number;
  selectedRoosterId: RoosterId;
  selectedTierId: string;
  selectedAIDifficulty?: AIDifficulty;
  selectedMapId: ArenaMapId;
  unlockedRoosters: RoosterId[];
  unlockedSkins?: Record<RoosterId, string[]>;
  equippedSkins?: Record<RoosterId, string>;
  upgrades: Record<RoosterId, RoosterUpgrades>;
  skillTrees: Record<RoosterId, RoosterSkillTree>;
  unlockedSkills: Record<RoosterId, CombatSkillId[]>;
  skillLevels: Record<RoosterId, Partial<Record<CombatSkillId, number>>>;
  characterSkillLevels?: Record<RoosterId, Partial<Record<string, number>>>;
  settings: GameSettings;
  daily: DailyMissionProgress;
  career: CareerStats;
  matchHistory: MatchHistoryEntry[];
}

export interface MissionDef {
  id: string;
  title: string;
  description: string;
  target: number;
  rewardCoins: number;
  rewardXp: number;
  metric:
    | 'matchesPlayed'
    | 'matchesWon'
    | 'hitsLanded'
    | 'skillsUsed'
    | 'dodgesDone'
    | 'bossSlain'
    | 'runesCollected';
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  target: number;
  rewardCoins: number;
  checkValue: (progress: PlayerProgress) => number;
}

export interface SkillSlotRuntime {
  id: string;
  key: CharacterSkillSlotKey;
  name: string;
  iconId: SkillVisualIconId;
  accentColor: string;
  cooldown: number;
  cooldownMax: number;
  energyCost: number;
  chargesRemaining: number | null;
  maxCharges: number | null;
  level: number;
}

export type EquipmentCategory =
  | 'all'
  | 'attack'
  | 'defense'
  | 'speed'
  | 'lifesteal'
  | 'special';

export type BuildArchetypeId =
  | 'assassin'
  | 'fighter'
  | 'tank'
  | 'swift'
  | 'sustain';

export type EquipmentIconId =
  | 'kiem_cuong_phong'
  | 'riu_hoa_long'
  | 'thuong_xuyen_giap'
  | 'song_dao_toc_chien'
  | 'cung_sam_set'
  | 'giap_thien_thach'
  | 'khien_ho_menh'
  | 'ao_choang_bat_diet'
  | 'giap_gai'
  | 'mu_khang_phep'
  | 'giay_cuong_phong'
  | 'giay_than_toc'
  | 'giay_anh_bo'
  | 'huyet_kiem'
  | 'luoi_hai_linh_hon'
  | 'dong_ho_ma_thuat'
  | 'qua_cau_nang_luong'
  | 'ngoc_chi_mang'
  | 'linh_thach_huy_diet'
  | 'phuong_hoang_tai_sinh';

export interface EquipmentStats {
  attack?: number;
  hp?: number;
  armor?: number;
  energy?: number;
  energyRegen?: number;
  moveSpeedPct?: number;
  attackSpeedPct?: number;
  critPct?: number;
  armorPenPct?: number;
  lifestealPct?: number;
  cdrPct?: number;
  damageReductionPct?: number;
  skillDamagePct?: number;
  flatSkillDamage?: number;
  magicResistPct?: number;
  reflectPct?: number;
}

export interface EquipmentDef {
  id: EquipmentIconId;
  name: string;
  category: Exclude<EquipmentCategory, 'all'>;
  price: number;
  tier: 1 | 2 | 3;
  accentColor: string;
  stats: EquipmentStats;
  passiveName?: string;
  passiveDesc?: string;
  description: string;
  statBadges: string[];
}

export interface EquippedItemEntry {
  itemId: EquipmentIconId;
  boughtAtSec: number;
  purchasePrice: number;
}

export interface SuggestedBuildDef {
  id: BuildArchetypeId;
  name: string;
  roleLabel: string;
  summary: string;
  accentColor: string;
  itemIds: [
    EquipmentIconId,
    EquipmentIconId,
    EquipmentIconId,
    EquipmentIconId,
    EquipmentIconId,
    EquipmentIconId,
  ];
}

export interface BaseCombatStats {
  attackDamage: number;
  maxHp: number;
  armor: number;
  moveSpeed: number;
  damageReduction: number;
  energyRegen: number;
  maxEnergy: number;
  critChance: number;
}

export interface ComputedCombatStats {
  attackDamage: number;
  maxHp: number;
  armor: number;
  moveSpeed: number;
  damageReduction: number;
  energyRegen: number;
  maxEnergy: number;
  critChance: number;
  attackSpeedBonus: number;
  armorPenetration: number;
  lifesteal: number;
  cooldownReduction: number;
  skillDamageBonus: number;
  flatSkillDamage: number;
  magicResist: number;
  reflectRatio: number;
}

export interface Fighter {
  id: 'player' | 'enemy';
  rooster: RoosterDefinition;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  angle: number;
  prevAngle: number;
  radius: number;
  hp: number;
  displayHp: number;
  displayHpDelayTimer: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  rage: number;
  maxRage: number;
  rageHitCooldown: number;
  rageHurtCooldown: number;
  perfectDodgeCooldown: number;
  baseCombatStats: BaseCombatStats;
  computedStats: ComputedCombatStats;

  // In-Match MOBA Level (Lv 1-15), EXP & Skill Points
  matchLevel: number;
  matchExp: number;
  matchExpToNext: number;
  skillPoints: number;

  // Gold & 6-slot MOBA Equipment Inventory
  gold: number;
  goldEarnedTotal: number;
  goldRemainder: number;
  passiveGoldTimer: number;
  dodgeGoldCooldown: number;
  achievedMilestones: string[];
  inventory: EquippedItemEntry[];
  autoBuyEnabled: boolean;

  // Equipment passive runtime cooldowns
  immortalShieldCooldown: number;
  phoenixReviveCooldown: number;
  lightningProcCooldown: number;
  soulHarvestCooldown: number;
  reflectCooldown: number;
  invulnerableTimer: number;
  lastPurchasedItemName: string;
  lastPurchasedBannerTimer: number;

  // Hero Passive runtime state
  passiveStacks: number;
  passiveCharge: number;
  passiveTimer: number;
  passiveActiveTimer: number;

  // Combat & anti-burst scaling
  recentDamageTaken: number;
  comboDecayTimer: number;
  attackCooldown: number;
  attackCooldownMax: number;
  attackWindup: number;
  attackActive: number;
  attackHasHit: boolean;
  normalAttackStep: number; // 0, 1, 2, 3 -> 4-hit combo chain (NO cooldown)
  normalComboResetTimer: number;
  normalAttackCycleDuration: number;
  comboCount: number;
  comboResetTimer: number;
  lastComboAction: string | null;
  comboChainLabel: string;
  dustTimer: number;

  dodgeCooldown: number;
  dodgeCooldownMax: number;
  dodgeTimer: number;
  dodgeInvulnTimer: number;
  dodgeIFrameCooldown: number;
  dodgeCounterTimer: number;
  dodgeDirX: number;
  dodgeDirY: number;

  // 5 Character-Specific Skills (K, L, U, I, O)
  skills: SkillSlotRuntime[];
  skillBaseCooldowns: number[];
  skillAnimTimer: number;
  activeSkillSlot: number | null;
  activeSkillName: string;
  activeSkillBannerTimer: number;
  activeSkillBannerColor: string;
  animState: FighterAnimState;
  animTimer: number;

  // Dash / Spin / Heal / Aura / Shield runtime states
  dashTimer: number;
  dashDuration: number;
  dashDirX: number;
  dashDirY: number;
  dashSpeedMult: number;
  dashHasHit: boolean;
  dashSkillId: string;
  dashDamageMult: number;
  dashKnockback: number;
  dashColor: string;
  dashSecondaryColor: string;
  dashLeaveFlameTrail: boolean;
  dashTrailTimer: number;
  dashStunDuration: number;

  fireDashChargeTimer: number;
  fireDashTimer: number;
  fireDashDirX: number;
  fireDashDirY: number;
  fireDashHasHit: boolean;
  windSpinTimer: number;
  windSpinDuration: number;
  spinAngle: number;
  healingAuraTimer: number;
  healPulsesRemaining: number;
  healPulseTimer: number;
  healAmountPerPulse: number;

  shieldTimer: number;
  shieldMaxTimer: number;
  shieldHitTimer: number;
  shieldHitAngle: number;
  speedBoostTimer: number;
  slowTimer: number;
  rootTimer: number;
  knockupTimer: number;
  knockupZ: number;
  knockupVz: number;
  knockbackTimer: number;
  ccDiminishTimer: number;
  ccChainCount: number;
  ccImmuneTimer: number;
  stealthTimer: number;
  inBush: boolean;
  bossBuffTimer: number;
  skinId?: string;
  hitFlashTimer: number;
  hitFlashColor: string;
  recoilX: number;
  recoilY: number;
  stunTimer: number;
  squashTimer: number;
  walkCycle: number;
  castLockTimer: number;

  // AI specific (strictly reads visible world state with realistic reaction delay)
  aiState: AIState;
  aiDecisionTimer: number;
  aiShopTimer: number;
  aiStrafeDir: number;
  aiPatrolAngle: number;
  aiThreatSeenTimer: number;
  aiComboQueue: number[];
  aiPreferredRange: number;
}

export type ProjectileStyle =
  | 'fireball'
  | 'lightning_orb'
  | 'wind_blade'
  | 'feather'
  | 'dark_orb'
  | 'shadow_spear'
  | 'steel_cannon'
  | 'solar_orb';

export interface Projectile {
  id: number;
  ownerId: 'player' | 'enemy';
  skillId: string;
  style: ProjectileStyle;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  knockback: number;
  life: number;
  maxLife: number;
  color: string;
  coreColor: string;
  homingTurnRate: number;
  pierce: boolean;
  hasHit: boolean;
  stunDuration: number;
  slowDuration: number;
  rootDuration?: number;
  knockupDuration?: number;
  explodeRadius: number;
  trailTimer: number;
}

export type HazardZoneKind =
  | 'flame_trail'
  | 'meteor_rain'
  | 'thunder_field'
  | 'tornado'
  | 'eclipse_vortex'
  | 'solar_sanctuary'
  | 'dragon_cone'
  | 'aurora_beam';

export interface HazardZone {
  id: number;
  ownerId: 'player' | 'enemy';
  skillId: string;
  kind: HazardZoneKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  radius: number;
  length: number;
  life: number;
  maxLife: number;
  tickInterval: number;
  tickTimer: number;
  damagePerTick: number;
  knockback: number;
  pullForce: number;
  slowDuration: number;
  stunDuration: number;
  rootDuration?: number;
  knockupDuration?: number;
  color: string;
  secondaryColor: string;
}

export type TelegraphShape = 'circle' | 'line' | 'cone';

export interface TelegraphEffect {
  id: number;
  ownerId: 'player' | 'enemy';
  skillId: string;
  shape: TelegraphShape;
  x: number;
  y: number;
  angle: number;
  radius: number;
  length: number;
  width: number;
  life: number;
  maxLife: number;
  color: string;
  payloadKind: string;
  damage: number;
  knockback: number;
  stunDuration: number;
  rootDuration?: number;
  knockupDuration?: number;
  followOwner: boolean;
  trackTarget: boolean;
  extraCount: number;
}

export interface ShadowClone {
  id: number;
  ownerId: 'player' | 'enemy';
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  angle: number;
  radius: number;
  life: number;
  maxLife: number;
  attackCooldown: number;
  walkCycle: number;
  damagePerHit: number;
  color: string;
  accentColor: string;
}

export type ParticleKind =
  | 'circle'
  | 'feather'
  | 'spark'
  | 'star'
  | 'ring'
  | 'leaf'
  | 'plus'
  | 'shard'
  | 'ember'
  | 'smoke';

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  drag: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  kind: ParticleKind;
  rotation: number;
  vRot: number;
  additive?: boolean;
}

export interface TrailNode {
  x: number;
  y: number;
  angle: number;
  radius: number;
  color: string;
  secondaryColor?: string;
  alpha: number;
  life: number;
  maxLife: number;
  kind: 'flame' | 'wind' | 'dodge' | 'shadow' | 'volt' | 'solar' | 'iron';
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  strokeColor?: string;
  scale: number;
  life: number;
  maxLife: number;
  isCombo?: boolean;
}

export interface SlashEffect {
  x: number;
  y: number;
  angle: number;
  radius: number;
  color: string;
  coreColor?: string;
  life: number;
  maxLife: number;
  arcSpan: number;
  thickness?: number;
}

export interface ShockwaveEffect {
  x: number;
  y: number;
  radius: number;
  startRadius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
  lineWidth: number;
  dashed?: boolean;
  contract?: boolean;
}

export interface LightningPoint {
  x: number;
  y: number;
}

export interface LightningBoltEffect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  points: LightningPoint[];
  branches: LightningPoint[][];
  color: string;
  life: number;
  maxLife: number;
  thickness?: number;
}

export interface ScreenFlashEffect {
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
}

export interface CameraState {
  zoom: number;
  targetZoom: number;
  focusX: number;
  focusY: number;
  targetFocusX: number;
  targetFocusY: number;
  zoomTimer: number;
}

export type RuneKind = 'heal' | 'fury' | 'haste' | 'gold';

export interface ArenaRune {
  id: number;
  kind: RuneKind;
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
}

export interface ArenaObstacle {
  id: string;
  x: number;
  y: number;
  radius: number;
  kind: 'pillar' | 'bush' | 'frost_pad' | 'storm_node';
}

export interface ArenaBoss {
  active: boolean;
  name: string;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  hp: number;
  maxHp: number;
  radius: number;
  angle: number;
  attackCooldown: number;
  telegraphTimer: number;
  telegraphMaxTimer: number;
  telegraphX: number;
  telegraphY: number;
  hitFlashTimer: number;
  walkCycle: number;
  lastAttackerId: 'player' | 'enemy' | null;
}

export interface MatchStats {
  damageDealt: number;
  damageTaken: number;
  hitsLanded: number;
  attacksAttempted: number;
  ultimatesUsed: number;
  dodgesDone: number;
  skillsUsed: number;
  maxCombo: number;
  perfectDodges: number;
  bossSlain: number;
  runesCollected: number;
  p2DamageDealt: number;
  p2HitsLanded: number;
  p2AttacksAttempted: number;
  p2UltimatesUsed: number;
  p2DodgesDone: number;
  p2SkillsUsed: number;
  p2MaxCombo: number;
  p2PerfectDodges: number;
  p2BossSlain: number;
  p2RunesCollected: number;
  durationSec: number;
}

export interface MatchResult {
  victory: boolean;
  winnerId?: 'player' | 'enemy';
  mode?: GameMode;
  aiDifficulty?: AIDifficulty;
  playerHpPercent: number;
  p2HpPercent?: number;
  playerLevel?: number;
  p2Level?: number;
  playerGoldEarned?: number;
  p2GoldEarned?: number;
  playerInventory?: EquippedItemEntry[];
  p2Inventory?: EquippedItemEntry[];
  coinsEarned: number;
  xpEarned: number;
  leveledUp: boolean;
  newLevel: number;
  stats: MatchStats;
  tierName: string;
  enemyRoosterName: string;
  playerRoosterId?: RoosterId;
  enemyRoosterId?: RoosterId;
}
