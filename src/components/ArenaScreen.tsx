import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  Activity,
  Clock,
  Coins,
  HelpCircle,
  Home,
  Monitor,
  Pause,
  Play,
  RotateCcw,
  Shield,
  ShoppingBag,
  Smartphone,
  Swords,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Wind,
  Zap,
} from 'lucide-react';
import {soundEngine} from '../audio/soundEngine';
import {EQUIPMENT_MAP, MAX_INVENTORY_SLOTS} from '../data/equipment';
import {AI_DIFFICULTY_MAP, ARENA_MAPS, ROOSTERS} from '../data/roosters';
import {
  ArenaWorld,
  createArenaWorld,
  InputState,
  stepArenaWorld,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from '../game/engine';
import {buyEquipmentItem, getSellValue, sellEquipmentItem, toggleAutoBuy} from '../game/equipmentSystem';
import {KeyboardInputManager} from '../game/inputManager';
import {PlayerController} from '../game/playerController';
import {renderArenaWorld} from '../game/renderer';
import {getRoosterSkills} from '../game/skills/registry';
import {getActiveVfxCount, spawnFloatingText} from '../game/vfxEngine';
import {FighterCommand, TrainingDummyBehavior} from '../game/worldTypes';
import {ResolvedLayout} from '../hooks/useDeviceLayout';
import {useKeyboardNavigation} from '../hooks/useKeyboardNavigation';
import {
  AIDifficulty,
  ArenaMapId,
  ArenaTier,
  CombatSkillId,
  ComputedCombatStats,
  EquipmentIconId,
  EquippedItemEntry,
  Fighter,
  GameMode,
  GameSettings,
  MatchPhase,
  MatchResult,
  RoosterDefinition,
  RoosterSkillTree,
  SkillSlotRuntime,
} from '../types/game';
import {EquipmentIcon} from './EquipmentIcon';
import {EquipmentShopModal} from './EquipmentShopModal';
import {RoosterPreview} from './RoosterPreview';
import {CharacterSkillIcon} from './SkillIcon';

interface ArenaScreenProps {
  mode?: GameMode;
  aiDifficulty?: AIDifficulty;
  playerRooster: RoosterDefinition;
  p2Rooster?: RoosterDefinition;
  playerSkinId?: string;
  enemySkinId?: string;
  playerSkillTree: RoosterSkillTree;
  playerSkillLevels?: Partial<Record<CombatSkillId, number>>;
  playerCharacterSkillLevels?: Partial<Record<string, number>>;
  tier: ArenaTier;
  mapId: ArenaMapId;
  layout: ResolvedLayout;
  settings: GameSettings;
  onUpdateSettings: (partial: Partial<GameSettings>) => void;
  onMatchFinish: (result: Omit<MatchResult, 'leveledUp' | 'newLevel'>) => MatchResult;
  onChangeSetup?: () => void;
  onChangeRooster?: () => void;
  onExitToMenu: () => void;
}

interface HudSnapshot {
  playerHp: number;
  playerDisplayHp: number;
  playerMaxHp: number;
  playerEnergy: number;
  playerMaxEnergy: number;
  playerRage: number;
  playerMaxRage: number;
  playerShielded: boolean;
  playerGold: number;
  playerLevel: number;
  playerExp: number;
  playerExpToNext: number;
  playerAutoBuy: boolean;
  playerNormalStep: number;
  playerCounterReady: boolean;
  playerPassiveStacks: number;
  playerPassiveCharge: number;
  playerInventory: EquippedItemEntry[];
  playerComputedStats: ComputedCombatStats;
  playerBannerItem: string;
  playerBannerTimer: number;
  enemyHp: number;
  enemyDisplayHp: number;
  enemyMaxHp: number;
  enemyEnergy: number;
  enemyMaxEnergy: number;
  enemyRage: number;
  enemyMaxRage: number;
  enemyShielded: boolean;
  enemyGold: number;
  enemyLevel: number;
  enemyExp: number;
  enemyExpToNext: number;
  enemyAutoBuy: boolean;
  enemyNormalStep: number;
  enemyInventory: EquippedItemEntry[];
  enemyComputedStats: ComputedCombatStats;
  enemyBannerItem: string;
  enemyBannerTimer: number;
  dodgeCooldown: number;
  dodgeCooldownMax: number;
  p2DodgeCooldown: number;
  p2DodgeCooldownMax: number;
  attackCooldown: number;
  attackCooldownMax: number;
  skills: SkillSlotRuntime[];
  p2Skills: SkillSlotRuntime[];
  activeSkillName: string;
  activeSkillBannerTimer: number;
  activeSkillBannerColor: string;
  activeSkillOwnerLabel: string;
  combo: number;
  comboChainLabel: string;
  p2Combo: number;
  damageDealt: number;
  p2DamageDealt: number;
  elapsedSec: number;
  bossActive: boolean;
  bossRespawnSec: number;
}

interface PerformanceMetrics {
  currentFps: number;
  avgFps: number;
  frameTimeMs: number;
  activeParticles: number;
  activeEntities: number;
  loopTimeMs: number;
  inputEvents: number;
}

const DEFAULT_COMPUTED_STATS: ComputedCombatStats = {
  attackDamage: 50,
  maxHp: 1650,
  armor: 10,
  moveSpeed: 215,
  damageReduction: 0.04,
  energyRegen: 6.5,
  maxEnergy: 100,
  critChance: 0.08,
  attackSpeedBonus: 0,
  armorPenetration: 0,
  lifesteal: 0,
  cooldownReduction: 0,
  skillDamageBonus: 0,
  flatSkillDamage: 0,
  magicResist: 0,
  reflectRatio: 0,
};

const P2_NUMPAD_KEY_LABELS = ['N2', 'N3', 'N4', 'N5', 'N6'];
const P2_COMPACT_KEY_LABELS = [',', '.', '/', ';', "'"];

function pickEnemyRooster(playerId: string, diff: AIDifficulty): RoosterDefinition {
  const pool = ROOSTERS.filter((r) => r.id !== playerId);
  const offset = diff === 'HARD' ? 2 : diff === 'NORMAL' ? 1 : 0;
  const index = (offset + Math.floor(Math.random() * pool.length)) % pool.length;
  return pool[index];
}

function formatClock(sec: number): string {
  const total = Math.max(0, Math.floor(sec));
  const m = String(Math.floor(total / 60)).padStart(2, '0');
  const s = String(total % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function buildHudFromWorld(world: ArenaWorld): HudSnapshot {
  const p = world.player;
  const e = world.enemy;
  const bannerOwner = p.activeSkillBannerTimer >= e.activeSkillBannerTimer ? p : e;
  const bannerOwnerLabel =
    world.mode === 'LOCAL_2P'
      ? bannerOwner.id === 'player'
        ? 'P1'
        : 'P2'
      : world.mode === 'TRAINING'
        ? bannerOwner.id === 'player'
          ? ''
          : 'BIA'
        : bannerOwner.id === 'player'
          ? ''
          : 'AI';

  return {
    playerHp: p.hp,
    playerDisplayHp: p.displayHp,
    playerMaxHp: p.maxHp,
    playerEnergy: p.energy,
    playerMaxEnergy: p.maxEnergy,
    playerRage: p.rage,
    playerMaxRage: p.maxRage,
    playerShielded: p.shieldTimer > 0,
    playerGold: p.gold,
    playerLevel: p.matchLevel,
    playerExp: p.matchExp,
    playerExpToNext: p.matchExpToNext,
    playerAutoBuy: p.autoBuyEnabled,
    playerNormalStep: p.normalAttackStep,
    playerCounterReady: p.dodgeCounterTimer > 0,
    playerPassiveStacks: p.passiveStacks,
    playerPassiveCharge: p.passiveCharge,
    playerInventory: p.inventory.map((item) => ({...item})),
    playerComputedStats: {...p.computedStats},
    playerBannerItem: p.lastPurchasedItemName,
    playerBannerTimer: p.lastPurchasedBannerTimer,
    enemyHp: e.hp,
    enemyDisplayHp: e.displayHp,
    enemyMaxHp: e.maxHp,
    enemyEnergy: e.energy,
    enemyMaxEnergy: e.maxEnergy,
    enemyRage: e.rage,
    enemyMaxRage: e.maxRage,
    enemyShielded: e.shieldTimer > 0,
    enemyGold: e.gold,
    enemyLevel: e.matchLevel,
    enemyExp: e.matchExp,
    enemyExpToNext: e.matchExpToNext,
    enemyAutoBuy: e.autoBuyEnabled,
    enemyNormalStep: e.normalAttackStep,
    enemyInventory: e.inventory.map((item) => ({...item})),
    enemyComputedStats: {...e.computedStats},
    enemyBannerItem: e.lastPurchasedItemName,
    enemyBannerTimer: e.lastPurchasedBannerTimer,
    dodgeCooldown: p.dodgeCooldown,
    dodgeCooldownMax: p.dodgeCooldownMax,
    p2DodgeCooldown: e.dodgeCooldown,
    p2DodgeCooldownMax: e.dodgeCooldownMax,
    attackCooldown: p.attackCooldown,
    attackCooldownMax: p.attackCooldownMax,
    skills: p.skills.map((s) => ({...s})),
    p2Skills: e.skills.map((s) => ({...s})),
    activeSkillName: bannerOwner.activeSkillName,
    activeSkillBannerTimer: bannerOwner.activeSkillBannerTimer,
    activeSkillBannerColor: bannerOwner.activeSkillBannerColor,
    activeSkillOwnerLabel: bannerOwnerLabel,
    combo: p.comboCount,
    comboChainLabel: p.comboChainLabel,
    p2Combo: e.comboCount,
    damageDealt: world.stats.damageDealt,
    p2DamageDealt: world.stats.p2DamageDealt,
    elapsedSec: world.elapsedTime,
    bossActive: world.boss.active,
    bossRespawnSec: Math.ceil(Math.max(0, world.bossRespawnTimer)),
  };
}

function CooldownCircle({
  remaining,
  total,
  size,
}: {
  remaining: number;
  total: number;
  size: number;
}) {
  if (remaining <= 0 || total <= 0) return null;
  const r = size / 2 - 3;
  const c = 2 * Math.PI * r;
  const ratio = Math.min(1, Math.max(0, remaining / total));
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className="absolute inset-0 -rotate-90 pointer-events-none"
    >
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="rgba(255,255,255,0.9)"
        strokeWidth="3.5"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - ratio)}
        strokeLinecap="round"
      />
    </svg>
  );
}

