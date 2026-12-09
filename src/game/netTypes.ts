import {
  ArenaBoss,
  ArenaMapId,
  ArenaObstacle,
  ArenaRune,
  ComputedCombatStats,
  EquipmentIconId,
  EquippedItemEntry,
  FighterAnimState,
  FloatingText,
  HazardZone,
  LightningBoltEffect,
  MatchStats,
  Projectile,
  RoosterId,
  ScreenFlashEffect,
  ShadowClone,
  ShockwaveEffect,
  SkillSlotRuntime,
  SlashEffect,
  TelegraphEffect,
} from '../types/game';

export type NetRole = 'player' | 'enemy';

export type NetRoomStatus = 'WAITING' | 'COUNTDOWN' | 'FIGHTING' | 'FINISHED';

export interface NetRoomPlayer {
  role: NetRole;
  playerId: string;
  name: string;
  roosterId: RoosterId;
  skinId: string;
  ready: boolean;
  connected: boolean;
}

export interface NetRoomState {
  roomId: string;
  mapId: ArenaMapId;
  status: NetRoomStatus;
  countdownSec: number;
  players: NetRoomPlayer[];
  yourRole: NetRole;
  reconnectToken: string;
}

export interface NetFighterSnapshot {
  id: NetRole;
  roosterId: RoosterId;
  skinId?: string;
  x: number;
  y: number;
  angle: number;
  radius: number;
  hp: number;
  displayHp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  matchLevel: number;
  matchExp: number;
  matchExpToNext: number;
  skillPoints: number;
  gold: number;
  goldEarnedTotal: number;
  inventory: EquippedItemEntry[];
  computedStats: ComputedCombatStats;
  passiveStacks: number;
  passiveCharge: number;
  passiveActiveTimer: number;
  normalAttackStep: number;
  attackActive: number;
  attackCooldown: number;
  attackCooldownMax: number;
  dodgeCooldown: number;
  dodgeCooldownMax: number;
  dodgeTimer: number;
  dodgeDirX: number;
  dodgeDirY: number;
  dodgeCounterTimer: number;
  skills: SkillSlotRuntime[];
  skillAnimTimer: number;
  activeSkillName: string;
  activeSkillBannerTimer: number;
  activeSkillBannerColor: string;
  lastPurchasedItemName: string;
  lastPurchasedBannerTimer: number;
  animState: FighterAnimState;
  walkCycle: number;
  comboCount: number;
  comboChainLabel: string;
  dashTimer: number;
  dashLeaveFlameTrail: boolean;
  windSpinTimer: number;
  windSpinDuration: number;
  spinAngle: number;
  healingAuraTimer: number;
  shieldTimer: number;
  shieldMaxTimer: number;
  shieldHitTimer: number;
  shieldHitAngle: number;
  invulnerableTimer: number;
  ccImmuneTimer: number;
  rootTimer: number;
  stunTimer: number;
  knockupZ: number;
  stealthTimer: number;
  inBush: boolean;
  bossBuffTimer: number;
  hitFlashTimer: number;
  hitFlashColor: string;
  recoilX: number;
  recoilY: number;
  squashTimer: number;
  castLockTimer: number;
}

export interface NetWorldSnapshot {
  seq: number;
  serverTime: number;
  elapsedTime: number;
  countdownSec: number;
  phase: 'COUNTDOWN' | 'FIGHTING' | 'FINISHED';
  mapId: ArenaMapId;
  player: NetFighterSnapshot;
  enemy: NetFighterSnapshot;
  boss: ArenaBoss;
  bossRespawnTimer: number;
  runes: ArenaRune[];
  obstacles: ArenaObstacle[];
  projectiles: Projectile[];
  hazardZones: HazardZone[];
  telegraphs: TelegraphEffect[];
  clones: ShadowClone[];
  floatingTexts: FloatingText[];
  slashes: SlashEffect[];
  shockwaves: ShockwaveEffect[];
  lightningBolts: LightningBoltEffect[];
  screenFlash: ScreenFlashEffect | null;
  shakeTimer: number;
  shakeIntensity: number;
  slowMoTimer: number;
  crowdExcitementTimer: number;
  stats: MatchStats;
  winner: NetRole | null;
  disconnectNotice?: string;
}

export interface NetPlayerInputPayload {
  seq: number;
  moveX: number;
  moveY: number;
  attackQueued: boolean;
  normalAttackHeld: boolean;
  dodgeQueued: boolean;
  skillSlotsQueued: number[];
}

export type ClientNetMessage =
  | {
      type: 'create_room';
      playerId: string;
      name: string;
      roosterId: RoosterId;
      skinId: string;
      mapId: ArenaMapId;
    }
  | {
      type: 'join_room';
      roomId: string;
      playerId: string;
      name: string;
      roosterId: RoosterId;
      skinId: string;
    }
  | {
      type: 'quick_match';
      playerId: string;
      name: string;
      roosterId: RoosterId;
      skinId: string;
      mapId: ArenaMapId;
    }
  | {
      type: 'cancel_quick_match';
    }
  | {
      type: 'reconnect_room';
      roomId: string;
      reconnectToken: string;
      playerId: string;
    }
  | {
      type: 'select_hero';
      roosterId: RoosterId;
      skinId: string;
    }
  | {
      type: 'select_map';
      mapId: ArenaMapId;
    }
  | {
      type: 'toggle_ready';
      ready: boolean;
    }
  | {
      type: 'start_match';
    }
  | {
      type: 'rematch_request';
    }
  | {
      type: 'leave_room';
    }
  | ({type: 'player_input'} & NetPlayerInputPayload)
  | {
      type: 'buy_item';
      itemId: EquipmentIconId;
    }
  | {
      type: 'sell_slot';
      slotIndex: number;
    }
  | {
      type: 'upgrade_skill';
      slotIndex: number;
    }
  | {
      type: 'ping';
      t: number;
    };

export type ServerNetMessage =
  | {
      type: 'room_state';
      room: NetRoomState;
    }
  | {
      type: 'room_closed';
      reason: string;
    }
  | {
      type: 'error';
      message: string;
    }
  | {
      type: 'quick_match_waiting';
      waiting: boolean;
    }
  | {
      type: 'match_start';
      roomId: string;
      mapId: ArenaMapId;
      yourRole: NetRole;
      playerName: string;
      enemyName: string;
      playerRoosterId: RoosterId;
      enemyRoosterId: RoosterId;
      playerSkinId: string;
      enemySkinId: string;
    }
  | {
      type: 'world_snapshot';
      snapshot: NetWorldSnapshot;
    }
  | {
      type: 'match_over';
      winner: NetRole;
      reason: 'ko' | 'disconnect';
      snapshot: NetWorldSnapshot;
    }
  | {
      type: 'pong';
      t: number;
      serverTime: number;
    };
