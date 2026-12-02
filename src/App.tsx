import React, {Component, useCallback, useEffect, useState} from 'react';
import {BrowserRouter, Navigate, Route, Routes, useNavigate} from 'react-router-dom';
import {soundEngine} from './audio/soundEngine';
import {ArenaScreen} from './components/ArenaScreen';
import {CollectionScreen} from './components/CollectionScreen';
import {MainMenu} from './components/MainMenu';
import {MissionsScreen} from './components/MissionsScreen';
import {RoosterSelectScreen} from './components/RoosterSelectScreen';
import {SettingsScreen} from './components/SettingsScreen';
import {ShopScreen} from './components/ShopScreen';
import {
  ACHIEVEMENTS,
  applyMatchOutcome,
  applyXpAndCoins,
  DAILY_MISSIONS,
  getUpgradeCost,
  loadProgress,
  MAX_UPGRADE_LEVEL,
  resetProgress,
  saveProgress,
} from './data/progression';
import {ARENA_TIERS, ROOSTER_MAP} from './data/roosters';
import {
  GameSettings,
  MatchResult,
  PlayerProgress,
  RoosterId,
  ScreenId,
  StatKey,
} from './types/game';

const SCREEN_TO_PATH: Record<ScreenId, string> = {
  MENU: '/',
  PLAY: '/play',
  ROOSTER_SELECT: '/roosters',
  SHOP: '/shop',
  COLLECTION: '/collection',
  MISSIONS: '/missions',
  SETTINGS: '/settings',
};

interface ErrorBoundaryState {
  hasError: boolean;
}

class GameErrorBoundary extends Component<{children: React.ReactNode}, ErrorBoundaryState> {
  state: ErrorBoundaryState = {hasError: false};