export function ArenaScreen({
  mode = 'AI',
  aiDifficulty = 'NORMAL',
  playerRooster,
  p2Rooster,
  playerSkinId = 'default',
  enemySkinId = 'default',
  playerSkillTree,
  playerSkillLevels,
  playerCharacterSkillLevels,
  tier,
  mapId,
  layout,
  settings,
  onUpdateSettings,
  onMatchFinish,
  onChangeSetup,
  onChangeRooster,
  onExitToMenu,
}: ArenaScreenProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pauseModalRef = useRef<HTMLDivElement | null>(null);
  const finishedModalRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewportSizeRef = useRef<{width: number; height: number}>({
    width: WORLD_WIDTH,
    height: WORLD_HEIGHT,
  });

  const worldRef = useRef<ArenaWorld | null>(null);
  const phaseRef = useRef<MatchPhase>('COUNTDOWN');
  const countdownRef = useRef<number>(3);
  const lastCountdownIntRef = useRef<number>(4);
  const onMatchFinishRef = useRef(onMatchFinish);
  onMatchFinishRef.current = onMatchFinish;

  const isLocal2P = mode === 'LOCAL_2P';
  const isTrainingMode = mode === 'TRAINING';
  const p2Scheme = settings.p2KeyScheme || 'numpad';
  const diffDef = AI_DIFFICULTY_MAP[aiDifficulty] || AI_DIFFICULTY_MAP.NORMAL;

  const [phase, setPhase] = useState<MatchPhase>('COUNTDOWN');
  const [countdownText, setCountdownText] = useState<string>('3');
  const [matchResult, setMatchResult] = useState<MatchResult | null>(null);
  const [confirmRestartKey, setConfirmRestartKey] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const shopOpenRef = useRef(false);
  const [shopBuyer, setShopBuyer] = useState<'player' | 'enemy'>('player');
  const forceHudSyncRef = useRef(false);
  const [showDesktopHint, setShowDesktopHint] = useState(false);
  const hintShownOnceRef = useRef(false);
  const [trainingDummyMode, setTrainingDummyMode] = useState<TrainingDummyBehavior>('IDLE');
  const [showHitboxes, setShowHitboxes] = useState(false);
  const [trainingDps, setTrainingDps] = useState(0);
  const dpsSamplesRef = useRef<{t: number; total: number}[]>([]);

  const [enemyRooster, setEnemyRooster] = useState<RoosterDefinition>(() =>
    isLocal2P && p2Rooster
      ? p2Rooster
      : pickEnemyRooster(playerRooster.id, aiDifficulty)
  );

  const activeMap = ARENA_MAPS.find((m) => m.id === mapId) || ARENA_MAPS[0];

  const inputManagerRef = useRef<KeyboardInputManager | null>(null);
  const p1ControllerRef = useRef<PlayerController>(new PlayerController(1));
  const p2ControllerRef = useRef<PlayerController>(new PlayerController(2));
  const mapIdRef = useRef(mapId);
  mapIdRef.current = mapId;
  const showPerfRef = useRef(settings.showPerformanceHud);
  showPerfRef.current = settings.showPerformanceHud;

  useKeyboardNavigation({
    containerRef: pauseModalRef,
    active: phase === 'PAUSED',
    initialFocusSelector: '[data-kb-primary="true"]',
  });

  useKeyboardNavigation({
    containerRef: finishedModalRef,
    active: phase === 'FINISHED' && Boolean(matchResult),
    initialFocusSelector: '[data-kb-primary="true"]',
  });

  const joyPointerIdRef = useRef<number | null>(null);
  const joyOriginRef = useRef<{x: number; y: number}>({x: 0, y: 0});
  const [joyKnob, setJoyKnob] = useState<{x: number; y: number; active: boolean}>({
    x: 0,
    y: 0,
    active: false,
  });

  const [perfMetrics, setPerfMetrics] = useState<PerformanceMetrics>({
    currentFps: 60,
    avgFps: 60,
    frameTimeMs: 16.67,
    activeParticles: 0,
    activeEntities: 2,
    loopTimeMs: 0,
    inputEvents: 0,
  });

  const [hud, setHud] = useState<HudSnapshot>({
    playerHp: 1650,
    playerDisplayHp: 1650,
    playerMaxHp: 1650,
    playerEnergy: 60,
    playerMaxEnergy: 100,
    playerRage: 0,
    playerMaxRage: 100,
    playerShielded: false,
    playerGold: 400,
    playerLevel: 1,
    playerExp: 0,
    playerExpToNext: 180,
    playerAutoBuy: false,
    playerNormalStep: 0,
    playerCounterReady: false,
    playerPassiveStacks: 0,
    playerPassiveCharge: 0,
    playerInventory: [],
    playerComputedStats: {...DEFAULT_COMPUTED_STATS},
    playerBannerItem: '',
    playerBannerTimer: 0,
    enemyHp: 1650,
    enemyDisplayHp: 1650,
    enemyMaxHp: 1650,
    enemyEnergy: 60,
    enemyMaxEnergy: 100,
    enemyRage: 0,
    enemyMaxRage: 100,
    enemyShielded: false,
    enemyGold: 400,
    enemyLevel: 1,
    enemyExp: 0,
    enemyExpToNext: 180,
    enemyAutoBuy: false,
    enemyNormalStep: 0,
    enemyInventory: [],
    enemyComputedStats: {...DEFAULT_COMPUTED_STATS},
    enemyBannerItem: '',
    enemyBannerTimer: 0,
    dodgeCooldown: 0,
    dodgeCooldownMax: 0,
    p2DodgeCooldown: 0,
    p2DodgeCooldownMax: 0,
    attackCooldown: 0,
    attackCooldownMax: 0.34,
    skills: [],
    p2Skills: [],
    activeSkillName: '',
    activeSkillBannerTimer: 0,
    activeSkillBannerColor: playerRooster.palette.accent,
    activeSkillOwnerLabel: '',
    combo: 0,
    comboChainLabel: '',
    p2Combo: 0,
    damageDealt: 0,
    p2DamageDealt: 0,
    elapsedSec: 0,
    bossActive: false,
    bossRespawnSec: 26,
  });

  const blurActiveControl = () => {
    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  const setShopVisible = useCallback((next: boolean) => {
    shopOpenRef.current = next;
    setShopOpen(next);
    if (next) {
      inputManagerRef.current?.setMobileAttackHeld(false);
    }
  }, []);

  const toggleShop = useCallback(() => {
    if (phaseRef.current !== 'FIGHTING') return;
    soundEngine.unlock();
    soundEngine.playClick();
    setShopVisible(!shopOpenRef.current);
  }, [setShopVisible]);

  const openShopFor = useCallback(
    (buyer: 'player' | 'enemy') => {
      if (phaseRef.current !== 'FIGHTING') return;
      soundEngine.unlock();
      soundEngine.playClick();
      setShopBuyer(buyer);
      setShopVisible(true);
    },
    [setShopVisible]
  );

  const initMatch = useCallback(
    (nextEnemy?: RoosterDefinition) => {
      const opponent =
        nextEnemy ||
        (isLocal2P && p2Rooster
          ? p2Rooster
          : pickEnemyRooster(playerRooster.id, aiDifficulty));
      setEnemyRooster(opponent);
      const w = createArenaWorld(
        playerRooster,
        playerSkillTree,
        playerSkillLevels,
        opponent,
        tier,
        settings.quality,
        settings.vibration,
        mapId,
        settings.reduceShake,
        settings.reduceFlash,
        playerCharacterSkillLevels,
        mode,
        aiDifficulty
      );
      w.player.skinId = playerSkinId;
      w.enemy.skinId = enemySkinId;
      if (isTrainingMode) {
        w.trainingDummyMode = trainingDummyMode;
        w.showHitboxes = showHitboxes;
      }
      worldRef.current = w;
      if (isTrainingMode) {
        phaseRef.current = 'FIGHTING';
        countdownRef.current = 0;
        lastCountdownIntRef.current = 0;
        setPhase('FIGHTING');
        setCountdownText('TẬP LUYỆN');
        dpsSamplesRef.current = [];
        setTrainingDps(0);
      } else {
        phaseRef.current = 'COUNTDOWN';
        countdownRef.current = 2.4;
        lastCountdownIntRef.current = 4;
        setPhase('COUNTDOWN');
        setCountdownText('3');
      }
      setMatchResult(null);
      setConfirmRestartKey(false);
      setShopVisible(false);
      setShopBuyer('player');
      inputManagerRef.current?.setMode(mode);
      inputManagerRef.current?.setP2KeyScheme(settings.p2KeyScheme || 'numpad');
      inputManagerRef.current?.clearAll();
      blurActiveControl();
      setHud(buildHudFromWorld(w));
    },
    [
      mode,
      isLocal2P,
      isTrainingMode,
      aiDifficulty,
      playerRooster,
      p2Rooster,
      playerSkinId,
      enemySkinId,
      playerSkillTree,
      playerSkillLevels,
      playerCharacterSkillLevels,
      tier,
      settings.quality,
      settings.vibration,
      settings.reduceShake,
      settings.reduceFlash,
      settings.p2KeyScheme,
      mapId,
      setShopVisible,
    ]
  );

  useEffect(() => {
    initMatch();
    if (soundEngine.isUnlocked()) {
      soundEngine.startArenaMusic(mapId);
    }
    return () => {
      soundEngine.stopMusic();
    };
  }, [initMatch, mapId]);

  useEffect(() => {
    inputManagerRef.current?.setP2KeyScheme(settings.p2KeyScheme || 'numpad');
  }, [settings.p2KeyScheme]);

  useEffect(() => {
    if (worldRef.current) {
      worldRef.current.quality = settings.quality;
      worldRef.current.vibrationEnabled = settings.vibration;
      worldRef.current.reduceShake = settings.reduceShake;
      worldRef.current.reduceFlash = settings.reduceFlash;
      worldRef.current.screenShakeEnabled = settings.screenShakeEnabled;
      worldRef.current.reducedMotion = settings.reducedMotion;
      worldRef.current.hitFlashIntensity = settings.hitFlashIntensity;
      if (isTrainingMode) {
        worldRef.current.trainingDummyMode = trainingDummyMode;
        worldRef.current.showHitboxes = showHitboxes;
      }
    }
  }, [
    isTrainingMode,
    trainingDummyMode,
    showHitboxes,
    settings.quality,
    settings.vibration,
    settings.reduceShake,
    settings.reduceFlash,
    settings.screenShakeEnabled,
    settings.reducedMotion,
    settings.hitFlashIntensity,
  ]);

  useEffect(() => {
    if (layout !== 'desktop' || isLocal2P) return;
    if (phase === 'FIGHTING' && !hintShownOnceRef.current) {
      hintShownOnceRef.current = true;
      setShowDesktopHint(true);
      const timer = window.setTimeout(() => {
        setShowDesktopHint(false);
      }, 5000);
      return () => window.clearTimeout(timer);
    }
  }, [isLocal2P, layout, phase]);

  const handleRestart = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playClick();
    initMatch();
    soundEngine.startArenaMusic(mapId);
  }, [initMatch, mapId]);

  const handleTrainingRefill = useCallback(() => {
    const world = worldRef.current;
    if (!world || world.mode !== 'TRAINING') return;
    soundEngine.unlock();
    soundEngine.playClick();
    for (const f of [world.player, world.enemy]) {
      f.hp = f.maxHp;
      f.displayHp = f.maxHp;
      f.displayHpDelayTimer = 0;
      f.energy = f.maxEnergy;
      f.stunTimer = 0;
      f.rootTimer = 0;
      f.slowTimer = 0;
    }
    spawnFloatingText(world, world.player.x, world.player.y - 24, 'ĐẦY HP & NL!', '#4ADE80', 1.05);
    forceHudSyncRef.current = true;
    setHud(buildHudFromWorld(world));
  }, []);

  const handleTrainingResetCooldowns = useCallback(() => {
    const world = worldRef.current;
    if (!world || world.mode !== 'TRAINING') return;
    soundEngine.unlock();
    soundEngine.playClick();
    const defs = getRoosterSkills(world.player.rooster.id);
    world.player.skills.forEach((slot, idx) => {
      slot.cooldown = 0;
      if (slot.chargesRemaining !== null && defs[idx]?.maxCharges) {
        slot.chargesRemaining = defs[idx].maxCharges!;
      }
    });
    world.enemy.skills.forEach((slot) => {
      slot.cooldown = 0;
    });
    spawnFloatingText(world, world.player.x, world.player.y - 24, 'ĐÃ XÓA HỒI CHIÊU!', '#38BDF8', 1.05);
    forceHudSyncRef.current = true;
    setHud(buildHudFromWorld(world));
  }, []);

  const handleTrainingFillRage = useCallback(() => {
    const world = worldRef.current;
    if (!world || world.mode !== 'TRAINING') return;
    soundEngine.unlock();
    soundEngine.playClick();
    world.player.rage = world.player.maxRage;
    spawnFloatingText(world, world.player.x, world.player.y - 26, '100% NỘ SẴN SÀNG!', '#FACC15', 1.1);
    forceHudSyncRef.current = true;
    setHud(buildHudFromWorld(world));
  }, []);

  const handleTrainingResetStats = useCallback(() => {
    const world = worldRef.current;
    if (!world || world.mode !== 'TRAINING') return;
    soundEngine.playClick();
    world.stats.damageDealt = 0;
    world.stats.maxCombo = 0;
    world.player.comboCount = 0;
    dpsSamplesRef.current = [];
    setTrainingDps(0);
    forceHudSyncRef.current = true;
    setHud(buildHudFromWorld(world));
  }, []);

  const handleBuyItem = useCallback(
    (buyerId: 'player' | 'enemy', itemId: EquipmentIconId) => {
      const world = worldRef.current;
      if (!world || phaseRef.current !== 'FIGHTING') return;
      const fighter: Fighter =
        buyerId === 'enemy' && world.mode === 'LOCAL_2P' ? world.enemy : world.player;
      const res = buyEquipmentItem(fighter, itemId, world.elapsedTime);
      if (res.ok) {
        soundEngine.playPurchase();
        const def = EQUIPMENT_MAP[itemId];
        if (def) {
          spawnFloatingText(world, fighter.x, fighter.y - 28, `+${def.name}`, '#FACC15', 1.02);
        }
        forceHudSyncRef.current = true;
        setHud(buildHudFromWorld(world));
      }
    },
    []
  );

  const handleSellSlot = useCallback(
    (buyerId: 'player' | 'enemy', slotIndex: number) => {
      const world = worldRef.current;
      if (!world || phaseRef.current !== 'FIGHTING') return;
      const fighter: Fighter =
        buyerId === 'enemy' && world.mode === 'LOCAL_2P' ? world.enemy : world.player;
      const removed = fighter.inventory[slotIndex];
      const refundEstimate = removed ? getSellValue(removed.purchasePrice) : 0;
      const res = sellEquipmentItem(fighter, slotIndex);
      if (res.ok) {
        soundEngine.playPurchase();
        spawnFloatingText(world, fighter.x, fighter.y - 24, `+${refundEstimate}G`, '#FDE047', 0.96);
        forceHudSyncRef.current = true;
        setHud(buildHudFromWorld(world));
      }
    },
    []
  );

  const handleToggleAutoBuy = useCallback((buyerId: 'player' | 'enemy') => {
    const world = worldRef.current;
    if (!world || phaseRef.current !== 'FIGHTING') return;
    if (buyerId === 'enemy' && world.mode !== 'LOCAL_2P') return;
    const fighter: Fighter =
      buyerId === 'enemy' && world.mode === 'LOCAL_2P' ? world.enemy : world.player;
    const enabled = toggleAutoBuy(fighter);
    soundEngine.unlock();
    soundEngine.playClick();
    spawnFloatingText(
      world,
      fighter.x,
      fighter.y - 30,
      enabled ? 'TỰ MUA: BẬT' : 'TỰ MUA: TẮT',
      enabled ? '#4ADE80' : '#FCA5A5',
      0.95
    );
    forceHudSyncRef.current = true;
    setHud(buildHudFromWorld(world));
  }, []);

  // Dedicated Dual-Player KeyboardInputManager (event.code, anti-hold, clean blur/visibility reset)
  useEffect(() => {
    const manager = new KeyboardInputManager(
      {
        isFighting: () => phaseRef.current === 'FIGHTING',
        isShopOpen: () => shopOpenRef.current,
        onUnlockAudio: () => soundEngine.unlock(),
        onToggleShop: () => {
          toggleShop();
        },
        onToggleAutoBuy: () => {
          handleToggleAutoBuy('player');
        },
        onToggleP2AutoBuy: () => {
          handleToggleAutoBuy('enemy');
        },
        onEscape: () => {
          if (shopOpenRef.current) {
            setShopVisible(false);
            blurActiveControl();
            return;
          }
          if (phaseRef.current === 'FIGHTING') {
            inputManagerRef.current?.clearAll();
            phaseRef.current = 'PAUSED';
            setPhase('PAUSED');
            soundEngine.stopMusic();
          } else if (phaseRef.current === 'PAUSED') {
            blurActiveControl();
            phaseRef.current = 'FIGHTING';
            setPhase('FIGHTING');
            soundEngine.startArenaMusic(mapIdRef.current);
          } else if (phaseRef.current === 'FINISHED') {
            setConfirmRestartKey(false);
          }
        },
        onRestartKey: () => {
          if (phaseRef.current === 'FINISHED') {
            setConfirmRestartKey((prev) => {
              if (prev) {
                handleRestart();
                return false;
              }
              return true;
            });
          }
        },
        onFocusLost: () => {
          joyPointerIdRef.current = null;
          setJoyKnob({x: 0, y: 0, active: false});
          if (phaseRef.current === 'FIGHTING') {
            setShopVisible(false);
            phaseRef.current = 'PAUSED';
            setPhase('PAUSED');
            soundEngine.stopMusic();
          }
        },
      },
      mode,
      settings.p2KeyScheme || 'numpad'
    );

    inputManagerRef.current = manager;
    manager.attach();
    const releasePointerAttack = () => {
      manager.setMobileAttackHeld(false);
    };
    window.addEventListener('pointerup', releasePointerAttack);
    window.addEventListener('pointercancel', releasePointerAttack);
    return () => {
      window.removeEventListener('pointerup', releasePointerAttack);
      window.removeEventListener('pointercancel', releasePointerAttack);
      manager.detach();
      if (inputManagerRef.current === manager) {
        inputManagerRef.current = null;
      }
    };
  }, [handleRestart, handleToggleAutoBuy, mode, setShopVisible, toggleShop]);

  // Fixed-Timestep 60Hz Physics + Full-Screen ResizeObserver + Sub-Frame Interpolated Rendering Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const getDpr = () => Math.min(window.devicePixelRatio || 1, settings.quality === 'low' ? 1.25 : 2);

    const updateCanvasSize = () => {
      const rect = container.getBoundingClientRect();
      const vw = Math.max(320, Math.round(rect.width));
      const vh = Math.max(320, Math.round(rect.height));
      const dpr = getDpr();
      viewportSizeRef.current = {width: vw, height: vh};
      const targetW = Math.round(vw * dpr);
      const targetH = Math.round(vh * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
    };

    updateCanvasSize();
    const ro = new ResizeObserver(updateCanvasSize);
    ro.observe(container);
    window.addEventListener('resize', updateCanvasSize);

    const FIXED_DT = 1 / 60;
    const MAX_FRAME_DT = 0.1;
    const MAX_SUBSTEPS = 4;

    let rafId = 0;
    let lastTime = performance.now();
    let accumulator = 0;
    let avgFrameMs = 16.67;
    let smoothedLoopMs = 0.4;
    let fpsFrames = 0;
    let fpsElapsedMs = 0;
    let lastHudSig = '';

    const p1Cmd: FighterCommand = {
      moveX: 0,
      moveY: 0,
      attackQueued: false,
      normalAttackHeld: false,
      dodgeQueued: false,
      dodgeHeld: false,
      skillSlotsQueued: [],
    };
    const p2Cmd: FighterCommand = {
      moveX: 0,
      moveY: 0,
      attackQueued: false,
      normalAttackHeld: false,
      dodgeQueued: false,
      dodgeHeld: false,
      skillSlotsQueued: [],
    };

    const p1Input: InputState = {
      moveX: 0,
      moveY: 0,
      attackQueued: false,
      normalAttackHeld: false,
      dodgeQueued: false,
      dodgeHeld: false,
      skillSlotQueued: null,
      skillSlotsQueued: p1Cmd.skillSlotsQueued,
    };
    const p2Input: InputState = {
      moveX: 0,
      moveY: 0,
      attackQueued: false,
      normalAttackHeld: false,
      dodgeQueued: false,
      dodgeHeld: false,
      skillSlotQueued: null,
      skillSlotsQueued: p2Cmd.skillSlotsQueued,
    };

    const loop = (now: number) => {
      const frameMs = Math.max(0.01, now - lastTime);
      lastTime = now;
      const frameDt = Math.min(MAX_FRAME_DT, frameMs / 1000);
      avgFrameMs = avgFrameMs * 0.92 + Math.min(50, frameMs) * 0.08;

      const world = worldRef.current;
      const manager = inputManagerRef.current;

      if (world) {
        let loopExecMs = 0;

        if (phaseRef.current === 'COUNTDOWN') {
          accumulator = 0;
          countdownRef.current -= frameDt;
          const displayNum = Math.ceil(countdownRef.current / 0.8);
          if (displayNum !== lastCountdownIntRef.current && displayNum >= 1 && displayNum <= 3) {
            lastCountdownIntRef.current = displayNum;
            setCountdownText(String(displayNum));
            soundEngine.playCountdown(false);
          }
          if (countdownRef.current <= 0) {
            blurActiveControl();
            phaseRef.current = 'FIGHTING';
            setPhase('FIGHTING');
            setCountdownText('CHIẾN!');
            soundEngine.playCountdown(true);
            if (soundEngine.isUnlocked()) {
              soundEngine.startArenaMusic(mapId);
            }
          }
        } else if (phaseRef.current === 'FIGHTING') {
          accumulator += frameDt;
          const loopStart = performance.now();
          let substeps = 0;

          while (accumulator >= FIXED_DT && substeps < MAX_SUBSTEPS) {
            if (world.hitStopTimer > 0 && !world.koPendingWinner) {
              p1Input.moveX = 0;
              p1Input.moveY = 0;
              p1Input.attackQueued = false;
              p1Input.normalAttackHeld = false;
              p1Input.dodgeQueued = false;
              p1Input.dodgeHeld = false;
              p1Cmd.skillSlotsQueued.length = 0;
              stepArenaWorld(world, p1Input, FIXED_DT);
            } else {
              p1ControllerRef.current.readCommandFromManager(manager, p1Cmd);
              p1Input.moveX = p1Cmd.moveX;
              p1Input.moveY = p1Cmd.moveY;
              p1Input.attackQueued = p1Cmd.attackQueued;
              p1Input.normalAttackHeld = p1Cmd.normalAttackHeld;
              p1Input.dodgeQueued = p1Cmd.dodgeQueued;
              p1Input.dodgeHeld = p1Cmd.dodgeHeld;

              if (world.mode === 'LOCAL_2P') {
                p2ControllerRef.current.readCommandFromManager(manager, p2Cmd);
                p2Input.moveX = p2Cmd.moveX;
                p2Input.moveY = p2Cmd.moveY;
                p2Input.attackQueued = p2Cmd.attackQueued;
                p2Input.normalAttackHeld = p2Cmd.normalAttackHeld;
                p2Input.dodgeQueued = p2Cmd.dodgeQueued;
                p2Input.dodgeHeld = p2Cmd.dodgeHeld;
                stepArenaWorld(world, p1Input, FIXED_DT, p2Input);
              } else {
                stepArenaWorld(world, p1Input, FIXED_DT);
              }
            }

            accumulator -= FIXED_DT;
            substeps += 1;

            if (world.winner) {
              break;
            }
          }

          if (substeps === MAX_SUBSTEPS && accumulator > FIXED_DT) {
            accumulator = FIXED_DT;
          }

          loopExecMs = performance.now() - loopStart;
          smoothedLoopMs = smoothedLoopMs * 0.85 + loopExecMs * 0.15;

          if (avgFrameMs > 22) {
            world.adaptiveScale = Math.max(0.55, world.adaptiveScale - 0.02);
          } else if (avgFrameMs < 18 && world.adaptiveScale < 1) {
            world.adaptiveScale = Math.min(1, world.adaptiveScale + 0.01);
          }

          if (world.winner) {
            setShopVisible(false);
            phaseRef.current = 'FINISHED';
            setPhase('FINISHED');
            soundEngine.stopMusic();

            const winnerId = world.winner;
            const victory = winnerId === 'player';
            const hpPct = Math.round((world.player.hp / world.player.maxHp) * 100);
            const p2HpPct = Math.round((world.enemy.hp / world.enemy.maxHp) * 100);

            if (world.mode === 'LOCAL_2P') {
              soundEngine.playVictory();
              setMatchResult({
                victory: true,
                winnerId,
                mode: 'LOCAL_2P',
                playerHpPercent: hpPct,
                p2HpPercent: p2HpPct,
                playerLevel: world.player.matchLevel,
                p2Level: world.enemy.matchLevel,
                playerGoldEarned: world.player.goldEarnedTotal,
                p2GoldEarned: world.enemy.goldEarnedTotal,
                playerInventory: world.player.inventory.map((i) => ({...i})),
                p2Inventory: world.enemy.inventory.map((i) => ({...i})),
                coinsEarned: 0,
                xpEarned: 0,
                leveledUp: false,
                newLevel: 1,
                stats: {...world.stats},
                tierName: 'Đấu 2 Người',
                enemyRoosterName: world.enemy.rooster.name,
                playerRoosterId: world.player.rooster.id,
                enemyRoosterId: world.enemy.rooster.id,
              });
            } else {
              const aiCfg = AI_DIFFICULTY_MAP[world.aiDifficulty] || AI_DIFFICULTY_MAP.NORMAL;
              const coinsEarned = victory
                ? Math.round(
                    aiCfg.rewardCoins +
                      (hpPct >= 60 ? 25 : 0) +
                      Math.min(35, world.stats.maxCombo * 4) +
                      world.stats.bossSlain * 20
                  )
                : Math.round(aiCfg.rewardCoins * 0.35);
              const xpEarned = victory
                ? aiCfg.rewardXp + world.stats.bossSlain * 15
                : Math.round(aiCfg.rewardXp * 0.4);

              if (victory) soundEngine.playVictory();
              else soundEngine.playDefeat();

              const finalized = onMatchFinishRef.current({
                victory,
                winnerId,
                mode: 'AI',
                aiDifficulty: world.aiDifficulty,
                playerHpPercent: hpPct,
                p2HpPercent: p2HpPct,
                playerLevel: world.player.matchLevel,
                p2Level: world.enemy.matchLevel,
                playerGoldEarned: world.player.goldEarnedTotal,
                p2GoldEarned: world.enemy.goldEarnedTotal,
                playerInventory: world.player.inventory.map((i) => ({...i})),
                p2Inventory: world.enemy.inventory.map((i) => ({...i})),
                coinsEarned,
                xpEarned,
                stats: {...world.stats},
                tierName: `AI · ${aiCfg.name}`,
                enemyRoosterName: world.enemy.rooster.name,
                playerRoosterId: world.player.rooster.id,
                enemyRoosterId: world.enemy.rooster.id,
              });
              setMatchResult(finalized);
            }
          }
        } else {
          accumulator = 0;
        }

        const interpAlpha = phaseRef.current === 'FIGHTING' ? accumulator / FIXED_DT : 1;
        const dpr = getDpr();
        const {width: vw, height: vh} = viewportSizeRef.current;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        renderArenaWorld(ctx, world, interpAlpha, vw, vh);

        const p = world.player;
        const e = world.enemy;
        const p1SkillSig = p.skills
          .map((s) => `${s.level}:${s.cooldown.toFixed(1)}:${s.chargesRemaining ?? -1}`)
          .join(',');
        const p2SkillSig =
          world.mode === 'LOCAL_2P'
            ? e.skills
                .map((s) => `${s.level}:${s.cooldown.toFixed(1)}:${s.chargesRemaining ?? -1}`)
                .join(',')
            : `${e.matchLevel}:${e.autoBuyEnabled ? 1 : 0}`;
        const p1InvSig = p.inventory.map((i) => i.itemId).join(',');
        const p2InvSig = e.inventory.map((i) => i.itemId).join(',');

        const bannerOwner = p.activeSkillBannerTimer >= e.activeSkillBannerTimer ? p : e;
        const bannerOwnerLabel =
          world.mode === 'LOCAL_2P'
            ? bannerOwner.id === 'player'
              ? 'P1'
              : 'P2'
            : bannerOwner.id === 'player'
              ? ''
              : 'AI';

        const hudSig = `${Math.round(p.hp)}:${Math.round(p.displayHp)}:${p.maxHp}|${Math.floor(p.energy)}:${p.maxEnergy}|${Math.floor(p.rage)}|${p.gold}|${p.matchLevel}:${Math.floor(p.matchExp / 10)}:${p.autoBuyEnabled ? 1 : 0}:${p.normalAttackStep}:${p.dodgeCounterTimer > 0 ? 1 : 0}:${p.passiveStacks}|${p1InvSig}|${p.lastPurchasedBannerTimer > 0 ? p.lastPurchasedItemName : ''}|${p.shieldTimer > 0 ? 1 : 0}|${Math.round(e.hp)}:${Math.round(e.displayHp)}:${e.maxHp}|${Math.floor(e.energy)}:${e.maxEnergy}|${Math.floor(e.rage)}|${e.gold}|${e.matchLevel}:${e.autoBuyEnabled ? 1 : 0}|${p2InvSig}|${e.lastPurchasedBannerTimer > 0 ? e.lastPurchasedItemName : ''}|${e.shieldTimer > 0 ? 1 : 0}|${p.dodgeCooldown.toFixed(1)}|${e.dodgeCooldown.toFixed(1)}|${p.attackCooldown.toFixed(1)}|${p.comboCount}|${e.comboCount}|${world.stats.damageDealt}|${world.stats.p2DamageDealt}|${Math.floor(world.elapsedTime)}|${world.boss.active ? 1 : 0}:${Math.ceil(world.bossRespawnTimer)}|${bannerOwner.activeSkillBannerTimer > 0 ? `${bannerOwnerLabel}:${bannerOwner.activeSkillName}` : ''}|${p1SkillSig}|${p2SkillSig}`;

        if (hudSig !== lastHudSig || world.winner || forceHudSyncRef.current) {
          lastHudSig = hudSig;
          forceHudSyncRef.current = false;
          setHud(buildHudFromWorld(world));
        }

        fpsFrames += 1;
        fpsElapsedMs += frameMs;
        if (fpsElapsedMs >= 250) {
          if (world.mode === 'TRAINING') {
            const samples = dpsSamplesRef.current;
            const nowSec = world.elapsedTime;
            samples.push({t: nowSec, total: world.stats.damageDealt});
            while (samples.length > 1 && nowSec - samples[0].t > 3.0) {
              samples.shift();
            }
            const span = samples.length >= 2 ? Math.max(0.25, samples[samples.length - 1].t - samples[0].t) : 1;
            const deltaDmg = samples.length >= 2 ? Math.max(0, samples[samples.length - 1].total - samples[0].total) : 0;
            setTrainingDps(Math.round(deltaDmg / span));
          }
          if (showPerfRef.current) {
            const avgFps = Math.round((fpsFrames * 1000) / fpsElapsedMs);
            const currentFps = Math.min(240, Math.round(1000 / Math.max(4, frameMs)));
            setPerfMetrics({
              currentFps,
              avgFps,
              frameTimeMs: Number(avgFrameMs.toFixed(2)),
              activeParticles: world.particles.length,
              activeEntities:
                2 +
                world.projectiles.length +
                world.hazardZones.length +
                world.telegraphs.length +
                world.clones.length +
                getActiveVfxCount(world),
              loopTimeMs: Number(smoothedLoopMs.toFixed(2)),
              inputEvents: manager ? manager.getInputEventCount() : 0,
            });
          }
          fpsFrames = 0;
          fpsElapsedMs = 0;
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('resize', updateCanvasSize);
    };
  }, [settings.quality, tier, mapId, setShopVisible]);

  const maxJoyRadius = 40;

  const updateJoystick = (clientX: number, clientY: number) => {
    const dx = clientX - joyOriginRef.current.x;
    const dy = clientY - joyOriginRef.current.y;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(dist, maxJoyRadius);
    const angle = Math.atan2(dy, dx);
    const kx = dist > 2 ? Math.cos(angle) * clampedDist : 0;
    const ky = dist > 2 ? Math.sin(angle) * clampedDist : 0;

    inputManagerRef.current?.setPointerMovement(kx / maxJoyRadius, ky / maxJoyRadius);
    setJoyKnob({x: kx, y: ky, active: true});
  };

  const handleJoyPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    soundEngine.unlock();
    if (joyPointerIdRef.current !== null) return;
    const rect = e.currentTarget.getBoundingClientRect();
    joyPointerIdRef.current = e.pointerId;
    joyOriginRef.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    joyPointerIdRef.current = null;
    inputManagerRef.current?.setPointerMovement(0, 0);
    setJoyKnob({x: 0, y: 0, active: false});
  };

  const handlePauseToggle = () => {
    soundEngine.playClick();
    if (phase === 'FIGHTING') {
      setShopVisible(false);
      inputManagerRef.current?.clearAll();
      phaseRef.current = 'PAUSED';
      setPhase('PAUSED');
      soundEngine.stopMusic();
    } else if (phase === 'PAUSED') {
      blurActiveControl();
      phaseRef.current = 'FIGHTING';
      setPhase('FIGHTING');
      soundEngine.startArenaMusic(mapId);
    }
  };

  const isDesktop = layout === 'desktop';
  const p1SkillDefs = getRoosterSkills(playerRooster.id);
  const p2SkillDefs = getRoosterSkills(enemyRooster.id);
  const playerHpPct = Math.max(0, Math.min(100, (hud.playerHp / Math.max(1, hud.playerMaxHp)) * 100));
  const playerTrailPct = Math.max(
    0,
    Math.min(100, (hud.playerDisplayHp / Math.max(1, hud.playerMaxHp)) * 100)
  );
  const enemyHpPct = Math.max(0, Math.min(100, (hud.enemyHp / Math.max(1, hud.enemyMaxHp)) * 100));
  const enemyTrailPct = Math.max(
    0,
    Math.min(100, (hud.enemyDisplayHp / Math.max(1, hud.enemyMaxHp)) * 100)
  );
  const playerLowHp = playerHpPct <= 25 && hud.playerHp > 0;
  const enemyLowHp = enemyHpPct <= 25 && hud.enemyHp > 0;
  const activeLowHp =
    phase === 'FIGHTING' &&
    settings.lowHpWarningEnabled &&
    (isLocal2P ? playerLowHp || enemyLowHp : playerLowHp);

  useEffect(() => {
    if (!activeLowHp) return;
    soundEngine.playLowHpWarning();
    const timer = window.setInterval(() => {
      soundEngine.playLowHpWarning();
    }, 1150);
    return () => window.clearInterval(timer);
  }, [activeLowHp]);

  const mySkills = hud.skills;
  const myEnergy = hud.playerEnergy;
  const myRage = hud.playerRage;
  const myMaxRage = hud.playerMaxRage;
  const myNormalStep = hud.playerNormalStep;
  const myDodgeCooldown = hud.dodgeCooldown;
  const mySkillDefs = p1SkillDefs;
  const dodgeReady = myDodgeCooldown <= 0;
  const p2KeyLabels = p2Scheme === 'compact' ? P2_COMPACT_KEY_LABELS : P2_NUMPAD_KEY_LABELS;
  const triggerTouchHaptic = () => {
    if (!settings.vibration) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(10);
      } catch {
        // Ignore
      }
    }
  };

  const p1Label = isLocal2P ? `${playerRooster.name} (P1)` : `${playerRooster.name} (BẠN)`;
  const p2Label = isLocal2P
    ? `${enemyRooster.name} (P2)`
    : isTrainingMode
      ? `${enemyRooster.name} (Bia Tập)`
      : `${enemyRooster.name} (AI · ${diffDef.englishName})`;

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full no-touch-scroll overflow-hidden select-none"
      style={{backgroundColor: activeMap.outerBg}}
    >
      {/* Low HP Crimson Edge Vignette */}
      {activeLowHp && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 z-15 ${
            settings.reducedMotion ? '' : 'animate-pulse'
          }`}
          style={{
            boxShadow: 'inset 0 0 90px 22px rgba(225, 29, 72, 0.48)',
          }}
        />
      )}
      {/* ===================== FULL-SCREEN ARENA CANVAS ===================== */}
      <canvas
        ref={canvasRef}
        onContextMenu={(e) => e.preventDefault()}
        className="absolute inset-0 w-full h-full block"
      />

      {/* ===================== FLOATING TOP HUD ===================== */}
      {isDesktop ? (
        <header className="pointer-events-none absolute top-0 inset-x-0 z-20 px-4 pt-2.5 pb-2 bg-gradient-to-b from-stone-950/85 via-stone-950/35 to-transparent">
          <div className="max-w-[1440px] mx-auto grid grid-cols-[1fr_auto_1fr] items-start gap-4">
            {/* Top-Left: P1 HP/NL, Gold & 6-Slot Inventory Strip */}
            <div className="pointer-events-auto flex flex-col gap-1.5 max-w-md">
              <div
                className={`flex items-center gap-3 bg-stone-950/85 backdrop-blur-xs border-2 rounded-2xl px-3.5 py-2 shadow-lg transition-colors ${
                  playerLowHp
                    ? 'border-rose-500 ring-2 ring-rose-500/40 animate-pulse'
                    : 'border-emerald-700/75'
                }`}
              >
                <div className="w-11 h-11 rounded-xl bg-amber-100 border-2 border-emerald-400 flex items-center justify-center shrink-0">
                  <RoosterPreview
                    rooster={playerRooster}
                    skinId={playerSkinId}
                    size={38}
                    animate={false}
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between text-xs font-extrabold text-amber-100 mb-1">
                    <span className="truncate flex items-center gap-1.5">
                      <span>{p1Label}</span>
                      {hud.playerShielded && (
                        <span className="text-[10px] text-sky-300 font-extrabold">KHIÊN</span>
                      )}
                      {playerLowHp && (
                        <span className="text-[10px] text-rose-400 font-extrabold">NGUY HIỂM</span>
                      )}
                    </span>
                    <span
                      className={`tabular-nums ${playerLowHp ? 'text-rose-400' : 'text-emerald-300'}`}
                    >
                      {hud.playerHp}/{hud.playerMaxHp} HP
                    </span>
                  </div>
                  <div className="relative h-3 bg-stone-900 rounded-full border border-stone-700 overflow-hidden">
                    <div
                      className="absolute inset-y-0 left-0 bg-amber-300/80 transition-[width] duration-150"
                      style={{width: `${playerTrailPct}%`}}
                    />
                    <div
                      className={`relative h-full transition-[width] duration-100 ${
                        playerLowHp
                          ? 'bg-gradient-to-r from-rose-600 to-red-400'
                          : 'bg-gradient-to-r from-emerald-500 to-lime-400'
                      }`}
                      style={{width: `${playerHpPct}%`}}
                    />
                  </div>
                  <div className="mt-1 flex items-center gap-2">
                    <div className="flex-1 h-1.5 bg-stone-900 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-sky-400 to-amber-300 transition-[width] duration-100"
                        style={{
                          width: `${Math.max(0, (hud.playerEnergy / hud.playerMaxEnergy) * 100)}%`,
                        }}
                      />
                    </div>
                    <span className="text-[10px] font-extrabold text-sky-200 tabular-nums">
                      {Math.floor(hud.playerEnergy)}/{hud.playerMaxEnergy} NL
                    </span>
                  </div>
                  <div className="mt-1 flex items-center gap-2">
                    <div className="flex-1 h-1.5 bg-stone-900 rounded-full overflow-hidden border border-amber-500/30">
                      <div
                        className={`h-full transition-[width] duration-100 ${
                          hud.playerRage >= hud.playerMaxRage
                            ? 'bg-gradient-to-r from-amber-300 via-yellow-200 to-orange-400 animate-pulse'
                            : 'bg-gradient-to-r from-orange-500 to-amber-400'
                        }`}
                        style={{
                          width: `${Math.min(100, Math.max(0, (hud.playerRage / Math.max(1, hud.playerMaxRage)) * 100))}%`,
                        }}
                      />
                    </div>
                    <span
                      className={`text-[10px] font-extrabold tabular-nums ${
                        hud.playerRage >= hud.playerMaxRage
                          ? 'text-amber-300 animate-pulse'
                          : 'text-amber-200/80'
                      }`}
                    >
                      {hud.playerRage >= hud.playerMaxRage
                        ? 'TUYỆT KỸ SẴN SÀNG!'
                        : `${Math.floor(hud.playerRage)}/${hud.playerMaxRage} Nộ`}
                    </span>
                  </div>
                </div>
              </div>

              {/* P1 Level, EXP, Gold & 6 Equipped Slots */}
              <div className="flex items-center gap-2 px-2 flex-wrap">
                <div className="flex items-center gap-1.5 px-2 py-1 rounded-xl bg-stone-950/90 border border-emerald-400/60 text-emerald-300 text-[11px] font-black tabular-nums">
                  <span>Lv.{hud.playerLevel}</span>
                  <div className="w-12 h-1.5 bg-stone-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-amber-300 transition-[width] duration-150"
                      style={{
                        width: `${
                          hud.playerExpToNext > 0
                            ? Math.min(100, (hud.playerExp / hud.playerExpToNext) * 100)
                            : 100
                        }%`,
                      }}
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleAutoBuy('player')}
                  title="Bật/Tắt Tự Mua Trang Bị (Phím R)"
                  className={`flex items-center gap-1 px-2 py-0.5 rounded-xl border text-[10px] font-black cursor-pointer transition whitespace-nowrap ${
                    hud.playerAutoBuy
                      ? 'bg-emerald-400 text-stone-950 border-stone-900 shadow'
                      : 'bg-stone-900/90 text-stone-300 border-stone-700 hover:bg-stone-800'
                  }`}
                >
                  <Zap className="w-3 h-3" />
                  <span>[R] Tự mua: {hud.playerAutoBuy ? 'BẬT' : 'TẮT'}</span>
                </button>
                {hud.playerCounterReady && (
                  <span className="px-2 py-0.5 rounded-xl bg-yellow-300 text-stone-950 text-[10px] font-black whitespace-nowrap">
                    PHẢN CÔNG!
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => openShopFor('player')}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-stone-950/85 border border-amber-400/60 text-amber-300 text-xs font-black tabular-nums hover:bg-stone-900 transition cursor-pointer"
                  title="Mở Cửa Hàng Trang Bị (B)"
                >
                  <Coins className="w-3.5 h-3.5 text-amber-300" />
                  <span>{hud.playerGold}G</span>
                </button>
                <div className="flex items-center gap-1 bg-stone-950/80 border border-white/10 rounded-xl px-1.5 py-1">
                  {Array.from({length: MAX_INVENTORY_SLOTS}).map((_, idx) => {
                    const entry = hud.playerInventory[idx];
                    const def = entry ? EQUIPMENT_MAP[entry.itemId] : null;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => openShopFor('player')}
                        title={def ? def.name : 'Ô trang bị trống'}
                        className={`w-6 h-6 rounded-lg border flex items-center justify-center cursor-pointer ${
                          def
                            ? 'bg-slate-800 border-amber-400/50'
                            : 'bg-slate-900/70 border-white/10'
                        }`}
                      >
                        {def ? (
                          <EquipmentIcon iconId={def.id} className="w-4.5 h-4.5" />
                        ) : (
                          <span className="text-[8px] text-slate-600">{idx + 1}</span>
                        )}
                      </button>
                    );
                  })}
                </div>
                {hud.combo >= 2 && (
                  <span className="px-2 py-0.5 rounded-lg bg-amber-400 text-stone-950 font-display text-xs font-black shadow">
                    COMBO x{hud.combo}
                  </span>
                )}
              </div>
            </div>

            {/* Top-Center: Clock, Shop (B), Pause (ESC) */}
            <div className="pointer-events-auto flex items-center gap-2.5 bg-stone-950/90 backdrop-blur-xs border-2 border-amber-400/70 rounded-2xl px-3.5 py-2 shadow-xl">
              <button
                type="button"
                onClick={toggleShop}
                aria-label="Mở Shop Trang Bị (B)"
                className="px-3 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 hover:from-amber-300 hover:to-orange-300 text-stone-950 border-2 border-stone-900 shadow-[0_2px_0_#1c1917] flex items-center gap-1.5 font-display text-xs font-black active:translate-y-0.5 cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>SHOP (B)</span>
              </button>

              <div className="text-center min-w-[116px] px-1">
                <div className="text-[10px] font-extrabold tracking-wider text-amber-300 uppercase leading-none">
                  {activeMap.englishName}
                </div>
                <div className="font-display text-xl font-extrabold text-white tabular-nums leading-none flex items-center justify-center gap-1 mt-1">
                  <Clock className="w-3.5 h-3.5 text-amber-400" />
                  <span>{formatClock(hud.elapsedSec)}</span>
                </div>
                <div className="text-[9px] font-bold text-stone-300 mt-0.5 leading-none flex items-center justify-center gap-1.5 whitespace-nowrap">
                  <span>
                    {isLocal2P
                      ? 'ĐẤU 2 NGƯỜI'
                      : isTrainingMode
                        ? 'PHÒNG TẬP LUYỆN'
                        : `AI · ${diffDef.name.toUpperCase()}`}
                  </span>
                  <span className="text-stone-500">·</span>
                  <span className={hud.bossActive ? 'text-rose-400 font-black' : 'text-amber-200/80'}>
                    {hud.bossActive ? 'BOSS SẴN SÀNG' : `Boss ${hud.bossRespawnSec}s`}
                  </span>
                </div>
              </div>

              {!isLocal2P && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setShowDesktopHint((prev) => !prev);
                  }}
                  title="Hiện / Ẩn phím điều khiển"
                  aria-label="Hướng dẫn phím điều khiển"
                  className={`w-9 h-9 rounded-xl border-2 border-stone-900 shadow-[0_2px_0_#1c1917] flex items-center justify-center active:translate-y-0.5 cursor-pointer ${
                    showDesktopHint ? 'bg-sky-400 text-stone-950' : 'bg-stone-800 text-amber-200 hover:bg-stone-700'
                  }`}
                >
                  <HelpCircle className="w-4 h-4" />
                </button>
              )}

              <button
                type="button"
                onClick={handlePauseToggle}
                aria-label="Tạm dừng (ESC)"
                className="px-3 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 text-amber-200 border-2 border-stone-900 shadow-[0_2px_0_#1c1917] flex items-center gap-1.5 font-display text-xs font-extrabold active:translate-y-0.5 cursor-pointer"
              >
                <Pause className="w-4 h-4 fill-current" />
                <span>ESC</span>
              </button>
            </div>

            {/* Top-Right: P2 / AI HP/NL, Gold & 6-Slot Inventory Strip */}
            <div className="pointer-events-auto flex flex-col items-end gap-1.5 max-w-md ml-auto w-full">
              <div
                className={`w-full flex items-center gap-3 bg-stone-950/85 backdrop-blur-xs border-2 rounded-2xl px-3.5 py-2 shadow-lg transition-colors ${
                  enemyLowHp && isLocal2P
                    ? 'border-rose-500 ring-2 ring-rose-500/40 animate-pulse'
                    : 'border-rose-800/75'
                }`}
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between text-xs font-extrabold text-amber-100 mb-1">
                    <span className="tabular-nums text-rose-300">
                      {hud.enemyHp}/{hud.enemyMaxHp} HP
                    </span>
                    <span className="truncate text-right flex items-center gap-1.5 justify-end">
                      {hud.enemyShielded && (
                        <span className="text-[10px] text-sky-300 font-extrabold">KHIÊN</span>
                      )}
                      <span>{p2Label}</span>
                    </span>
                  </div>
                  <div className="relative h-3 bg-stone-900 rounded-full border border-stone-700 overflow-hidden">
                    <div
                      className="absolute inset-y-0 right-0 bg-amber-200/80 transition-[width] duration-150"
                      style={{width: `${enemyTrailPct}%`}}
                    />
                    <div
                      className="relative h-full bg-gradient-to-r from-rose-500 to-orange-400 ml-auto transition-[width] duration-100"
                      style={{width: `${enemyHpPct}%`}}
                    />
                  </div>
                  <div className="mt-1 flex items-center gap-2">
                    <span className="text-[10px] font-extrabold text-purple-200 tabular-nums">
                      {Math.floor(hud.enemyEnergy)}/{hud.enemyMaxEnergy} NL
                    </span>
                    <div className="flex-1 h-1.5 bg-stone-900 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-purple-400 to-pink-400 ml-auto transition-[width] duration-100"
                        style={{
                          width: `${Math.max(0, (hud.enemyEnergy / hud.enemyMaxEnergy) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                  <div className="mt-1 flex items-center gap-2">
                    <span className="text-[10px] font-extrabold text-amber-200/80 tabular-nums">
                      {Math.floor(hud.enemyRage)}/{hud.enemyMaxRage} Nộ
                    </span>
                    <div className="flex-1 h-1.5 bg-stone-900 rounded-full overflow-hidden border border-amber-500/30">
                      <div
                        className="h-full bg-gradient-to-r from-amber-400 to-orange-500 ml-auto transition-[width] duration-100"
                        style={{
                          width: `${Math.min(100, Math.max(0, (hud.enemyRage / Math.max(1, hud.enemyMaxRage)) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
                <div className="w-11 h-11 rounded-xl bg-rose-100 border-2 border-rose-400 flex items-center justify-center shrink-0">
                  <RoosterPreview
                    rooster={enemyRooster}
                    skinId={enemySkinId}
                    size={38}
                    animate={false}
                  />
                </div>
              </div>

              {/* P2 / AI Level, Gold + Equipped Slots */}
              <div className="flex items-center gap-2 px-2 flex-wrap justify-end">
                {hud.p2Combo >= 2 && (
                  <span className="px-2 py-0.5 rounded-lg bg-rose-500 text-white font-display text-xs font-black shadow">
                    COMBO x{hud.p2Combo}
                  </span>
                )}
                {isLocal2P && (
                  <button
                    type="button"
                    onClick={() => handleToggleAutoBuy('enemy')}
                    title={`Bật/Tắt Tự Mua P2 (${p2Scheme === 'compact' ? '\\' : 'Num.'})`}
                    className={`flex items-center gap-1 px-2 py-0.5 rounded-xl border text-[10px] font-black cursor-pointer transition whitespace-nowrap ${
                      hud.enemyAutoBuy
                        ? 'bg-emerald-400 text-stone-950 border-stone-900 shadow'
                        : 'bg-stone-900/90 text-stone-300 border-stone-700 hover:bg-stone-800'
                    }`}
                  >
                    <Zap className="w-3 h-3" />
                    <span>[{p2Scheme === 'compact' ? '\\' : 'Num.'}] {hud.enemyAutoBuy ? 'BẬT' : 'TẮT'}</span>
                  </button>
                )}
                <div className="flex items-center gap-1 bg-stone-950/80 border border-white/10 rounded-xl px-1.5 py-1">
                  {Array.from({length: MAX_INVENTORY_SLOTS}).map((_, idx) => {
                    const entry = hud.enemyInventory[idx];
                    const def = entry ? EQUIPMENT_MAP[entry.itemId] : null;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => isLocal2P && openShopFor('enemy')}
                        title={def ? def.name : 'Ô trang bị trống'}
                        className={`w-6 h-6 rounded-lg border flex items-center justify-center ${
                          def
                            ? 'bg-slate-800 border-rose-400/50'
                            : 'bg-slate-900/70 border-white/10'
                        } ${isLocal2P ? 'cursor-pointer' : 'cursor-default'}`}
                      >
                        {def ? (
                          <EquipmentIcon iconId={def.id} className="w-4.5 h-4.5" />
                        ) : (
                          <span className="text-[8px] text-slate-600">{idx + 1}</span>
                        )}
                      </button>
                    );
                  })}
                </div>
                <span className="px-2 py-1 rounded-xl bg-stone-950/90 border border-rose-400/50 text-rose-200 text-[11px] font-black tabular-nums">
                  Lv.{hud.enemyLevel}
                </span>
                <button
                  type="button"
                  onClick={() => isLocal2P && openShopFor('enemy')}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-xl bg-stone-950/85 border border-rose-400/40 text-amber-200 text-xs font-black tabular-nums ${
                    isLocal2P ? 'cursor-pointer hover:bg-stone-900' : 'cursor-default'
                  }`}
                >
                  <Coins className="w-3.5 h-3.5 text-amber-300" />
                  <span>{hud.enemyGold}G</span>
                </button>
              </div>
            </div>
          </div>
        </header>
      ) : (
        /* Mobile Compact Floating Header */
        <header className="pointer-events-none absolute top-0 inset-x-0 z-20 px-2.5 pt-safe pb-1.5 bg-gradient-to-b from-stone-950/85 via-stone-950/45 to-transparent">
          <div className="flex items-start justify-between gap-2">
            {/* Mobile P1 */}
            <div className="pointer-events-auto flex-1 min-w-0">
              <div className="flex items-center justify-between text-[11px] font-bold text-amber-100 mb-0.5">
                <span className="truncate">
                  {isLocal2P ? `P1 · ${playerRooster.name}` : playerRooster.name}
                </span>
                <span
                  className={`tabular-nums ${playerLowHp ? 'text-rose-400 animate-pulse' : 'text-emerald-300'}`}
                >
                  {hud.playerHp}/{hud.playerMaxHp}
                </span>
              </div>
              <div
                className={`relative h-2.5 bg-stone-900/90 rounded-full border overflow-hidden ${
                  playerLowHp ? 'border-rose-500 ring-1 ring-rose-500/60' : 'border-stone-700'
                }`}
              >
                <div
                  className="absolute inset-y-0 left-0 bg-amber-300/80 transition-[width] duration-150"
                  style={{width: `${playerTrailPct}%`}}
                />
                <div
                  className={`relative h-full transition-[width] duration-100 ${
                    playerLowHp
                      ? 'bg-gradient-to-r from-rose-600 to-red-400'
                      : 'bg-gradient-to-r from-emerald-500 to-lime-400'
                  }`}
                  style={{width: `${playerHpPct}%`}}
                />
              </div>
              <div className="mt-0.5 flex items-center gap-1.5">
                <div className="flex-1 h-1 bg-stone-900 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${
                      hud.playerRage >= hud.playerMaxRage
                        ? 'bg-amber-300 animate-pulse'
                        : 'bg-orange-400'
                    }`}
                    style={{
                      width: `${Math.min(100, Math.max(0, (hud.playerRage / Math.max(1, hud.playerMaxRage)) * 100))}%`,
                    }}
                  />
                </div>
                <span className="text-[9px] font-extrabold text-amber-300 tabular-nums">
                  {Math.floor(hud.playerRage)}% Nộ
                </span>
              </div>
              <div className="mt-0.5 flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5 text-[10px] font-black text-amber-300 tabular-nums">
                  <span className="text-emerald-300">Lv.{hud.playerLevel}</span>
                  <span className="flex items-center gap-0.5">
                    <Coins className="w-3 h-3" />
                    {hud.playerGold}G
                  </span>
                </div>
                <div className="flex items-center gap-0.5">
                  {hud.playerInventory.slice(0, 6).map((entry, idx) => (
                    <div
                      key={idx}
                      className="w-4 h-4 rounded bg-slate-900/90 border border-amber-400/50 flex items-center justify-center"
                    >
                      <EquipmentIcon iconId={entry.itemId} className="w-3 h-3" />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Mobile Center Shop + Pause + Clock */}
            <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={toggleShop}
                aria-label="Mở Shop"
                className="px-2.5 h-9 rounded-xl bg-amber-400 text-stone-950 border-2 border-stone-900 shadow-[0_2px_0_#1c1917] flex items-center gap-1 font-display text-[11px] font-black active:translate-y-0.5"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>SHOP</span>
              </button>
              <button
                type="button"
                onClick={handlePauseToggle}
                aria-label="Tạm dừng"
                className="w-9 h-9 rounded-xl bg-stone-800 text-amber-200 border-2 border-stone-900 shadow-[0_2px_0_#1c1917] flex items-center justify-center active:translate-y-0.5"
              >
                <Pause className="w-4 h-4 fill-current" />
              </button>
            </div>

            {/* Mobile P2 / AI */}
            <div className="pointer-events-auto flex-1 min-w-0">
              <div className="flex items-center justify-between text-[11px] font-bold text-amber-100 mb-0.5">
                <span className="tabular-nums text-rose-300">
                  {hud.enemyHp}/{hud.enemyMaxHp}
                </span>
                <span className="truncate text-right">
                  {isLocal2P ? `P2 · ${enemyRooster.name}` : `${enemyRooster.name} (AI)`}
                </span>
              </div>
              <div className="relative h-2.5 bg-stone-900/90 rounded-full border border-stone-700 overflow-hidden">
                <div
                  className="absolute inset-y-0 right-0 bg-amber-200/80 transition-[width] duration-150"
                  style={{width: `${enemyTrailPct}%`}}
                />
                <div
                  className="relative h-full bg-gradient-to-r from-rose-500 to-orange-400 ml-auto transition-[width] duration-100"
                  style={{width: `${enemyHpPct}%`}}
                />
              </div>
              <div className="mt-1 flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-0.5">
                  {hud.enemyInventory.slice(0, 6).map((entry, idx) => (
                    <div
                      key={idx}
                      className="w-4 h-4 rounded bg-slate-900/90 border border-rose-400/50 flex items-center justify-center"
                    >
                      <EquipmentIcon iconId={entry.itemId} className="w-3 h-3" />
                    </div>
                  ))}
                </div>
                <span className="text-[10px] font-bold text-amber-200/90 tabular-nums">
                  Lv.{hud.enemyLevel} · {formatClock(hud.elapsedSec)}
                </span>
              </div>
            </div>
          </div>
        </header>
      )}

      {/* ===================== FLOATING SKILL / PURCHASE CALLOUTS ===================== */}
      {phase === 'FIGHTING' && hud.activeSkillBannerTimer > 0 && hud.activeSkillName && (
        <div className="pointer-events-none absolute top-24 left-1/2 -translate-x-1/2 z-25">
          <div
            className="px-4 py-1 rounded-full bg-stone-950/90 border-2 text-xs sm:text-sm font-display font-extrabold tracking-wide shadow-lg whitespace-nowrap"
            style={{
              borderColor: hud.activeSkillBannerColor,
              color: hud.activeSkillBannerColor,
            }}
          >
            {hud.activeSkillOwnerLabel ? `${hud.activeSkillOwnerLabel}: ` : ''}
            {hud.activeSkillName.toUpperCase()}!
          </div>
        </div>
      )}

      {phase === 'FIGHTING' && (hud.playerBannerTimer > 0 || hud.enemyBannerTimer > 0) && (
        <div className="pointer-events-none absolute top-32 left-1/2 -translate-x-1/2 z-25 flex items-center gap-2">
          {hud.playerBannerTimer > 0 && hud.playerBannerItem && (
            <div className="px-3 py-1 rounded-full bg-emerald-950/90 border border-emerald-400/60 text-emerald-200 text-[11px] font-extrabold shadow whitespace-nowrap">
              {isLocal2P ? 'P1' : 'Bạn'} lên đồ: {hud.playerBannerItem}
            </div>
          )}
          {hud.enemyBannerTimer > 0 && hud.enemyBannerItem && (
            <div className="px-3 py-1 rounded-full bg-rose-950/90 border border-rose-400/60 text-rose-200 text-[11px] font-extrabold shadow whitespace-nowrap">
              {isLocal2P ? 'P2' : 'AI'} lên đồ: {hud.enemyBannerItem}
            </div>
          )}
        </div>
      )}

      {settings.showPerformanceHud && (
        <div
          aria-label="Debug Performance HUD"
          className="absolute top-28 left-3 z-30 pointer-events-none rounded-xl bg-stone-950/85 border border-emerald-500/60 px-3 py-2 text-[10px] font-mono text-emerald-300 shadow-lg space-y-0.5 tabular-nums"
        >
          <div className="flex items-center gap-1.5 font-bold text-amber-300 tracking-wider">
            <Activity className="w-3 h-3" />
            <span>DEBUG PERFORMANCE</span>
          </div>
          <div>
            FPS: {perfMetrics.currentFps} · Avg: {perfMetrics.avgFps}
          </div>
          <div>Frame Time: {perfMetrics.frameTimeMs.toFixed(2)} ms</div>
          <div>Loop Time: {perfMetrics.loopTimeMs.toFixed(2)} ms</div>
          <div>Active Particles: {perfMetrics.activeParticles}</div>
          <div>Active Entities: {perfMetrics.activeEntities}</div>
          <div>Input Events: {perfMetrics.inputEvents}</div>
        </div>
      )}

      {isTrainingMode && phase === 'FIGHTING' && (
        <aside
          aria-label="Bảng điều khiển Phòng Tập"
          className="pointer-events-auto absolute top-28 right-3 z-25 w-[228px] rounded-2xl bg-stone-950/90 backdrop-blur-xs border-2 border-emerald-400/70 p-2.5 text-white shadow-xl space-y-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-display text-xs font-extrabold text-emerald-300">
              PHÒNG TẬP LUYỆN
            </span>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                soundEngine.stopMusic();
                onExitToMenu();
              }}
              className="px-2 py-0.5 rounded-lg bg-stone-800 hover:bg-stone-700 border border-stone-600 text-[10px] font-bold text-stone-200 cursor-pointer"
            >
              Rời
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1 rounded-xl bg-stone-900/90 p-1 text-[10px] font-extrabold tabular-nums text-center">
            <div>
              <div className="text-stone-400 text-[9px]">COMBO</div>
              <div className="text-amber-300">x{hud.combo}</div>
            </div>
            <div>
              <div className="text-stone-400 text-[9px]">TỔNG ST</div>
              <div className="text-emerald-300">{hud.damageDealt}</div>
            </div>
            <div>
              <div className="text-stone-400 text-[9px]">DPS (3s)</div>
              <div className="text-sky-300">{trainingDps}</div>
            </div>
          </div>

          <div>
            <div className="text-[9px] font-bold text-stone-400 mb-1">HÀNH VI BIA TẬP</div>
            <div className="grid grid-cols-3 gap-1">
              {(
                [
                  {id: 'IDLE', label: 'Đứng yên'},
                  {id: 'MOVE', label: 'Di chuyển'},
                  {id: 'AI', label: 'AI Đấu'},
                ] as {id: TrainingDummyBehavior; label: string}[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setTrainingDummyMode(opt.id);
                  }}
                  className={`py-1 rounded-lg border text-[10px] font-extrabold cursor-pointer ${
                    trainingDummyMode === opt.id
                      ? 'bg-emerald-400 text-stone-950 border-stone-900'
                      : 'bg-stone-800 text-stone-300 border-stone-700 hover:bg-stone-700'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1">
            <button
              type="button"
              onClick={handleTrainingRefill}
              className="py-1.5 px-2 rounded-lg bg-emerald-600/90 hover:bg-emerald-500 text-white text-[10px] font-extrabold cursor-pointer"
            >
              Hồi HP/NL
            </button>
            <button
              type="button"
              onClick={handleTrainingResetCooldowns}
              className="py-1.5 px-2 rounded-lg bg-sky-600/90 hover:bg-sky-500 text-white text-[10px] font-extrabold cursor-pointer"
            >
              Xóa Hồi Chiêu
            </button>
            <button
              type="button"
              onClick={handleTrainingFillRage}
              className="py-1.5 px-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 text-[10px] font-extrabold cursor-pointer"
            >
              100% Nộ
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setShowHitboxes((v) => !v);
              }}
              className={`py-1.5 px-2 rounded-lg text-[10px] font-extrabold cursor-pointer ${
                showHitboxes
                  ? 'bg-yellow-300 text-stone-950'
                  : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
              }`}
            >
              Hitbox: {showHitboxes ? 'Bật' : 'Tắt'}
            </button>
          </div>
          <button
            type="button"
            onClick={handleTrainingResetStats}
            className="w-full py-1 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 text-[10px] font-bold cursor-pointer"
          >
            Đặt lại bảng ST / DPS
          </button>
        </aside>
      )}

      {phase === 'COUNTDOWN' && (
        <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
          <div className="px-8 py-4 rounded-3xl bg-stone-950/85 border-2 border-amber-400 text-center animate-bounce shadow-2xl">
            <p className="text-xs font-bold text-amber-200 mb-1">
              {activeMap.englishName} · {playerRooster.name} vs {enemyRooster.name}
            </p>
            <div className="font-display text-6xl font-extrabold text-amber-300 drop-shadow-[0_4px_0_#78350f]">
              {countdownText}
            </div>
          </div>
        </div>
      )}

      {/* ===================== FLOATING BOTTOM CONTROLS ===================== */}
      {isLocal2P ? (
        <footer className="pointer-events-none absolute bottom-0 inset-x-0 z-20 px-3 py-2 bg-gradient-to-t from-stone-950/90 via-stone-950/45 to-transparent">
          <div className="pointer-events-auto max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-2">
            {/* P1 Normal Attack (J) + Dodge (Space) + 5-Skill Hotbar (K L U I O) */}
            <div className="flex items-center justify-center lg:justify-start gap-1.5 flex-wrap bg-stone-950/80 border border-emerald-700/60 rounded-2xl px-2.5 py-1.5">
              <span className="text-[10px] font-extrabold text-emerald-300 mr-0.5">
                P1 (WASD · J Đánh)
              </span>
              <button
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  inputManagerRef.current?.queuePlayerDodge(1);
                }}
                className="px-2 py-1.5 rounded-xl border border-stone-900 text-[10px] font-extrabold flex items-center gap-1 bg-sky-400 text-stone-950 cursor-pointer"
              >
                <Wind className="w-3.5 h-3.5" />
                <span className="tabular-nums">Space</span>
              </button>
              {hud.skills.map((slot, idx) => {
                const def = p1SkillDefs[idx];
                const onCooldown = slot.cooldown > 0;
                const noCharges = slot.chargesRemaining !== null && slot.chargesRemaining <= 0;
                const lowEnergy = slot.energyCost > 0 && hud.playerEnergy < slot.energyCost;
                const lowRage = idx === 4 && hud.playerRage < hud.playerMaxRage;
                const ready = !onCooldown && !noCharges && !lowEnergy && !lowRage;
                return (
                  <button
                    key={`p1_${slot.id}`}
                    type="button"
                    title={def?.description || slot.name}
                    onClick={() => {
                      soundEngine.unlock();
                      inputManagerRef.current?.queuePlayerSkill(1, idx);
                    }}
                    className={`relative px-2 py-1 rounded-xl border border-stone-900 flex items-center gap-1.5 min-w-[76px] ${
                      ready
                        ? idx === 4
                          ? 'text-stone-950 ring-1 ring-amber-300'
                          : 'text-stone-950'
                        : 'bg-stone-800 text-stone-400 opacity-75'
                    }`}
                    style={ready ? {backgroundColor: slot.accentColor} : undefined}
                  >
                    <CharacterSkillIcon iconId={slot.iconId} className="w-3.5 h-3.5 shrink-0" />
                    <div className="text-left leading-tight min-w-0">
                      <div className="text-[9px] font-extrabold tabular-nums">
                        {slot.key} · {onCooldown ? `${slot.cooldown.toFixed(1)}s` : `C${slot.level}`}
                      </div>
                      <div className="text-[10px] font-display font-extrabold truncate max-w-[60px]">
                        {slot.name}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* P2 Normal Attack + 5-Skill Hotbar + Dodge */}
            <div className="flex items-center justify-center lg:justify-end gap-1.5 flex-wrap bg-stone-950/80 border border-rose-700/60 rounded-2xl px-2.5 py-1.5">
              <span className="text-[10px] font-extrabold text-rose-300 mr-0.5">
                {p2Scheme === 'compact'
                  ? 'P2 (Arrows · M Đánh)'
                  : 'P2 (Arrows · Num1 Đánh)'}
              </span>
              {hud.p2Skills.map((slot, idx) => {
                const def = p2SkillDefs[idx];
                const onCooldown = slot.cooldown > 0;
                const noCharges = slot.chargesRemaining !== null && slot.chargesRemaining <= 0;
                const lowEnergy = slot.energyCost > 0 && hud.enemyEnergy < slot.energyCost;
                const lowRage = idx === 4 && hud.enemyRage < hud.enemyMaxRage;
                const ready = !onCooldown && !noCharges && !lowEnergy && !lowRage;
                return (
                  <button
                    key={`p2_${slot.id}`}
                    type="button"
                    title={def?.description || slot.name}
                    onClick={() => {
                      soundEngine.unlock();
                      inputManagerRef.current?.queuePlayerSkill(2, idx);
                    }}
                    className={`relative px-2 py-1 rounded-xl border border-stone-900 flex items-center gap-1.5 min-w-[76px] ${
                      ready
                        ? idx === 4
                          ? 'text-stone-950 ring-1 ring-amber-300'
                          : 'text-stone-950'
                        : 'bg-stone-800 text-stone-400 opacity-75'
                    }`}
                    style={ready ? {backgroundColor: slot.accentColor} : undefined}
                  >
                    <CharacterSkillIcon iconId={slot.iconId} className="w-3.5 h-3.5 shrink-0" />
                    <div className="text-left leading-tight min-w-0">
                      <div className="text-[9px] font-extrabold tabular-nums">
                        {p2KeyLabels[idx]} ·{' '}
                        {onCooldown ? `${slot.cooldown.toFixed(1)}s` : `C${slot.level}`}
                      </div>
                      <div className="text-[10px] font-display font-extrabold truncate max-w-[60px]">
                        {slot.name}
                      </div>
                    </div>
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  inputManagerRef.current?.queuePlayerDodge(2);
                }}
                className="px-2 py-1.5 rounded-xl border border-stone-900 text-[10px] font-extrabold flex items-center gap-1 bg-sky-400 text-stone-950 cursor-pointer"
              >
                <Wind className="w-3.5 h-3.5" />
                <span className="tabular-nums">{p2Scheme === 'compact' ? 'RShift' : 'Num0'}</span>
              </button>
            </div>
          </div>
        </footer>
      ) : isDesktop ? (
        <>
          {!isLocal2P && showDesktopHint && phase === 'FIGHTING' && (
            <div className="pointer-events-none absolute bottom-20 left-1/2 -translate-x-1/2 z-25">
              <div className="px-4 py-1.5 rounded-2xl bg-stone-950/90 border border-amber-400/60 text-[11px] font-bold text-amber-100 shadow-lg whitespace-nowrap">
                <strong className="text-amber-300">WASD</strong> Di chuyển ·{' '}
                <strong className="text-rose-300">J</strong> Đánh thường ·{' '}
                <strong className="text-sky-300">Space</strong> Né ·{' '}
                <strong className="text-emerald-300">K L U I</strong> Kỹ năng ·{' '}
                <strong className="text-amber-300">O</strong> Tuyệt kỹ ·{' '}
                <strong className="text-amber-200">B</strong> Shop ·{' '}
                <strong className="text-emerald-200">R</strong> Tự mua ·{' '}
                <strong className="text-stone-300">ESC</strong> Dừng
              </div>
            </div>
          )}
          <footer className="pointer-events-none absolute bottom-0 inset-x-0 z-20 px-4 py-2.5 bg-gradient-to-t from-stone-950/90 via-stone-950/40 to-transparent">
          <div className="pointer-events-auto max-w-6xl mx-auto flex items-end justify-center gap-2 flex-wrap">
            <div className="px-2.5 py-1.5 rounded-2xl bg-stone-900/90 border-2 border-stone-700 text-amber-100 flex items-center gap-2">
              <div className="flex flex-col items-center leading-none text-[10px] font-extrabold">
                <span className="px-1.5 py-0.5 rounded bg-stone-700 border border-stone-500 mb-0.5">
                  W
                </span>
                <div className="flex gap-0.5">
                  <span className="px-1.5 py-0.5 rounded bg-stone-700 border border-stone-500">A</span>
                  <span className="px-1.5 py-0.5 rounded bg-stone-700 border border-stone-500">S</span>
                  <span className="px-1.5 py-0.5 rounded bg-stone-700 border border-stone-500">D</span>
                </div>
              </div>
              <span className="text-[11px] font-bold text-stone-300 hidden xl:inline">Di chuyển</span>
            </div>

            {/* Normal Attack (J key: 0s cooldown, tap or hold continuous 4-hit chain) */}
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                soundEngine.unlock();
                inputManagerRef.current?.setMobileAttackHeld(true);
              }}
              onPointerUp={() => inputManagerRef.current?.setMobileAttackHeld(false)}
              onPointerCancel={() => inputManagerRef.current?.setMobileAttackHeld(false)}
              onPointerLeave={() => inputManagerRef.current?.setMobileAttackHeld(false)}
              className="relative px-3 py-2 rounded-2xl border-2 border-stone-900 bg-gradient-to-br from-rose-500 to-red-600 text-white shadow-[0_3px_0_#1c1917] flex items-center gap-2 transition-all active:scale-95 cursor-pointer"
              title="Nhấn hoặc giữ phím J để đánh chuỗi 4 đòn liên tục (0s hồi chiêu)"
            >
              <Swords className="w-4.5 h-4.5" />
              <div className="text-left">
                <div className="text-[9px] font-extrabold leading-none text-amber-200 whitespace-nowrap">
                  PHÍM J · 4 ĐÒN
                </div>
                <div className="font-display text-xs font-extrabold whitespace-nowrap flex items-center gap-1 mt-0.5">
                  <span>Đánh thường</span>
                  <span className="flex gap-0.5 ml-0.5">
                    {[0, 1, 2, 3].map((step) => (
                      <span
                        key={step}
                        className={`w-1.5 h-1.5 rounded-full ${
                          myNormalStep === step ? 'bg-amber-300' : 'bg-white/35'
                        }`}
                      />
                    ))}
                  </span>
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                inputManagerRef.current?.queueDodge();
              }}
              className={`relative px-3 py-2 rounded-2xl border-2 border-stone-900 flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer ${
                dodgeReady
                  ? 'bg-sky-400 text-stone-950 shadow-[0_3px_0_#0c4a6e] hover:brightness-105'
                  : 'bg-stone-800 text-stone-400 opacity-75'
              }`}
              title="Nhấn hoặc giữ SPACE để né đòn liên tục (0s hồi chiêu) - né trúng đòn kích hoạt Phản Công"
            >
              <Wind className="w-4.5 h-4.5" />
              <div className="text-left">
                <div className="text-[9px] font-extrabold leading-none">SPACE</div>
                <div className="font-display text-xs font-extrabold tabular-nums whitespace-nowrap">
                  Né đòn
                </div>
              </div>
            </button>

            {mySkills.map((slot, idx) => {
              const def = mySkillDefs[idx];
              const onCooldown = slot.cooldown > 0;
              const noCharges = slot.chargesRemaining !== null && slot.chargesRemaining <= 0;
              const lowEnergy = slot.energyCost > 0 && myEnergy < slot.energyCost;
              const isUltimate = idx === 4;
              const lowRage = isUltimate && myRage < myMaxRage;
              const ready = !onCooldown && !noCharges && !lowEnergy && !lowRage;

              return (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    inputManagerRef.current?.queueSkill(idx);
                  }}
                  title={def?.description || slot.name}
                  aria-label={`${slot.key} – ${slot.name}`}
                  className={`relative min-w-[98px] px-2.5 py-1.5 rounded-2xl border-2 flex items-center gap-2 transition-all active:scale-95 cursor-pointer ${
                    ready
                      ? `${
                          isUltimate
                            ? 'border-amber-200 ring-2 ring-amber-400/65 shadow-[0_3px_0_#1c1917,0_0_12px_rgba(251,191,36,0.45)]'
                            : 'border-stone-900 shadow-[0_3px_0_#1c1917]'
                        } text-stone-950 hover:-translate-y-0.5`
                      : 'bg-stone-800/95 border-stone-900 text-stone-400 opacity-75'
                  }`}
                  style={ready ? {backgroundColor: slot.accentColor} : undefined}
                >
                  <div className="relative w-8 h-8 rounded-xl bg-stone-950/20 flex items-center justify-center shrink-0 overflow-hidden">
                    <CharacterSkillIcon iconId={slot.iconId} className="w-4.5 h-4.5" />
                    <CooldownCircle remaining={slot.cooldown} total={slot.cooldownMax} size={32} />
                    {onCooldown && (
                      <div className="absolute inset-0 bg-stone-950/65 flex items-center justify-center text-[10px] font-extrabold text-white tabular-nums">
                        {slot.cooldown.toFixed(1)}
                      </div>
                    )}
                  </div>

                  <div className="text-left min-w-0">
                    <div className="flex items-center gap-1">
                      <span className="px-1.5 py-0.2 rounded bg-stone-900 text-amber-300 text-[10px] font-extrabold">
                        {slot.key}
                      </span>
                      <span
                        className={`text-[10px] font-extrabold tabular-nums ${
                          lowRage && !onCooldown ? 'text-amber-300' : ''
                        }`}
                      >
                        {onCooldown
                          ? `${slot.cooldown.toFixed(1)}s`
                          : lowRage
                            ? `${Math.floor(myRage)}% Nộ`
                            : `Lv${slot.level}`}
                      </span>
                    </div>
                    <div className="font-display text-[11px] font-extrabold truncate leading-tight mt-0.5">
                      {slot.name}
                    </div>
                  </div>

                  {slot.chargesRemaining !== null && (
                    <span className="absolute -top-1.5 -right-1.5 px-1.5 rounded-full bg-emerald-500 text-stone-950 text-[9px] font-extrabold border border-stone-900 tabular-nums">
                      {slot.chargesRemaining}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </footer>
        </>
      ) : (
        /* Mobile Multi-Touch Control Deck */
        <div className="pointer-events-none absolute bottom-0 inset-x-0 z-20 flex items-end justify-between px-3 pb-safe pt-2 bg-gradient-to-t from-stone-950/85 via-stone-950/35 to-transparent">
          <div className="pointer-events-auto flex flex-col items-center shrink-0">
            <div
              onPointerDown={handleJoyPointerDown}
              onPointerMove={handleJoyPointerMove}
              onPointerUp={handleJoyPointerUp}
              onPointerCancel={handleJoyPointerUp}
              className="relative w-28 h-28 rounded-full bg-stone-900/65 border-2 border-amber-200/40 backdrop-blur-xs flex items-center justify-center no-touch-scroll touch-none"
              aria-label="Joystick di chuyển"
            >
              <div className="absolute inset-4 rounded-full border border-dashed border-amber-200/20 pointer-events-none" />
              <div
                className={`w-12 h-12 rounded-full border-2 border-stone-900 shadow-lg pointer-events-none transition-transform duration-75 ${
                  joyKnob.active ? 'bg-amber-400 scale-105' : 'bg-amber-300/90'
                }`}
                style={{
                  transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)`,
                }}
              >
                <div className="w-4 h-4 rounded-full bg-white/45 m-2" />
              </div>
            </div>
            <span className="mt-0.5 text-[10px] font-bold text-amber-100/80">Di chuyển</span>
          </div>

          <div className="pointer-events-auto flex flex-col items-end gap-2 pb-0.5">
            {/* 5 Active Skills (>=48px touch targets; Ultimate slot 4 = 56px with Rage ring) */}
            <div className="flex flex-wrap justify-end items-center gap-2 max-w-[210px]">
              {mySkills.map((slot, idx) => {
                const onCooldown = slot.cooldown > 0;
                const noCharges = slot.chargesRemaining !== null && slot.chargesRemaining <= 0;
                const lowEnergy = slot.energyCost > 0 && myEnergy < slot.energyCost;
                const isUltimate = idx === 4;
                const lowRage = isUltimate && myRage < myMaxRage;
                const ready = !onCooldown && !noCharges && !lowEnergy && !lowRage;
                const btnSizeClass = isUltimate ? 'w-14 h-14' : 'w-12 h-12';
                const circleSize = isUltimate ? 56 : 48;

                return (
                  <button
                    key={slot.id}
                    type="button"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      triggerTouchHaptic();
                      soundEngine.unlock();
                      inputManagerRef.current?.queueSkill(idx);
                    }}
                    aria-label={`${slot.key} – ${slot.name} (${slot.energyCost} năng lượng)`}
                    className={`relative ${btnSizeClass} rounded-full border-2 border-stone-900 shadow-[0_2px_0_#1c1917] flex items-center justify-center active:translate-y-0.5 active:scale-95 transition-all no-touch-scroll touch-none ${
                      ready
                        ? `text-stone-950 ring-2 ${
                            isUltimate
                              ? 'ring-amber-300 shadow-[0_0_16px_rgba(251,191,36,0.75)]'
                              : 'ring-white/75'
                          } brightness-105`
                        : 'bg-stone-800/90 text-stone-400 opacity-70'
                    }`}
                    style={ready ? {backgroundColor: slot.accentColor} : undefined}
                  >
                    <CharacterSkillIcon
                      iconId={slot.iconId}
                      className={isUltimate ? 'w-6 h-6' : 'w-5 h-5'}
                    />
                    <CooldownCircle remaining={slot.cooldown} total={slot.cooldownMax} size={circleSize} />

                    {onCooldown && (
                      <span className="absolute inset-0 rounded-full bg-stone-950/70 flex items-center justify-center text-[10px] font-extrabold text-white tabular-nums">
                        {slot.cooldown.toFixed(1)}
                      </span>
                    )}

                    {!onCooldown && (
                      <span
                        className={`absolute -bottom-1 -right-1 px-1 rounded text-[8px] font-extrabold border border-stone-900 tabular-nums ${
                          lowRage
                            ? 'bg-amber-900 text-amber-200'
                            : lowEnergy
                              ? 'bg-rose-600 text-white'
                              : 'bg-stone-900 text-amber-300'
                        }`}
                      >
                        {lowRage ? `${Math.floor(myRage)}%` : `C${slot.level}`}
                      </span>
                    )}

                    {slot.chargesRemaining !== null && (
                      <span className="absolute -top-1 -left-1 px-1 rounded bg-emerald-500 text-stone-950 text-[8px] font-extrabold border border-stone-900 tabular-nums">
                        {slot.chargesRemaining}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex items-end gap-2.5">
              <div className="flex flex-col items-center">
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    triggerTouchHaptic();
                    soundEngine.unlock();
                    inputManagerRef.current?.queueDodge();
                  }}
                  className="relative w-14 h-14 rounded-full border-2 border-stone-900 shadow-[0_3px_0_#1c1917] flex items-center justify-center active:translate-y-0.5 active:scale-95 transition-all no-touch-scroll touch-none bg-sky-400 text-stone-950"
                  aria-label="Né tránh"
                >
                  <Wind className="w-6 h-6" />
                </button>
                <span className="mt-0.5 text-[10px] font-bold text-sky-200">Né</span>
              </div>

              <div className="flex flex-col items-center">
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    triggerTouchHaptic();
                    soundEngine.unlock();
                    inputManagerRef.current?.setMobileAttackHeld(true);
                  }}
                  onPointerUp={() => inputManagerRef.current?.setMobileAttackHeld(false)}
                  onPointerCancel={() => inputManagerRef.current?.setMobileAttackHeld(false)}
                  onPointerLeave={() => inputManagerRef.current?.setMobileAttackHeld(false)}
                  className="relative w-16 h-16 rounded-full bg-gradient-to-br from-rose-500 to-red-600 text-white border-3 border-stone-900 shadow-[0_4px_0_#1c1917] flex items-center justify-center active:translate-y-1 active:scale-95 transition-all no-touch-scroll touch-none"
                  aria-label="Đánh thường (giữ hoặc chạm)"
                >
                  <Swords className="w-7 h-7" />
                </button>
                <span className="mt-0.5 text-[10px] font-extrabold text-rose-200 whitespace-nowrap">
                  Đánh ({myNormalStep + 1}/4)
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================== IN-MATCH MOBA EQUIPMENT SHOP OVERLAY ===================== */}
      <EquipmentShopModal
        open={shopOpen && phase === 'FIGHTING'}
        mode={mode}
        activeBuyer={shopBuyer}
        onChangeBuyer={setShopBuyer}
        autoBuyEnabled={hud.playerAutoBuy}
        p2AutoBuyEnabled={hud.enemyAutoBuy}
        onToggleAutoBuy={handleToggleAutoBuy}
        playerSnapshot={{
          id: 'player',
          name: playerRooster.name,
          roosterId: playerRooster.id,
          level: hud.playerLevel,
          gold: hud.playerGold,
          hp: hud.playerHp,
          maxHp: hud.playerMaxHp,
          energy: hud.playerEnergy,
          maxEnergy: hud.playerMaxEnergy,
          inventory: hud.playerInventory,
          computedStats: hud.playerComputedStats,
        }}
        enemySnapshot={{
          id: 'enemy',
          name: enemyRooster.name,
          roosterId: enemyRooster.id,
          level: hud.enemyLevel,
          gold: hud.enemyGold,
          hp: hud.enemyHp,
          maxHp: hud.enemyMaxHp,
          energy: hud.enemyEnergy,
          maxEnergy: hud.enemyMaxEnergy,
          inventory: hud.enemyInventory,
          computedStats: hud.enemyComputedStats,
        }}
        onBuyItem={handleBuyItem}
        onSellSlot={handleSellSlot}
        onClose={() => setShopVisible(false)}
      />

      {/* ===================== PAUSE OVERLAY MODAL ===================== */}
      {phase === 'PAUSED' && (
        <div
          ref={pauseModalRef}
          className="absolute inset-0 z-40 bg-stone-950/75 backdrop-blur-sm flex items-center justify-center p-5"
        >
          <div className="w-full max-w-sm rounded-3xl bg-[#FEF3C7] border-3 border-stone-900 shadow-[0_6px_0_#1c1917] p-5 text-stone-900">
            <h2 className="font-display text-2xl font-extrabold text-center mb-1">
              Tạm Dừng Trận Đấu
            </h2>
            <p className="text-xs text-center text-stone-600 mb-4">
              {activeMap.name} ·{' '}
              {isLocal2P
                ? 'Đấu 2 Người'
                : isTrainingMode
                  ? 'Phòng Tập Luyện'
                  : `AI ${diffDef.name}`}{' '}
              · {playerRooster.name} vs {enemyRooster.name}
            </p>

            <div className="grid grid-cols-2 gap-2 mb-3">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onUpdateSettings({musicVolume: settings.musicVolume > 0 ? 0 : 0.45});
                }}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-amber-100 border border-amber-300 text-xs font-bold cursor-pointer"
              >
                {settings.musicVolume > 0 ? (
                  <Volume2 className="w-4 h-4 text-emerald-700" />
                ) : (
                  <VolumeX className="w-4 h-4 text-rose-600" />
                )}
                <span>Nhạc: {settings.musicVolume > 0 ? 'Bật' : 'Tắt'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpdateSettings({sfxVolume: settings.sfxVolume > 0 ? 0 : 0.75});
                }}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-amber-100 border border-amber-300 text-xs font-bold cursor-pointer"
              >
                {settings.sfxVolume > 0 ? (
                  <Volume2 className="w-4 h-4 text-emerald-700" />
                ) : (
                  <VolumeX className="w-4 h-4 text-rose-600" />
                )}
                <span>Hiệu ứng: {settings.sfxVolume > 0 ? 'Bật' : 'Tắt'}</span>
              </button>
            </div>

            {!isLocal2P && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  const nextMode = isDesktop ? 'mobile' : 'desktop';
                  onUpdateSettings({layoutMode: nextMode});
                }}
                className="w-full mb-4 py-2 px-3 rounded-xl bg-white border-2 border-stone-300 text-xs font-extrabold flex items-center justify-center gap-1.5 hover:bg-stone-50 cursor-pointer"
              >
                {isDesktop ? (
                  <>
                    <Smartphone className="w-4 h-4 text-sky-600" />
                    <span>Chuyển sang Bố Cục Mobile</span>
                  </>
                ) : (
                  <>
                    <Monitor className="w-4 h-4 text-sky-600" />
                    <span>Chuyển sang Bố Cục Desktop (PC)</span>
                  </>
                )}
              </button>
            )}

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                data-kb-primary="true"
                onClick={handlePauseToggle}
                className="w-full py-3 rounded-2xl bg-emerald-500 text-white font-extrabold text-sm border-2 border-stone-900 shadow-[0_3px_0_#1c1917] flex items-center justify-center gap-2 active:translate-y-0.5 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Tiếp Tục Chiến Đấu (ESC)</span>
              </button>
              <button
                type="button"
                onClick={handleRestart}
                className="w-full py-3 rounded-2xl bg-amber-400 text-stone-900 font-extrabold text-sm border-2 border-stone-900 shadow-[0_3px_0_#1c1917] flex items-center justify-center gap-2 active:translate-y-0.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Đấu Lại Từ Đầu</span>
              </button>
              {onChangeSetup && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    soundEngine.stopMusic();
                    onChangeSetup();
                  }}
                  className="w-full py-2.5 rounded-2xl bg-sky-100 text-sky-900 font-extrabold text-sm border-2 border-stone-900 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Users className="w-4 h-4" />
                  <span>{isLocal2P ? 'Chọn Lại Gà (2P)' : 'Chọn Chế Độ / Độ Khó'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  soundEngine.stopMusic();
                  onExitToMenu();
                }}
                className="w-full py-2.5 rounded-2xl bg-stone-200 text-stone-800 font-bold text-sm border-2 border-stone-900 flex items-center justify-center gap-2 cursor-pointer"
              >
                <Home className="w-4 h-4" />
                <span>Về Menu Chính</span>
              </button>
            </div>
            <p className="mt-3 text-center text-[10px] font-bold text-stone-600">
              ↑↓ / WASD / Tab Chọn · Enter Xác nhận · ESC Tiếp tục
            </p>
          </div>
        </div>
      )}

      {/* ===================== MATCH FINISHED MODAL (12 MOBA STATS) ===================== */}
      {phase === 'FINISHED' && matchResult && (
        <div
          ref={finishedModalRef}
          className="absolute inset-0 z-40 bg-stone-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
        >
          <div className="w-full max-w-lg max-h-[94dvh] overflow-y-auto rounded-3xl bg-[#FEF3C7] border-3 border-stone-900 shadow-[0_8px_0_#1c1917] p-4 sm:p-5 text-stone-900">
            {matchResult.mode === 'LOCAL_2P' ? (
              <>
                <div className="flex items-center justify-center gap-3 text-left mb-3">
                  <RoosterPreview
                    rooster={matchResult.winnerId === 'player' ? playerRooster : enemyRooster}
                    skinId={matchResult.winnerId === 'player' ? playerSkinId : enemySkinId}
                    size={64}
                    animate={true}
                  />
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-800">
                      <Trophy className="w-4 h-4 text-amber-600" />
                      <span>{activeMap.name}</span>
                    </div>
                    <h2
                      className={`font-display text-2xl sm:text-3xl font-extrabold leading-tight ${
                        matchResult.winnerId === 'player' ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {matchResult.winnerId === 'player'
                        ? 'PLAYER 1 CHIẾN THẮNG!'
                        : 'PLAYER 2 CHIẾN THẮNG!'}
                    </h2>
                    <p className="text-xs font-semibold text-stone-600">
                      {matchResult.winnerId === 'player' ? playerRooster.name : enemyRooster.name}{' '}
                      thắng sau {formatClock(matchResult.stats.durationSec)} ({matchResult.stats.durationSec.toFixed(1)}s)
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl bg-white/90 border border-amber-300 p-3 mb-3 text-xs space-y-1.5">
                  <div className="grid grid-cols-3 font-extrabold text-stone-700 pb-1 border-b border-amber-200">
                    <span className="text-emerald-700 truncate">P1 · {playerRooster.name}</span>
                    <span className="text-center text-stone-500">12 Chỉ Số</span>
                    <span className="text-right text-rose-700 truncate">P2 · {enemyRooster.name}</span>
                  </div>
                  <div className="grid grid-cols-3 tabular-nums">
                    <span className="font-bold">{formatClock(matchResult.stats.durationSec)}</span>
                    <span className="text-center text-stone-600">Thời gian</span>
                    <span className="text-right font-bold">{matchResult.stats.durationSec.toFixed(1)}s</span>
                  </div>
                  <div className="grid grid-cols-3 tabular-nums">
                    <span className="font-bold">Lv.{matchResult.playerLevel ?? 1}</span>
                    <span className="text-center text-stone-600">Cấp độ</span>
                    <span className="text-right font-bold">Lv.{matchResult.p2Level ?? 1}</span>
                  </div>
                  <div className="grid grid-cols-3 tabular-nums">
                    <span className="font-bold text-amber-700">{matchResult.playerGoldEarned ?? 0}G</span>
                    <span className="text-center text-stone-600">Vàng kiếm được</span>
                    <span className="text-right font-bold text-amber-700">{matchResult.p2GoldEarned ?? 0}G</span>
                  </div>
                  <div className="grid grid-cols-3 tabular-nums">
                    <span className="font-bold">{matchResult.stats.damageDealt}</span>
                    <span className="text-center text-stone-600">Sát thương gây</span>
                    <span className="text-right font-bold">{matchResult.stats.p2DamageDealt}</span>
                  </div>
                  <div className="grid grid-cols-3 tabular-nums">
                    <span className="font-bold">{matchResult.stats.damageTaken}</span>
                    <span className="text-center text-stone-600">Sát thương chịu</span>
                    <span className="text-right font-bold">{matchResult.stats.damageDealt}</span>
                  </div>
                  <div className="grid grid-cols-3 tabular-nums">
                    <span className="font-bold">
                      {matchResult.stats.hitsLanded} (
                      {matchResult.stats.attacksAttempted > 0
                        ? Math.min(
                            100,
                            Math.round(
                              (matchResult.stats.hitsLanded / matchResult.stats.attacksAttempted) * 100
                            )
                          )
                        : 0}
                      %)
                    </span>
                    <span className="text-center text-stone-600">Chính xác</span>
                    <span className="text-right font-bold">
                      {matchResult.stats.p2HitsLanded} (
                      {matchResult.stats.p2AttacksAttempted > 0
                        ? Math.min(
                            100,
                            Math.round(
                              (matchResult.stats.p2HitsLanded / matchResult.stats.p2AttacksAttempted) *
                                100
                            )
                          )
                        : 0}
                      %)
                    </span>
                  </div>
                  <div className="grid grid-cols-3 tabular-nums">
                    <span className="font-bold">x{matchResult.stats.maxCombo}</span>
                    <span className="text-center text-stone-600">Combo tối đa</span>
                    <span className="text-right font-bold">x{matchResult.stats.p2MaxCombo}</span>
                  </div>
                  <div className="grid grid-cols-3 tabular-nums">
                    <span className="font-bold">
                      {matchResult.stats.skillsUsed} ({matchResult.stats.ultimatesUsed} O)
                    </span>
                    <span className="text-center text-stone-600">Kỹ năng / Tuyệt kỹ</span>
                    <span className="text-right font-bold">
                      {matchResult.stats.p2SkillsUsed} ({matchResult.stats.p2UltimatesUsed} O)
                    </span>
                  </div>
                  <div className="grid grid-cols-3 tabular-nums">
                    <span className="font-bold">{matchResult.stats.perfectDodges}</span>
                    <span className="text-center text-stone-600">Né hoàn hảo</span>
                    <span className="text-right font-bold">{matchResult.stats.p2PerfectDodges}</span>
                  </div>
                  <div className="grid grid-cols-3 tabular-nums">
                    <span className="font-bold">{matchResult.stats.bossSlain}</span>
                    <span className="text-center text-stone-600">Boss đã hạ</span>
                    <span className="text-right font-bold">{matchResult.stats.p2BossSlain}</span>
                  </div>
                  <div className="grid grid-cols-3 tabular-nums">
                    <span className="font-bold">{matchResult.stats.runesCollected}</span>
                    <span className="text-center text-stone-600">Ngọc đã nhặt</span>
                    <span className="text-right font-bold">{matchResult.stats.p2RunesCollected}</span>
                  </div>

                  {/* 12. 6-Slot Final Equipment */}
                  <div className="pt-1.5 border-t border-amber-200 grid grid-cols-2 gap-2">
                    <div>
                      <div className="text-[10px] font-extrabold text-emerald-700 mb-1">
                        Trang bị P1 ({matchResult.playerHpPercent}% HP)
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {Array.from({length: MAX_INVENTORY_SLOTS}).map((_, idx) => {
                          const entry = matchResult.playerInventory?.[idx];
                          return (
                            <div
                              key={idx}
                              title={entry ? EQUIPMENT_MAP[entry.itemId]?.name : 'Trống'}
                              className="w-7 h-7 rounded-lg bg-stone-900 border border-emerald-400/60 flex items-center justify-center"
                            >
                              {entry ? (
                                <EquipmentIcon iconId={entry.itemId} className="w-4.5 h-4.5" />
                              ) : (
                                <span className="text-[9px] text-stone-600">-</span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] font-extrabold text-rose-700 mb-1">
                        Trang bị P2 ({matchResult.p2HpPercent ?? 0}% HP)
                      </div>
                      <div className="flex flex-wrap gap-1 justify-end">
                        {Array.from({length: MAX_INVENTORY_SLOTS}).map((_, idx) => {
                          const entry = matchResult.p2Inventory?.[idx];
                          return (
                            <div
                              key={idx}
                              title={entry ? EQUIPMENT_MAP[entry.itemId]?.name : 'Trống'}
                              className="w-7 h-7 rounded-lg bg-stone-900 border border-rose-400/60 flex items-center justify-center"
                            >
                              {entry ? (
                                <EquipmentIcon iconId={entry.itemId} className="w-4.5 h-4.5" />
                              ) : (
                                <span className="text-[9px] text-stone-600">-</span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center justify-center gap-3 text-left mb-3">
                  <RoosterPreview
                    rooster={matchResult.victory ? playerRooster : enemyRooster}
                    skinId={matchResult.victory ? playerSkinId : enemySkinId}
                    size={68}
                    animate={true}
                  />
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-800">
                      {matchResult.victory ? (
                        <Trophy className="w-4 h-4 text-amber-600" />
                      ) : (
                        <Shield className="w-4 h-4 text-stone-600" />
                      )}
                      <span>{matchResult.tierName}</span>
                    </div>
                    <h2
                      className={`font-display text-2xl sm:text-3xl font-extrabold leading-tight ${
                        matchResult.victory ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {matchResult.victory ? 'CHIẾN THẮNG!' : 'THẤT BẠI!'}
                    </h2>
                    <p className="text-xs font-semibold text-stone-600">
                      {activeMap.name} · Đấu với {matchResult.enemyRoosterName}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 mb-2.5">
                  <div className="rounded-2xl bg-amber-100 border border-amber-300 p-2 text-center">
                    <div className="text-[11px] font-bold text-amber-800">Xu Nhận Được</div>
                    <div className="font-display text-lg font-extrabold text-amber-600 tabular-nums">
                      +{matchResult.coinsEarned} xu
                    </div>
                  </div>
                  <div className="rounded-2xl bg-sky-100 border border-sky-300 p-2 text-center">
                    <div className="text-[11px] font-bold text-sky-800">Kinh Nghiệm</div>
                    <div className="font-display text-lg font-extrabold text-sky-700 tabular-nums">
                      +{matchResult.xpEarned} XP
                    </div>
                  </div>
                </div>

                {matchResult.leveledUp && (
                  <div className="mb-2.5 py-1.5 px-3 rounded-xl bg-emerald-100 border border-emerald-400 text-center text-xs font-extrabold text-emerald-800">
                    Thăng Cấp {matchResult.newLevel}! (+75 xu thưởng lên cấp)
                  </div>
                )}

                <div className="rounded-2xl bg-white/85 border border-amber-200 p-3 mb-3 text-xs space-y-2">
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 tabular-nums">
                    <div className="flex justify-between">
                      <span className="text-stone-600">Thời gian</span>
                      <span className="font-bold">{formatClock(matchResult.stats.durationSec)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-stone-600">Cấp độ</span>
                      <span className="font-bold text-emerald-700">
                        Lv.{matchResult.playerLevel ?? 1} vs Lv.{matchResult.p2Level ?? 1}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-stone-600">Vàng trận</span>
                      <span className="font-bold text-amber-700">
                        {matchResult.playerGoldEarned ?? 0}G
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-stone-600">Sát thương gây</span>
                      <span className="font-bold">{matchResult.stats.damageDealt}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-stone-600">Sát thương chịu</span>
                      <span className="font-bold">{matchResult.stats.damageTaken}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-stone-600">Độ chính xác</span>
                      <span className="font-bold">
                        {matchResult.stats.hitsLanded} đòn (
                        {matchResult.stats.attacksAttempted > 0
                          ? Math.min(
                              100,
                              Math.round(
                                (matchResult.stats.hitsLanded / matchResult.stats.attacksAttempted) * 100
                              )
                            )
                          : 0}
                        %)
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-stone-600">Combo tối đa</span>
                      <span className="font-bold">x{matchResult.stats.maxCombo}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-stone-600">Kỹ năng / Tuyệt kỹ (O)</span>
                      <span className="font-bold">
                        {matchResult.stats.skillsUsed} / {matchResult.stats.ultimatesUsed}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-stone-600">Né hoàn hảo</span>
                      <span className="font-bold">{matchResult.stats.perfectDodges}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-stone-600">Boss đã hạ</span>
                      <span className="font-bold text-rose-700">{matchResult.stats.bossSlain}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-stone-600">Ngọc đã nhặt</span>
                      <span className="font-bold text-sky-700">
                        {matchResult.stats.runesCollected}
                      </span>
                    </div>
                  </div>

                  {/* 12. 6-Slot Final Equipment Comparison */}
                  <div className="pt-2 border-t border-amber-200 grid grid-cols-2 gap-2">
                    <div>
                      <div className="text-[10px] font-extrabold text-emerald-700 mb-1">
                        Trang bị của bạn ({matchResult.playerHpPercent}% HP)
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {Array.from({length: MAX_INVENTORY_SLOTS}).map((_, idx) => {
                          const entry = matchResult.playerInventory?.[idx];
                          return (
                            <div
                              key={idx}
                              title={entry ? EQUIPMENT_MAP[entry.itemId]?.name : 'Trống'}
                              className="w-7 h-7 rounded-lg bg-stone-900 border border-emerald-400/60 flex items-center justify-center"
                            >
                              {entry ? (
                                <EquipmentIcon iconId={entry.itemId} className="w-4.5 h-4.5" />
                              ) : (
                                <span className="text-[9px] text-stone-600">-</span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] font-extrabold text-rose-700 mb-1">
                        Trang bị đối thủ ({matchResult.p2HpPercent ?? 0}% HP)
                      </div>
                      <div className="flex flex-wrap gap-1 justify-end">
                        {Array.from({length: MAX_INVENTORY_SLOTS}).map((_, idx) => {
                          const entry = matchResult.p2Inventory?.[idx];
                          return (
                            <div
                              key={idx}
                              title={entry ? EQUIPMENT_MAP[entry.itemId]?.name : 'Trống'}
                              className="w-7 h-7 rounded-lg bg-stone-900 border border-rose-400/60 flex items-center justify-center"
                            >
                              {entry ? (
                                <EquipmentIcon iconId={entry.itemId} className="w-4.5 h-4.5" />
                              ) : (
                                <span className="text-[9px] text-stone-600">-</span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}

            {confirmRestartKey && (
              <div className="mb-3 rounded-xl bg-amber-200 border-2 border-stone-900 px-3 py-2 text-center text-xs font-extrabold text-stone-950">
                Xác nhận chơi lại? Nhấn phím R lần nữa để bắt đầu ngay!
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                data-kb-primary="true"
                onClick={handleRestart}
                className="py-3 px-3 rounded-2xl bg-emerald-500 text-white font-extrabold text-xs sm:text-sm border-2 border-stone-900 shadow-[0_3px_0_#1c1917] flex items-center justify-center gap-1 active:translate-y-0.5 whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-4 h-4 shrink-0" />
                <span>Đấu Lại Ngay</span>
              </button>
              {onChangeRooster && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onChangeRooster();
                  }}
                  className="py-3 px-3 rounded-2xl bg-orange-400 text-stone-950 font-extrabold text-xs sm:text-sm border-2 border-stone-900 shadow-[0_3px_0_#1c1917] flex items-center justify-center gap-1 active:translate-y-0.5 whitespace-nowrap cursor-pointer"
                >
                  <Swords className="w-4 h-4 shrink-0" />
                  <span>Đổi Gà</span>
                </button>
              )}
              {onChangeSetup && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onChangeSetup();
                  }}
                  className="py-3 px-3 rounded-2xl bg-sky-500 text-white font-extrabold text-xs sm:text-sm border-2 border-stone-900 shadow-[0_3px_0_#1c1917] flex items-center justify-center gap-1 active:translate-y-0.5 whitespace-nowrap cursor-pointer"
                >
                  <Users className="w-4 h-4 shrink-0" />
                  <span>{isLocal2P ? 'Đổi Gà 2P' : 'Đổi Chế Độ'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onExitToMenu();
                }}
                className="py-3 px-3 rounded-2xl bg-amber-400 text-stone-900 font-extrabold text-xs sm:text-sm border-2 border-stone-900 shadow-[0_3px_0_#1c1917] flex items-center justify-center gap-1 active:translate-y-0.5 whitespace-nowrap cursor-pointer"
              >
                <Home className="w-4 h-4 shrink-0" />
                <span>Về Menu</span>
              </button>
            </div>
            <p className="mt-2.5 text-center text-[10px] font-bold text-stone-600">
              ↑↓←→ / WASD / Tab Chọn · Enter Xác nhận · R Đấu lại nhanh
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
