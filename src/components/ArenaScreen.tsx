import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  Activity,
  Clock,
  Home,
  Monitor,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Smartphone,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import {soundEngine} from '../audio/soundEngine';
import {ARENA_MAPS, COMBAT_SKILLS, ROOSTERS, SKILL_KEY_MAP} from '../data/roosters';
import {
  ArenaWorld,
  createArenaWorld,
  InputState,
  stepArenaWorld,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from '../game/engine';
import {KeyboardInputManager} from '../game/inputManager';
import {renderArenaWorld} from '../game/renderer';
import {getActiveVfxCount} from '../game/vfxEngine';
import {ResolvedLayout} from '../hooks/useDeviceLayout';
import {
  ArenaMapId,
  ArenaTier,
  CombatSkillId,
  GameSettings,
  MatchPhase,
  MatchResult,
  RoosterDefinition,
  RoosterSkillTree,
  SkillSlotRuntime,
} from '../types/game';
import {RoosterPreview} from './RoosterPreview';
import {CombatSkillIcon} from './SkillIcon';

interface ArenaScreenProps {
  playerRooster: RoosterDefinition;
  playerSkillTree: RoosterSkillTree;
  playerSkillLevels?: Partial<Record<CombatSkillId, number>>;
  tier: ArenaTier;
  mapId: ArenaMapId;
  layout: ResolvedLayout;
  settings: GameSettings;
  onUpdateSettings: (partial: Partial<GameSettings>) => void;
  onMatchFinish: (result: Omit<MatchResult, 'leveledUp' | 'newLevel'>) => MatchResult;
  onExitToMenu: () => void;
}

interface HudSnapshot {
  playerHp: number;
  playerMaxHp: number;
  playerEnergy: number;
  playerMaxEnergy: number;
  playerShielded: boolean;
  enemyHp: number;
  enemyMaxHp: number;
  enemyEnergy: number;
  enemyMaxEnergy: number;
  dodgeCooldown: number;
  dodgeCooldownMax: number;
  attackCooldown: number;
  attackCooldownMax: number;
  skills: SkillSlotRuntime[];
  combo: number;
  comboChainLabel: string;
  damageDealt: number;
  elapsedSec: number;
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

function pickEnemyRooster(playerId: string, tierOrder: number): RoosterDefinition {
  const pool = ROOSTERS.filter((r) => r.id !== playerId);
  const index = (tierOrder - 1 + Math.floor(Math.random() * pool.length)) % pool.length;
  return pool[index];
}

function formatClock(sec: number): string {
  const total = Math.max(0, Math.floor(sec));
  const m = String(Math.floor(total / 60)).padStart(2, '0');
  const s = String(total % 60).padStart(2, '0');
  return `${m}:${s}`;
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
  playerRooster,
  playerSkillTree,
  playerSkillLevels,
  tier,
  mapId,
  layout,
  settings,
  onUpdateSettings,
  onMatchFinish,
  onExitToMenu,
}: ArenaScreenProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const worldRef = useRef<ArenaWorld | null>(null);
  const phaseRef = useRef<MatchPhase>('COUNTDOWN');
  const countdownRef = useRef<number>(3);
  const lastCountdownIntRef = useRef<number>(4);
  const onMatchFinishRef = useRef(onMatchFinish);
  onMatchFinishRef.current = onMatchFinish;

  const [phase, setPhase] = useState<MatchPhase>('COUNTDOWN');
  const [countdownText, setCountdownText] = useState<string>('3');
  const [matchResult, setMatchResult] = useState<MatchResult | null>(null);
  const [confirmRestartKey, setConfirmRestartKey] = useState(false);
  const [enemyRooster, setEnemyRooster] = useState<RoosterDefinition>(() =>
    pickEnemyRooster(playerRooster.id, tier.difficultyOrder)
  );

  const activeMap = ARENA_MAPS.find((m) => m.id === mapId) || ARENA_MAPS[0];

  const inputManagerRef = useRef<KeyboardInputManager | null>(null);
  const mapIdRef = useRef(mapId);
  mapIdRef.current = mapId;
  const showPerfRef = useRef(settings.showPerformanceHud);
  showPerfRef.current = settings.showPerformanceHud;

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
    playerHp: 100,
    playerMaxHp: 100,
    playerEnergy: 55,
    playerMaxEnergy: 100,
    playerShielded: false,
    enemyHp: 100,
    enemyMaxHp: 100,
    enemyEnergy: 55,
    enemyMaxEnergy: 100,
    dodgeCooldown: 0,
    dodgeCooldownMax: 1.45,
    attackCooldown: 0,
    attackCooldownMax: 0.42,
    skills: [],
    combo: 0,
    comboChainLabel: '',
    damageDealt: 0,
    elapsedSec: 0,
  });

  const initMatch = useCallback(
    (nextEnemy?: RoosterDefinition) => {
      const opponent = nextEnemy || pickEnemyRooster(playerRooster.id, tier.difficultyOrder);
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
        settings.reduceFlash
      );
      worldRef.current = w;
      phaseRef.current = 'COUNTDOWN';
      countdownRef.current = 2.4;
      lastCountdownIntRef.current = 4;
      setPhase('COUNTDOWN');
      setCountdownText('3');
      setMatchResult(null);
      setConfirmRestartKey(false);
      inputManagerRef.current?.clearAll();
      setHud({
        playerHp: w.player.hp,
        playerMaxHp: w.player.maxHp,
        playerEnergy: w.player.energy,
        playerMaxEnergy: w.player.maxEnergy,
        playerShielded: false,
        enemyHp: w.enemy.hp,
        enemyMaxHp: w.enemy.maxHp,
        enemyEnergy: w.enemy.energy,
        enemyMaxEnergy: w.enemy.maxEnergy,
        dodgeCooldown: 0,
        dodgeCooldownMax: w.player.dodgeCooldownMax,
        attackCooldown: 0,
        attackCooldownMax: w.player.attackCooldownMax,
        skills: w.player.skills.map((s) => ({...s})),
        combo: 0,
        comboChainLabel: '',
        damageDealt: 0,
        elapsedSec: 0,
      });
    },
    [
      playerRooster,
      playerSkillTree,
      playerSkillLevels,
      tier,
      settings.quality,
      settings.vibration,
      settings.reduceShake,
      settings.reduceFlash,
      mapId,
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
    if (worldRef.current) {
      worldRef.current.quality = settings.quality;
      worldRef.current.vibrationEnabled = settings.vibration;
      worldRef.current.reduceShake = settings.reduceShake;
      worldRef.current.reduceFlash = settings.reduceFlash;
    }
  }, [settings.quality, settings.vibration, settings.reduceShake, settings.reduceFlash]);

  const handleRestart = useCallback(() => {
    soundEngine.unlock();
    soundEngine.playClick();
    initMatch();
    soundEngine.startArenaMusic(mapId);
  }, [initMatch, mapId]);

  // Dedicated Zero-State KeyboardInputManager (event.code, multi-key queue, clean blur/visibility reset)
  useEffect(() => {
    const manager = new KeyboardInputManager({
      isFighting: () => phaseRef.current === 'FIGHTING',
      onUnlockAudio: () => soundEngine.unlock(),
      onEscape: () => {
        if (phaseRef.current === 'FIGHTING') {
          inputManagerRef.current?.clearAll();
          phaseRef.current = 'PAUSED';
          setPhase('PAUSED');
          soundEngine.stopMusic();
        } else if (phaseRef.current === 'PAUSED') {
          phaseRef.current = 'FIGHTING';
          setPhase('FIGHTING');
          soundEngine.startArenaMusic(mapIdRef.current);
        } else if (phaseRef.current === 'FINISHED') {
          setConfirmRestartKey(false);
        }
      },
      onEnter: () => {
        if (phaseRef.current === 'PAUSED') {
          phaseRef.current = 'FIGHTING';
          setPhase('FIGHTING');
          soundEngine.startArenaMusic(mapIdRef.current);
        } else if (phaseRef.current === 'FINISHED') {
          setConfirmRestartKey((prev) => {
            if (prev) {
              handleRestart();
              return false;
            }
            return true;
          });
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
          phaseRef.current = 'PAUSED';
          setPhase('PAUSED');
          soundEngine.stopMusic();
        }
      },
    });

    inputManagerRef.current = manager;
    manager.attach();
    return () => {
      manager.detach();
      if (inputManagerRef.current === manager) {
        inputManagerRef.current = null;
      }
    };
  }, [handleRestart]);

  // Fixed-Timestep 60Hz Physics + Sub-Frame Interpolated Rendering Loop (60/120/144Hz smooth)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, settings.quality === 'low' ? 1.25 : 2);
    canvas.width = WORLD_WIDTH * dpr;
    canvas.height = WORLD_HEIGHT * dpr;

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

    const moveVec = {moveX: 0, moveY: 0};
    const drainedSkills: number[] = [];
    const inputState: InputState = {
      moveX: 0,
      moveY: 0,
      attackQueued: false,
      dodgeQueued: false,
      skillSlotQueued: null,
      skillSlotsQueued: drainedSkills,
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
            if (manager) {
              manager.getMovementVector(moveVec);
              const actions = manager.drainActions(drainedSkills);
              inputState.moveX = moveVec.moveX;
              inputState.moveY = moveVec.moveY;
              inputState.attackQueued = actions.attack;
              inputState.dodgeQueued = actions.dodge;
            } else {
              inputState.moveX = 0;
              inputState.moveY = 0;
              inputState.attackQueued = false;
              inputState.dodgeQueued = false;
              drainedSkills.length = 0;
            }

            stepArenaWorld(world, inputState, FIXED_DT);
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

          // Adaptive VFX density scaling if sustained frame time exceeds ~45 FPS budget
          if (avgFrameMs > 22) {
            world.adaptiveScale = Math.max(0.55, world.adaptiveScale - 0.02);
          } else if (avgFrameMs < 18 && world.adaptiveScale < 1) {
            world.adaptiveScale = Math.min(1, world.adaptiveScale + 0.01);
          }

          if (world.winner) {
            phaseRef.current = 'FINISHED';
            setPhase('FINISHED');
            soundEngine.stopMusic();

            const victory = world.winner === 'player';
            const hpPct = Math.round((world.player.hp / world.player.maxHp) * 100);
            const coinsEarned = victory
              ? Math.round(
                  tier.rewardCoins +
                    (hpPct >= 60 ? 25 : 0) +
                    Math.min(35, world.stats.maxCombo * 4)
                )
              : Math.round(tier.rewardCoins * 0.35);
            const xpEarned = victory ? tier.rewardXp : Math.round(tier.rewardXp * 0.4);

            if (victory) soundEngine.playVictory();
            else soundEngine.playDefeat();

            const finalized = onMatchFinishRef.current({
              victory,
              playerHpPercent: hpPct,
              coinsEarned,
              xpEarned,
              stats: {...world.stats},
              tierName: tier.name,
              enemyRoosterName: world.enemy.rooster.name,
              playerRoosterId: world.player.rooster.id,
              enemyRoosterId: world.enemy.rooster.id,
            });
            setMatchResult(finalized);
          }
        } else {
          accumulator = 0;
        }

        const interpAlpha = phaseRef.current === 'FIGHTING' ? accumulator / FIXED_DT : 1;

        ctx.save();
        ctx.scale(dpr, dpr);
        renderArenaWorld(ctx, world, interpAlpha);
        ctx.restore();

        // Quantized HUD diff check to avoid unnecessary React reconciliations
        const p = world.player;
        const e = world.enemy;
        const hudSig = `${Math.round(p.hp)}|${Math.floor(p.energy)}|${p.shieldTimer > 0 ? 1 : 0}|${Math.round(e.hp)}|${Math.floor(e.energy)}|${p.dodgeCooldown.toFixed(1)}|${p.attackCooldown.toFixed(1)}|${p.comboCount}|${world.stats.damageDealt}|${Math.floor(world.elapsedTime)}|${p.skills.map((s) => `${s.cooldown.toFixed(1)}:${s.chargesRemaining ?? -1}`).join(',')}`;
        if (hudSig !== lastHudSig || world.winner) {
          lastHudSig = hudSig;
          setHud({
            playerHp: p.hp,
            playerMaxHp: p.maxHp,
            playerEnergy: p.energy,
            playerMaxEnergy: p.maxEnergy,
            playerShielded: p.shieldTimer > 0,
            enemyHp: e.hp,
            enemyMaxHp: e.maxHp,
            enemyEnergy: e.energy,
            enemyMaxEnergy: e.maxEnergy,
            dodgeCooldown: p.dodgeCooldown,
            dodgeCooldownMax: p.dodgeCooldownMax,
            attackCooldown: p.attackCooldown,
            attackCooldownMax: p.attackCooldownMax,
            skills: p.skills.map((s) => ({...s})),
            combo: p.comboCount,
            comboChainLabel: p.comboChainLabel,
            damageDealt: world.stats.damageDealt,
            elapsedSec: world.elapsedTime,
          });
        }

        // Optional Debug Performance Monitor telemetry (updates every 250ms only when enabled)
        fpsFrames += 1;
        fpsElapsedMs += frameMs;
        if (fpsElapsedMs >= 250) {
          if (showPerfRef.current) {
            const avgFps = Math.round((fpsFrames * 1000) / fpsElapsedMs);
            const currentFps = Math.min(240, Math.round(1000 / Math.max(4, frameMs)));
            setPerfMetrics({
              currentFps,
              avgFps,
              frameTimeMs: Number(avgFrameMs.toFixed(2)),
              activeParticles: world.particles.length,
              activeEntities: 2 + getActiveVfxCount(world),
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
    };
  }, [settings.quality, tier, mapId]);

  // Virtual Joystick Multi-touch Pointer Handlers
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
      inputManagerRef.current?.clearAll();
      phaseRef.current = 'PAUSED';
      setPhase('PAUSED');
      soundEngine.stopMusic();
    } else if (phase === 'PAUSED') {
      phaseRef.current = 'FIGHTING';
      setPhase('FIGHTING');
      soundEngine.startArenaMusic(mapId);
    }
  };

  const dodgeReady = hud.dodgeCooldown <= 0;
  const attackReady = hud.attackCooldown <= 0;
  const isDesktop = layout === 'desktop';

  return (
    <div
      className="relative flex flex-col w-full h-full no-touch-scroll overflow-hidden select-none"
      style={{backgroundColor: activeMap.outerBg}}
    >
      {/* ===================== TOP HUD ===================== */}
      {isDesktop ? (
        <header className="relative z-20 px-6 pt-3 pb-2 bg-gradient-to-b from-stone-950/90 via-stone-950/65 to-transparent">
          <div className="max-w-6xl mx-auto grid grid-cols-[1fr_auto_1fr] items-center gap-6">
            {/* Top-Left: Player Rooster & HP/Energy */}
            <div className="flex items-center gap-3 bg-stone-950/75 border-2 border-stone-700 rounded-2xl px-3.5 py-2 shadow-lg">
              <div className="w-12 h-12 rounded-xl bg-amber-100 border-2 border-emerald-400 flex items-center justify-center shrink-0">
                <RoosterPreview rooster={playerRooster} size={42} animate={false} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between text-xs font-extrabold text-amber-100 mb-1">
                  <span className="truncate flex items-center gap-1.5">
                    <span>{playerRooster.name} (BẠN)</span>
                    {hud.playerShielded && (
                      <span className="text-[10px] text-sky-300 font-extrabold">KHIÊN</span>
                    )}
                  </span>
                  <span className="tabular-nums text-emerald-300">
                    {hud.playerHp}/{hud.playerMaxHp} HP
                  </span>
                </div>
                <div className="h-3.5 bg-stone-900 rounded-full border border-stone-700 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-500 to-lime-400 transition-[width] duration-200 ease-out"
                    style={{width: `${Math.max(0, (hud.playerHp / hud.playerMaxHp) * 100)}%`}}
                  />
                </div>
                <div className="mt-1 flex items-center gap-2">
                  <div className="flex-1 h-2 bg-stone-900 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-sky-400 to-amber-300 transition-[width] duration-100"
                      style={{width: `${Math.max(0, (hud.playerEnergy / hud.playerMaxEnergy) * 100)}%`}}
                    />
                  </div>
                  <span className="text-[10px] font-extrabold text-sky-200 tabular-nums">
                    {Math.floor(hud.playerEnergy)}/{hud.playerMaxEnergy} NL
                  </span>
                </div>
              </div>
            </div>

            {/* Top-Center: Match Clock, Map & Pause */}
            <div className="flex items-center gap-3 bg-stone-950/85 border-2 border-amber-400/70 rounded-2xl px-4 py-2 shadow-lg">
              <div className="text-center min-w-[110px]">
                <div className="text-[10px] font-extrabold tracking-wider text-amber-300 uppercase">
                  {activeMap.englishName}
                </div>
                <div className="font-display text-2xl font-extrabold text-white tabular-nums leading-none flex items-center justify-center gap-1.5 mt-0.5">
                  <Clock className="w-4 h-4 text-amber-400" />
                  <span>{formatClock(hud.elapsedSec)}</span>
                </div>
                <div className="text-[10px] font-bold text-stone-300 mt-0.5">{tier.name}</div>
              </div>

              <button
                type="button"
                onClick={handlePauseToggle}
                aria-label="Tạm dừng (ESC)"
                className="px-3 py-2 rounded-xl bg-amber-400 text-stone-950 border-2 border-stone-900 shadow-[0_2px_0_#1c1917] flex items-center gap-1.5 font-display text-xs font-extrabold hover:bg-amber-300 active:translate-y-0.5"
              >
                <Pause className="w-4 h-4 fill-current" />
                <span>ESC</span>
              </button>
            </div>

            {/* Top-Right: Enemy AI & HP/Energy */}
            <div className="flex items-center gap-3 bg-stone-950/75 border-2 border-stone-700 rounded-2xl px-3.5 py-2 shadow-lg">
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between text-xs font-extrabold text-amber-100 mb-1">
                  <span className="tabular-nums text-rose-300">
                    {hud.enemyHp}/{hud.enemyMaxHp} HP
                  </span>
                  <span className="truncate text-right">{enemyRooster.name} (AI)</span>
                </div>
                <div className="h-3.5 bg-stone-900 rounded-full border border-stone-700 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-rose-500 to-orange-400 ml-auto transition-[width] duration-100"
                    style={{width: `${Math.max(0, (hud.enemyHp / hud.enemyMaxHp) * 100)}%`}}
                  />
                </div>
                <div className="mt-1 flex items-center gap-2">
                  <span className="text-[10px] font-extrabold text-purple-200 tabular-nums">
                    {Math.floor(hud.enemyEnergy)}/{hud.enemyMaxEnergy} NL
                  </span>
                  <div className="flex-1 h-2 bg-stone-900 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-purple-400 to-pink-400 ml-auto transition-[width] duration-100"
                      style={{width: `${Math.max(0, (hud.enemyEnergy / hud.enemyMaxEnergy) * 100)}%`}}
                    />
                  </div>
                </div>
              </div>
              <div className="w-12 h-12 rounded-xl bg-rose-100 border-2 border-rose-400 flex items-center justify-center shrink-0">
                <RoosterPreview rooster={enemyRooster} size={42} animate={false} />
              </div>
            </div>
          </div>
        </header>
      ) : (
        /* Mobile Compact Header */
        <header className="relative z-20 px-3 pt-safe pb-1.5 bg-gradient-to-b from-stone-950/85 via-stone-950/60 to-transparent">
          <div className="flex items-center justify-between gap-2">
            {/* Player Bar */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between text-[11px] font-bold text-amber-100 mb-0.5">
                <span className="truncate">{playerRooster.name} (Bạn)</span>
                <span className="tabular-nums text-emerald-300">
                  {hud.playerHp}/{hud.playerMaxHp}
                </span>
              </div>
              <div className="h-3 bg-stone-900/90 rounded-full border border-stone-700 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-lime-400 transition-[width] duration-200 ease-out"
                  style={{width: `${Math.max(0, (hud.playerHp / hud.playerMaxHp) * 100)}%`}}
                />
              </div>
              <div className="mt-1 flex items-center gap-1.5">
                <div className="flex-1 h-1.5 bg-stone-900/80 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-sky-400 to-amber-300 transition-[width] duration-100"
                    style={{width: `${Math.max(0, (hud.playerEnergy / hud.playerMaxEnergy) * 100)}%`}}
                  />
                </div>
                <span className="text-[9px] font-extrabold text-sky-200 tabular-nums">
                  {Math.floor(hud.playerEnergy)}/{hud.playerMaxEnergy}
                </span>
              </div>
            </div>

            {/* Center Timer + Pause */}
            <div className="flex flex-col items-center shrink-0 px-1">
              <button
                type="button"
                onClick={handlePauseToggle}
                aria-label="Tạm dừng"
                className="w-10 h-10 rounded-xl bg-amber-400 text-stone-900 border-2 border-stone-900 shadow-[0_2px_0_#1c1917] flex items-center justify-center active:translate-y-0.5 transition-transform"
              >
                <Pause className="w-5 h-5 fill-current" />
              </button>
              <span className="text-[10px] font-extrabold text-amber-200 tabular-nums mt-0.5">
                {formatClock(hud.elapsedSec)}
              </span>
            </div>

            {/* Enemy Bar */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between text-[11px] font-bold text-amber-100 mb-0.5">
                <span className="tabular-nums text-rose-300">
                  {hud.enemyHp}/{hud.enemyMaxHp}
                </span>
                <span className="truncate text-right">{enemyRooster.name} (AI)</span>
              </div>
              <div className="h-3 bg-stone-900/90 rounded-full border border-stone-700 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-rose-500 to-orange-400 ml-auto transition-[width] duration-100"
                  style={{width: `${Math.max(0, (hud.enemyHp / hud.enemyMaxHp) * 100)}%`}}
                />
              </div>
              <div className="mt-1 h-1.5 bg-stone-900/80 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-purple-400 to-pink-400 ml-auto transition-[width] duration-100"
                  style={{width: `${Math.max(0, (hud.enemyEnergy / hud.enemyMaxEnergy) * 100)}%`}}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between mt-0.5 text-[11px] font-semibold text-amber-200/90">
            <span>
              {activeMap.name} · {tier.name}
            </span>
            {hud.combo >= 2 && (
              <span className="font-display text-sm font-extrabold text-amber-300 drop-shadow">
                COMBO x{hud.combo}!
              </span>
            )}
          </div>
        </header>
      )}

      {/* ===================== MAIN ARENA VIEWPORT ===================== */}
      <div className="relative flex-1 flex items-center justify-center min-h-0 px-2">
        {/* Desktop Side Combo & Damage Callout (unobtrusive, outside circular ring) */}
        {isDesktop && (
          <div className="hidden lg:flex flex-col gap-3 w-48 mr-4 shrink-0">
            <div className="rounded-2xl bg-stone-950/75 border-2 border-stone-700 p-3.5 text-amber-100 shadow-lg">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-stone-400">
                Tổng Sát Thương
              </div>
              <div className="font-display text-2xl font-extrabold text-amber-300 tabular-nums mt-0.5">
                {hud.damageDealt}
              </div>
              {hud.combo >= 2 ? (
                <div className="mt-2 pt-2 border-t border-stone-800">
                  <div
                    className={`font-display text-xl font-extrabold ${
                      hud.combo >= 4
                        ? 'text-sky-300 drop-shadow-[0_0_8px_rgba(56,189,248,0.65)]'
                        : hud.combo === 3
                          ? 'text-orange-400 drop-shadow-[0_0_6px_rgba(249,115,22,0.55)]'
                          : 'text-amber-300'
                    }`}
                  >
                    COMBO x{hud.combo}
                  </div>
                  {hud.comboChainLabel && (
                    <div className="text-[11px] font-bold text-amber-200 mt-0.5">
                      {hud.comboChainLabel}
                    </div>
                  )}
                </div>
              ) : (
                <div className="mt-2 pt-2 border-t border-stone-800 text-[11px] text-stone-400">
                  Nối chiêu J → K hoặc Né → L để kích hoạt Combo!
                </div>
              )}
            </div>

            <div className="rounded-2xl bg-stone-950/70 border border-stone-800 p-3 text-[11px] text-stone-300 space-y-1">
              <div className="font-extrabold text-amber-200">Phím Điều Khiển PC</div>
              <div className="flex justify-between">
                <span>Di chuyển</span>
                <span className="font-extrabold text-white">W A S D</span>
              </div>
              <div className="flex justify-between">
                <span>Đánh thường</span>
                <span className="font-extrabold text-white">J</span>
              </div>
              <div className="flex justify-between">
                <span>Né đòn</span>
                <span className="font-extrabold text-white">Space</span>
              </div>
              <div className="flex justify-between">
                <span>5 Tuyệt kỹ</span>
                <span className="font-extrabold text-white">K L U I O</span>
              </div>
            </div>
          </div>
        )}

        <canvas
          ref={canvasRef}
          className="max-w-full max-h-full w-auto h-auto aspect-[720/820] rounded-2xl shadow-2xl border-2 border-stone-900/50"
        />

        {settings.showPerformanceHud && (
          <div
            aria-label="Debug Performance HUD"
            className="absolute top-2 left-3 z-30 pointer-events-none rounded-xl bg-stone-950/85 border border-emerald-500/60 px-3 py-2 text-[10px] font-mono text-emerald-300 shadow-lg space-y-0.5 tabular-nums"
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

        {phase === 'COUNTDOWN' && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="px-8 py-4 rounded-3xl bg-stone-950/80 border-2 border-amber-400 text-center animate-bounce shadow-2xl">
              <p className="text-xs font-bold text-amber-200 mb-1">
                {activeMap.englishName} · {playerRooster.name} vs {enemyRooster.name}
              </p>
              <div className="font-display text-6xl font-extrabold text-amber-300 drop-shadow-[0_4px_0_#78350f]">
                {countdownText}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ===================== BOTTOM CONTROLS (DESKTOP HOTBAR vs MOBILE MULTI-TOUCH) ===================== */}
      {isDesktop ? (
        <footer className="relative z-20 px-4 py-2.5 bg-gradient-to-t from-stone-950/95 via-stone-950/80 to-transparent">
          <div className="max-w-5xl mx-auto flex items-center justify-center gap-2.5 flex-wrap">
            {/* WASD Badge */}
            <div className="px-3 py-1.5 rounded-2xl bg-stone-900/90 border-2 border-stone-700 text-amber-100 flex items-center gap-2">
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
              <span className="text-[11px] font-bold text-stone-300">Di chuyển</span>
            </div>

            {/* SPACE Dodge */}
            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                inputManagerRef.current?.queueDodge();
              }}
              className={`relative px-3.5 py-2 rounded-2xl border-2 border-stone-900 flex items-center gap-2 transition-all ${
                dodgeReady
                  ? 'bg-sky-400 text-stone-950 shadow-[0_3px_0_#0c4a6e] hover:brightness-105'
                  : 'bg-stone-800 text-stone-400 opacity-75'
              }`}
            >
              <Wind className="w-5 h-5" />
              <div className="text-left">
                <div className="text-[10px] font-extrabold leading-none">SPACE</div>
                <div className="font-display text-xs font-extrabold">
                  {dodgeReady ? 'Né đòn' : `${hud.dodgeCooldown.toFixed(1)}s`}
                </div>
              </div>
            </button>

            {/* J Basic Attack */}
            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                inputManagerRef.current?.queueAttack();
              }}
              className={`relative px-4 py-2 rounded-2xl border-2 border-stone-900 flex items-center gap-2 transition-all ${
                attackReady
                  ? 'bg-gradient-to-b from-rose-500 to-red-600 text-white shadow-[0_3px_0_#7f1d1d] hover:brightness-110'
                  : 'bg-rose-900/70 text-rose-200 opacity-85'
              }`}
            >
              <Swords className="w-5 h-5" />
              <div className="text-left">
                <div className="text-[10px] font-extrabold leading-none">PHÍM J</div>
                <div className="font-display text-xs font-extrabold">Đánh thường</div>
              </div>
            </button>

            {/* 5 Skills: K, L, U, I, O */}
            {hud.skills.map((slot, idx) => {
              const def = COMBAT_SKILLS[slot.id];
              const keyChar = SKILL_KEY_MAP[slot.id];
              const onCooldown = slot.cooldown > 0;
              const noCharges = slot.chargesRemaining !== null && slot.chargesRemaining <= 0;
              const lowEnergy = hud.playerEnergy < slot.energyCost;
              const ready = !onCooldown && !noCharges && !lowEnergy;

              return (
                <button
                  key={slot.id}
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    inputManagerRef.current?.queueSkill(idx);
                  }}
                  aria-label={`${keyChar} – ${def.name}`}
                  className={`relative min-w-[92px] px-2.5 py-1.5 rounded-2xl border-2 border-stone-900 flex items-center gap-2 transition-all ${
                    ready
                      ? 'text-stone-950 shadow-[0_3px_0_#1c1917] hover:-translate-y-0.5'
                      : 'bg-stone-800/95 text-stone-400 opacity-70'
                  }`}
                  style={ready ? {backgroundColor: def.accentColor} : undefined}
                >
                  <div className="relative w-8 h-8 rounded-xl bg-stone-950/20 flex items-center justify-center shrink-0">
                    <CombatSkillIcon skillId={slot.id} className="w-4.5 h-4.5" />
                    <CooldownCircle remaining={slot.cooldown} total={slot.cooldownMax} size={32} />
                  </div>

                  <div className="text-left min-w-0">
                    <div className="flex items-center gap-1">
                      <span className="px-1.5 py-0.2 rounded bg-stone-900 text-amber-300 text-[10px] font-extrabold">
                        {keyChar}
                      </span>
                      <span className="text-[10px] font-extrabold tabular-nums">
                        {onCooldown ? `${slot.cooldown.toFixed(1)}s` : `${slot.energyCost}NL`}
                      </span>
                    </div>
                    <div className="font-display text-[11px] font-extrabold truncate leading-tight mt-0.5">
                      {def.name}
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
      ) : (
        /* Mobile Ergonomic Multi-Touch Control Deck */
        <div className="relative z-20 flex items-end justify-between px-3 pb-safe pt-1 bg-gradient-to-t from-stone-950/90 via-stone-950/50 to-transparent">
          {/* Left Virtual Joystick */}
          <div className="flex flex-col items-center shrink-0">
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

          {/* Right Combat Controls: Top 5 Skills in Compact Grid + Dodge & Attack */}
          <div className="flex flex-col items-end gap-1.5 pb-0.5">
            <div className="grid grid-cols-5 gap-1.5">
              {hud.skills.map((slot, idx) => {
                const def = COMBAT_SKILLS[slot.id];
                const onCooldown = slot.cooldown > 0;
                const noCharges = slot.chargesRemaining !== null && slot.chargesRemaining <= 0;
                const lowEnergy = hud.playerEnergy < slot.energyCost;
                const ready = !onCooldown && !noCharges && !lowEnergy;

                return (
                  <button
                    key={slot.id}
                    type="button"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      soundEngine.unlock();
                      inputManagerRef.current?.queueSkill(idx);
                    }}
                    aria-label={`${def.name} (${def.energyCost} năng lượng)`}
                    className={`relative w-11 h-11 rounded-full border-2 border-stone-900 shadow-[0_2px_0_#1c1917] flex items-center justify-center active:translate-y-0.5 transition-all no-touch-scroll touch-none ${
                      ready
                        ? 'text-stone-950 ring-2 ring-white/75 brightness-105'
                        : 'bg-stone-800/90 text-stone-400 opacity-65'
                    }`}
                    style={ready ? {backgroundColor: def.accentColor} : undefined}
                  >
                    <CombatSkillIcon skillId={slot.id} className="w-5 h-5" />

                    <CooldownCircle remaining={slot.cooldown} total={slot.cooldownMax} size={44} />

                    {onCooldown && (
                      <span className="absolute inset-0 rounded-full bg-stone-950/65 flex items-center justify-center text-[10px] font-extrabold text-white tabular-nums">
                        {slot.cooldown.toFixed(1)}
                      </span>
                    )}

                    {!onCooldown && (
                      <span
                        className={`absolute -bottom-1 -right-1 px-1 rounded text-[8px] font-extrabold border border-stone-900 tabular-nums ${
                          lowEnergy ? 'bg-rose-600 text-white' : 'bg-stone-900 text-amber-300'
                        }`}
                      >
                        {slot.energyCost}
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
                    soundEngine.unlock();
                    inputManagerRef.current?.queueDodge();
                  }}
                  className={`relative w-13 h-13 rounded-full border-2 border-stone-900 shadow-[0_3px_0_#1c1917] flex items-center justify-center active:translate-y-0.5 transition-all no-touch-scroll touch-none ${
                    dodgeReady
                      ? 'bg-sky-400 text-stone-950'
                      : 'bg-stone-700 text-stone-300 opacity-75'
                  }`}
                  aria-label="Né tránh"
                >
                  <Wind className="w-5.5 h-5.5" />
                  <CooldownCircle remaining={hud.dodgeCooldown} total={hud.dodgeCooldownMax} size={52} />
                  {!dodgeReady && (
                    <span className="absolute inset-0 rounded-full bg-stone-950/60 flex items-center justify-center text-[11px] font-extrabold text-white tabular-nums">
                      {hud.dodgeCooldown.toFixed(1)}
                    </span>
                  )}
                </button>
                <span className="mt-0.5 text-[10px] font-bold text-sky-200">Né</span>
              </div>

              <div className="flex flex-col items-center">
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    soundEngine.unlock();
                    inputManagerRef.current?.queueAttack();
                  }}
                  className="w-16 h-16 rounded-full bg-gradient-to-br from-rose-500 to-red-600 text-white border-3 border-stone-900 shadow-[0_4px_0_#1c1917] flex items-center justify-center active:translate-y-1 active:scale-95 transition-all no-touch-scroll touch-none"
                  aria-label="Đánh thường"
                >
                  <Swords className="w-7 h-7" />
                </button>
                <span className="mt-0.5 text-[10px] font-extrabold text-rose-200">Đánh</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================== PAUSE OVERLAY MODAL ===================== */}
      {phase === 'PAUSED' && (
        <div className="absolute inset-0 z-40 bg-stone-950/75 backdrop-blur-sm flex items-center justify-center p-5">
          <div className="w-full max-w-sm rounded-3xl bg-[#FEF3C7] border-3 border-stone-900 shadow-[0_6px_0_#1c1917] p-5 text-stone-900">
            <h2 className="font-display text-2xl font-extrabold text-center mb-1">
              Tạm Dừng Trận Đấu
            </h2>
            <p className="text-xs text-center text-stone-600 mb-4">
              {activeMap.name} · {tier.name} · {playerRooster.name} vs {enemyRooster.name}
            </p>

            <div className="grid grid-cols-2 gap-2 mb-3">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onUpdateSettings({musicVolume: settings.musicVolume > 0 ? 0 : 0.45});
                }}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-amber-100 border border-amber-300 text-xs font-bold"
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
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-amber-100 border border-amber-300 text-xs font-bold"
              >
                {settings.sfxVolume > 0 ? (
                  <Volume2 className="w-4 h-4 text-emerald-700" />
                ) : (
                  <VolumeX className="w-4 h-4 text-rose-600" />
                )}
                <span>Hiệu ứng: {settings.sfxVolume > 0 ? 'Bật' : 'Tắt'}</span>
              </button>
            </div>

            {/* Quick Layout Mode Switch */}
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                const nextMode = isDesktop ? 'mobile' : 'desktop';
                onUpdateSettings({layoutMode: nextMode});
              }}
              className="w-full mb-4 py-2 px-3 rounded-xl bg-white border-2 border-stone-300 text-xs font-extrabold flex items-center justify-center gap-1.5 hover:bg-stone-50"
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

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handlePauseToggle}
                className="w-full py-3 rounded-2xl bg-emerald-500 text-white font-extrabold text-sm border-2 border-stone-900 shadow-[0_3px_0_#1c1917] flex items-center justify-center gap-2 active:translate-y-0.5"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Tiếp Tục Chiến Đấu (ESC / Enter)</span>
              </button>
              <button
                type="button"
                onClick={handleRestart}
                className="w-full py-3 rounded-2xl bg-amber-400 text-stone-900 font-extrabold text-sm border-2 border-stone-900 shadow-[0_3px_0_#1c1917] flex items-center justify-center gap-2 active:translate-y-0.5"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Đấu Lại Từ Đầu</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  soundEngine.stopMusic();
                  onExitToMenu();
                }}
                className="w-full py-2.5 rounded-2xl bg-stone-200 text-stone-800 font-bold text-sm border-2 border-stone-900 flex items-center justify-center gap-2"
              >
                <Home className="w-4 h-4" />
                <span>Về Menu Chính</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================== MATCH FINISHED MODAL ===================== */}
      {phase === 'FINISHED' && matchResult && (
        <div className="absolute inset-0 z-40 bg-stone-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-[#FEF3C7] border-3 border-stone-900 shadow-[0_8px_0_#1c1917] p-5 text-stone-900">
            <div className="flex flex-col items-center text-center">
              <div
                className={`w-14 h-14 rounded-2xl border-2 border-stone-900 flex items-center justify-center mb-2 ${
                  matchResult.victory ? 'bg-amber-400 text-stone-900' : 'bg-stone-300 text-stone-700'
                }`}
              >
                {matchResult.victory ? <Trophy className="w-8 h-8" /> : <Shield className="w-8 h-8" />}
              </div>
              <h2
                className={`font-display text-3xl font-extrabold ${
                  matchResult.victory ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {matchResult.victory ? 'CHIẾN THẮNG!' : 'THẤT BẠI!'}
              </h2>
              <p className="text-xs font-semibold text-stone-600 mt-0.5">
                {activeMap.name} · {matchResult.tierName} · Đấu với {matchResult.enemyRoosterName}
              </p>

              <div className="my-2">
                <RoosterPreview
                  rooster={matchResult.victory ? playerRooster : enemyRooster}
                  size={74}
                  animate={true}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 mb-3">
              <div className="rounded-2xl bg-amber-100 border border-amber-300 p-2.5 text-center">
                <div className="text-[11px] font-bold text-amber-800">Xu Nhận Được</div>
                <div className="font-display text-xl font-extrabold text-amber-600 tabular-nums">
                  +{matchResult.coinsEarned} xu
                </div>
              </div>
              <div className="rounded-2xl bg-sky-100 border border-sky-300 p-2.5 text-center">
                <div className="text-[11px] font-bold text-sky-800">Kinh Nghiệm</div>
                <div className="font-display text-xl font-extrabold text-sky-700 tabular-nums">
                  +{matchResult.xpEarned} XP
                </div>
              </div>
            </div>

            {matchResult.leveledUp && (
              <div className="mb-3 py-2 px-3 rounded-xl bg-emerald-100 border border-emerald-400 text-center text-xs font-extrabold text-emerald-800">
                Thăng Cấp {matchResult.newLevel}! (+75 xu thưởng lên cấp)
              </div>
            )}

            <div className="rounded-2xl bg-white/70 border border-amber-200 p-3 mb-3 text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-stone-600">Sát thương gây ra</span>
                <span className="font-bold tabular-nums">{matchResult.stats.damageDealt}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-600">Đòn đánh trúng · Combo tối đa</span>
                <span className="font-bold tabular-nums">
                  {matchResult.stats.hitsLanded} · x{matchResult.stats.maxCombo}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-600">Né đòn · Tuyệt kỹ</span>
                <span className="font-bold tabular-nums">
                  {matchResult.stats.dodgesDone} · {matchResult.stats.skillsUsed}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-600">Thời gian trận đấu</span>
                <span className="font-bold tabular-nums">{matchResult.stats.durationSec.toFixed(1)}s</span>
              </div>
            </div>

            {confirmRestartKey && (
              <div className="mb-3 rounded-xl bg-amber-200 border-2 border-stone-900 px-3 py-2 text-center text-xs font-extrabold text-stone-950">
                Xác nhận chơi lại? Nhấn phím R hoặc Enter lần nữa để bắt đầu!
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleRestart}
                className="py-3 px-4 rounded-2xl bg-emerald-500 text-white font-extrabold text-sm border-2 border-stone-900 shadow-[0_3px_0_#1c1917] flex items-center justify-center gap-1.5 active:translate-y-0.5"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Chơi Lại (R)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onExitToMenu();
                }}
                className="py-3 px-4 rounded-2xl bg-amber-400 text-stone-900 font-extrabold text-sm border-2 border-stone-900 shadow-[0_3px_0_#1c1917] flex items-center justify-center gap-1.5 active:translate-y-0.5"
              >
                <Home className="w-4 h-4" />
                <span>Về Menu</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
