import React, {Component, useCallback, useEffect, useState} from 'react';
import {BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate} from 'react-router-dom';
import {soundEngine} from './audio/soundEngine';
import {ArenaScreen} from './components/ArenaScreen';
import {CollectionScreen} from './components/CollectionScreen';
import {HowToPlayScreen} from './components/HowToPlayScreen';
import {Local2PSetupScreen} from './components/Local2PSetupScreen';
import {MainMenu} from './components/MainMenu';
import {MissionsScreen} from './components/MissionsScreen';
import {ModeSelectScreen} from './components/ModeSelectScreen';
import {OnlineLobbyScreen} from './components/OnlineLobbyScreen';
import {RoosterSelectScreen} from './components/RoosterSelectScreen';
import {SettingsScreen} from './components/SettingsScreen';
import {ShopScreen} from './components/ShopScreen';
import {SkillUpgradeScreen} from './components/SkillUpgradeScreen';
import {
  ACHIEVEMENTS,
  applyMatchOutcome,
  applyXpAndCoins,
  createDefaultCharacterSkillLevels,
  createDefaultEquippedSkins,
  createDefaultUnlockedSkins,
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
import {getSkinById} from './data/skins';
import {getRoosterSkillById} from './game/skills/registry';
import {useDeviceLayout} from './hooks/useDeviceLayout';
import {useOnlineStatus} from './hooks/usePWAInstall';
import {MatchStartPayload} from './services/multiplayerClient';
import {
  AIDifficulty,
  ArenaMapId,
  CombatSkillId,
  GameMode,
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
  MODE_SELECT: '/mode',
  LOCAL_2P_SETUP: '/local-2p',
  PLAY: '/play',
  ROOSTER_SELECT: '/roosters',
  SKILL_UPGRADE: '/skill-upgrade',
  SHOP: '/shop',
  COLLECTION: '/collection',
  MISSIONS: '/missions',
  HOW_TO_PLAY: '/how-to-play',
  SETTINGS: '/settings',
  ONLINE_LOBBY: '/online',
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
  const [activeGameMode, setActiveGameMode] = useState<GameMode>('AI');
  const [p1LocalRoosterId, setP1LocalRoosterId] = useState<RoosterId>(
    () => loadProgress().selectedRoosterId || 'pyro'
  );
  const [p2LocalRoosterId, setP2LocalRoosterId] = useState<RoosterId>('volt');
  const [onlineMatch, setOnlineMatch] = useState<MatchStartPayload | null>(null);
  const navigate = useNavigate();
  const location = useLocation();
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

  const handleSelectAIDifficulty = useCallback(
    (diff: AIDifficulty) => {
      const mappedTier = diff === 'EASY' ? 'rookie' : diff === 'HARD' ? 'fighter' : 'farm';
      updateAndSave((prev) => ({
        ...prev,
        selectedAIDifficulty: diff,
        selectedTierId: mappedTier,
      }));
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

  const handleUnlockSkin = useCallback(
    (roosterId: RoosterId, skinId: string): boolean => {
      if (!progress.unlockedRoosters.includes(roosterId)) return false;
      const skinDef = getSkinById(roosterId, skinId);
      const currentOwned = progress.unlockedSkins?.[roosterId] || ['default'];
      if (currentOwned.includes(skinDef.id) || progress.coins < skinDef.cost) {
        return false;
      }
      const next: PlayerProgress = {
        ...progress,
        coins: progress.coins - skinDef.cost,
        unlockedSkins: {
          ...createDefaultUnlockedSkins(),
          ...(progress.unlockedSkins || {}),
          [roosterId]: [...currentOwned, skinDef.id],
        },
      };
      saveProgress(next);
      setProgress(next);
      refreshProfiles();
      return true;
    },
    [progress, refreshProfiles]
  );

  const handleEquipSkin = useCallback(
    (roosterId: RoosterId, skinId: string) => {
      const currentOwned = progress.unlockedSkins?.[roosterId] || ['default'];
      if (!currentOwned.includes(skinId)) return;
      updateAndSave((prev) => ({
        ...prev,
        equippedSkins: {
          ...createDefaultEquippedSkins(),
          ...(prev.equippedSkins || {}),
          [roosterId]: skinId,
        },
      }));
    },
    [progress.unlockedSkins, updateAndSave]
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

  const handleUpgradeCharacterSkill = useCallback(
    (id: RoosterId, skillId: string): boolean => {
      if (!progress.unlockedRoosters.includes(id)) return false;
      const def = getRoosterSkillById(skillId);
      const legacyLv = def?.legacyLink ? progress.skillLevels[id]?.[def.legacyLink] ?? 1 : 1;
      const curLv = progress.characterSkillLevels?.[id]?.[skillId] ?? legacyLv;
      if (curLv >= MAX_COMBAT_SKILL_LEVEL) return false;
      const cost = getCombatSkillUpgradeCost(curLv);
      if (progress.coins < cost) return false;

      const baseCharSkillMap =
        progress.characterSkillLevels || createDefaultCharacterSkillLevels(progress.skillLevels);
      const nextCharSkills = {
        ...baseCharSkillMap[id],
        [skillId]: curLv + 1,
      };
      const nextLegacyLevels = def?.legacyLink
        ? {
            ...progress.skillLevels[id],
            [def.legacyLink]: Math.max(progress.skillLevels[id]?.[def.legacyLink] ?? 1, curLv + 1),
          }
        : progress.skillLevels[id];

      const next: PlayerProgress = {
        ...progress,
        coins: progress.coins - cost,
        characterSkillLevels: {
          ...baseCharSkillMap,
          [id]: nextCharSkills,
        },
        skillLevels: {
          ...progress.skillLevels,
          [id]: nextLegacyLevels,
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
  const p1LocalRooster = ROOSTER_MAP[p1LocalRoosterId] || ROOSTER_MAP.pyro;
  const p2LocalRooster = ROOSTER_MAP[p2LocalRoosterId] || ROOSTER_MAP.volt;
  const selectedAIDifficulty: AIDifficulty = progress.selectedAIDifficulty || 'NORMAL';
  const selectedTier =
    ARENA_TIERS.find((t) => t.id === progress.selectedTierId) || ARENA_TIERS[0];

  const isDesktop = resolvedLayout === 'desktop';
  const isPlayRoute = location.pathname === '/play';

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
        isDesktop || isPlayRoute
          ? 'bg-[#121912]'
          : 'bg-gradient-to-br from-[#1b2e1e] via-[#273e24] to-[#162317] flex items-center justify-center sm:p-3'
      }`}
    >
      <div
        className={
          isDesktop || isPlayRoute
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
                  onSelectAIDifficulty={handleSelectAIDifficulty}
                  onSelectMap={handleSelectMap}
                  onUpdateSettings={handleUpdateSettings}
                  onStartBattle={() => {
                    setActiveGameMode('AI');
                    navigateScreen('PLAY');
                  }}
                  onOpenModeSelect={() => navigateScreen('MODE_SELECT')}
                  onStartLocal2P={() => {
                    setP1LocalRoosterId(progress.selectedRoosterId);
                    navigateScreen('LOCAL_2P_SETUP');
                  }}
                  onCreateProfile={handleCreateProfile}
                  onSwitchProfile={handleSwitchProfile}
                  onRenameProfile={handleRenameProfile}
                  onDeleteProfile={handleDeleteProfile}
                />
              )
            }
          />
          <Route
            path="/mode"
            element={
              <ModeSelectScreen
                progress={progress}
                layout={resolvedLayout}
                selectedDifficulty={selectedAIDifficulty}
                onSelectDifficulty={handleSelectAIDifficulty}
                onSelectMap={handleSelectMap}
                onStartAI={() => {
                  setActiveGameMode('AI');
                  navigateScreen('PLAY');
                }}
                onGoToLocal2PSetup={() => {
                  setP1LocalRoosterId(progress.selectedRoosterId);
                  navigateScreen('LOCAL_2P_SETUP');
                }}
                onGoToOnlineLobby={() => navigateScreen('ONLINE_LOBBY')}
                onChangeRooster={() => navigateScreen('ROOSTER_SELECT')}
                onBack={() => navigateScreen('MENU')}
              />
            }
          />
          <Route
            path="/online"
            element={
              <OnlineLobbyScreen
                progress={progress}
                layout={resolvedLayout}
                onMatchStart={(payload) => {
                  setOnlineMatch(payload);
                  setActiveGameMode('ONLINE');
                  navigateScreen('PLAY');
                }}
                onBack={() => navigateScreen('MODE_SELECT')}
              />
            }
          />
          <Route
            path="/local-2p"
            element={
              <Local2PSetupScreen
                layout={resolvedLayout}
                p1RoosterId={p1LocalRoosterId}
                p2RoosterId={p2LocalRoosterId}
                selectedMapId={progress.selectedMapId}
                onSelectP1Rooster={setP1LocalRoosterId}
                onSelectP2Rooster={setP2LocalRoosterId}
                onSelectMap={handleSelectMap}
                onStartMatch={() => {
                  setActiveGameMode('LOCAL_2P');
                  navigateScreen('PLAY');
                }}
                onBack={() => navigateScreen('MODE_SELECT')}
              />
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
                onUpgradeCharacterSkill={handleUpgradeCharacterSkill}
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
                onUnlockSkin={handleUnlockSkin}
                onEquipSkin={handleEquipSkin}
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
              activeGameMode === 'ONLINE' && onlineMatch ? (
                <ArenaScreen
                  mode="ONLINE"
                  aiDifficulty="NORMAL"
                  playerRooster={ROOSTER_MAP[onlineMatch.playerRoosterId] || selectedRooster}
                  p2Rooster={ROOSTER_MAP[onlineMatch.enemyRoosterId] || p2LocalRooster}
                  playerSkinId={onlineMatch.playerSkinId}
                  enemySkinId={onlineMatch.enemySkinId}
                  onlineLocalRole={onlineMatch.yourRole}
                  onlinePlayerName={onlineMatch.playerName}
                  onlineEnemyName={onlineMatch.enemyName}
                  playerSkillTree={progress.skillTrees[selectedRooster.id]}
                  playerSkillLevels={progress.skillLevels[selectedRooster.id]}
                  playerCharacterSkillLevels={progress.characterSkillLevels?.[selectedRooster.id]}
                  tier={selectedTier}
                  mapId={onlineMatch.mapId}
                  layout={resolvedLayout}
                  settings={progress.settings}
                  onUpdateSettings={handleUpdateSettings}
                  onMatchFinish={handleMatchFinish}
                  onChangeSetup={() => navigateScreen('ONLINE_LOBBY')}
                  onExitToMenu={() => navigateScreen('MENU')}
                />
              ) : (
                <ArenaScreen
                  mode={activeGameMode === 'ONLINE' ? 'AI' : activeGameMode}
                  aiDifficulty={selectedAIDifficulty}
                  playerRooster={activeGameMode === 'LOCAL_2P' ? p1LocalRooster : selectedRooster}
                  p2Rooster={activeGameMode === 'LOCAL_2P' ? p2LocalRooster : undefined}
                  playerSkinId={
                    activeGameMode === 'LOCAL_2P'
                      ? progress.equippedSkins?.[p1LocalRooster.id] || 'default'
                      : progress.equippedSkins?.[selectedRooster.id] || 'default'
                  }
                  enemySkinId={
                    activeGameMode === 'LOCAL_2P'
                      ? progress.equippedSkins?.[p2LocalRooster.id] || 'default'
                      : 'default'
                  }
                  playerSkillTree={progress.skillTrees[selectedRooster.id]}
                  playerSkillLevels={progress.skillLevels[selectedRooster.id]}
                  playerCharacterSkillLevels={progress.characterSkillLevels?.[selectedRooster.id]}
                  tier={selectedTier}
                  mapId={progress.selectedMapId}
                  layout={resolvedLayout}
                  settings={progress.settings}
                  onUpdateSettings={handleUpdateSettings}
                  onMatchFinish={handleMatchFinish}
                  onChangeSetup={() =>
                    navigateScreen(activeGameMode === 'LOCAL_2P' ? 'LOCAL_2P_SETUP' : 'MODE_SELECT')
                  }
                  onExitToMenu={() => navigateScreen('MENU')}
                />
              )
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
