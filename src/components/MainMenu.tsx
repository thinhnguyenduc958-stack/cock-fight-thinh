import {useEffect, useState} from 'react';
import {
  BookOpen,
  Coins,
  Download,
  Globe,
  HelpCircle,
  Info,
  ListChecks,
  MapPin,
  Monitor,
  Play,
  Settings,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Swords,
  Trophy,
  UserCheck,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {soundEngine} from '../audio/soundEngine';
import {getClaimableMissionsCount, getXpForNextLevel} from '../data/progression';
import {AI_DIFFICULTIES, AI_DIFFICULTY_MAP, ARENA_MAPS, ARENA_TIERS, ROOSTER_MAP} from '../data/roosters';
import {getRoosterSkills} from '../game/skills/registry';
import {isTextInputFocused, ResolvedLayout} from '../hooks/useDeviceLayout';
import {usePWAInstall} from '../hooks/usePWAInstall';
import {
  AIDifficulty,
  ArenaMapId,
  GameSettings,
  PlayerProfileSummary,
  PlayerProgress,
  ScreenId,
} from '../types/game';
import {DownloadModal} from './DownloadModal';
import {HeroInfoModal} from './HeroInfoModal';
import {ProfileModal} from './ProfileModal';
import {RoosterPreview} from './RoosterPreview';

interface MainMenuProps {
  progress: PlayerProgress;
  profiles: PlayerProfileSummary[];
  layout: ResolvedLayout;
  onNavigate: (screen: ScreenId) => void;
  onSelectTier: (tierId: string) => void;
  onSelectAIDifficulty?: (diff: AIDifficulty) => void;
  onSelectMap: (mapId: ArenaMapId) => void;
  onUpdateSettings: (partial: Partial<GameSettings>) => void;
  onStartBattle: () => void;
  onOpenModeSelect?: () => void;
  onStartLocal2P?: () => void;
  onCreateProfile: (username: string) => void;
  onSwitchProfile: (playerId: string) => void;
  onRenameProfile: (newUsername: string) => void;
  onDeleteProfile: (playerId: string) => void;
}

export function MainMenu({
  progress,
  profiles,
  layout,
  onNavigate,
  onSelectTier,
  onSelectAIDifficulty,
  onSelectMap,
  onUpdateSettings,
  onStartBattle,
  onOpenModeSelect,
  onStartLocal2P,
  onCreateProfile,
  onSwitchProfile,
  onRenameProfile,
  onDeleteProfile,
}: MainMenuProps) {
  const [showDownloadModal, setShowDownloadModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showHeroInfoModal, setShowHeroInfoModal] = useState(false);
  const {isInstallable, isInstalled, platform, isEmbedded, triggerInstall} = usePWAInstall();

  const selectedRooster = ROOSTER_MAP[progress.selectedRoosterId] || ROOSTER_MAP.pyro;
  const selectedSkinId = progress.equippedSkins?.[selectedRooster.id] || 'default';
  const selectedTier =
    ARENA_TIERS.find((t) => t.id === progress.selectedTierId) || ARENA_TIERS[0];
  const selectedAIDifficulty = progress.selectedAIDifficulty || 'NORMAL';
  const activeDiff = AI_DIFFICULTY_MAP[selectedAIDifficulty] || AI_DIFFICULTY_MAP.NORMAL;
  const selectedMap = ARENA_MAPS.find((m) => m.id === progress.selectedMapId) || ARENA_MAPS[0];
  const xpNeeded = getXpForNextLevel(progress.level);
  const xpPct = Math.min(100, Math.round((progress.xp / xpNeeded) * 100));
  const claimableCount = getClaimableMissionsCount(progress);
  const isDesktop = layout === 'desktop';

  const handlePrimaryPlay = () => {
    if (onOpenModeSelect) {
      onOpenModeSelect();
    } else {
      onStartBattle();
    }
  };

  // Enter key confirms Play Now when no modal/input is active
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showDownloadModal || showProfileModal || isTextInputFocused(e.target)) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        soundEngine.unlock();
        soundEngine.playClick();
        onStartBattle();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showDownloadModal, showProfileModal, onStartBattle]);

  const unlockAndPlayMenuMusic = () => {
    soundEngine.unlock();
    if (progress.settings.musicVolume > 0.01) {
      soundEngine.startMenuMusic();
    }
  };

  const navCards: {
    id: ScreenId;
    label: string;
    sublabel: string;
    icon: typeof Users;
    accent: string;
    badge?: number;
  }[] = [
    {
      id: 'ROOSTER_SELECT',
      label: 'CHARACTER SELECTION',
      sublabel: 'Chọn Chiến Kê',
      icon: Users,
      accent: 'from-sky-400 to-blue-600 text-white',
    },
    {
      id: 'SKILL_UPGRADE',
      label: 'SKILL UPGRADE',
      sublabel: 'Nâng Cấp Kỹ Năng',
      icon: Sparkles,
      accent: 'from-amber-400 to-orange-500 text-stone-950',
    },
    {
      id: 'SHOP',
      label: 'SHOP',
      sublabel: 'Cửa Hàng & Chỉ Số',
      icon: ShoppingBag,
      accent: 'from-yellow-300 to-amber-500 text-stone-950',
    },
    {
      id: 'MISSIONS',
      label: 'MISSIONS',
      sublabel: 'Nhiệm Vụ & Thành Tích',
      icon: ListChecks,
      accent: 'from-rose-400 to-pink-600 text-white',
      badge: claimableCount,
    },
    {
      id: 'COLLECTION',
      label: 'COLLECTION',
      sublabel: 'Bộ Sưu Tập Gà',
      icon: BookOpen,
      accent: 'from-emerald-400 to-teal-600 text-white',
    },
    {
      id: 'HOW_TO_PLAY',
      label: 'HOW TO PLAY',
      sublabel: 'Hướng Dẫn Chơi',
      icon: HelpCircle,
      accent: 'from-violet-400 to-indigo-600 text-white',
    },
    {
      id: 'SETTINGS',
      label: 'SETTINGS',
      sublabel: 'Cài Đặt & Dữ Liệu',
      icon: Settings,
      accent: 'from-stone-200 to-stone-400 text-stone-900',
    },
  ];

  return (
    <div
      onPointerDown={unlockAndPlayMenuMusic}
      className="relative flex flex-col w-full h-full bg-gradient-to-br from-[#1b140d] via-[#2c1d11] to-[#121c12] text-stone-900 overflow-hidden"
    >
      {/* Animated AAA Ambient Backdrop Glows */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-24 -left-24 w-80 h-80 rounded-full bg-orange-500/20 blur-3xl animate-pulse" />
        <div className="absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-amber-400/15 blur-3xl" />
      </div>

      {/* ===================== TOP COMMAND BAR ===================== */}
      <header className="relative z-10 px-4 sm:px-6 pt-safe pb-2 bg-stone-950/75 border-b-2 border-amber-500/40 backdrop-blur-md">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
          {/* Player Level + Profile Switcher */}
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-b from-amber-400 to-orange-600 border-2 border-stone-900 shadow-[0_2px_0_#000] flex items-center justify-center font-display text-base font-extrabold text-white shrink-0">
              Lv.{progress.level}
            </div>
            <div className="min-w-0">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setShowProfileModal(true);
                }}
                className="flex items-center gap-1.5 text-xs font-extrabold text-amber-100 hover:text-amber-300 max-w-[155px] transition-colors"
                title="Đổi hoặc tạo hồ sơ người chơi"
              >
                <UserCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span className="truncate">{progress.username}</span>
              </button>
              <div className="w-24 sm:w-32 h-2 bg-stone-800 rounded-full overflow-hidden mt-1 border border-stone-700">
                <div
                  className="h-full bg-gradient-to-r from-emerald-400 to-lime-400 transition-[width] duration-300"
                  style={{width: `${xpPct}%`}}
                />
              </div>
            </div>
          </div>

          {/* Right Quick Actions: Audio, Layout Switch, Coins, Download */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                const muted = progress.settings.musicVolume <= 0.01 && progress.settings.sfxVolume <= 0.01;
                const nextMusic = muted ? 0.45 : 0;
                const nextSfx = muted ? 0.75 : 0;
                onUpdateSettings({
                  musicVolume: nextMusic,
                  sfxVolume: nextSfx,
                });
                if (muted) {
                  soundEngine.applySettings({
                    ...progress.settings,
                    musicVolume: nextMusic,
                    sfxVolume: nextSfx,
                  });
                  soundEngine.startMenuMusic();
                }
              }}
              aria-label="Bật tắt âm thanh"
              className="w-9 h-9 rounded-xl bg-stone-800 text-amber-200 border border-stone-600 hover:bg-stone-700 flex items-center justify-center transition-colors"
            >
              {progress.settings.musicVolume > 0.01 || progress.settings.sfxVolume > 0.01 ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <VolumeX className="w-4 h-4 text-rose-400" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onUpdateSettings({layoutMode: isDesktop ? 'mobile' : 'desktop'});
              }}
              title="Chuyển giao diện PC / Mobile"
              className="px-2.5 h-9 rounded-xl bg-stone-800 text-sky-300 border border-stone-600 hover:bg-stone-700 flex items-center gap-1 text-[11px] font-extrabold transition-colors"
            >
              {isDesktop ? <Monitor className="w-3.5 h-3.5" /> : <Smartphone className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{isDesktop ? 'PC' : 'Mobile'}</span>
            </button>

            {!isInstalled && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setShowDownloadModal(true);
                }}
                className="px-2.5 h-9 rounded-xl bg-sky-600 hover:bg-sky-500 text-white border border-stone-900 flex items-center gap-1 text-[11px] font-extrabold shadow-[0_2px_0_#000] transition-all"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Tải Game</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onNavigate('SHOP');
              }}
              className="flex items-center gap-1.5 px-3 h-9 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 border-2 border-stone-900 shadow-[0_2px_0_#000] active:translate-y-0.5 transition-all"
            >
              <Coins className="w-4 h-4 text-amber-800" />
              <span className="font-display font-extrabold text-sm tabular-nums">
                {progress.coins}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* ===================== BODY: DESKTOP WIDESCREEN vs MOBILE PORTRAIT ===================== */}
      {isDesktop ? (
        <main className="relative z-10 flex-1 menu-scroll px-6 py-5 flex items-center justify-center">
          <div className="max-w-7xl w-full grid grid-cols-1 lg:grid-cols-[1.1fr_1fr] gap-6 items-stretch">
            {/* LEFT HERO SHOWCASE: Logo + Active Rooster + Arena Select + PLAY NOW */}
            <section className="rounded-3xl bg-gradient-to-b from-[#FFFBEB] to-[#FDE68A] border-3 border-stone-900 shadow-[0_8px_0_#000] p-6 flex flex-col justify-between gap-4">
              {/* Brand Emblem */}
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <svg width="48" height="48" viewBox="0 0 64 64" aria-hidden="true" className="shrink-0">
                    <circle cx="32" cy="34" r="24" fill="#EA580C" stroke="#1C1917" strokeWidth="4" />
                    <path
                      d="M22 14 C24 6, 30 6, 32 13 C35 5, 42 7, 41 16"
                      fill="#EF4444"
                      stroke="#1C1917"
                      strokeWidth="3.5"
                      strokeLinejoin="round"
                    />
                    <polygon points="48,30 60,35 48,40" fill="#FACC15" stroke="#1C1917" strokeWidth="3.5" />
                    <circle cx="39" cy="28" r="5" fill="#FFFFFF" stroke="#1C1917" strokeWidth="2.5" />
                    <circle cx="40.5" cy="28" r="2.2" fill="#1C1917" />
                  </svg>
                  <div>
                    <h1 className="font-display text-4xl font-extrabold tracking-tight text-stone-900 leading-none">
                      ROOSTER ARENA
                    </h1>
                    <p className="text-xs font-extrabold tracking-wider text-orange-700 mt-1">
                      ĐẤU TRƯỜNG GÀ CHIẾN · CROSS-PLATFORM ARCADE
                    </p>
                  </div>
                </div>

                <div className="text-right text-xs font-bold text-stone-700 tabular-nums">
                  <div>Thắng {progress.career.totalWins}/{progress.career.totalMatches} trận</div>
                  <div className="text-[11px] text-orange-800">{progress.unlockedRoosters.length}/6 Chiến Kê</div>
                </div>
              </div>

              {/* Active Fighter Showcase */}
              <div className="rounded-2xl bg-white/85 border-2 border-stone-900 p-4 flex items-center gap-4">
                <div className="w-28 h-28 rounded-2xl bg-gradient-to-br from-amber-100 to-orange-200 border-2 border-stone-900 flex items-center justify-center shrink-0 shadow-inner">
                  <RoosterPreview
                    rooster={selectedRooster}
                    skinId={selectedSkinId}
                    size={102}
                    animate={true}
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-extrabold text-orange-700">
                    {selectedRooster.roleLabel} · {selectedRooster.element}
                  </div>
                  <h2 className="font-display text-2xl font-extrabold text-stone-900 truncate">
                    {selectedRooster.name}
                  </h2>
                  <p className="text-xs text-stone-600 line-clamp-2 mt-0.5">
                    {selectedRooster.lore}
                  </p>
                  <div className="mt-2 flex items-center gap-3 flex-wrap">
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        onNavigate('ROOSTER_SELECT');
                      }}
                      className="text-xs font-extrabold text-sky-700 hover:text-sky-900 underline underline-offset-2 cursor-pointer"
                    >
                      Đổi chiến kê →
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setShowHeroInfoModal(true);
                      }}
                      className="text-xs font-extrabold text-amber-800 hover:text-amber-950 inline-flex items-center gap-1 underline underline-offset-2 cursor-pointer"
                    >
                      <Info className="w-3.5 h-3.5" />
                      <span>Chi tiết Chiến Kê</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        onNavigate('HOW_TO_PLAY');
                      }}
                      className="text-xs font-extrabold text-violet-700 hover:text-violet-900 underline underline-offset-2 cursor-pointer"
                    >
                      Xem phím WASD + J K L U I O →
                    </button>
                  </div>
                </div>
              </div>

              {/* 5 Arena Maps Picker */}
              <div>
                <div className="flex items-center justify-between text-xs font-extrabold text-stone-700 mb-1.5">
                  <span className="flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-orange-700" />
                    <span>Chọn Bản Đồ Đấu Trường ({selectedMap.englishName})</span>
                  </span>
                  <span className="text-stone-600">{selectedMap.name}</span>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {ARENA_MAPS.map((m) => {
                    const active = m.id === selectedMap.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          onSelectMap(m.id);
                        }}
                        className={`p-2 rounded-xl border-2 text-center transition-all hover:-translate-y-0.5 ${
                          active
                            ? 'bg-stone-900 text-amber-300 border-stone-950 shadow-[0_3px_0_#ea580c]'
                            : 'bg-white/80 text-stone-800 border-amber-300 hover:bg-white'
                        }`}
                      >
                        <div
                          className="w-full h-2 rounded-full mb-1"
                          style={{backgroundColor: m.badgeColor}}
                        />
                        <div className="font-display text-[11px] font-extrabold leading-tight truncate">
                          {m.englishName.replace(' ARENA', '')}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* AI Difficulty Picker (EASY / NORMAL / HARD) */}
              <div>
                <div className="flex items-center justify-between text-xs font-extrabold text-stone-700 mb-1.5">
                  <span className="flex items-center gap-1.5">
                    <Trophy className="w-4 h-4 text-amber-700" />
                    <span>Độ Khó AI</span>
                  </span>
                  <span className="tabular-nums text-amber-800">
                    Thưởng thắng: +{activeDiff.rewardCoins} xu · +{activeDiff.rewardXp} XP
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {AI_DIFFICULTIES.map((d) => {
                    const active = d.id === selectedAIDifficulty;
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          onSelectAIDifficulty?.(d.id);
                          onSelectTier(d.tierId);
                        }}
                        className={`px-3 py-2 rounded-xl border-2 text-left transition-all hover:-translate-y-0.5 ${
                          active
                            ? 'bg-orange-500 text-white border-stone-900 shadow-[0_3px_0_#1c1917]'
                            : 'bg-white/80 text-stone-800 border-amber-300 hover:bg-white'
                        }`}
                      >
                        <div className="font-display text-xs font-extrabold truncate">
                          {d.englishName} · {d.name}
                        </div>
                        <div
                          className={`text-[10px] truncate tabular-nums ${
                            active ? 'text-amber-100' : 'text-stone-500'
                          }`}
                        >
                          +{d.rewardCoins} xu · +{d.rewardXp} XP
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Dominant Focal PLAY / MODE SELECT Actions */}
              <div className="grid grid-cols-[1.25fr_1fr_1fr] gap-2">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playClick();
                    handlePrimaryPlay();
                  }}
                  className="py-3.5 px-3 rounded-2xl bg-gradient-to-b from-emerald-400 via-emerald-500 to-emerald-600 hover:from-emerald-300 hover:to-emerald-500 text-white font-display text-xl font-extrabold border-3 border-stone-900 shadow-[0_5px_0_#1c1917] flex items-center justify-center gap-1.5 hover:-translate-y-0.5 active:translate-y-1 active:shadow-[0_2px_0_#1c1917] transition-all whitespace-nowrap cursor-pointer"
                >
                  <Swords className="w-5 h-5 shrink-0" />
                  <span>CHỌN CHẾ ĐỘ</span>
                  <Play className="w-4.5 h-4.5 fill-current shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playClick();
                    if (onStartLocal2P) {
                      onStartLocal2P();
                    } else {
                      handlePrimaryPlay();
                    }
                  }}
                  className="py-3.5 px-3 rounded-2xl bg-gradient-to-b from-sky-400 to-blue-600 hover:from-sky-300 hover:to-blue-500 text-white font-display text-base font-extrabold border-3 border-stone-900 shadow-[0_5px_0_#1c1917] flex items-center justify-center gap-1.5 hover:-translate-y-0.5 active:translate-y-1 transition-all whitespace-nowrap cursor-pointer"
                >
                  <Users className="w-4.5 h-4.5 shrink-0" />
                  <span>2 NGƯỜI</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playClick();
                    onNavigate('ONLINE_LOBBY');
                  }}
                  className="py-3.5 px-3 rounded-2xl bg-gradient-to-b from-cyan-400 to-teal-600 hover:from-cyan-300 hover:to-teal-500 text-white font-display text-base font-extrabold border-3 border-stone-900 shadow-[0_5px_0_#1c1917] flex items-center justify-center gap-1.5 hover:-translate-y-0.5 active:translate-y-1 transition-all whitespace-nowrap cursor-pointer"
                >
                  <Globe className="w-4.5 h-4.5 shrink-0" />
                  <span>ONLINE PvP</span>
                </button>
              </div>
            </section>

            {/* RIGHT COMMAND DECK: 7 Menu Modules + PC Quick Guide */}
            <section className="flex flex-col gap-3 justify-between">
              {!progress.hasSeenTutorial && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onNavigate('HOW_TO_PLAY');
                  }}
                  className="rounded-2xl bg-gradient-to-r from-violet-600 to-indigo-600 text-white border-2 border-stone-900 shadow-[0_4px_0_#000] p-3.5 flex items-center justify-between gap-3 hover:-translate-y-0.5 transition-all"
                >
                  <div className="flex items-center gap-3 text-left">
                    <HelpCircle className="w-7 h-7 text-amber-300 shrink-0" />
                    <div>
                      <div className="font-display text-sm font-extrabold">
                        Người chơi mới? Xem Hướng Dẫn Điều Khiển!
                      </div>
                      <div className="text-[11px] text-indigo-100">
                        Học nhanh WASD và 6 kỹ năng riêng J K L U I O
                      </div>
                    </div>
                  </div>
                  <span className="px-3 py-1 rounded-xl bg-amber-400 text-stone-950 font-display text-xs font-extrabold shrink-0">
                    XEM NGAY
                  </span>
                </button>
              )}

              <div className="grid grid-cols-2 gap-3 flex-1">
                {navCards.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        onNavigate(item.id);
                      }}
                      className={`relative rounded-2xl bg-gradient-to-br ${item.accent} border-2 border-stone-900 shadow-[0_4px_0_#000] p-4 text-left flex flex-col justify-between hover:-translate-y-1 hover:brightness-105 active:translate-y-0.5 transition-all`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="w-10 h-10 rounded-xl bg-black/15 flex items-center justify-center">
                          <Icon className="w-5.5 h-5.5" />
                        </div>
                        {item.badge && item.badge > 0 ? (
                          <span className="px-2 py-0.5 rounded-full bg-stone-900 text-amber-300 text-xs font-extrabold tabular-nums">
                            {item.badge}
                          </span>
                        ) : null}
                      </div>
                      <div className="mt-3">
                        <div className="font-display text-sm font-extrabold leading-tight">
                          {item.label}
                        </div>
                        <div className="text-[11px] opacity-85 font-semibold mt-0.5">
                          {item.sublabel}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Concise PC Controls Legend Card */}
              <div className="rounded-2xl bg-stone-950/80 border-2 border-stone-700 p-3.5 text-amber-100 flex items-center justify-between gap-3 text-xs">
                <div>
                  <div className="font-display font-extrabold text-amber-300">
                    Điều Khiển Bàn Phím PC
                  </div>
                  <div className="text-[11px] text-stone-300 mt-0.5">
                    <strong>WASD</strong> Di chuyển · <strong>Space</strong> Né · <strong>J K L U I O</strong> 6 Kỹ năng riêng · <strong>ESC</strong> Dừng
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onNavigate('HOW_TO_PLAY');
                  }}
                  className="px-3 py-1.5 rounded-xl bg-amber-400 text-stone-950 font-display text-xs font-extrabold shrink-0 hover:bg-amber-300"
                >
                  Chi tiết
                </button>
              </div>
            </section>
          </div>
        </main>
      ) : (
        /* ===================== MOBILE PORTRAIT LAYOUT ===================== */
        <main className="relative z-10 flex-1 flex flex-col justify-between px-3.5 py-2 menu-scroll min-h-0">
          {/* Logo */}
          <div className="text-center pt-0.5">
            <div className="inline-flex items-center justify-center gap-2">
              <svg width="30" height="30" viewBox="0 0 64 64" aria-hidden="true">
                <circle cx="32" cy="34" r="24" fill="#EA580C" stroke="#1C1917" strokeWidth="4" />
                <path
                  d="M22 14 C24 6, 30 6, 32 13 C35 5, 42 7, 41 16"
                  fill="#EF4444"
                  stroke="#1C1917"
                  strokeWidth="3.5"
                  strokeLinejoin="round"
                />
                <polygon points="48,30 60,35 48,40" fill="#FACC15" stroke="#1C1917" strokeWidth="3.5" />
                <circle cx="39" cy="28" r="5" fill="#FFFFFF" stroke="#1C1917" strokeWidth="2.5" />
                <circle cx="40.5" cy="28" r="2.2" fill="#1C1917" />
              </svg>
              <h1 className="font-display text-2xl font-extrabold tracking-tight text-amber-200 drop-shadow-[0_2px_0_#000]">
                ROOSTER ARENA
              </h1>
            </div>
            <p className="text-[10px] font-extrabold tracking-wide text-amber-400">
              ĐẤU TRƯỜNG GÀ CHIẾN
            </p>
          </div>

          {/* Active Rooster Spotlight */}
          <section className="my-1.5 rounded-3xl bg-[#FFFBEB] border-3 border-stone-900 shadow-[0_4px_0_#000] p-3 flex items-center gap-3">
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-amber-100 to-orange-100 border-2 border-amber-300 flex items-center justify-center shrink-0">
              <RoosterPreview
                rooster={selectedRooster}
                skinId={selectedSkinId}
                size={74}
                animate={true}
              />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-[11px] font-bold text-orange-700">
                {selectedRooster.element} · Đang chọn
              </div>
              <h2 className="font-display text-xl font-extrabold text-stone-900 truncate">
                {selectedRooster.name}
              </h2>
              <p className="text-[11px] text-stone-600 truncate mt-0.5">
                6 Tuyệt kỹ:{' '}
                <strong className="text-stone-900">
                  {getRoosterSkills(selectedRooster.id)
                    .map((sk) => `${sk.key}:${sk.name}`)
                    .join(' · ')}
                </strong>
              </p>
              <div className="mt-1 flex items-center gap-3 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onNavigate('ROOSTER_SELECT');
                  }}
                  className="inline-flex items-center gap-1 text-xs font-extrabold text-sky-700 cursor-pointer"
                >
                  <span>Đổi Gà →</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setShowHeroInfoModal(true);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-extrabold text-amber-800 cursor-pointer"
                >
                  <Info className="w-3 h-3" />
                  <span>Chi tiết</span>
                </button>
              </div>
            </div>
          </section>

          {/* Secondary Quick Row: SKILL UPGRADE + HOW TO PLAY */}
          <section className="grid grid-cols-2 gap-2 my-1">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onNavigate('SKILL_UPGRADE');
              }}
              className="py-2.5 px-2.5 rounded-2xl bg-gradient-to-b from-amber-300 to-orange-400 text-stone-950 border-2 border-stone-900 shadow-[0_3px_0_#000] flex items-center justify-center gap-1.5 font-display text-xs font-extrabold active:translate-y-0.5"
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              <span className="truncate">SKILL UPGRADE</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onNavigate('HOW_TO_PLAY');
              }}
              className="py-2.5 px-2.5 rounded-2xl bg-gradient-to-b from-violet-400 to-indigo-600 text-white border-2 border-stone-900 shadow-[0_3px_0_#000] flex items-center justify-center gap-1.5 font-display text-xs font-extrabold active:translate-y-0.5"
            >
              <HelpCircle className="w-4 h-4 shrink-0" />
              <span className="truncate">HOW TO PLAY</span>
            </button>
          </section>

          {/* 5 Maps Horizontal Strip */}
          <section className="my-1">
            <div className="flex items-center justify-between text-[11px] font-extrabold text-amber-200 mb-1">
              <span className="flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-amber-400" />
                Bản Đồ: {selectedMap.name}
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1">
              {ARENA_MAPS.map((m) => {
                const active = m.id === selectedMap.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onSelectMap(m.id);
                    }}
                    className={`py-1.5 px-1 rounded-xl border-2 text-center transition-all ${
                      active
                        ? 'bg-amber-400 text-stone-950 border-stone-900 shadow-[0_2px_0_#000]'
                        : 'bg-stone-900/70 text-amber-100 border-stone-700'
                    }`}
                  >
                    <div className="font-display text-[10px] font-extrabold truncate">
                      {m.englishName.replace(' ARENA', '')}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* AI Difficulty Picker */}
          <section className="my-1">
            <div className="flex items-center justify-between text-[11px] font-extrabold text-amber-200 mb-1">
              <span className="flex items-center gap-1">
                <Trophy className="w-3.5 h-3.5 text-amber-400" />
                Độ Khó AI
              </span>
              <span className="tabular-nums text-amber-300">
                Thưởng: +{activeDiff.rewardCoins} xu
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {AI_DIFFICULTIES.map((d) => {
                const active = d.id === selectedAIDifficulty;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onSelectAIDifficulty?.(d.id);
                      onSelectTier(d.tierId);
                    }}
                    className={`text-left px-2.5 py-1.5 rounded-2xl border-2 transition-all ${
                      active
                        ? 'bg-orange-500 text-white border-stone-900 shadow-[0_2px_0_#000]'
                        : 'bg-[#FFFBEB]/95 text-stone-800 border-amber-300'
                    }`}
                  >
                    <div className="font-display text-xs font-extrabold leading-tight truncate">
                      {d.englishName}
                    </div>
                    <div
                      className={`text-[10px] font-semibold truncate ${
                        active ? 'text-amber-100' : 'text-stone-500'
                      }`}
                    >
                      {d.name} · +{d.rewardCoins}xu
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Dominant Mode Select + Online CTA */}
          <div className="pt-1 pb-1 grid grid-cols-[1.4fr_1fr] gap-2">
            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playClick();
                handlePrimaryPlay();
              }}
              className="w-full py-3 px-4 rounded-2xl bg-gradient-to-b from-emerald-400 to-emerald-600 text-white font-display text-lg font-extrabold border-3 border-stone-900 shadow-[0_5px_0_#000] flex items-center justify-center gap-1.5 active:translate-y-1 active:shadow-[0_2px_0_#000] transition-all whitespace-nowrap"
            >
              <Swords className="w-5 h-5 shrink-0" />
              <span>CHỌN CHẾ ĐỘ</span>
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playClick();
                onNavigate('ONLINE_LOBBY');
              }}
              className="w-full py-3 px-3 rounded-2xl bg-gradient-to-b from-cyan-400 to-teal-600 text-white font-display text-base font-extrabold border-3 border-stone-900 shadow-[0_5px_0_#000] flex items-center justify-center gap-1.5 active:translate-y-1 active:shadow-[0_2px_0_#000] transition-all whitespace-nowrap"
            >
              <Globe className="w-4.5 h-4.5 shrink-0" />
              <span>ONLINE</span>
            </button>
          </div>
        </main>
      )}

      {/* ===================== MOBILE BOTTOM 5-ITEM THUMB DOCK ===================== */}
      {!isDesktop && (
        <nav
          aria-label="Menu chính"
          className="relative z-10 px-2 pt-1.5 pb-safe bg-[#FFFBEB] border-t-3 border-stone-900"
        >
          <div className="grid grid-cols-5 gap-1">
            {[
              {id: 'ROOSTER_SELECT' as ScreenId, label: 'Chọn Gà', icon: Users, accent: 'bg-sky-100 text-sky-800'},
              {id: 'SHOP' as ScreenId, label: 'Cửa Hàng', icon: ShoppingBag, accent: 'bg-amber-100 text-amber-800'},
              {id: 'COLLECTION' as ScreenId, label: 'Bộ Sưu Tập', icon: BookOpen, accent: 'bg-emerald-100 text-emerald-800'},
              {
                id: 'MISSIONS' as ScreenId,
                label: 'Nhiệm Vụ',
                icon: ListChecks,
                accent: 'bg-rose-100 text-rose-800',
                badge: claimableCount,
              },
              {id: 'SETTINGS' as ScreenId, label: 'Cài Đặt', icon: Settings, accent: 'bg-stone-200 text-stone-800'},
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onNavigate(item.id);
                  }}
                  className="relative flex flex-col items-center justify-center py-1.5 px-1 rounded-xl hover:bg-amber-100/70 active:scale-95 transition-transform min-h-[52px]"
                >
                  <div
                    className={`w-9 h-9 rounded-xl ${item.accent} flex items-center justify-center border border-stone-900/15`}
                  >
                    <Icon className="w-4.5 h-4.5" />
                  </div>
                  <span className="mt-1 text-[10px] font-extrabold text-stone-800 whitespace-nowrap">
                    {item.label}
                  </span>
                  {item.badge && item.badge > 0 ? (
                    <span className="absolute top-1 right-2 w-4.5 h-4.5 rounded-full bg-rose-600 text-white text-[10px] font-extrabold flex items-center justify-center border border-white tabular-nums">
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {/* PWA Download & Install Guide Modal */}
      <DownloadModal
        open={showDownloadModal}
        onClose={() => setShowDownloadModal(false)}
        isInstallable={isInstallable}
        isInstalled={isInstalled}
        platform={platform}
        isEmbedded={isEmbedded}
        onTriggerInstall={triggerInstall}
      />

      {/* Local Player Profile Switcher & Match History Modal */}
      <ProfileModal
        open={showProfileModal}
        progress={progress}
        profiles={profiles}
        onClose={() => setShowProfileModal(false)}
        onCreateProfile={(name) => {
          onCreateProfile(name);
          setShowProfileModal(false);
        }}
        onSwitchProfile={(pid) => {
          onSwitchProfile(pid);
          setShowProfileModal(false);
        }}
        onRenameProfile={onRenameProfile}
        onDeleteProfile={onDeleteProfile}
      />

      {/* Detailed Hero Guide Modal */}
      <HeroInfoModal
        open={showHeroInfoModal}
        rooster={selectedRooster}
        skinId={selectedSkinId}
        onClose={() => setShowHeroInfoModal(false)}
      />
    </div>
  );
}
