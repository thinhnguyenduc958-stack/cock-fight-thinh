import {useState} from 'react';
import {
  BookOpen,
  Coins,
  Download,
  ListChecks,
  Play,
  Settings,
  ShoppingBag,
  Sparkles,
  Swords,
  Trophy,
  UserCheck,
  Users,
} from 'lucide-react';
import {soundEngine} from '../audio/soundEngine';
import {getClaimableMissionsCount, getXpForNextLevel} from '../data/progression';
import {ARENA_TIERS, COMBAT_SKILLS, ROOSTER_MAP} from '../data/roosters';
import {usePWAInstall} from '../hooks/usePWAInstall';
import {PlayerProfileSummary, PlayerProgress, ScreenId} from '../types/game';
import {DownloadModal} from './DownloadModal';
import {ProfileModal} from './ProfileModal';
import {RoosterPreview} from './RoosterPreview';

interface MainMenuProps {
  progress: PlayerProgress;
  profiles: PlayerProfileSummary[];
  onNavigate: (screen: ScreenId) => void;
  onSelectTier: (tierId: string) => void;
  onStartBattle: () => void;
  onCreateProfile: (username: string) => void;
  onSwitchProfile: (playerId: string) => void;
  onRenameProfile: (newUsername: string) => void;
  onDeleteProfile: (playerId: string) => void;
}

