import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Pause, Play, RotateCcw, Shield, Sparkles, Swords, Volume2, VolumeX, Wind, Home, Trophy} from 'lucide-react';
import {soundEngine} from '../audio/soundEngine';
import {ROOSTERS} from '../data/roosters';
import {
  ArenaWorld,
  createArenaWorld,
  InputState,
  stepArenaWorld,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from '../game/engine';
import {renderArenaWorld} from '../game/renderer';
import {
  ArenaTier,
  GameSettings,
  MatchPhase,
  MatchResult,
  RoosterDefinition,
  RoosterUpgrades,
} from '../types/game';
import {RoosterPreview} from './RoosterPreview';

interface ArenaScreenProps {
  playerRooster: RoosterDefinition;
  playerUpgrades: RoosterUpgrades;
  tier: ArenaTier;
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
  enemyHp: number;
  enemyMaxHp: number;
  enemyEnergy: number;
  enemyMaxEnergy: number;
  dodgeCooldown: number;
  dodgeCooldownMax: number;
  skillCooldown: number;
  skillCooldownMax: number;
  skillCost: number;
  combo: number;
  aiState: string;
}

function pickEnemyRooster(playerId: string, tierOrder: number): RoosterDefinition {
  const pool = ROOSTERS.filter((r) => r.id !== playerId);
  const index = (tierOrder - 1 + Math.floor(Math.random() * pool.length)) % pool.length;
  return pool[index];
}

export function ArenaScreen({
  playerRooster,
  playerUpgrades,
  tier,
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
  const [enemyRooster, setEnemyRooster] = useState<RoosterDefinition>(() =>
    pickEnemyRooster(playerRooster.id, tier.difficultyOrder)
  );

  // Input refs for zero-latency 60fps reading
  const joyVecRef = useRef<{x: number; y: number}>({x: 0, y: 0});
  const joyPointerIdRef = useRef<number | null>(null);
  const joyOriginRef = useRef<{x: number; y: number}>({x: 0, y: 0});
  const [joyKnob, setJoyKnob] = useState<{x: number; y: number; active: boolean}>({
    x: 0,
    y: 0,
    active: false,
  });

  const keysRef = useRef<Set<string>>(new Set());
  const queuedActionsRef = useRef<{attack: boolean; dodge: boolean; skill: boolean}>({
    attack: false,
    dodge: false,
    skill: false,
  });

  const [hud, setHud] = useState<HudSnapshot>({
    playerHp: 100,
    playerMaxHp: 100,
    playerEnergy: 30,
    playerMaxEnergy: 100,
    enemyHp: 100,
    enemyMaxHp: 100,
    enemyEnergy: 30,
    enemyMaxEnergy: 100,
    dodgeCooldown: 0,
    dodgeCooldownMax: 1.5,
    skillCooldown: 0,
    skillCooldownMax: playerRooster.skill.cooldown,
    skillCost: playerRooster.skill.energyCost,
    combo: 0,
    aiState: 'PATROL',
  });

  const initMatch = useCallback(
    (nextEnemy?: RoosterDefinition) => {
      const opponent = nextEnemy || pickEnemyRooster(playerRooster.id, tier.difficultyOrder);
      setEnemyRooster(opponent);
      const w = createArenaWorld(
        playerRooster,
        playerUpgrades,
        opponent,
        tier,
        settings.quality,
        settings.vibration
      );
      worldRef.current = w;
      phaseRef.current = 'COUNTDOWN';
      countdownRef.current = 2.6;
      lastCountdownIntRef.current = 4;
      setPhase('COUNTDOWN');
      setCountdownText('3');
      setMatchResult(null);
      queuedActionsRef.current = {attack: false, dodge: false, skill: false};
      setHud({
        playerHp: w.player.hp,
        playerMaxHp: w.player.maxHp,
        playerEnergy: w.player.energy,
        playerMaxEnergy: w.player.maxEnergy,
        enemyHp: w.enemy.hp,
        enemyMaxHp: w.enemy.maxHp,
        enemyEnergy: w.enemy.energy,
        enemyMaxEnergy: w.enemy.maxEnergy,
        dodgeCooldown: 0,
        dodgeCooldownMax: w.player.dodgeCooldownMax,
        skillCooldown: 0,
        skillCooldownMax: w.player.skillCooldownMax,
        skillCost: w.player.rooster.skill.energyCost,
        combo: 0,
        aiState: 'PATROL',
      });
    },
    [playerRooster, playerUpgrades, tier, settings.quality, settings.vibration]
  );

  // Initialize match on mount
  useEffect(() => {
    initMatch(enemyRooster);
    soundEngine.startArenaMusic();
    return () => {
      soundEngine.stopMusic();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync live settings into world & sound engine
  useEffect(() => {
    soundEngine.applySettings(settings);
    if (worldRef.current) {
      worldRef.current.quality = settings.quality;
      worldRef.current.vibrationEnabled = settings.vibration;
    }
    if (phaseRef.current === 'FIGHTING' && settings.musicVolume > 0.01) {
      soundEngine.startArenaMusic();
    }
  }, [settings]);

  // Keyboard support for desktop play/testing
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
        e.preventDefault();
      }
      keysRef.current.add(k);

      if (k === 'j' || k === ' ') {
        queuedActionsRef.current.attack = true;
      } else if (k === 'k' || k === 'shift') {
        queuedActionsRef.current.dodge = true;
      } else if (k === 'l' || k === 'e') {
        queuedActionsRef.current.skill = true;
      } else if (k === 'escape' || k === 'p') {
        if (phaseRef.current === 'FIGHTING') {
          phaseRef.current = 'PAUSED';
          setPhase('PAUSED');
          soundEngine.stopMusic();
        } else if (phaseRef.current === 'PAUSED') {
          phaseRef.current = 'FIGHTING';
          setPhase('FIGHTING');
          soundEngine.startArenaMusic();
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  // Main requestAnimationFrame Game Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, settings.quality === 'low' ? 1.25 : 2);
    canvas.width = WORLD_WIDTH * dpr;
    canvas.height = WORLD_HEIGHT * dpr;

    let rafId = 0;
    let lastTime = performance.now();
    let hudSyncAccum = 0;

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      const world = worldRef.current;
      if (world) {
        if (phaseRef.current === 'COUNTDOWN') {
          countdownRef.current -= dt;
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
          }
        } else if (phaseRef.current === 'FIGHTING') {
          // Combine joystick + keyboard movement
          let mx = joyVecRef.current.x;
          let my = joyVecRef.current.y;
          const keys = keysRef.current;
          if (keys.has('w') || keys.has('arrowup')) my -= 1;
          if (keys.has('s') || keys.has('arrowdown')) my += 1;
          if (keys.has('a') || keys.has('arrowleft')) mx -= 1;
          if (keys.has('d') || keys.has('arrowright')) mx += 1;
          const len = Math.hypot(mx, my);
          if (len > 1) {
            mx /= len;
            my /= len;
          }

          const input: InputState = {
            moveX: mx,
            moveY: my,
            attackQueued: queuedActionsRef.current.attack,
            dodgeQueued: queuedActionsRef.current.dodge,
            skillQueued: queuedActionsRef.current.skill,
          };
          queuedActionsRef.current.attack = false;
          queuedActionsRef.current.dodge = false;
          queuedActionsRef.current.skill = false;

          stepArenaWorld(world, input, dt);

          // Check win/loss transition
          if (world.winner) {
            phaseRef.current = 'FINISHED';
            setPhase('FINISHED');
            soundEngine.stopMusic();

            const victory = world.winner === 'player';
            const hpPct = Math.round((world.player.hp / world.player.maxHp) * 100);
            const coinsEarned = victory
              ? Math.round(tier.rewardCoins + (hpPct >= 60 ? 25 : 0) + Math.min(35, world.stats.maxCombo * 4))
              : Math.round(tier.rewardCoins * 0.35);
            const xpEarned = victory
              ? tier.rewardXp
              : Math.round(tier.rewardXp * 0.4);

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
            });
            setMatchResult(finalized);
          }
        }

        // Render frame
        ctx.save();
        ctx.scale(dpr, dpr);
        renderArenaWorld(ctx, world);
        ctx.restore();

        // Sync React HUD at ~15fps to keep React renders light on Android
        hudSyncAccum += dt;
        if (hudSyncAccum >= 0.065 || world.winner) {
          hudSyncAccum = 0;
          setHud({
            playerHp: world.player.hp,
            playerMaxHp: world.player.maxHp,
            playerEnergy: world.player.energy,
            playerMaxEnergy: world.player.maxEnergy,
            enemyHp: world.enemy.hp,
            enemyMaxHp: world.enemy.maxHp,
            enemyEnergy: world.enemy.energy,
            enemyMaxEnergy: world.enemy.maxEnergy,
            dodgeCooldown: world.player.dodgeCooldown,
            dodgeCooldownMax: world.player.dodgeCooldownMax,
            skillCooldown: world.player.skillCooldown,
            skillCooldownMax: world.player.skillCooldownMax,
            skillCost: world.player.rooster.skill.energyCost,
            combo: world.player.comboCount,
            aiState: world.enemy.aiState,
          });
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [settings.quality, tier]);

  // Virtual Joystick Multi-touch Pointer Handlers
  const maxJoyRadius = 42;

  const handleJoyPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    soundEngine.unlock();
    if (joyPointerIdRef.current !== null) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    joyPointerIdRef.current = e.pointerId;
    joyOriginRef.current = {x: cx, y: cy};
    e.currentTarget.setPointerCapture(e.pointerId);
    updateJoystick(e.clientX, e.clientY);
  };

  const updateJoystick = (clientX: number, clientY: number) => {
    const dx = clientX - joyOriginRef.current.x;
    const dy = clientY - joyOriginRef.current.y;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(dist, maxJoyRadius);
    const angle = Math.atan2(dy, dx);
    const kx = dist > 2 ? Math.cos(angle) * clampedDist : 0;
    const ky = dist > 2 ? Math.sin(angle) * clampedDist : 0;

    joyVecRef.current = {
      x: kx / maxJoyRadius,
      y: ky / maxJoyRadius,
    };
    setJoyKnob({x: kx, y: ky, active: true});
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
    joyVecRef.current = {x: 0, y: 0};
    setJoyKnob({x: 0, y: 0, active: false});
  };

  const handlePauseToggle = () => {
    soundEngine.playClick();
    if (phase === 'FIGHTING') {
      phaseRef.current = 'PAUSED';
      setPhase('PAUSED');
      soundEngine.stopMusic();
    } else if (phase === 'PAUSED') {
      phaseRef.current = 'FIGHTING';
      setPhase('FIGHTING');
      soundEngine.startArenaMusic();
    }
  };

  const handleRestart = () => {
    soundEngine.playClick();
    initMatch();
    soundEngine.startArenaMusic();
  };

  const skillReady = hud.skillCooldown <= 0 && hud.playerEnergy >= hud.skillCost;
  const dodgeReady = hud.dodgeCooldown <= 0;

  return (
    <div className="relative flex flex-col w-full h-full bg-[#243c19] no-touch-scroll overflow-hidden select-none">
      {/* Top Compact Combat HUD */}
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
                className="h-full bg-gradient-to-r from-emerald-500 to-lime-400 transition-[width] duration-100"
                style={{width: `${Math.max(0, (hud.playerHp / hud.playerMaxHp) * 100)}%`}}
              />
            </div>
            <div className="mt-1 h-1.5 bg-stone-900/80 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-sky-400 to-amber-300 transition-[width] duration-100"
                style={{width: `${Math.max(0, (hud.playerEnergy / hud.playerMaxEnergy) * 100)}%`}}
              />
            </div>
          </div>

          {/* Center Pause & Tier */}
          <div className="flex flex-col items-center shrink-0 px-1">
            <button
              type="button"
              onClick={handlePauseToggle}
              aria-label="Tạm dừng"
              className="w-10 h-10 rounded-xl bg-amber-400 text-stone-900 border-2 border-stone-900 shadow-[0_2px_0_#1c1917] flex items-center justify-center active:translate-y-0.5 transition-transform"
            >
              <Pause className="w-5 h-5 fill-current" />
            </button>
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

        {/* Combo & Arena sub-strip */}
        <div className="flex items-center justify-between mt-1 text-[11px] font-semibold text-amber-200/90">
          <span>{tier.name}</span>
          {hud.combo >= 2 && (
            <span className="font-display text-sm font-extrabold text-amber-300 drop-shadow">
              Combo x{hud.combo}!
            </span>
          )}
        </div>
      </header>

      {/* Main Arena Canvas Viewport - Always fits full circular arena in frame */}
      <div className="relative flex-1 flex items-center justify-center min-h-0 px-1">
        <canvas
          ref={canvasRef}
          className="max-w-full max-h-full w-auto h-auto aspect-[720/820] rounded-2xl shadow-inner"
        />

        {/* Countdown Overlay */}
        {phase === 'COUNTDOWN' && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="px-8 py-4 rounded-3xl bg-stone-950/75 border-2 border-amber-400 text-center animate-bounce">
              <p className="text-xs font-bold text-amber-200 mb-1">
                {playerRooster.name} vs {enemyRooster.name}
              </p>
              <div className="font-display text-6xl font-extrabold text-amber-300 drop-shadow-[0_4px_0_#78350f]">
                {countdownText}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Ergonomic Multi-Touch Control Deck */}
      <div className="relative z-20 flex items-end justify-between px-4 pb-safe pt-2 bg-gradient-to-t from-stone-950/85 via-stone-950/45 to-transparent">
        {/* Left Virtual Joystick */}
        <div className="flex flex-col items-center">
          <div
            onPointerDown={handleJoyPointerDown}
            onPointerMove={handleJoyPointerMove}
            onPointerUp={handleJoyPointerUp}
            onPointerCancel={handleJoyPointerUp}
            className="relative w-32 h-32 rounded-full bg-stone-900/55 border-2 border-amber-200/35 backdrop-blur-xs flex items-center justify-center no-touch-scroll touch-none"
            aria-label="Joystick di chuyển"
          >
            {/* Crosshair guides */}
            <div className="absolute inset-4 rounded-full border border-dashed border-amber-200/20 pointer-events-none" />
            <div
              className={`w-14 h-14 rounded-full border-2 border-stone-900 shadow-lg pointer-events-none transition-transform duration-75 ${
                joyKnob.active ? 'bg-amber-400 scale-105' : 'bg-amber-300/90'
              }`}
              style={{
                transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)`,
              }}
            >
              <div className="w-5 h-5 rounded-full bg-white/45 m-2" />
            </div>
          </div>
          <span className="mt-1 text-[10px] font-bold text-amber-100/80">Di chuyển</span>
        </div>

        {/* Right Action Buttons Cluster (Thumb Arc) */}
        <div className="relative flex items-end gap-3 pb-1">
          {/* Dodge Button */}
          <div className="flex flex-col items-center mb-2">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                soundEngine.unlock();
                queuedActionsRef.current.dodge = true;
              }}
              className={`relative w-15 h-15 rounded-full border-2 border-stone-900 shadow-[0_3px_0_#1c1917] flex flex-col items-center justify-center active:translate-y-0.5 transition-all no-touch-scroll ${
                dodgeReady
                  ? 'bg-sky-400 text-stone-950'
                  : 'bg-stone-700 text-stone-300 opacity-80'
              }`}
              aria-label="Né tránh"
            >
              <Wind className="w-6 h-6" />
              {!dodgeReady && (
                <span className="absolute inset-0 rounded-full bg-stone-950/65 flex items-center justify-center text-xs font-extrabold text-white tabular-nums">
                  {hud.dodgeCooldown.toFixed(1)}
                </span>
              )}
            </button>
            <span className="mt-1 text-[10px] font-bold text-sky-200">Né</span>
          </div>

          {/* Special Skill Button */}
          <div className="flex flex-col items-center mb-7">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                soundEngine.unlock();
                queuedActionsRef.current.skill = true;
              }}
              className={`relative w-17 h-17 rounded-full border-2 border-stone-900 shadow-[0_3px_0_#1c1917] flex flex-col items-center justify-center active:translate-y-0.5 transition-all no-touch-scroll ${
                skillReady
                  ? 'bg-gradient-to-br from-amber-300 to-orange-500 text-stone-950 ring-4 ring-amber-300/40'
                  : 'bg-stone-800 text-stone-400'
              }`}
              aria-label={`Kỹ năng: ${playerRooster.skill.name}`}
            >
              <Sparkles className="w-7 h-7" />
              {hud.skillCooldown > 0 ? (
                <span className="absolute inset-0 rounded-full bg-stone-950/70 flex items-center justify-center text-xs font-extrabold text-white tabular-nums">
                  {hud.skillCooldown.toFixed(1)}
                </span>
              ) : hud.playerEnergy < hud.skillCost ? (
                <span className="text-[10px] font-extrabold tabular-nums">
                  {Math.floor(hud.playerEnergy)}/{hud.skillCost}
                </span>
              ) : null}
            </button>
            <span className="mt-1 text-[10px] font-bold text-amber-300">Kỹ năng</span>
          </div>

          {/* Basic Attack Button */}
          <div className="flex flex-col items-center">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                soundEngine.unlock();
                queuedActionsRef.current.attack = true;
              }}
              className="w-20 h-20 rounded-full bg-gradient-to-br from-rose-500 to-red-600 text-white border-3 border-stone-900 shadow-[0_4px_0_#1c1917] flex flex-col items-center justify-center active:translate-y-1 active:scale-95 transition-all no-touch-scroll"
              aria-label="Đánh thường"
            >
              <Swords className="w-8 h-8" />
            </button>
            <span className="mt-1 text-[11px] font-extrabold text-rose-200">Đánh</span>
          </div>
        </div>
      </div>

      {/* Pause Overlay Modal */}
      {phase === 'PAUSED' && (
        <div className="absolute inset-0 z-40 bg-stone-950/75 backdrop-blur-sm flex items-center justify-center p-5">
          <div className="w-full max-w-xs rounded-3xl bg-[#FEF3C7] border-3 border-stone-900 shadow-[0_6px_0_#1c1917] p-5 text-stone-900">
            <h2 className="font-display text-2xl font-extrabold text-center mb-1">
              Tạm Dừng Trận Đấu
            </h2>
            <p className="text-xs text-center text-stone-600 mb-4">
              {tier.name} · {playerRooster.name} vs {enemyRooster.name}
            </p>

            {/* Quick Audio Toggles */}
            <div className="grid grid-cols-2 gap-2 mb-4">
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

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handlePauseToggle}
                className="w-full py-3 rounded-2xl bg-emerald-500 text-white font-extrabold text-sm border-2 border-stone-900 shadow-[0_3px_0_#1c1917] flex items-center justify-center gap-2 active:translate-y-0.5"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Tiếp Tục Chiến Đấu</span>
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

      {/* Match Finished Result Modal */}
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
                {matchResult.tierName} · Đấu với {matchResult.enemyRoosterName}
              </p>

              <div className="my-2">
                <RoosterPreview
                  rooster={matchResult.victory ? playerRooster : enemyRooster}
                  size={78}
                  animate={true}
                />
              </div>
            </div>

            {/* Rewards Row */}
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

            {/* Match Statistics */}
            <div className="rounded-2xl bg-white/70 border border-amber-200 p-3 mb-4 text-xs space-y-1.5">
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

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleRestart}
                className="py-3 px-4 rounded-2xl bg-emerald-500 text-white font-extrabold text-sm border-2 border-stone-900 shadow-[0_3px_0_#1c1917] flex items-center justify-center gap-1.5 active:translate-y-0.5"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Chơi Lại</span>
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
