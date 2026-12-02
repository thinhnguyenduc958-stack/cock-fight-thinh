export type ScreenId =
  | 'MENU'
  | 'PLAY'
  | 'ROOSTER_SELECT'
  | 'SHOP'
  | 'COLLECTION'
  | 'MISSIONS'
  | 'SETTINGS';

export type MatchPhase = 'COUNTDOWN' | 'FIGHTING' | 'PAUSED' | 'FINISHED';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type AIState =
  | 'PATROL'
  | 'APPROACH'
  | 'ATTACK'
  | 'DODGE'
  | 'RETREAT'
  | 'SKILL';

export type RoosterId = 'pyro' | 'volt' | 'iron' | 'gale' | 'shadow' | 'solar';

export type StatKey = 'power' | 'speed' | 'defense' | 'energy';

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
  power: number;   // 0..5
  speed: number;   // 0..5
  defense: number; // 0..5
  energy: number;  // 0..5
}

export interface GameSettings {
  musicVolume: number; // 0..1
  sfxVolume: number;   // 0..1
  vibration: boolean;
  quality: GraphicsQuality;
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

export interface PlayerProgress {
  coins: number;
  xp: number;
  level: number;
  selectedRoosterId: RoosterId;
  selectedTierId: string;
  unlockedRoosters: RoosterId[];
  upgrades: Record<RoosterId, RoosterUpgrades>;
  settings: GameSettings;
  daily: DailyMissionProgress;
  career: CareerStats;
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

export interface Fighter {
  id: 'player' | 'enemy';
  rooster: RoosterDefinition;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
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
  };
  // Combat timers (seconds)
  attackCooldown: number;
  attackCooldownMax: number;
  attackWindup: number;
  attackActive: number;
  attackHasHit: boolean;
  comboCount: number;
  comboResetTimer: number;

  dodgeCooldown: number;
  dodgeCooldownMax: number;
  dodgeTimer: number;
  dodgeDirX: number;
  dodgeDirY: number;

  skillCooldown: number;
  skillCooldownMax: number;
  skillAnimTimer: number;

  shieldTimer: number;
  speedBoostTimer: number;
  stealthTimer: number;
  hitFlashTimer: number;
  stunTimer: number;
  squashTimer: number;
  walkCycle: number;

  // AI specific
  aiState: AIState;
  aiDecisionTimer: number;
  aiStrafeDir: number;
  aiPatrolAngle: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  kind: 'circle' | 'feather' | 'spark' | 'star' | 'ring';
  rotation: number;
  vRot: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
}

export interface SlashEffect {
  x: number;
  y: number;
  angle: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
  arcSpan: number;
}

export interface ShockwaveEffect {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
  lineWidth: number;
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
}