export function MainMenu({
  progress,
  profiles,
  onNavigate,
  onSelectTier,
  onStartBattle,
  onCreateProfile,
  onSwitchProfile,
  onRenameProfile,
  onDeleteProfile,
}: MainMenuProps) {
  const [showDownloadModal, setShowDownloadModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const {isInstallable, isInstalled, platform, isEmbedded, triggerInstall} = usePWAInstall();

  const selectedRooster = ROOSTER_MAP[progress.selectedRoosterId];
  const selectedTier =
    ARENA_TIERS.find((t) => t.id === progress.selectedTierId) || ARENA_TIERS[0];
  const xpNeeded = getXpForNextLevel(progress.level);
  const xpPct = Math.min(100, Math.round((progress.xp / xpNeeded) * 100));
  const claimableCount = getClaimableMissionsCount(progress);

  const navItems: {
    id: ScreenId;
    label: string;
    icon: typeof Users;
    accent: string;
    badge?: number;
  }[] = [
    {id: 'ROOSTER_SELECT', label: 'Chọn Gà', icon: Users, accent: 'bg-sky-100 text-sky-800'},
    {id: 'SHOP', label: 'Cửa Hàng', icon: ShoppingBag, accent: 'bg-amber-100 text-amber-800'},
    {id: 'COLLECTION', label: 'Bộ Sưu Tập', icon: BookOpen, accent: 'bg-emerald-100 text-emerald-800'},
    {
      id: 'MISSIONS',
      label: 'Nhiệm Vụ',
      icon: ListChecks,
      accent: 'bg-rose-100 text-rose-800',
      badge: claimableCount,
    },
    {id: 'SETTINGS', label: 'Cài Đặt', icon: Settings, accent: 'bg-stone-200 text-stone-800'},
  ];

  return (
    <div className="relative flex flex-col w-full h-full bg-gradient-to-b from-[#fef3c7] via-[#fde68a] to-[#fcd34d] text-stone-900 overflow-hidden">
      {/* Top Status Strip */}
      <header className="px-4 pt-safe pb-1.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-amber-500 border-2 border-stone-900 shadow-[0_2px_0_#1c1917] flex items-center justify-center font-display text-lg font-extrabold text-white shrink-0">
            Lv.{progress.level}
          </div>
          <div className="min-w-0">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setShowProfileModal(true);
              }}
              className="flex items-center gap-1 text-xs font-extrabold text-stone-900 hover:text-orange-800 max-w-[140px]"
              title="Đổi hoặc tạo hồ sơ người chơi"
            >
              <UserCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
              <span className="truncate">{progress.username}</span>
            </button>
            <div className="w-24 h-2 bg-stone-900/15 rounded-full overflow-hidden mt-0.5">
              <div
                className="h-full bg-emerald-600 transition-[width] duration-300"
                style={{width: `${xpPct}%`}}
              />
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onNavigate('SHOP');
          }}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/90 border-2 border-stone-900 shadow-[0_2px_0_#1c1917] active:translate-y-0.5 transition-transform shrink-0"
        >
          <Coins className="w-4 h-4 text-amber-500" />
          <span className="font-display font-extrabold text-sm tabular-nums text-stone-900">
            {progress.coins}
          </span>
        </button>
      </header>

      {/* Main Scrollable Center Stage */}
      <main className="flex-1 flex flex-col justify-between px-4 py-1 menu-scroll min-h-0">
        {/* Game Logo Emblem */}
        <div className="text-center pt-0.5">
          <div className="inline-flex items-center justify-center gap-2">
            <svg width="32" height="32" viewBox="0 0 64 64" aria-hidden="true">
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
            <h1 className="font-display text-3xl font-extrabold tracking-tight text-stone-900 drop-shadow-[0_2px_0_rgba(255,255,255,0.7)]">
              ROOSTER ARENA
            </h1>
          </div>
          <p className="text-[11px] font-extrabold tracking-wide text-orange-800">
            ĐẤU TRƯỜNG GÀ CHIẾN
          </p>
        </div>

        {/* Active Rooster Spotlight Card */}
        <section className="my-1.5 rounded-3xl bg-[#FFFBEB] border-3 border-stone-900 shadow-[0_4px_0_#1c1917] p-3 flex items-center gap-3">
          <div className="relative w-22 h-22 rounded-2xl bg-gradient-to-br from-amber-100 to-orange-100 border-2 border-amber-300 flex items-center justify-center shrink-0">
            <RoosterPreview rooster={selectedRooster} size={80} animate={true} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-[11px] font-bold text-orange-700">
              {selectedRooster.element} · Đang chọn
            </div>
            <h2 className="font-display text-xl font-extrabold text-stone-900 truncate">
              {selectedRooster.name}
            </h2>
            <p className="text-[11px] text-stone-600 truncate mt-0.5">
              Kỹ năng:{' '}
              <strong className="text-stone-900">
                {selectedRooster.combatSkills.map((id) => COMBAT_SKILLS[id].name).join(' · ')}
              </strong>
            </p>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onNavigate('ROOSTER_SELECT');
              }}
              className="mt-1.5 inline-flex items-center gap-1 text-xs font-extrabold text-sky-700 hover:text-sky-900"
            >
              <span>Đổi chiến kê →</span>
            </button>
          </div>
        </section>

        {/* Action Strip: SKILL UPGRADE + DOWNLOAD GAME (if not installed) */}
        <section className={`grid gap-2 my-1 ${!isInstalled ? 'grid-cols-2' : 'grid-cols-1'}`}>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onNavigate('SKILL_UPGRADE');
            }}
            className="py-2.5 px-3 rounded-2xl bg-gradient-to-b from-amber-300 to-orange-400 text-stone-950 border-2 border-stone-900 shadow-[0_3px_0_#1c1917] flex items-center justify-center gap-1.5 font-display text-sm font-extrabold active:translate-y-0.5"
          >
            <Sparkles className="w-4.5 h-4.5 shrink-0" />
            <span className="truncate">SKILL UPGRADE</span>
          </button>

          {!isInstalled && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setShowDownloadModal(true);
              }}
              className="py-2.5 px-3 rounded-2xl bg-gradient-to-b from-sky-400 to-blue-600 text-white border-2 border-stone-900 shadow-[0_3px_0_#1c1917] flex items-center justify-center gap-1.5 font-display text-sm font-extrabold active:translate-y-0.5"
            >
              <Download className="w-4.5 h-4.5 shrink-0" />
              <span className="truncate">DOWNLOAD GAME</span>
            </button>
          )}
        </section>

        {/* Arena Difficulty Tier Selector */}
        <section className="my-1">
          <div className="flex items-center justify-between text-xs font-extrabold text-stone-700 mb-1">
            <span className="flex items-center gap-1">
              <Trophy className="w-3.5 h-3.5 text-amber-700" />
              Chọn Sân Đấu AI
            </span>
            <span className="tabular-nums text-amber-800">
              Thưởng: +{selectedTier.rewardCoins} xu
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {ARENA_TIERS.map((t) => {
              const active = t.id === selectedTier.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onSelectTier(t.id);
                  }}
                  className={`text-left px-3 py-1.5 rounded-2xl border-2 transition-all ${
                    active
                      ? 'bg-orange-500 text-white border-stone-900 shadow-[0_3px_0_#1c1917]'
                      : 'bg-white/80 text-stone-800 border-amber-300 hover:bg-white'
                  }`}
                >
                  <div className="font-display text-sm font-extrabold leading-tight truncate">
                    {t.name}
                  </div>
                  <div
                    className={`text-[10px] font-semibold mt-0.5 truncate ${
                      active ? 'text-amber-100' : 'text-stone-500'
                    }`}
                  >
                    {t.subtitle}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Primary Play CTA in Natural Thumb Zone */}
        <div className="pt-1.5 pb-1">
          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playClick();
              onStartBattle();
            }}
            className="w-full py-3 px-6 rounded-2xl bg-gradient-to-b from-emerald-400 to-emerald-600 text-white font-display text-2xl font-extrabold border-3 border-stone-900 shadow-[0_5px_0_#1c1917] flex items-center justify-center gap-2.5 active:translate-y-1 active:shadow-[0_2px_0_#1c1917] transition-all"
          >
            <Swords className="w-7 h-7" />
            <span>CHIẾN NGAY</span>
            <Play className="w-6 h-6 fill-current" />
          </button>
        </div>
      </main>

      {/* Bottom 5-Item One-Handed Navigation Dock */}
      <nav
        aria-label="Menu chính"
        className="px-2.5 pt-2 pb-safe bg-[#FFFBEB] border-t-3 border-stone-900"
      >
        <div className="grid grid-cols-5 gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onNavigate(item.id);
                }}
                className="relative flex flex-col items-center justify-center py-2 px-1 rounded-xl hover:bg-amber-100/70 active:scale-95 transition-transform min-h-[54px]"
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
    </div>
  );
}
