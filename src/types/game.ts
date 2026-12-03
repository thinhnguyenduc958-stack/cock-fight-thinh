export type ScreenId =
  | 'MENU'
  | 'PLAY'
  | 'ROOSTER_SELECT'
  | 'SKILL_UPGRADE'
  | 'SHOP'
  | 'COLLECTION'
  | 'MISSIONS'
  | 'HOW_TO_PLAY'
  | 'SETTINGS';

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

export interface RoosterStats {
  power: number;   // 10-30 base attack damage
  speed: number;   // movement pixels/sec factor
  defense: number; // damage reduction % & max HP bonus
  energy: number;  // energy regen & max energy bonus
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

export interface RoosterDefinition {
  id: RoosterId;
  name: string;
  title: string;
  element: string;
  lore: string;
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
  power: number;   // 0..5 legacy mirror
  speed: number;   // 0..5
  defense: number; // 0..5
  energy: number;  // 0..5
}

export type RoosterSkillTree = Record<SkillStatKey, number>; // each 0..10

export interface GameSettings {
  musicVolume: number; // 0..1
  sfxVolume: number;   // 0..1
  vibration: boolean;
  quality: GraphicsQuality;
  layoutMode: LayoutMode;
  reduceShake: boolean;
  reduceFlash: boolean;
  showPerformanceHud: boolean;
}

export interface DailyMissionProgress {
  dateKey: string;
  matchesPlayed: number;
  matchesWon: number;
  hitsLanded: number;
  skillsUsed: number;
  dodgesDone: number;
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
  selectedMapId: ArenaMapId;
  unlockedRoosters: RoosterId[];
  upgrades: Record<RoosterId, RoosterUpgrades>;
  skillTrees: Record<RoosterId, RoosterSkillTree>;
  unlockedSkills: Record<RoosterId, CombatSkillId[]>;
  skillLevels: Record<RoosterId, Partial<Record<CombatSkillId, number>>>;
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
  metric: 'matchesPlayed' | 'matchesWon' | 'hitsLanded' | 'skillsUsed' | 'dodgesDone';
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
  id: CombatSkillId;
  cooldown: number;
  cooldownMax: number;
  energyCost: number;
  chargesRemaining: number | null;
  maxCharges: number | null;
  level: number;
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
  maxHp: number;
  energy: number;
  maxEnergy: number;
  computedStats: {
    attackDamage: number;
    moveSpeed: number;
    damageReduction: number;
    energyRegen: number;
    critChance: number;
  };
  // Combat timers (seconds)
  attackCooldown: number;
  attackCooldownMax: number;
  attackWindup: number;
  attackActive: number;
  attackHasHit: boolean;
  comboCount: number;
  comboResetTimer: number;
  lastComboAction: string | null;
  comboChainLabel: string;
  dustTimer: number;

  dodgeCooldown: number;
  dodgeCooldownMax: number;
  dodgeTimer: number;
  dodgeDirX: number;
  dodgeDirY: number;

  // 5 Special Combat Skills (mapped to K, L, U, I, O)
  skills: SkillSlotRuntime[];
  skillAnimTimer: number;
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
  stealthTimer: number;
  hitFlashTimer: number;
  hitFlashColor: string;
  recoilX: number;
  recoilY: number;
  stunTimer: number;
  squashTimer: number;
  walkCycle: number;

  // AI specific
  aiState: AIState;
  aiDecisionTimer: number;
  aiStrafeDir: number;
  aiPatrolAngle: number;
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
  kind: 'flame' | 'wind' | 'dodge';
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

export interface MatchStats {
  damageDealt: number;
  damageTaken: number;
  hitsLanded: number;
  dodgesDone: number;
  skillsUsed: number;
  maxCombo: number;
  durationSec: number;
}

export interface MatchResult {
  victory: boolean;
  playerHpPercent: number;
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
