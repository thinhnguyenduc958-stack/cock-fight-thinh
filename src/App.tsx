import React, {Component, useCallback, useEffect, useState} from 'react';
import {BrowserRouter, Navigate, Route, Routes, useNavigate} from 'react-router-dom';
import {soundEngine} from './audio/soundEngine';
import {ArenaScreen} from './components/ArenaScreen';
import {CollectionScreen} from './components/CollectionScreen';
import {HowToPlayScreen} from './components/HowToPlayScreen';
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
import {ARENA_TIERS, ROOSTER_MAP} from './data/roosters';
import {useDeviceLayout} from './hooks/useDeviceLayout';
import {useOnlineStatus} from './hooks/usePWAInstall';
import {
  ArenaMapId,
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
  HOW_TO_PLAY: '/how-to-play',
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
  const {resolvedLayout} = useDeviceLayout(progress.settings.layoutMode);
  const isOnline = useOnlineStatus();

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

  const handleMarkTutorialSeen = useCallback(() => {
    updateAndSave((prev) => {
      if (prev.hasSeenTutorial) return prev;
      return {...prev, hasSeenTutorial: true};
    });
  }, [updateAndSave]);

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

  const handleSelectMap = useCallback(
    (mapId: ArenaMapId) => {
      updateAndSave((prev) => ({...prev, selectedMapId: mapId}));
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

  const isDesktop = resolvedLayout === 'desktop';

  const wrapPanel = (child: React.ReactNode) => {
    if (!isDesktop) return child;
    return (
      <div className="w-full h-full bg-gradient-to-br from-[#1b140d] via-[#271b11] to-[#121c12] flex items-center justify-center p-4">
        <div className="w-full max-w-4xl h-full max-h-[820px] rounded-3xl border-4 border-stone-900 shadow-[0_18px_50px_rgba(0,0,0,0.65)] overflow-hidden bg-[#FEF3C7]">
          {child}
        </div>
      </div>
    );
  };

  return (
    <div
      className={`w-full h-[100dvh] overflow-hidden ${
        isDesktop
          ? 'bg-[#121912]'
          : 'bg-gradient-to-br from-[#1b2e1e] via-[#273e24] to-[#162317] flex items-center justify-center sm:p-3'
      }`}
    >
      <div
        className={
          isDesktop
            ? 'relative w-full h-full overflow-hidden'
            : 'relative w-full h-full sm:h-[min(94dvh,840px)] sm:w-auto sm:aspect-[9/16] sm:rounded-[36px] sm:border-4 sm:border-stone-900 sm:shadow-[0_24px_60px_rgba(0,0,0,0.55)] overflow-hidden bg-[#FEF3C7]'
        }
      >
        <Routes>
          <Route
            path="/"
            element={
              !progress.hasSeenTutorial ? (
                wrapPanel(
                  <HowToPlayScreen
                    rooster={selectedRooster}
                    isFirstTime={true}
                    onComplete={() => {
                      handleMarkTutorialSeen();
                      navigateScreen('MENU');
                    }}
                    onStartBattle={() => {
                      handleMarkTutorialSeen();
                      navigateScreen('PLAY');
                    }}
                  />
                )
              ) : (
                <MainMenu
                  progress={progress}
                  profiles={profiles}
                  layout={resolvedLayout}
                  onNavigate={navigateScreen}
                  onSelectTier={handleSelectTier}
                  onSelectMap={handleSelectMap}
                  onUpdateSettings={handleUpdateSettings}
                  onStartBattle={() => navigateScreen('PLAY')}
                  onCreateProfile={handleCreateProfile}
                  onSwitchProfile={handleSwitchProfile}
                  onRenameProfile={handleRenameProfile}
                  onDeleteProfile={handleDeleteProfile}
                />
              )
            }
          />
          <Route
            path="/how-to-play"
            element={wrapPanel(
              <HowToPlayScreen
                rooster={selectedRooster}
                isFirstTime={!progress.hasSeenTutorial}
                onComplete={() => {
                  handleMarkTutorialSeen();
                  navigateScreen('MENU');
                }}
                onStartBattle={() => {
                  handleMarkTutorialSeen();
                  navigateScreen('PLAY');
                }}
              />
            )}
          />
          <Route
            path="/roosters"
            element={wrapPanel(
              <RoosterSelectScreen
                progress={progress}
                onSelectRooster={handleSelectRooster}
                onUnlockRooster={handleUnlockRooster}
                onBack={() => navigateScreen('MENU')}
                onStartBattle={() => navigateScreen('PLAY')}
              />
            )}
          />
          <Route
            path="/skill-upgrade"
            element={wrapPanel(
              <SkillUpgradeScreen
                progress={progress}
                onUpgradeSkillStat={handleUpgradeSkillStat}
                onUpgradeCombatSkill={handleUpgradeCombatSkill}
                onBack={() => navigateScreen('MENU')}
              />
            )}
          />
          <Route
            path="/shop"
            element={wrapPanel(
              <ShopScreen
                progress={progress}
                onUnlockRooster={handleUnlockRooster}
                onUpgradeStat={handleUpgradeStat}
                onSelectRooster={handleSelectRooster}
                onOpenSkillUpgrade={() => navigateScreen('SKILL_UPGRADE')}
                onBack={() => navigateScreen('MENU')}
              />
            )}
          />
          <Route
            path="/collection"
            element={wrapPanel(
              <CollectionScreen
                progress={progress}
                onSelectRooster={handleSelectRooster}
                onGoToShop={() => navigateScreen('SHOP')}
                onBack={() => navigateScreen('MENU')}
              />
            )}
          />
          <Route
            path="/missions"
            element={wrapPanel(
              <MissionsScreen
                progress={progress}
                onClaimDaily={handleClaimDaily}
                onClaimAchievement={handleClaimAchievement}
                onBack={() => navigateScreen('MENU')}
              />
            )}
          />
          <Route
            path="/settings"
            element={wrapPanel(
              <SettingsScreen
                progress={progress}
                profiles={profiles}
                onUpdateSettings={handleUpdateSettings}
                onResetProgress={handleResetProgress}
                onOpenHowToPlay={() => navigateScreen('HOW_TO_PLAY')}
                onCreateProfile={handleCreateProfile}
                onSwitchProfile={handleSwitchProfile}
                onRenameProfile={handleRenameProfile}
                onDeleteProfile={handleDeleteProfile}
                onBack={() => navigateScreen('MENU')}
              />
            )}
          />
          <Route
            path="/play"
            element={
              <ArenaScreen
                playerRooster={selectedRooster}
                playerSkillTree={progress.skillTrees[selectedRooster.id]}
                playerSkillLevels={progress.skillLevels[selectedRooster.id]}
                tier={selectedTier}
                mapId={progress.selectedMapId}
                layout={resolvedLayout}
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