  static getDerivedStateFromError(): ErrorBoundaryState {
    return {hasError: true};
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-[100dvh] bg-[#FEF3C7] flex flex-col items-center justify-center p-6 text-center text-stone-900">
          <h1 className="font-display text-2xl font-extrabold mb-2">
            Đã có sự cố nhỏ xảy ra
          </h1>
          <p className="text-sm text-stone-600 mb-4">
            Nhấn nút bên dưới để quay lại Đấu Trường Gà Chiến.
          </p>
          <button
            type="button"
            onClick={() => {
              this.setState({hasError: false});
              window.history.replaceState(null, '', '/');
            }}
            className="px-6 py-3 rounded-2xl bg-emerald-500 text-white font-extrabold border-2 border-stone-900 shadow-[0_3px_0_#1c1917]"
          >
            Quay về Menu Chính
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function AppContent() {
  const [progress, setProgress] = useState<PlayerProgress>(() => loadProgress());
  const navigate = useNavigate();

  const navigateScreen = useCallback(
    (screenId: ScreenId) => {
      navigate(SCREEN_TO_PATH[screenId] || '/');
    },
    [navigate]
  );

  useEffect(() => {
    soundEngine.applySettings(progress.settings);
  }, [progress.settings]);

  const updateAndSave = useCallback((updater: (prev: PlayerProgress) => PlayerProgress) => {
    setProgress((prev) => {
      const next = updater(prev);
      saveProgress(next);
      return next;
    });
  }, []);

  const handleSelectRooster = useCallback(
    (id: RoosterId) => {
      updateAndSave((prev) => {
        if (!prev.unlockedRoosters.includes(id)) return prev;
        return {...prev, selectedRoosterId: id};
      });
    },
    [updateAndSave]
  );

  const handleSelectTier = useCallback(
    (tierId: string) => {
      updateAndSave((prev) => ({...prev, selectedTierId: tierId}));
    },
    [updateAndSave]
  );

  const handleUnlockRooster = useCallback(
    (id: RoosterId): boolean => {
      const def = ROOSTER_MAP[id];
      if (!def || progress.unlockedRoosters.includes(id) || progress.coins < def.unlockCost) {
        return false;
      }
      const next: PlayerProgress = {
        ...progress,
        coins: progress.coins - def.unlockCost,
        unlockedRoosters: [...progress.unlockedRoosters, id],
      };
      saveProgress(next);
      setProgress(next);
      return true;
    },
    [progress]
  );

  const handleUpgradeStat = useCallback(
    (id: RoosterId, stat: StatKey): boolean => {
      if (!progress.unlockedRoosters.includes(id)) return false;
      const curLv = progress.upgrades[id][stat];
      if (curLv >= MAX_UPGRADE_LEVEL) return false;
      const cost = getUpgradeCost(curLv);
      if (progress.coins < cost) return false;

      const next: PlayerProgress = {
        ...progress,
        coins: progress.coins - cost,
        upgrades: {
          ...progress.upgrades,
          [id]: {
            ...progress.upgrades[id],
            [stat]: curLv + 1,
          },
        },
      };
      saveProgress(next);
      setProgress(next);
      return true;
    },
    [progress]
  );

  const handleClaimDaily = useCallback(
    (missionId: string) => {
      const def = DAILY_MISSIONS.find((m) => m.id === missionId);
      if (!def) return;
      updateAndSave((prev) => {
        if (
          prev.daily.claimedIds.includes(missionId) ||
          prev.daily[def.metric] < def.target
        ) {
          return prev;
        }
        const withClaim: PlayerProgress = {
          ...prev,
          daily: {
            ...prev.daily,
            claimedIds: [...prev.daily.claimedIds, missionId],
          },
        };
        return applyXpAndCoins(withClaim, def.rewardCoins, def.rewardXp).next;
      });
    },
    [updateAndSave]
  );

  const handleClaimAchievement = useCallback(
    (achId: string) => {
      const def = ACHIEVEMENTS.find((a) => a.id === achId);
      if (!def) return;
      updateAndSave((prev) => {
        if (
          prev.career.claimedAchievements.includes(achId) ||
          def.checkValue(prev) < def.target
        ) {
          return prev;
        }
        const withClaim: PlayerProgress = {
          ...prev,
          career: {
            ...prev.career,
            claimedAchievements: [...prev.career.claimedAchievements, achId],
          },
        };
        return applyXpAndCoins(withClaim, def.rewardCoins, 0).next;
      });
    },
    [updateAndSave]
  );

  const handleUpdateSettings = useCallback(
    (partial: Partial<GameSettings>) => {
      updateAndSave((prev) => ({
        ...prev,
        settings: {...prev.settings, ...partial},
      }));
    },
    [updateAndSave]
  );

  const handleResetProgress = useCallback(() => {
    const fresh = resetProgress();
    setProgress(fresh);
  }, []);

  const handleMatchFinish = useCallback(
    (rawResult: Omit<MatchResult, 'leveledUp' | 'newLevel'>): MatchResult => {
      const {next, finalResult} = applyMatchOutcome(progress, rawResult);
      setProgress(next);
      return finalResult;
    },
    [progress]
  );

  const selectedRooster = ROOSTER_MAP[progress.selectedRoosterId] || ROOSTER_MAP.pyro;
  const selectedTier =
    ARENA_TIERS.find((t) => t.id === progress.selectedTierId) || ARENA_TIERS[0];

  return (
    <div className="w-full h-[100dvh] bg-gradient-to-br from-[#1b2e1e] via-[#273e24] to-[#162317] flex items-center justify-center sm:p-4 overflow-hidden">
      {/* Desktop/Tablet helpful side guide so wide viewports look intentional & balanced */}
      <div className="w-full h-full flex items-center justify-center gap-8 max-w-5xl">
        <div className="relative w-full h-full sm:h-[min(94dvh,840px)] sm:w-auto sm:aspect-[9/16] sm:rounded-[36px] sm:border-4 sm:border-stone-900 sm:shadow-[0_24px_60px_rgba(0,0,0,0.55)] overflow-hidden bg-[#FEF3C7]">
          <Routes>
            <Route
              path="/"
              element={
                <MainMenu
                  progress={progress}
                  onNavigate={navigateScreen}
                  onSelectTier={handleSelectTier}
                  onStartBattle={() => navigateScreen('PLAY')}
                />
              }
            />
            <Route
              path="/roosters"
              element={
                <RoosterSelectScreen
                  progress={progress}
                  onSelectRooster={handleSelectRooster}
                  onUnlockRooster={handleUnlockRooster}
                  onBack={() => navigateScreen('MENU')}
                  onStartBattle={() => navigateScreen('PLAY')}
                />
              }
            />
            <Route
              path="/shop"
              element={
                <ShopScreen
                  progress={progress}
                  onUnlockRooster={handleUnlockRooster}
                  onUpgradeStat={handleUpgradeStat}
                  onSelectRooster={handleSelectRooster}
                  onBack={() => navigateScreen('MENU')}
                />
              }
            />
            <Route
              path="/collection"
              element={
                <CollectionScreen
                  progress={progress}
                  onSelectRooster={handleSelectRooster}
                  onGoToShop={() => navigateScreen('SHOP')}
                  onBack={() => navigateScreen('MENU')}
                />
              }
            />
            <Route
              path="/missions"
              element={
                <MissionsScreen
                  progress={progress}
                  onClaimDaily={handleClaimDaily}
                  onClaimAchievement={handleClaimAchievement}
                  onBack={() => navigateScreen('MENU')}
                />
              }
            />
            <Route
              path="/settings"
              element={
                <SettingsScreen
                  settings={progress.settings}
                  onUpdateSettings={handleUpdateSettings}
                  onResetProgress={handleResetProgress}
                  onBack={() => navigateScreen('MENU')}
                />
              }
            />
            <Route
              path="/play"
              element={
                <ArenaScreen
                  playerRooster={selectedRooster}
                  playerUpgrades={progress.upgrades[selectedRooster.id]}
                  tier={selectedTier}
                  settings={progress.settings}
                  onUpdateSettings={handleUpdateSettings}
                  onMatchFinish={handleMatchFinish}
                  onExitToMenu={() => navigateScreen('MENU')}
                />
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>

        {/* Side Desktop Controls & Breed Summary (hidden on mobile/portrait) */}
        <aside className="hidden lg:flex flex-col w-72 rounded-3xl bg-[#FFFBEB]/95 border-3 border-stone-900 shadow-[0_8px_0_#1c1917] p-5 text-stone-900">
          <h2 className="font-display text-xl font-extrabold mb-1">
            Điều Khiển Trên Máy Tính
          </h2>
          <p className="text-xs text-stone-600 mb-4">
            Trên điện thoại dùng joystick ảo & nút cảm ứng đa điểm. Trên máy tính bạn có thể dùng bàn phím:
          </p>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between py-1.5 border-b border-amber-200">
              <span className="font-bold text-stone-700">Di chuyển</span>
              <span className="font-extrabold">WASD / Phím mũi tên</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-amber-200">
              <span className="font-bold text-stone-700">Đánh thường</span>
              <span className="font-extrabold">J hoặc Space</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-amber-200">
              <span className="font-bold text-stone-700">Né tránh</span>
              <span className="font-extrabold">K hoặc Shift</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-amber-200">
              <span className="font-bold text-stone-700">Kỹ năng đặc biệt</span>
              <span className="font-extrabold">L hoặc E</span>
            </div>
            <div className="flex justify-between py-1.5">
              <span className="font-bold text-stone-700">Tạm dừng</span>
              <span className="font-extrabold">Esc hoặc P</span>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-amber-200 text-xs text-stone-600 space-y-1">
            <div className="font-extrabold text-stone-900">
              Chiến kê đang chọn: {selectedRooster.name}
            </div>
            <div>
              Tuyệt kỹ: <span className="font-bold text-orange-700">{selectedRooster.skill.name}</span>
            </div>
            <div>Sân đấu: {selectedTier.name}</div>
          </div>
        </aside>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <GameErrorBoundary>
      <BrowserRouter>
        <AppContent />
      </BrowserRouter>
    </GameErrorBoundary>
  );
}
