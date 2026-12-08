import {
  AIDifficulty,
  ArenaMapId,
  ArenaTier,
  CameraState,
  Fighter,
  FloatingText,
  GameMode,
  GraphicsQuality,
  HazardZone,
  LightningBoltEffect,
  MatchStats,
  Particle,
  Projectile,
  ScreenFlashEffect,
  ShadowClone,
  ShockwaveEffect,
  SlashEffect,
  TelegraphEffect,
  TrailNode,
} from '../types/game';
import {VfxWorld} from './vfxEngine';

export const WORLD_WIDTH = 720;
export const WORLD_HEIGHT = 820;
export const ARENA_CENTER_X = WORLD_WIDTH / 2;
export const ARENA_CENTER_Y = WORLD_HEIGHT / 2;
export const ARENA_RADIUS = 305;
export const FIGHTER_RADIUS = 30;

export interface FighterCommand {
  moveX: number;
  moveY: number;
  attackQueued: boolean;
  dodgeQueued: boolean;
  skillSlotsQueued: number[];
}

export interface InputState {
  moveX: number;
  moveY: number;
  attackQueued: boolean;
  dodgeQueued: boolean;
  skillSlotQueued: number | null; // 0..5 (J, K, L, U, I, O)
  skillSlotsQueued?: number[];
}

export interface ArenaWorld extends VfxWorld {
  mode: GameMode;
  aiDifficulty: AIDifficulty;
  player: Fighter;
  enemy: Fighter;
  tier: ArenaTier;
  mapId: ArenaMapId;
  arenaCenterX: number;
  arenaCenterY: number;
  arenaRadius: number;
  nextEntityId: number;
  projectiles: Projectile[];
  projectilePool: Projectile[];
  hazardZones: HazardZone[];
  hazardZonePool: HazardZone[];
  telegraphs: TelegraphEffect[];
  telegraphPool: TelegraphEffect[];
  clones: ShadowClone[];
  particles: Particle[];
  particlePool: Particle[];
  trails: TrailNode[];
  trailPool: TrailNode[];
  floatingTexts: FloatingText[];
  slashes: SlashEffect[];
  shockwaves: ShockwaveEffect[];
  shockwavePool: ShockwaveEffect[];
  lightningBolts: LightningBoltEffect[];
  screenFlash: ScreenFlashEffect | null;
  camera: CameraState;
  shakeTimer: number;
  shakeIntensity: number;
  slowMoTimer: number;
  crowdExcitementTimer: number;
  koPendingWinner: 'player' | 'enemy' | null;
  elapsedTime: number;
  stats: MatchStats;
  quality: GraphicsQuality;
  adaptiveScale: number;
  reduceShake: boolean;
  reduceFlash: boolean;
  vibrationEnabled: boolean;
  winner: 'player' | 'enemy' | null;
}
