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
  Users,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import {soundEngine} from '../audio/soundEngine';
import {AI_DIFFICULTY_MAP, ARENA_MAPS, ROOSTERS} from '../data/roosters';
import {
  ArenaWorld,
  createArenaWorld,
  InputState,
  stepArenaWorld,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from '../game/engine';
import {KeyboardInputManager} from '../game/inputManager';
import {PlayerController} from '../game/playerController';
import {renderArenaWorld} from '../game/renderer';
import {getRoosterSkills} from '../game/skills/registry';
import {getActiveVfxCount} from '../game/vfxEngine';
import {FighterCommand} from '../game/worldTypes';
import {ResolvedLayout} from '../hooks/useDeviceLayout';
import {
  AIDifficulty,
  ArenaMapId,
  ArenaTier,
  CombatSkillId,
  GameMode,
  GameSettings,
  MatchPhase,
  MatchResult,
  RoosterDefinition,
  RoosterSkillTree,
  SkillSlotRuntime,
} from '../types/game';
import {RoosterPreview} from './RoosterPreview';
import {CharacterSkillIcon} from './SkillIcon';

interface ArenaScreenProps {
  mode?: GameMode;
  aiDifficulty?: AIDifficulty;
  playerRooster: RoosterDefinition;
  p2Rooster?: RoosterDefinition;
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
  onExitToMenu: () => void;
}

interface HudSnapshot {
  playerHp: number;
  playerDisplayHp: number;
  playerMaxHp: number;
  playerEnergy: number;
  playerMaxEnergy: number;
  playerShielded: boolean;
  enemyHp: number;
  enemyDisplayHp: number;
  enemyMaxHp: number;
  enemyEnergy: number;
  enemyMaxEnergy: number;
  enemyShielded: boolean;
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

const P2_KEY_LABELS = ['N1', 'N2', 'N3', 'N4', 'N5', 'N6'];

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
  onExitToMenu,
}: ArenaScreenProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const worldRef = useRef<ArenaWorld | null>(null);
  const phaseRef = useRef<MatchPhase>('COUNTDOWN');
  const countdownRef = useRef<number>(3);
  const lastCountdownIntRef = useRef<number>(4);
  const onMatchFinishRef = useRef(onMatchFinish);
  onMatchFinishRef.current = onMatchFinish;

  const isLocal2P = mode === 'LOCAL_2P';
  const diffDef = AI_DIFFICULTY_MAP[aiDifficulty] || AI_DIFFICULTY_MAP.NORMAL;

  const [phase, setPhase] = useState<MatchPhase>('COUNTDOWN');
  const [countdownText, setCountdownText] = useState<string>('3');
  const [matchResult, setMatchResult] = useState<MatchResult | null>(null);
  const [confirmRestartKey, setConfirmRestartKey] = useState(false);
  const [enemyRooster, setEnemyRooster] = useState<RoosterDefinition>(() =>
    isLocal2P && p2Rooster ? p2Rooster : pickEnemyRooster(playerRooster.id, aiDifficulty)
  );

  const activeMap = ARENA_MAPS.find((m) => m.id === mapId) || ARENA_MAPS[0];

  const inputManagerRef = useRef<KeyboardInputManager | null>(null);
  const p1ControllerRef = useRef<PlayerController>(new PlayerController(1));
  const p2ControllerRef = useRef<PlayerController>(new PlayerController(2));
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
    playerHp: 1650,
    playerDisplayHp: 1650,
    playerMaxHp: 1650,
    playerEnergy: 60,
    playerMaxEnergy: 100,
    playerShielded: false,
    enemyHp: 1650,
    enemyDisplayHp: 1650,
    enemyMaxHp: 1650,
    enemyEnergy: 60,
    enemyMaxEnergy: 100,
    enemyShielded: false,
    dodgeCooldown: 0,
    dodgeCooldownMax: 1.25,
    p2DodgeCooldown: 0,
    p2DodgeCooldownMax: 1.25,
    attackCooldown: 0,
    attackCooldownMax: 0.4,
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
  });

  const blurActiveControl = () => {
    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
  };

  const initMatch = useCallback(
    (nextEnemy?: RoosterDefinition) => {
      const opponent =
        nextEnemy ||
        (isLocal2P && p2Rooster ? p2Rooster : pickEnemyRooster(playerRooster.id, aiDifficulty));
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
      worldRef.current = w;
      phaseRef.current = 'COUNTDOWN';
      countdownRef.current = 2.4;
      lastCountdownIntRef.current = 4;
      setPhase('COUNTDOWN');
      setCountdownText('3');
      setMatchResult(null);
      setConfirmRestartKey(false);
      inputManagerRef.current?.setMode(mode);
      inputManagerRef.current?.clearAll();
      blurActiveControl();
      setHud({
        playerHp: w.player.hp,
        playerDisplayHp: w.player.displayHp,
        playerMaxHp: w.player.maxHp,
        playerEnergy: w.player.energy,
        playerMaxEnergy: w.player.maxEnergy,
        playerShielded: false,
        enemyHp: w.enemy.hp,
        enemyDisplayHp: w.enemy.displayHp,
        enemyMaxHp: w.enemy.maxHp,
        enemyEnergy: w.enemy.energy,
        enemyMaxEnergy: w.enemy.maxEnergy,
        enemyShielded: false,
        dodgeCooldown: 0,
        dodgeCooldownMax: w.player.dodgeCooldownMax,
        p2DodgeCooldown: 0,
        p2DodgeCooldownMax: w.enemy.dodgeCooldownMax,
        attackCooldown: 0,
        attackCooldownMax: w.player.attackCooldownMax,
        skills: w.player.skills.map((s) => ({...s})),
        p2Skills: w.enemy.skills.map((s) => ({...s})),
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
      });
    },
    [
      mode,
      isLocal2P,
      aiDifficulty,
      playerRooster,
      p2Rooster,
      playerSkillTree,
      playerSkillLevels,
      playerCharacterSkillLevels,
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

  // Dedicated Dual-Player KeyboardInputManager (event.code, anti-hold, clean blur/visibility reset)
  useEffect(() => {
    const manager = new KeyboardInputManager(
      {
        isFighting: () => phaseRef.current === 'FIGHTING',
        onUnlockAudio: () => soundEngine.unlock(),
        onEscape: () => {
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
        onEnter: () => {
          if (phaseRef.current === 'PAUSED') {
            blurActiveControl();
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
      },
      mode
    );

    inputManagerRef.current = manager;
    manager.attach();
    return () => {
      manager.detach();
      if (inputManagerRef.current === manager) {
        inputManagerRef.current = null;
      }
    };
  }, [handleRestart, mode]);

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

    const p1Cmd: FighterCommand = {
      moveX: 0,
      moveY: 0,
      attackQueued: false,
      dodgeQueued: false,
      skillSlotsQueued: [],
    };
    const p2Cmd: FighterCommand = {
      moveX: 0,
      moveY: 0,
      attackQueued: false,
      dodgeQueued: false,
      skillSlotsQueued: [],
    };

    const p1Input: InputState = {
      moveX: 0,
      moveY: 0,
      attackQueued: false,
      dodgeQueued: false,
      skillSlotQueued: null,
      skillSlotsQueued: p1Cmd.skillSlotsQueued,
    };
    const p2Input: InputState = {
      moveX: 0,
      moveY: 0,
      attackQueued: false,
      dodgeQueued: false,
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
            p1ControllerRef.current.readCommandFromManager(manager, p1Cmd);
            p1Input.moveX = p1Cmd.moveX;
            p1Input.moveY = p1Cmd.moveY;
            p1Input.attackQueued = p1Cmd.attackQueued;
            p1Input.dodgeQueued = p1Cmd.dodgeQueued;

            if (world.mode === 'LOCAL_2P') {
              p2ControllerRef.current.readCommandFromManager(manager, p2Cmd);
              p2Input.moveX = p2Cmd.moveX;
              p2Input.moveY = p2Cmd.moveY;
              p2Input.attackQueued = p2Cmd.attackQueued;
              p2Input.dodgeQueued = p2Cmd.dodgeQueued;
              stepArenaWorld(world, p1Input, FIXED_DT, p2Input);
            } else {
              stepArenaWorld(world, p1Input, FIXED_DT);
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
                      Math.min(35, world.stats.maxCombo * 4)
                  )
                : Math.round(aiCfg.rewardCoins * 0.35);
              const xpEarned = victory ? aiCfg.rewardXp : Math.round(aiCfg.rewardXp * 0.4);

              if (victory) soundEngine.playVictory();
              else soundEngine.playDefeat();

              const finalized = onMatchFinishRef.current({
                victory,
                winnerId,
                mode: 'AI',
                aiDifficulty: world.aiDifficulty,
                playerHpPercent: hpPct,
                p2HpPercent: p2HpPct,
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

        ctx.save();
        ctx.scale(dpr, dpr);
        renderArenaWorld(ctx, world, interpAlpha);
        ctx.restore();

        const p = world.player;
        const e = world.enemy;
        const p1SkillSig = p.skills
          .map((s) => `${s.cooldown.toFixed(1)}:${s.chargesRemaining ?? -1}`)
          .join(',');
        const p2SkillSig =
          world.mode === 'LOCAL_2P'
            ? e.skills.map((s) => `${s.cooldown.toFixed(1)}:${s.chargesRemaining ?? -1}`).join(',')
            : '';

        const bannerOwner =
          p.activeSkillBannerTimer >= e.activeSkillBannerTimer
            ? p
            : e;
        const bannerOwnerLabel =
          world.mode === 'LOCAL_2P'
            ? bannerOwner.id === 'player'
              ? 'P1'
              : 'P2'
            : bannerOwner.id === 'player'
              ? ''
              : 'AI';

        const hudSig = `${Math.round(p.hp)}:${Math.round(p.displayHp)}|${Math.floor(p.energy)}|${p.shieldTimer > 0 ? 1 : 0}|${Math.round(e.hp)}:${Math.round(e.displayHp)}|${Math.floor(e.energy)}|${e.shieldTimer > 0 ? 1 : 0}|${p.dodgeCooldown.toFixed(1)}|${e.dodgeCooldown.toFixed(1)}|${p.attackCooldown.toFixed(1)}|${p.comboCount}|${e.comboCount}|${world.stats.damageDealt}|${world.stats.p2DamageDealt}|${Math.floor(world.elapsedTime)}|${bannerOwner.activeSkillBannerTimer > 0 ? `${bannerOwnerLabel}:${bannerOwner.activeSkillName}` : ''}|${p1SkillSig}|${p2SkillSig}`;

        if (hudSig !== lastHudSig || world.winner) {
          lastHudSig = hudSig;
          setHud({
            playerHp: p.hp,
            playerDisplayHp: p.displayHp,
            playerMaxHp: p.maxHp,
            playerEnergy: p.energy,
            playerMaxEnergy: p.maxEnergy,
            playerShielded: p.shieldTimer > 0,
            enemyHp: e.hp,
            enemyDisplayHp: e.displayHp,
            enemyMaxHp: e.maxHp,
            enemyEnergy: e.energy,
            enemyMaxEnergy: e.maxEnergy,
            enemyShielded: e.shieldTimer > 0,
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
          });
        }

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
    };
  }, [settings.quality, tier, mapId]);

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
      blurActiveControl();
      phaseRef.current = 'FIGHTING';
      setPhase('FIGHTING');
      soundEngine.startArenaMusic(mapId);
    }
  };

  const dodgeReady = hud.dodgeCooldown <= 0;
  const p2DodgeReady = hud.p2DodgeCooldown <= 0;
  const isDesktop = layout === 'desktop';
  const playerHpPct = Math.max(0, (hud.playerHp / hud.playerMaxHp) * 100);
  const playerTrailPct = Math.max(
    playerHpPct,
    Math.min(100, (hud.playerDisplayHp / hud.playerMaxHp) * 100)
  );
  const playerLowHp = playerHpPct > 0 && playerHpPct <= 25;
  const enemyHpPct = Math.max(0, (hud.enemyHp / hud.enemyMaxHp) * 100);
  const enemyTrailPct = Math.max(
    enemyHpPct,
    Math.min(100, (hud.enemyDisplayHp / hud.enemyMaxHp) * 100)
  );
  const enemyLowHp = enemyHpPct > 0 && enemyHpPct <= 25;

  const p1SkillDefs = getRoosterSkills(playerRooster.id);
  const p2SkillDefs = getRoosterSkills(enemyRooster.id);

  const p1Label = isLocal2P ? `${playerRooster.name} (P1)` : `${playerRooster.name} (BẠN)`;
  const p2Label = isLocal2P
    ? `${enemyRooster.name} (P2)`
    : `${enemyRooster.name} (AI · ${diffDef.englishName})`;

  return (
    <div
      className="relative flex flex-col w-full h-full no-touch-scroll overflow-hidden select-none"
      style={{backgroundColor: activeMap.outerBg}}
    >
      {/* ===================== TOP HUD ===================== */}
      {isDesktop ? (
        <header className="relative z-20 px-6 pt-3 pb-2 bg-gradient-to-b from-stone-950/90 via-stone-950/65 to-transparent">
          <div className="max-w-6xl mx-auto grid grid-cols-[1fr_auto_1fr] items-center gap-6">
            {/* Top-Left: P1 Rooster & HP/Energy */}
            <div
              className={`flex items-center gap-3 bg-stone-950/80 border-2 rounded-2xl px-3.5 py-2 shadow-lg transition-colors ${
                playerLowHp ? 'border-rose-500 ring-2 ring-rose-500/40 animate-pulse' : 'border-emerald-700/70'
              }`}
            >
              <div className="w-12 h-12 rounded-xl bg-amber-100 border-2 border-emerald-400 flex items-center justify-center shrink-0">
                <RoosterPreview rooster={playerRooster} size={42} animate={false} />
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
                  <span className={`tabular-nums ${playerLowHp ? 'text-rose-400' : 'text-emerald-300'}`}>
                    {hud.playerHp}/{hud.playerMaxHp} HP
                  </span>
                </div>
                <div className="relative h-3.5 bg-stone-900 rounded-full border border-stone-700 overflow-hidden">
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

            {/* Top-Center: Match Clock, Mode & Pause */}
            <div className="flex items-center gap-3 bg-stone-950/85 border-2 border-amber-400/70 rounded-2xl px-4 py-2 shadow-lg">
              <div className="text-center min-w-[116px]">
                <div className="text-[10px] font-extrabold tracking-wider text-amber-300 uppercase">
                  {activeMap.englishName}
                </div>
                <div className="font-display text-2xl font-extrabold text-white tabular-nums leading-none flex items-center justify-center gap-1.5 mt-0.5">
                  <Clock className="w-4 h-4 text-amber-400" />
                  <span>{formatClock(hud.elapsedSec)}</span>
                </div>
                <div className="text-[10px] font-bold text-stone-300 mt-0.5">
                  {isLocal2P ? 'ĐẤU 2 NGƯỜI' : `AI · ${diffDef.name.toUpperCase()}`}
                </div>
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

            {/* Top-Right: P2 / AI & HP/Energy */}
            <div
              className={`flex items-center gap-3 bg-stone-950/80 border-2 rounded-2xl px-3.5 py-2 shadow-lg transition-colors ${
                enemyLowHp && isLocal2P ? 'border-rose-500 ring-2 ring-rose-500/40 animate-pulse' : 'border-rose-800/70'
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
                <div className="relative h-3.5 bg-stone-900 rounded-full border border-stone-700 overflow-hidden">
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
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between text-[11px] font-bold text-amber-100 mb-0.5">
                <span className="truncate">{isLocal2P ? `P1 · ${playerRooster.name}` : playerRooster.name}</span>
                <span className={`tabular-nums ${playerLowHp ? 'text-rose-400 animate-pulse' : 'text-emerald-300'}`}>
                  {hud.playerHp}/{hud.playerMaxHp}
                </span>
              </div>
              <div
                className={`relative h-3 bg-stone-900/90 rounded-full border overflow-hidden ${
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

            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between text-[11px] font-bold text-amber-100 mb-0.5">
                <span className="tabular-nums text-rose-300">
                  {hud.enemyHp}/{hud.enemyMaxHp}
                </span>
                <span className="truncate text-right">
                  {isLocal2P ? `P2 · ${enemyRooster.name}` : `${enemyRooster.name} (AI)`}
                </span>
              </div>
              <div className="relative h-3 bg-stone-900/90 rounded-full border border-stone-700 overflow-hidden">
                <div
                  className="absolute inset-y-0 right-0 bg-amber-200/80 transition-[width] duration-150"
                  style={{width: `${enemyTrailPct}%`}}
                />
                <div
                  className="relative h-full bg-gradient-to-r from-rose-500 to-orange-400 ml-auto transition-[width] duration-100"
                  style={{width: `${enemyHpPct}%`}}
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
              {activeMap.name} · {isLocal2P ? 'Đấu 2 Người' : `AI ${diffDef.name}`}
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
        {/* Desktop Left Panel (P1 Stats & Controls) */}
        {isDesktop && (
          <div className="hidden lg:flex flex-col gap-3 w-48 mr-3 shrink-0">
            <div className="rounded-2xl bg-stone-950/75 border-2 border-emerald-700/60 p-3.5 text-amber-100 shadow-lg">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-300">
                {isLocal2P ? 'Player 1 · Sát Thương' : 'Tổng Sát Thương'}
              </div>
              <div className="font-display text-2xl font-extrabold text-amber-300 tabular-nums mt-0.5">
                {hud.damageDealt}
              </div>
              {hud.combo >= 2 ? (
                <div className="mt-2 pt-2 border-t border-stone-800">
                  <div className="font-display text-xl font-extrabold text-amber-300">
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
              <div className="font-extrabold text-emerald-300">
                {isLocal2P ? 'Điều Khiển Player 1' : 'Phím Điều Khiển PC'}
              </div>
              <div className="flex justify-between">
                <span>Di chuyển</span>
                <span className="font-extrabold text-white">W A S D</span>
              </div>
              <div className="flex justify-between">
                <span>Né đòn</span>
                <span className="font-extrabold text-white">Space</span>
              </div>
              <div className="flex justify-between">
                <span>6 Kỹ năng</span>
                <span className="font-extrabold text-white">J K L U I O</span>
              </div>
            </div>
          </div>
        )}

        <canvas
          ref={canvasRef}
          className="max-w-full max-h-full w-auto h-auto aspect-[720/820] rounded-2xl shadow-2xl border-2 border-stone-900/50"
        />

        {/* Desktop Right Panel for Local 2P (P2 Stats & Numpad Legend) */}
        {isDesktop && isLocal2P && (
          <div className="hidden lg:flex flex-col gap-3 w-48 ml-3 shrink-0">
            <div className="rounded-2xl bg-stone-950/75 border-2 border-rose-700/60 p-3.5 text-amber-100 shadow-lg">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-rose-300">
                Player 2 · Sát Thương
              </div>
              <div className="font-display text-2xl font-extrabold text-rose-300 tabular-nums mt-0.5">
                {hud.p2DamageDealt}
              </div>
              {hud.p2Combo >= 2 ? (
                <div className="mt-2 pt-2 border-t border-stone-800 font-display text-xl font-extrabold text-rose-300">
                  COMBO x{hud.p2Combo}
                </div>
              ) : (
                <div className="mt-2 pt-2 border-t border-stone-800 text-[11px] text-stone-400">
                  Phối hợp Num 1–6 linh hoạt để áp đảo đối thủ!
                </div>
              )}
            </div>

            <div className="rounded-2xl bg-stone-950/70 border border-stone-800 p-3 text-[11px] text-stone-300 space-y-1">
              <div className="font-extrabold text-rose-300">Điều Khiển Player 2</div>
              <div className="flex justify-between">
                <span>Di chuyển</span>
                <span className="font-extrabold text-white">↑ ↓ ← →</span>
              </div>
              <div className="flex justify-between">
                <span>Né đòn</span>
                <span className="font-extrabold text-white">Num0 / R-Shift</span>
              </div>
              <div className="flex justify-between">
                <span>6 Kỹ năng</span>
                <span className="font-extrabold text-white">Numpad 1–6</span>
              </div>
            </div>
          </div>
        )}

        {/* Skill Cast Callout Banner */}
        {phase === 'FIGHTING' && hud.activeSkillBannerTimer > 0 && hud.activeSkillName && (
          <div className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 z-25">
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

      {/* ===================== BOTTOM CONTROLS ===================== */}
      {isLocal2P ? (
        /* LOCAL 2P DUAL 6-SKILL HOTBAR */
        <footer className="relative z-20 px-3 py-2 bg-gradient-to-t from-stone-950/95 via-stone-950/85 to-transparent">
          <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-2">
            {/* P1 6-Skill Hotbar */}
            <div className="flex items-center justify-center lg:justify-start gap-1.5 flex-wrap bg-stone-950/75 border border-emerald-700/60 rounded-2xl px-2.5 py-1.5">
              <span className="text-[10px] font-extrabold text-emerald-300 mr-1">P1</span>
              <button
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  inputManagerRef.current?.queuePlayerDodge(1);
                }}
                className={`px-2 py-1.5 rounded-xl border border-stone-900 text-[10px] font-extrabold flex items-center gap-1 ${
                  dodgeReady ? 'bg-sky-400 text-stone-950' : 'bg-stone-800 text-stone-400'
                }`}
              >
                <Wind className="w-3.5 h-3.5" />
                <span className="tabular-nums">{dodgeReady ? 'Space' : `${hud.dodgeCooldown.toFixed(1)}s`}</span>
              </button>
              {hud.skills.map((slot, idx) => {
                const def = p1SkillDefs[idx];
                const onCooldown = slot.cooldown > 0;
                const noCharges = slot.chargesRemaining !== null && slot.chargesRemaining <= 0;
                const lowEnergy = slot.energyCost > 0 && hud.playerEnergy < slot.energyCost;
                const ready = !onCooldown && !noCharges && !lowEnergy;
                return (
                  <button
                    key={`p1_${slot.id}`}
                    type="button"
                    title={def?.description || slot.name}
                    onClick={() => {
                      soundEngine.unlock();
                      inputManagerRef.current?.queuePlayerSkill(1, idx);
                    }}
                    className={`relative px-2 py-1 rounded-xl border border-stone-900 flex items-center gap-1.5 min-w-[74px] ${
                      ready ? 'text-stone-950' : 'bg-stone-800 text-stone-400 opacity-75'
                    }`}
                    style={ready ? {backgroundColor: slot.accentColor} : undefined}
                  >
                    <CharacterSkillIcon iconId={slot.iconId} className="w-3.5 h-3.5 shrink-0" />
                    <div className="text-left leading-tight min-w-0">
                      <div className="text-[9px] font-extrabold tabular-nums">
                        {slot.key} · {onCooldown ? `${slot.cooldown.toFixed(1)}s` : `${slot.energyCost}NL`}
                      </div>
                      <div className="text-[10px] font-display font-extrabold truncate max-w-[58px]">
                        {slot.name}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* P2 6-Skill Hotbar */}
            <div className="flex items-center justify-center lg:justify-end gap-1.5 flex-wrap bg-stone-950/75 border border-rose-700/60 rounded-2xl px-2.5 py-1.5">
              <span className="text-[10px] font-extrabold text-rose-300 mr-1">P2</span>
              {hud.p2Skills.map((slot, idx) => {
                const def = p2SkillDefs[idx];
                const onCooldown = slot.cooldown > 0;
                const noCharges = slot.chargesRemaining !== null && slot.chargesRemaining <= 0;
                const lowEnergy = slot.energyCost > 0 && hud.enemyEnergy < slot.energyCost;
                const ready = !onCooldown && !noCharges && !lowEnergy;
                return (
                  <button
                    key={`p2_${slot.id}`}
                    type="button"
                    title={def?.description || slot.name}
                    onClick={() => {
                      soundEngine.unlock();
                      inputManagerRef.current?.queuePlayerSkill(2, idx);
                    }}
                    className={`relative px-2 py-1 rounded-xl border border-stone-900 flex items-center gap-1.5 min-w-[74px] ${
                      ready ? 'text-stone-950' : 'bg-stone-800 text-stone-400 opacity-75'
                    }`}
                    style={ready ? {backgroundColor: slot.accentColor} : undefined}
                  >
                    <CharacterSkillIcon iconId={slot.iconId} className="w-3.5 h-3.5 shrink-0" />
                    <div className="text-left leading-tight min-w-0">
                      <div className="text-[9px] font-extrabold tabular-nums">
                        {P2_KEY_LABELS[idx]} · {onCooldown ? `${slot.cooldown.toFixed(1)}s` : `${slot.energyCost}NL`}
                      </div>
                      <div className="text-[10px] font-display font-extrabold truncate max-w-[58px]">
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
                className={`px-2 py-1.5 rounded-xl border border-stone-900 text-[10px] font-extrabold flex items-center gap-1 ${
                  p2DodgeReady ? 'bg-sky-400 text-stone-950' : 'bg-stone-800 text-stone-400'
                }`}
              >
                <Wind className="w-3.5 h-3.5" />
                <span className="tabular-nums">{p2DodgeReady ? 'Num0' : `${hud.p2DodgeCooldown.toFixed(1)}s`}</span>
              </button>
            </div>
          </div>
        </footer>
      ) : isDesktop ? (
        <footer className="relative z-20 px-4 py-2.5 bg-gradient-to-t from-stone-950/95 via-stone-950/85 to-transparent">
          <div className="max-w-6xl mx-auto flex items-center justify-center gap-2 flex-wrap">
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

            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                inputManagerRef.current?.queueDodge();
              }}
              className={`relative px-3 py-2 rounded-2xl border-2 border-stone-900 flex items-center gap-1.5 transition-all active:scale-95 ${
                dodgeReady
                  ? 'bg-sky-400 text-stone-950 shadow-[0_3px_0_#0c4a6e] hover:brightness-105'
                  : 'bg-stone-800 text-stone-400 opacity-75'
              }`}
            >
              <Wind className="w-4.5 h-4.5" />
              <div className="text-left">
                <div className="text-[9px] font-extrabold leading-none">SPACE</div>
                <div className="font-display text-xs font-extrabold tabular-nums">
                  {dodgeReady ? 'Né đòn' : `${hud.dodgeCooldown.toFixed(1)}s`}
                </div>
              </div>
            </button>

            {hud.skills.map((slot, idx) => {
              const def = p1SkillDefs[idx];
              const onCooldown = slot.cooldown > 0;
              const noCharges = slot.chargesRemaining !== null && slot.chargesRemaining <= 0;
              const lowEnergy = slot.energyCost > 0 && hud.playerEnergy < slot.energyCost;
              const ready = !onCooldown && !noCharges && !lowEnergy;
              const isUltimate = idx === 5;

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
                  className={`relative min-w-[96px] px-2.5 py-1.5 rounded-2xl border-2 flex items-center gap-2 transition-all active:scale-95 ${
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
                      <span className="text-[10px] font-extrabold tabular-nums">
                        {onCooldown
                          ? `${slot.cooldown.toFixed(1)}s`
                          : slot.energyCost === 0
                            ? '+NL'
                            : `${slot.energyCost}NL`}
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
      ) : (
        /* Mobile Multi-Touch Control Deck (AI Mode) */
        <div className="relative z-20 flex items-end justify-between px-3 pb-safe pt-1 bg-gradient-to-t from-stone-950/90 via-stone-950/50 to-transparent">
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

          <div className="flex flex-col items-end gap-1.5 pb-0.5">
            <div className="grid grid-cols-5 gap-1.5">
              {hud.skills.slice(1).map((slot, i) => {
                const idx = i + 1;
                const onCooldown = slot.cooldown > 0;
                const noCharges = slot.chargesRemaining !== null && slot.chargesRemaining <= 0;
                const lowEnergy = hud.playerEnergy < slot.energyCost;
                const ready = !onCooldown && !noCharges && !lowEnergy;
                const isUltimate = idx === 5;

                return (
                  <button
                    key={slot.id}
                    type="button"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      soundEngine.unlock();
                      inputManagerRef.current?.queueSkill(idx);
                    }}
                    aria-label={`${slot.key} – ${slot.name} (${slot.energyCost} năng lượng)`}
                    className={`relative w-11 h-11 rounded-full border-2 border-stone-900 shadow-[0_2px_0_#1c1917] flex items-center justify-center active:translate-y-0.5 active:scale-95 transition-all no-touch-scroll touch-none ${
                      ready
                        ? `text-stone-950 ring-2 ${isUltimate ? 'ring-amber-300' : 'ring-white/75'} brightness-105`
                        : 'bg-stone-800/90 text-stone-400 opacity-65'
                    }`}
                    style={ready ? {backgroundColor: slot.accentColor} : undefined}
                  >
                    <CharacterSkillIcon iconId={slot.iconId} className="w-5 h-5" />
                    <CooldownCircle remaining={slot.cooldown} total={slot.cooldownMax} size={44} />

                    {onCooldown && (
                      <span className="absolute inset-0 rounded-full bg-stone-950/70 flex items-center justify-center text-[10px] font-extrabold text-white tabular-nums">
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
                  className={`relative w-13 h-13 rounded-full border-2 border-stone-900 shadow-[0_3px_0_#1c1917] flex items-center justify-center active:translate-y-0.5 active:scale-95 transition-all no-touch-scroll touch-none ${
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

              {(() => {
                const jSlot = hud.skills[0];
                const jCooldown = jSlot?.cooldown ?? hud.attackCooldown;
                return (
                  <div className="flex flex-col items-center">
                    <button
                      type="button"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        soundEngine.unlock();
                        inputManagerRef.current?.queueSkill(0);
                      }}
                      className="relative w-16 h-16 rounded-full bg-gradient-to-br from-rose-500 to-red-600 text-white border-3 border-stone-900 shadow-[0_4px_0_#1c1917] flex items-center justify-center active:translate-y-1 active:scale-95 transition-all no-touch-scroll touch-none"
                      aria-label={jSlot?.name || 'Đánh thường'}
                    >
                      {jSlot ? (
                        <CharacterSkillIcon iconId={jSlot.iconId} className="w-7 h-7" />
                      ) : (
                        <Swords className="w-7 h-7" />
                      )}
                      {jCooldown > 0 && (
                        <CooldownCircle remaining={jCooldown} total={jSlot?.cooldownMax || 0.4} size={64} />
                      )}
                    </button>
                    <span className="mt-0.5 text-[10px] font-extrabold text-rose-200 max-w-[74px] truncate">
                      {jSlot?.name || 'Đánh'}
                    </span>
                  </div>
                );
              })()}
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
              {activeMap.name} · {isLocal2P ? 'Đấu 2 Người' : `AI ${diffDef.name}`} ·{' '}
              {playerRooster.name} vs {enemyRooster.name}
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

            {!isLocal2P && (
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
            )}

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
              {onChangeSetup && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    soundEngine.stopMusic();
                    onChangeSetup();
                  }}
                  className="w-full py-2.5 rounded-2xl bg-sky-100 text-sky-900 font-extrabold text-sm border-2 border-stone-900 flex items-center justify-center gap-2"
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
          <div className="w-full max-w-md rounded-3xl bg-[#FEF3C7] border-3 border-stone-900 shadow-[0_8px_0_#1c1917] p-5 text-stone-900">
            {matchResult.mode === 'LOCAL_2P' ? (
              /* LOCAL 2 PLAYER RESULT BOARD */
              <>
                <div className="flex flex-col items-center text-center">
                  <div
                    className={`w-14 h-14 rounded-2xl border-2 border-stone-900 flex items-center justify-center mb-2 text-white ${
                      matchResult.winnerId === 'player' ? 'bg-emerald-500' : 'bg-rose-500'
                    }`}
                  >
                    <Trophy className="w-8 h-8" />
                  </div>
                  <h2
                    className={`font-display text-3xl font-extrabold ${
                      matchResult.winnerId === 'player' ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {matchResult.winnerId === 'player'
                      ? 'PLAYER 1 CHIẾN THẮNG!'
                      : 'PLAYER 2 CHIẾN THẮNG!'}
                  </h2>
                  <p className="text-xs font-semibold text-stone-600 mt-0.5">
                    {activeMap.name} ·{' '}
                    {matchResult.winnerId === 'player' ? playerRooster.name : enemyRooster.name}{' '}
                    giành chiến thắng sau {matchResult.stats.durationSec.toFixed(1)}s
                  </p>

                  <div className="my-2">
                    <RoosterPreview
                      rooster={matchResult.winnerId === 'player' ? playerRooster : enemyRooster}
                      size={74}
                      animate={true}
                    />
                  </div>
                </div>

                {/* P1 vs P2 Comparison Scoreboard */}
                <div className="rounded-2xl bg-white/85 border border-amber-300 p-3 mb-3 text-xs space-y-1.5">
                  <div className="grid grid-cols-3 font-extrabold text-stone-700 pb-1 border-b border-amber-200">
                    <span className="text-emerald-700">P1 ({playerRooster.name})</span>
                    <span className="text-center text-stone-500">Chỉ Số</span>
                    <span className="text-right text-rose-700">P2 ({enemyRooster.name})</span>
                  </div>
                  <div className="grid grid-cols-3 tabular-nums">
                    <span className="font-bold">{matchResult.stats.damageDealt}</span>
                    <span className="text-center text-stone-600">Sát thương</span>
                    <span className="text-right font-bold">{matchResult.stats.p2DamageDealt}</span>
                  </div>
                  <div className="grid grid-cols-3 tabular-nums">
                    <span className="font-bold">{matchResult.stats.hitsLanded}</span>
                    <span className="text-center text-stone-600">Đòn trúng</span>
                    <span className="text-right font-bold">{matchResult.stats.p2HitsLanded}</span>
                  </div>
                  <div className="grid grid-cols-3 tabular-nums">
                    <span className="font-bold">{matchResult.stats.skillsUsed}</span>
                    <span className="text-center text-stone-600">Tuyệt kỹ</span>
                    <span className="text-right font-bold">{matchResult.stats.p2SkillsUsed}</span>
                  </div>
                  <div className="grid grid-cols-3 tabular-nums">
                    <span className="font-bold">x{matchResult.stats.maxCombo}</span>
                    <span className="text-center text-stone-600">Combo tối đa</span>
                    <span className="text-right font-bold">x{matchResult.stats.p2MaxCombo}</span>
                  </div>
                  <div className="grid grid-cols-3 tabular-nums">
                    <span className="font-bold">{matchResult.playerHpPercent}%</span>
                    <span className="text-center text-stone-600">HP còn lại</span>
                    <span className="text-right font-bold">{matchResult.p2HpPercent ?? 0}%</span>
                  </div>
                </div>
              </>
            ) : (
              /* PLAYER VS AI RESULT BOARD */
              <>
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
              </>
            )}

            {confirmRestartKey && (
              <div className="mb-3 rounded-xl bg-amber-200 border-2 border-stone-900 px-3 py-2 text-center text-xs font-extrabold text-stone-950">
                Xác nhận chơi lại? Nhấn phím R hoặc Enter lần nữa để bắt đầu!
              </div>
            )}

            <div className={`grid gap-2 ${onChangeSetup ? 'grid-cols-3' : 'grid-cols-2'}`}>
              <button
                type="button"
                onClick={handleRestart}
                className="py-3 px-3 rounded-2xl bg-emerald-500 text-white font-extrabold text-xs sm:text-sm border-2 border-stone-900 shadow-[0_3px_0_#1c1917] flex items-center justify-center gap-1 active:translate-y-0.5 whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4 shrink-0" />
                <span>Chơi Lại</span>
              </button>
              {onChangeSetup && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onChangeSetup();
                  }}
                  className="py-3 px-3 rounded-2xl bg-sky-500 text-white font-extrabold text-xs sm:text-sm border-2 border-stone-900 shadow-[0_3px_0_#1c1917] flex items-center justify-center gap-1 active:translate-y-0.5 whitespace-nowrap"
                >
                  <Users className="w-4 h-4 shrink-0" />
                  <span>{isLocal2P ? 'Đổi Gà' : 'Đổi Chế Độ'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onExitToMenu();
                }}
                className="py-3 px-3 rounded-2xl bg-amber-400 text-stone-900 font-extrabold text-xs sm:text-sm border-2 border-stone-900 shadow-[0_3px_0_#1c1917] flex items-center justify-center gap-1 active:translate-y-0.5 whitespace-nowrap"
              >
                <Home className="w-4 h-4 shrink-0" />
                <span>Về Menu</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
