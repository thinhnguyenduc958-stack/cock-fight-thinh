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
import {SkillUpgradeScreen} from './components/SkillUpgradeScreen';
import {
  ACHIEVEMENTS,
  applyMatchOutcome,
  applyXpAndCoins,
  createPlayerProfile,
  DAILY_MISSIONS,
  deletePlayerProfile,
  getCombatSkillUpgradeCost,
  getSkillTreeUpgradeCost,
  getUpgradeCost,
  listPlayerProfiles,
  loadProgress,
  MAX_COMBAT_SKILL_LEVEL,
  MAX_SKILL_TREE_LEVEL,
  MAX_UPGRADE_LEVEL,
  renamePlayerProfile,
  resetProgress,
  saveProgress,
  switchActivePlayer,
} from './data/progression';
import {ARENA_TIERS, COMBAT_SKILLS, ROOSTER_MAP} from './data/roosters';
import {useOnlineStatus} from './hooks/usePWAInstall';
import {
  CombatSkillId,
  GameSettings,
  MatchResult,
  PlayerProfileSummary,
  PlayerProgress,
  RoosterId,
  ScreenId,
  SkillStatKey,
  StatKey,
} from './types/game';

const SCREEN_TO_PATH: Record<ScreenId, string> = {
  MENU: '/',
  PLAY: '/play',
  ROOSTER_SELECT: '/roosters',
  SKILL_UPGRADE: '/skill-upgrade',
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
  const [profiles, setProfiles] = useState<PlayerProfileSummary[]>(() => listPlayerProfiles());
  const navigate = useNavigate();

  const refreshProfiles = useCallback(() => {
    setProfiles(listPlayerProfiles());
  }, []);

  const navigateScreen = useCallback(
    (screenId: ScreenId) => {
      navigate(SCREEN_TO_PATH[screenId] || '/');
    },
    [navigate]
  );

  useEffect(() => {
    soundEngine.applySettings(progress.settings);
  }, [progress.settings]);

  const updateAndSave = useCallback(
    (updater: (prev: PlayerProgress) => PlayerProgress) => {
      setProgress((prev) => {
        const next = updater(prev);
        saveProgress(next);
        return next;
      });
      refreshProfiles();
    },
    [refreshProfiles]
  );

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
      refreshProfiles();
      return true;
    },
    [progress, refreshProfiles]
  );

  const isOnline = useOnlineStatus();

  const handleUpgradeStat = useCallback(
    (id: RoosterId, stat: StatKey): boolean => {
      if (!progress.unlockedRoosters.includes(id)) return false;
      const curLv = progress.upgrades[id][stat];
      if (curLv >= MAX_UPGRADE_LEVEL) return false;
      const cost = getUpgradeCost(curLv);
      if (progress.coins < cost) return false;

      const treeMap: Record<StatKey, SkillStatKey> = {
        power: 'attack',
        speed: 'speed',
        defense: 'defense',
        energy: 'stamina',
      };
      const mappedStat = treeMap[stat];
      const nextTreeLv = Math.min(
        MAX_SKILL_TREE_LEVEL,
        progress.skillTrees[id][mappedStat] + 1
      );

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
        skillTrees: {
          ...progress.skillTrees,
          [id]: {
            ...progress.skillTrees[id],
            [mappedStat]: nextTreeLv,
          },
        },
      };
      saveProgress(next);
      setProgress(next);
      refreshProfiles();
      return true;
    },
    [progress, refreshProfiles]
  );

  const handleUpgradeSkillStat = useCallback(
    (id: RoosterId, stat: SkillStatKey): boolean => {
      if (!progress.unlockedRoosters.includes(id)) return false;
      const curLv = progress.skillTrees[id][stat];
      if (curLv >= MAX_SKILL_TREE_LEVEL) return false;
      const cost = getSkillTreeUpgradeCost(curLv);
      if (progress.coins < cost) return false;

      const next: PlayerProgress = {
        ...progress,
        coins: progress.coins - cost,
        skillTrees: {
          ...progress.skillTrees,
          [id]: {
            ...progress.skillTrees[id],
            [stat]: curLv + 1,
          },
        },
      };
      saveProgress(next);
      setProgress(next);
      refreshProfiles();
      return true;
    },
    [progress, refreshProfiles]
  );

  const handleUpgradeCombatSkill = useCallback(
    (id: RoosterId, skillId: CombatSkillId): boolean => {
      if (!progress.unlockedRoosters.includes(id)) return false;
      const curLv = progress.skillLevels[id]?.[skillId] ?? 1;
      if (curLv >= MAX_COMBAT_SKILL_LEVEL) return false;
      const cost = getCombatSkillUpgradeCost(curLv);
      if (progress.coins < cost) return false;

      const curUnlocked = progress.unlockedSkills[id] || [];
      const nextUnlocked = curUnlocked.includes(skillId)
        ? curUnlocked
        : [...curUnlocked, skillId];

      const next: PlayerProgress = {
        ...progress,
        coins: progress.coins - cost,
        unlockedSkills: {
          ...progress.unlockedSkills,
          [id]: nextUnlocked,
        },
        skillLevels: {
          ...progress.skillLevels,
          [id]: {
            ...progress.skillLevels[id],
            [skillId]: curLv + 1,
          },
        },
      };
      saveProgress(next);
      setProgress(next);
      refreshProfiles();
      return true;
    },
    [progress, refreshProfiles]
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
    const fresh = resetProgress(progress);
    setProgress(fresh);
    refreshProfiles();
  }, [progress, refreshProfiles]);

  const handleCreateProfile = useCallback(
    (username: string) => {
      const created = createPlayerProfile(username);
      setProgress(created);
      refreshProfiles();
    },
    [refreshProfiles]
  );

  const handleSwitchProfile = useCallback(
    (playerId: string) => {
      const loaded = switchActivePlayer(playerId);
      if (loaded) {
        setProgress(loaded);
        refreshProfiles();
      }
    },
    [refreshProfiles]
  );

  const handleRenameProfile = useCallback(
    (newUsername: string) => {
      const updated = renamePlayerProfile(progress, newUsername);
      setProgress(updated);
      refreshProfiles();
    },
    [progress, refreshProfiles]
  );

  const handleDeleteProfile = useCallback(
    (playerId: string) => {
      const res = deletePlayerProfile(playerId, progress.id);
      if (res.deleted) {
        if (res.nextActive) {
          setProgress(res.nextActive);
        }
        refreshProfiles();
      }
    },
    [progress.id, refreshProfiles]
  );

  const handleMatchFinish = useCallback(
    (rawResult: Omit<MatchResult, 'leveledUp' | 'newLevel'>): MatchResult => {
      const {next, finalResult} = applyMatchOutcome(progress, rawResult);
      setProgress(next);
      refreshProfiles();
      return finalResult;
    },
    [progress, refreshProfiles]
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
                  profiles={profiles}
                  onNavigate={navigateScreen}
                  onSelectTier={handleSelectTier}
                  onStartBattle={() => navigateScreen('PLAY')}
                  onCreateProfile={handleCreateProfile}
                  onSwitchProfile={handleSwitchProfile}
                  onRenameProfile={handleRenameProfile}
                  onDeleteProfile={handleDeleteProfile}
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
              path="/skill-upgrade"
              element={
                <SkillUpgradeScreen
                  progress={progress}
                  onUpgradeSkillStat={handleUpgradeSkillStat}
                  onUpgradeCombatSkill={handleUpgradeCombatSkill}
                  onBack={() => navigateScreen('MENU')}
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
                  onOpenSkillUpgrade={() => navigateScreen('SKILL_UPGRADE')}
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
                  progress={progress}
                  profiles={profiles}
                  onUpdateSettings={handleUpdateSettings}
                  onResetProgress={handleResetProgress}
                  onCreateProfile={handleCreateProfile}
                  onSwitchProfile={handleSwitchProfile}
                  onRenameProfile={handleRenameProfile}
                  onDeleteProfile={handleDeleteProfile}
                  onBack={() => navigateScreen('MENU')}
                />
              }
            />
            <Route
              path="/play"
              element={
                <ArenaScreen
                  playerRooster={selectedRooster}
                  playerSkillTree={progress.skillTrees[selectedRooster.id]}
                  playerSkillLevels={progress.skillLevels[selectedRooster.id]}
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

          {!isOnline && (
            <div className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 z-50 px-3 py-1 rounded-full bg-amber-500 text-stone-950 text-[10px] font-extrabold border border-stone-900 shadow-sm whitespace-nowrap">
              Chế độ Ngoại tuyến · Đã lưu bộ nhớ đệm
            </div>
          )}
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
              <span className="font-bold text-stone-700">3 Kỹ năng đặc biệt</span>
              <span className="font-extrabold">1 / 2 / 3 (Q / E / R)</span>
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
              Kỹ năng:{' '}
              <span className="font-bold text-orange-700">
                {selectedRooster.combatSkills.map((s) => COMBAT_SKILLS[s].name).join(' · ')}
              </span>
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
