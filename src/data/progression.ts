import {
  AchievementDef,
  AIDifficulty,
  ArenaMapId,
  CombatSkillId,
  MatchHistoryEntry,
  MatchResult,
  MissionDef,
  PlayerProfileSummary,
  PlayerProgress,
  RoosterId,
  RoosterSkillTree,
  RoosterUpgrades,
  SkillStatKey,
  StatKey,
} from '../types/game';
import {
  ALL_COMBAT_SKILL_ORDER,
  ARENA_MAPS,
  ARENA_TIERS,
  COMBAT_SKILLS,
  getHeroCombatProfile,
  ROOSTER_MAP,
  ROOSTERS,
} from './roosters';
import {getRoosterSkills} from '../game/skills/registry';

const LEGACY_STORAGE_KEY = 'rooster_arena_save_v1';
export const ACTIVE_PLAYER_KEY = 'rooster_arena_active_player_id';
export const PROFILES_INDEX_KEY = 'rooster_arena_profiles_index';
export const PLAYER_DATA_PREFIX = 'rooster_arena_player_';
const CURRENT_SCHEMA_VERSION = 5;
const MAX_MATCH_HISTORY = 30;

export const MAX_UPGRADE_LEVEL = 5;
export const MAX_SKILL_TREE_LEVEL = 10;
export const MAX_COMBAT_SKILL_LEVEL = 5;

export function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getXpForNextLevel(level: number): number {
  return 100 + (level - 1) * 75;
}

export function getUpgradeCost(currentLevel: number): number {
  return 90 + currentLevel * 75;
}

export function getSkillTreeUpgradeCost(currentLevel: number): number {
  return 55 + currentLevel * 45 + Math.floor(currentLevel * currentLevel * 4);
}

export function getCombatSkillUpgradeCost(currentLevel: number): number {
  return 110 + (currentLevel - 1) * 95;
}

export const DAILY_MISSIONS: MissionDef[] = [
  {
    id: 'daily_play_2',
    title: 'Khởi động sân đấu',
    description: 'Tham gia 2 trận đấu bất kỳ hôm nay',
    target: 2,
    rewardCoins: 90,
    rewardXp: 60,
    metric: 'matchesPlayed',
  },
  {
    id: 'daily_win_2',
    title: 'Chiến thắng giòn giã',
    description: 'Giành 2 chiến thắng trong ngày',
    target: 2,
    rewardCoins: 160,
    rewardXp: 100,
    metric: 'matchesWon',
  },
  {
    id: 'daily_hits_18',
    title: 'Mổ liên hoàn',
    description: 'Đánh trúng đối thủ 18 lần',
    target: 18,
    rewardCoins: 110,
    rewardXp: 70,
    metric: 'hitsLanded',
  },
  {
    id: 'daily_skill_4',
    title: 'Tuyệt kỹ gà chiến',
    description: 'Sử dụng kỹ năng đặc biệt 4 lần',
    target: 4,
    rewardCoins: 120,
    rewardXp: 80,
    metric: 'skillsUsed',
  },
  {
    id: 'daily_dodge_6',
    title: 'Né đòn điêu luyện',
    description: 'Thực hiện né tránh 6 lần trong trận',
    target: 6,
    rewardCoins: 100,
    rewardXp: 65,
    metric: 'dodgesDone',
  },
  {
    id: 'daily_boss_1',
    title: 'Thợ săn Boss Hộ Vệ',
    description: 'Hạ gục 1 Boss Hộ Vệ giữa đấu trường',
    target: 1,
    rewardCoins: 150,
    rewardXp: 95,
    metric: 'bossSlain',
  },
  {
    id: 'daily_rune_3',
    title: 'Thu thập Ngọc Thần',
    description: 'Nhặt 3 Ngọc Đấu Trường trong trận đấu',
    target: 3,
    rewardCoins: 115,
    rewardXp: 75,
    metric: 'runesCollected',
  },
];

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'ach_first_win',
    title: 'Chiến Thắng Đầu Tiên',
    description: 'Thắng trận đấu đầu tiên trong Đấu Trường Gà',
    target: 1,
    rewardCoins: 150,
    checkValue: (p) => p.career.totalWins,
  },
  {
    id: 'ach_5_wins',
    title: 'Gà Chiến Thực Thụ',
    description: 'Tích lũy 5 trận thắng trước AI',
    target: 5,
    rewardCoins: 300,
    checkValue: (p) => p.career.totalWins,
  },
  {
    id: 'ach_15_wins',
    title: 'Huyền Thoại Sân Vườn',
    description: 'Tích lũy 15 trận thắng',
    target: 15,
    rewardCoins: 600,
    checkValue: (p) => p.career.totalWins,
  },
  {
    id: 'ach_3_roosters',
    title: 'Nhà Sưu Tập Gà',
    description: 'Sở hữu ít nhất 3 giống gà chiến',
    target: 3,
    rewardCoins: 250,
    checkValue: (p) => p.unlockedRoosters.length,
  },
  {
    id: 'ach_all_roosters',
    title: 'Đội Hình Toàn Sao',
    description: 'Mở khóa toàn bộ 6 giống gà giả tưởng',
    target: 6,
    rewardCoins: 800,
    checkValue: (p) => p.unlockedRoosters.length,
  },
  {
    id: 'ach_combo_5',
    title: 'Liên Kích Chớp Nhoáng',
    description: 'Đạt chuỗi combo 5 đòn liên tiếp',
    target: 5,
    rewardCoins: 200,
    checkValue: (p) => p.career.maxComboEver,
  },
  {
    id: 'ach_max_stat',
    title: 'Huấn Luyện Đỉnh Cao',
    description: 'Nâng một chỉ số kỹ năng lên cấp 10',
    target: 10,
    rewardCoins: 450,
    checkValue: (p) => {
      let maxVal = 0;
      for (const id of Object.keys(p.skillTrees) as RoosterId[]) {
        const tree = p.skillTrees[id];
        if (!tree) continue;
        maxVal = Math.max(
          maxVal,
          tree.attack,
          tree.defense,
          tree.speed,
          tree.stamina,
          tree.critical,
          tree.recovery
        );
      }
      return maxVal;
    },
  },
  {
    id: 'ach_boss_5',
    title: 'Chúa Tể Hộ Vệ',
    description: 'Hạ gục tổng cộng 5 Boss Hộ Vệ trong đấu trường',
    target: 5,
    rewardCoins: 400,
    checkValue: (p) => p.career.bossSlainTotal ?? 0,
  },
];

function createEmptyUpgrades(): Record<RoosterId, RoosterUpgrades> {
  const map = {} as Record<RoosterId, RoosterUpgrades>;
  for (const r of ROOSTERS) {
    map[r.id] = {power: 0, speed: 0, defense: 0, energy: 0};
  }
  return map;
}

export function createEmptySkillTree(): RoosterSkillTree {
  return {
    attack: 0,
    defense: 0,
    speed: 0,
    stamina: 0,
    critical: 0,
    recovery: 0,
  };
}

function createEmptySkillTrees(): Record<RoosterId, RoosterSkillTree> {
  const map = {} as Record<RoosterId, RoosterSkillTree>;
  for (const r of ROOSTERS) {
    map[r.id] = createEmptySkillTree();
  }
  return map;
}

function createDefaultUnlockedSkills(): Record<RoosterId, CombatSkillId[]> {
  const map = {} as Record<RoosterId, CombatSkillId[]>;
  for (const r of ROOSTERS) {
    map[r.id] = [...ALL_COMBAT_SKILL_ORDER];
  }
  return map;
}

function createDefaultSkillLevels(): Record<RoosterId, Partial<Record<CombatSkillId, number>>> {
  const map = {} as Record<RoosterId, Partial<Record<CombatSkillId, number>>>;
  for (const r of ROOSTERS) {
    map[r.id] = {
      FIRE_DASH: 1,
      THUNDER_STRIKE: 1,
      IRON_SHIELD: 1,
      WIND_SPIN: 1,
      HEALING_AURA: 1,
    };
  }
  return map;
}

export function createDefaultCharacterSkillLevels(
  legacy?: Record<RoosterId, Partial<Record<CombatSkillId, number>>>
): Record<RoosterId, Partial<Record<string, number>>> {
  const map = {} as Record<RoosterId, Partial<Record<string, number>>>;
  for (const r of ROOSTERS) {
    const defs = getRoosterSkills(r.id);
    const charMap: Partial<Record<string, number>> = {};
    for (const d of defs) {
      const legacyLv = d.legacyLink ? legacy?.[r.id]?.[d.legacyLink] : undefined;
      charMap[d.id] = legacyLv ?? 1;
    }
    map[r.id] = charMap;
  }
  return map;
}

export function createDefaultUnlockedSkins(): Record<RoosterId, string[]> {
  const map = {} as Record<RoosterId, string[]>;
  for (const r of ROOSTERS) {
    map[r.id] = ['default'];
  }
  return map;
}

export function createDefaultEquippedSkins(): Record<RoosterId, string> {
  const map = {} as Record<RoosterId, string>;
  for (const r of ROOSTERS) {
    map[r.id] = 'default';
  }
  return map;
}

export function generatePlayerId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `plr_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
  }
  const timePart = Date.now().toString(36);
  const randPart = Math.random().toString(36).slice(2, 8);
  return `plr_${timePart}_${randPart}`;
}

export function getPlayerStorageKey(playerId: string): string {
  return `${PLAYER_DATA_PREFIX}${playerId}`;
}

function sanitizeUsername(name: string | undefined, fallback = 'Chiến Kê 1'): string {
  const trimmed = (name || '').trim().replace(/\s+/g, ' ').slice(0, 24);
  return trimmed || fallback;
}

export function createDefaultProgress(
  id: string = generatePlayerId(),
  username = 'Chiến Kê 1'
): PlayerProgress {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    id,
    username: sanitizeUsername(username),
    hasSeenTutorial: false,
    coins: 250,
    xp: 0,
    level: 1,
    selectedRoosterId: 'pyro',
    selectedTierId: 'rookie',
    selectedAIDifficulty: 'NORMAL',
    selectedMapId: 'farm',
    unlockedRoosters: ['pyro'],
    unlockedSkins: createDefaultUnlockedSkins(),
    equippedSkins: createDefaultEquippedSkins(),
    upgrades: createEmptyUpgrades(),
    skillTrees: createEmptySkillTrees(),
    unlockedSkills: createDefaultUnlockedSkills(),
    skillLevels: createDefaultSkillLevels(),
    characterSkillLevels: createDefaultCharacterSkillLevels(),
    settings: {
      masterVolume: 1,
      musicVolume: 0.45,
      sfxVolume: 0.75,
      vibration: true,
      quality: 'high',
      layoutMode: 'auto',
      reduceShake: false,
      reduceFlash: false,
      screenShakeEnabled: true,
      reducedMotion: false,
      hitFlashIntensity: 1,
      lowHpWarningEnabled: true,
      showPerformanceHud: false,
      p2KeyScheme: 'numpad',
    },
    daily: {
      dateKey: getTodayKey(),
      matchesPlayed: 0,
      matchesWon: 0,
      hitsLanded: 0,
      skillsUsed: 0,
      dodgesDone: 0,
      bossSlain: 0,
      runesCollected: 0,
      claimedIds: [],
    },
    career: {
      totalMatches: 0,
      totalWins: 0,
      totalHits: 0,
      totalSkills: 0,
      totalDodges: 0,
      maxComboEver: 0,
      flawlessWins: 0,
      bossSlainTotal: 0,
      runesCollectedTotal: 0,
      onlineWins: 0,
      claimedAchievements: [],
    },
    matchHistory: [],
  };
}

function clampInt(val: unknown, min: number, max: number, fallback = min): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(num)));
}

function normalizeMatchHistory(rawList: unknown): MatchHistoryEntry[] {
  if (!Array.isArray(rawList)) return [];
  const valid: MatchHistoryEntry[] = [];
  for (const item of rawList.slice(0, MAX_MATCH_HISTORY)) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Partial<MatchHistoryEntry>;
    const playerRoosterId =
      rec.playerRoosterId && ROOSTER_MAP[rec.playerRoosterId] ? rec.playerRoosterId : 'pyro';
    const enemyRoosterId =
      rec.enemyRoosterId && ROOSTER_MAP[rec.enemyRoosterId] ? rec.enemyRoosterId : 'volt';
    valid.push({
      id: typeof rec.id === 'string' && rec.id ? rec.id : `m_${valid.length}_${Date.now()}`,
      playedAt: typeof rec.playedAt === 'string' && rec.playedAt ? rec.playedAt : new Date().toISOString(),
      tierName: typeof rec.tierName === 'string' && rec.tierName ? rec.tierName : 'Sân Vườn Tập Sự',
      playerRoosterId,
      enemyRoosterId,
      enemyRoosterName:
        typeof rec.enemyRoosterName === 'string' && rec.enemyRoosterName
          ? rec.enemyRoosterName
          : ROOSTER_MAP[enemyRoosterId].name,
      victory: Boolean(rec.victory),
      damageDealt: Math.max(0, Math.round(Number(rec.damageDealt) || 0)),
      hitsLanded: Math.max(0, Math.round(Number(rec.hitsLanded) || 0)),
      coinsEarned: Math.max(0, Math.round(Number(rec.coinsEarned) || 0)),
      xpEarned: Math.max(0, Math.round(Number(rec.xpEarned) || 0)),
      durationSec: Math.max(0, Math.round(Number(rec.durationSec) || 0)),
    });
  }
  return valid;
}

function normalizeProgress(
  parsed: Partial<PlayerProgress>,
  idOverride?: string,
  usernameFallback = 'Chiến Kê 1'
): PlayerProgress {
  const targetId =
    typeof idOverride === 'string' && idOverride.trim()
      ? idOverride.trim()
      : typeof parsed.id === 'string' && parsed.id.trim()
        ? parsed.id.trim()
        : generatePlayerId();
  const fallback = createDefaultProgress(targetId, usernameFallback);
  const today = getTodayKey();

  const upgrades = createEmptyUpgrades();
  if (parsed.upgrades) {
    for (const r of ROOSTERS) {
      const u = parsed.upgrades[r.id];
      if (u) {
        upgrades[r.id] = {
          power: clampInt(u.power, 0, MAX_UPGRADE_LEVEL, 0),
          speed: clampInt(u.speed, 0, MAX_UPGRADE_LEVEL, 0),
          defense: clampInt(u.defense, 0, MAX_UPGRADE_LEVEL, 0),
          energy: clampInt(u.energy, 0, MAX_UPGRADE_LEVEL, 0),
        };
      }
    }
  }

  // Migrate v1 4-stat upgrades into v2+ 6-stat skillTrees seamlessly without losing progress
  const skillTrees = createEmptySkillTrees();
  for (const r of ROOSTERS) {
    const savedTree = parsed.skillTrees?.[r.id];
    const legacy = upgrades[r.id];
    if (savedTree) {
      skillTrees[r.id] = {
        attack: clampInt(savedTree.attack, 0, MAX_SKILL_TREE_LEVEL, 0),
        defense: clampInt(savedTree.defense, 0, MAX_SKILL_TREE_LEVEL, 0),
        speed: clampInt(savedTree.speed, 0, MAX_SKILL_TREE_LEVEL, 0),
        stamina: clampInt(savedTree.stamina, 0, MAX_SKILL_TREE_LEVEL, 0),
        critical: clampInt(savedTree.critical, 0, MAX_SKILL_TREE_LEVEL, 0),
        recovery: clampInt(savedTree.recovery, 0, MAX_SKILL_TREE_LEVEL, 0),
      };
    } else {
      skillTrees[r.id] = {
        attack: clampInt(legacy.power * 2, 0, MAX_SKILL_TREE_LEVEL, 0),
        defense: clampInt(legacy.defense * 2, 0, MAX_SKILL_TREE_LEVEL, 0),
        speed: clampInt(legacy.speed * 2, 0, MAX_SKILL_TREE_LEVEL, 0),
        stamina: clampInt(legacy.energy * 2, 0, MAX_SKILL_TREE_LEVEL, 0),
        critical: 0,
        recovery: clampInt(legacy.energy, 0, MAX_SKILL_TREE_LEVEL, 0),
      };
    }
  }

  const unlockedSkills = createDefaultUnlockedSkills();
  if (parsed.unlockedSkills) {
    for (const r of ROOSTERS) {
      const list = parsed.unlockedSkills[r.id];
      if (Array.isArray(list)) {
        const valid = list.filter((s): s is CombatSkillId => Boolean(COMBAT_SKILLS[s as CombatSkillId]));
        for (const required of ALL_COMBAT_SKILL_ORDER) {
          if (!valid.includes(required)) valid.push(required);
        }
        unlockedSkills[r.id] = valid;
      }
    }
  }

  const skillLevels = createDefaultSkillLevels();
  if (parsed.skillLevels) {
    for (const r of ROOSTERS) {
      const lvMap = parsed.skillLevels[r.id];
      if (lvMap) {
        for (const sid of ALL_COMBAT_SKILL_ORDER) {
          skillLevels[r.id][sid] = clampInt(lvMap[sid], 1, MAX_COMBAT_SKILL_LEVEL, 1);
        }
      }
    }
  }

  const characterSkillLevels = createDefaultCharacterSkillLevels(skillLevels);
  if (parsed.characterSkillLevels) {
    for (const r of ROOSTERS) {
      const savedMap = parsed.characterSkillLevels[r.id];
      if (savedMap) {
        for (const d of getRoosterSkills(r.id)) {
          if (savedMap[d.id] !== undefined) {
            characterSkillLevels[r.id][d.id] = clampInt(savedMap[d.id], 1, MAX_COMBAT_SKILL_LEVEL, 1);
          }
        }
      }
    }
  }

  const unlocked: RoosterId[] = Array.isArray(parsed.unlockedRoosters)
    ? parsed.unlockedRoosters.filter((id): id is RoosterId => Boolean(ROOSTER_MAP[id as RoosterId]))
    : ['pyro'];
  if (!unlocked.includes('pyro')) unlocked.unshift('pyro');

  const selectedRoosterId =
    parsed.selectedRoosterId && unlocked.includes(parsed.selectedRoosterId)
      ? parsed.selectedRoosterId
      : 'pyro';

  const selectedTierId =
    parsed.selectedTierId && ARENA_TIERS.some((t) => t.id === parsed.selectedTierId)
      ? parsed.selectedTierId
      : 'rookie';

  const selectedMapId: ArenaMapId =
    parsed.selectedMapId && ARENA_MAPS.some((m) => m.id === parsed.selectedMapId)
      ? parsed.selectedMapId
      : 'farm';

  const selectedAIDifficulty: AIDifficulty =
    parsed.selectedAIDifficulty === 'EASY' ||
    parsed.selectedAIDifficulty === 'NORMAL' ||
    parsed.selectedAIDifficulty === 'HARD'
      ? parsed.selectedAIDifficulty
      : parsed.selectedTierId === 'rookie'
        ? 'EASY'
        : parsed.selectedTierId === 'fighter' || parsed.selectedTierId === 'champion'
          ? 'HARD'
          : 'NORMAL';

  const unlockedSkins = createDefaultUnlockedSkins();
  if (parsed.unlockedSkins) {
    for (const r of ROOSTERS) {
      const list = parsed.unlockedSkins[r.id];
      if (Array.isArray(list)) {
        const clean = Array.from(
          new Set(['default', ...list.filter((s): s is string => typeof s === 'string' && s.length > 0)])
        );
        unlockedSkins[r.id] = clean;
      }
    }
  }

  const equippedSkins = createDefaultEquippedSkins();
  if (parsed.equippedSkins) {
    for (const r of ROOSTERS) {
      const eq = parsed.equippedSkins[r.id];
      if (typeof eq === 'string' && unlockedSkins[r.id].includes(eq)) {
        equippedSkins[r.id] = eq;
      }
    }
  }

  const dailyMatchesDate = parsed.daily?.dateKey === today;

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    id: targetId,
    username: sanitizeUsername(parsed.username, usernameFallback),
    hasSeenTutorial: Boolean(parsed.hasSeenTutorial),
    coins: typeof parsed.coins === 'number' && parsed.coins >= 0 ? Math.floor(parsed.coins) : fallback.coins,
    xp: typeof parsed.xp === 'number' && parsed.xp >= 0 ? Math.floor(parsed.xp) : fallback.xp,
    level: typeof parsed.level === 'number' && parsed.level >= 1 ? Math.floor(parsed.level) : fallback.level,
    selectedRoosterId,
    selectedTierId,
    selectedAIDifficulty,
    selectedMapId,
    unlockedRoosters: unlocked,
    unlockedSkins,
    equippedSkins,
    upgrades,
    skillTrees,
    unlockedSkills,
    skillLevels,
    characterSkillLevels,
    settings: {
      masterVolume:
        typeof parsed.settings?.masterVolume === 'number'
          ? Math.min(1, Math.max(0, parsed.settings.masterVolume))
          : 1,
      musicVolume:
        typeof parsed.settings?.musicVolume === 'number'
          ? Math.min(1, Math.max(0, parsed.settings.musicVolume))
          : fallback.settings.musicVolume,
      sfxVolume:
        typeof parsed.settings?.sfxVolume === 'number'
          ? Math.min(1, Math.max(0, parsed.settings.sfxVolume))
          : fallback.settings.sfxVolume,
      vibration:
        typeof parsed.settings?.vibration === 'boolean'
          ? parsed.settings.vibration
          : fallback.settings.vibration,
      quality:
        parsed.settings?.quality === 'low' ||
        parsed.settings?.quality === 'medium' ||
        parsed.settings?.quality === 'high'
          ? parsed.settings.quality
          : fallback.settings.quality,
      layoutMode:
        parsed.settings?.layoutMode === 'auto' ||
        parsed.settings?.layoutMode === 'desktop' ||
        parsed.settings?.layoutMode === 'mobile'
          ? parsed.settings.layoutMode
          : 'auto',
      reduceShake:
        typeof parsed.settings?.reduceShake === 'boolean'
          ? parsed.settings.reduceShake
          : false,
      reduceFlash:
        typeof parsed.settings?.reduceFlash === 'boolean'
          ? parsed.settings.reduceFlash
          : false,
      screenShakeEnabled:
        typeof parsed.settings?.screenShakeEnabled === 'boolean'
          ? parsed.settings.screenShakeEnabled
          : !(typeof parsed.settings?.reduceShake === 'boolean' && parsed.settings.reduceShake),
      reducedMotion:
        typeof parsed.settings?.reducedMotion === 'boolean'
          ? parsed.settings.reducedMotion
          : false,
      hitFlashIntensity:
        typeof parsed.settings?.hitFlashIntensity === 'number'
          ? Math.min(1, Math.max(0, parsed.settings.hitFlashIntensity))
          : parsed.settings?.reduceFlash
            ? 0.35
            : 1,
      lowHpWarningEnabled:
        typeof parsed.settings?.lowHpWarningEnabled === 'boolean'
          ? parsed.settings.lowHpWarningEnabled
          : true,
      showPerformanceHud:
        typeof parsed.settings?.showPerformanceHud === 'boolean'
          ? parsed.settings.showPerformanceHud
          : false,
      p2KeyScheme:
        parsed.settings?.p2KeyScheme === 'compact' ? 'compact' : 'numpad',
    },
    daily:
      dailyMatchesDate && parsed.daily
        ? {
            dateKey: today,
            matchesPlayed: Number(parsed.daily.matchesPlayed) || 0,
            matchesWon: Number(parsed.daily.matchesWon) || 0,
            hitsLanded: Number(parsed.daily.hitsLanded) || 0,
            skillsUsed: Number(parsed.daily.skillsUsed) || 0,
            dodgesDone: Number(parsed.daily.dodgesDone) || 0,
            bossSlain: Number(parsed.daily.bossSlain) || 0,
            runesCollected: Number(parsed.daily.runesCollected) || 0,
            claimedIds: Array.isArray(parsed.daily.claimedIds) ? parsed.daily.claimedIds : [],
          }
        : {
            dateKey: today,
            matchesPlayed: 0,
            matchesWon: 0,
            hitsLanded: 0,
            skillsUsed: 0,
            dodgesDone: 0,
            bossSlain: 0,
            runesCollected: 0,
            claimedIds: [],
          },
    career: {
      totalMatches: Number(parsed.career?.totalMatches) || 0,
      totalWins: Number(parsed.career?.totalWins) || 0,
      totalHits: Number(parsed.career?.totalHits) || 0,
      totalSkills: Number(parsed.career?.totalSkills) || 0,
      totalDodges: Number(parsed.career?.totalDodges) || 0,
      maxComboEver: Number(parsed.career?.maxComboEver) || 0,
      flawlessWins: Number(parsed.career?.flawlessWins) || 0,
      bossSlainTotal: Number(parsed.career?.bossSlainTotal) || 0,
      runesCollectedTotal: Number(parsed.career?.runesCollectedTotal) || 0,
      onlineWins: Number(parsed.career?.onlineWins) || 0,
      claimedAchievements: Array.isArray(parsed.career?.claimedAchievements)
        ? parsed.career.claimedAchievements
        : [],
    },
    matchHistory: normalizeMatchHistory(parsed.matchHistory),
  };
}

function buildSummary(progress: PlayerProgress): PlayerProfileSummary {
  return {
    id: progress.id,
    username: progress.username,
    level: progress.level,
    coins: progress.coins,
    totalWins: progress.career.totalWins,
    totalMatches: progress.career.totalMatches,
    updatedAt: new Date().toISOString(),
  };
}

function readRawProfilesIndex(): PlayerProfileSummary[] {
  try {
    const raw = localStorage.getItem(PROFILES_INDEX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (p): p is PlayerProfileSummary =>
        Boolean(p && typeof p === 'object' && typeof p.id === 'string' && p.id.trim())
    );
  } catch {
    return [];
  }
}

function writeProfilesIndex(list: PlayerProfileSummary[]): void {
  try {
    localStorage.setItem(PROFILES_INDEX_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function listPlayerProfiles(): PlayerProfileSummary[] {
  try {
    const indexed = readRawProfilesIndex();
    const summaries: PlayerProfileSummary[] = [];
    const seen = new Set<string>();

    for (const item of indexed) {
      if (seen.has(item.id)) continue;
      const raw = localStorage.getItem(getPlayerStorageKey(item.id));
      if (!raw) continue;
      try {
        const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
        const normalized = normalizeProgress(parsed, item.id, item.username);
        summaries.push({
          ...buildSummary(normalized),
          updatedAt: item.updatedAt || new Date().toISOString(),
        });
        seen.add(item.id);
      } catch {
        // Skip corrupted profile key
      }
    }

    // Also recover any orphaned player keys in localStorage if index was missing them
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith(PLAYER_DATA_PREFIX)) continue;
      const pid = key.slice(PLAYER_DATA_PREFIX.length);
      if (!pid || seen.has(pid)) continue;
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      try {
        const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
        const normalized = normalizeProgress(parsed, pid);
        summaries.push(buildSummary(normalized));
        seen.add(pid);
      } catch {
        // Ignore invalid entry
      }
    }

    return summaries;
  } catch {
    return [];
  }
}

export function saveProgress(progress: PlayerProgress): void {
  try {
    localStorage.setItem(getPlayerStorageKey(progress.id), JSON.stringify(progress));
    localStorage.setItem(ACTIVE_PLAYER_KEY, progress.id);

    const existing = readRawProfilesIndex();
    const summary = buildSummary(progress);
    const nextIndex = existing.some((p) => p.id === progress.id)
      ? existing.map((p) => (p.id === progress.id ? summary : p))
      : [...existing, summary];
    writeProfilesIndex(nextIndex);
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadProgress(): PlayerProgress {
  try {
    const activeId = localStorage.getItem(ACTIVE_PLAYER_KEY);
    if (activeId) {
      const rawActive = localStorage.getItem(getPlayerStorageKey(activeId));
      if (rawActive) {
        const parsed = JSON.parse(rawActive) as Partial<PlayerProgress>;
        const normalized = normalizeProgress(parsed, activeId);
        if ((parsed.schemaVersion || 1) < CURRENT_SCHEMA_VERSION || parsed.id !== activeId) {
          saveProgress(normalized);
        }
        return normalized;
      }
    }

    // If active ID was missing/broken, check if any existing profile exists in index
    const profiles = listPlayerProfiles();
    if (profiles.length > 0) {
      const switched = switchActivePlayer(profiles[0].id);
      if (switched) return switched;
    }

    // Migrate legacy single-key save (rooster_arena_save_v1) into an isolated profile ID
    const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacyRaw) {
      const parsedLegacy = JSON.parse(legacyRaw) as Partial<PlayerProgress>;
      const migratedId = generatePlayerId();
      const migrated = normalizeProgress(parsedLegacy, migratedId, 'Chiến Kê 1');
      saveProgress(migrated);
      localStorage.removeItem(LEGACY_STORAGE_KEY);
      return migrated;
    }

    // First-time player: create isolated initial profile
    const initial = createDefaultProgress(generatePlayerId(), 'Chiến Kê 1');
    saveProgress(initial);
    return initial;
  } catch {
    const fallback = createDefaultProgress(generatePlayerId(), 'Chiến Kê 1');
    saveProgress(fallback);
    return fallback;
  }
}

export function createPlayerProfile(username: string): PlayerProgress {
  const existing = listPlayerProfiles();
  const fallbackName = `Chiến Kê ${existing.length + 1}`;
  const cleanName = sanitizeUsername(username, fallbackName);
  const created = createDefaultProgress(generatePlayerId(), cleanName);
  saveProgress(created);
  return created;
}

export function switchActivePlayer(playerId: string): PlayerProgress | null {
  try {
    const raw = localStorage.getItem(getPlayerStorageKey(playerId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    const normalized = normalizeProgress(parsed, playerId);
    saveProgress(normalized);
    return normalized;
  } catch {
    return null;
  }
}

export function renamePlayerProfile(current: PlayerProgress, newUsername: string): PlayerProgress {
  const updated: PlayerProgress = {
    ...current,
    username: sanitizeUsername(newUsername, current.username),
  };
  saveProgress(updated);
  return updated;
}

export function deletePlayerProfile(
  playerId: string,
  currentActiveId: string
): {deleted: boolean; nextActive?: PlayerProgress} {
  try {
    const all = listPlayerProfiles();
    if (all.length <= 1) return {deleted: false};
    if (!all.some((p) => p.id === playerId)) return {deleted: false};

    localStorage.removeItem(getPlayerStorageKey(playerId));
    const remaining = readRawProfilesIndex().filter((p) => p.id !== playerId);
    writeProfilesIndex(remaining);

    if (playerId === currentActiveId) {
      const nextTarget = all.find((p) => p.id !== playerId);
      if (nextTarget) {
        const nextActive = switchActivePlayer(nextTarget.id) || undefined;
        return {deleted: true, nextActive};
      }
    }
    return {deleted: true};
  } catch {
    return {deleted: false};
  }
}

/**
 * Resets ONLY the game progress (coins, XP, level, roosters, upgrades, skills,
 * daily missions, career achievements, and match history) of the CURRENT player,
 * while preserving their Player ID, username, personal settings, and all other
 * players' isolated profiles.
 */
export function resetProgress(current?: PlayerProgress): PlayerProgress {
  const active = current || loadProgress();
  const fresh = createDefaultProgress(active.id, active.username);
  fresh.settings = {...active.settings};
  fresh.hasSeenTutorial = active.hasSeenTutorial;
  saveProgress(fresh);
  return fresh;
}

export function getEffectiveCombatStats(
  roosterId: RoosterId,
  skillTree: RoosterSkillTree
): {
  attackDamage: number;
  maxHp: number;
  armor: number;
  damageReduction: number;
  moveSpeed: number;
  attackRate: number;
  maxEnergy: number;
  critChance: number;
  energyRegen: number;
} {
  const base = ROOSTER_MAP[roosterId].baseStats;
  const profile = getHeroCombatProfile(roosterId);
  // Balanced for 1,500 - 2,000 base HP, MOBA equipment scaling, and 2 - 4 minute dynamic matches
  const maxHp = Math.min(2000, Math.max(1500, Math.round(1220 + base.defense * 36 + skillTree.defense * 18)));
  return {
    attackDamage: Math.round(28 + base.power * 1.35 + skillTree.attack * 2.2),
    maxHp,
    armor: Math.round(base.defense * 0.8 + skillTree.defense * 1.2),
    damageReduction: Math.min(0.28, base.defense * 0.004 + skillTree.defense * 0.008),
    moveSpeed: Math.round(192 + base.speed * 6.8 + skillTree.speed * 7.2),
    attackRate: Number((1 / profile.attackCycleSec).toFixed(1)),
    maxEnergy: Math.round(100 + base.energy * 2.2 + skillTree.stamina * 6),
    critChance: Math.min(0.36, 0.1 + skillTree.critical * 0.02),
    energyRegen: Number((5.2 + base.energy * 0.16 + skillTree.recovery * 0.45).toFixed(1)),
  };
}

export function getSkillStatPreview(
  roosterId: RoosterId,
  skillTree: RoosterSkillTree,
  stat: SkillStatKey,
  levelOffset = 0
): string {
  const simulated: RoosterSkillTree = {
    ...skillTree,
    [stat]: Math.min(MAX_SKILL_TREE_LEVEL, skillTree[stat] + levelOffset),
  };
  const s = getEffectiveCombatStats(roosterId, simulated);
  switch (stat) {
    case 'attack':
      return `${s.attackDamage} ST`;
    case 'defense':
      return `${s.maxHp} HP · ${Math.round(s.damageReduction * 100)}% giáp`;
    case 'speed':
      return `${s.moveSpeed} tốc`;
    case 'stamina':
      return `${s.maxEnergy} NL`;
    case 'critical':
      return `${Math.round(s.critChance * 100)}%`;
    case 'recovery':
      return `${s.energyRegen}/s`;
  }
}

export function getEffectiveRoosterStats(
  roosterId: RoosterId,
  upgrades: RoosterUpgrades,
  skillTree?: RoosterSkillTree
): Record<StatKey, number> {
  const base = ROOSTER_MAP[roosterId].baseStats;
  if (skillTree) {
    return {
      power: base.power + skillTree.attack,
      speed: base.speed + skillTree.speed,
      defense: base.defense + skillTree.defense,
      energy: base.energy + Math.round((skillTree.stamina + skillTree.recovery) * 0.5),
    };
  }
  return {
    power: base.power + upgrades.power * 2,
    speed: base.speed + upgrades.speed * 2,
    defense: base.defense + upgrades.defense * 2,
    energy: base.energy + upgrades.energy * 2,
  };
}

export function applyXpAndCoins(
  progress: PlayerProgress,
  coinsDelta: number,
  xpDelta: number
): {next: PlayerProgress; leveledUp: boolean; newLevel: number} {
  let xp = progress.xp + xpDelta;
  let level = progress.level;
  let bonusCoins = 0;
  let leveledUp = false;

  while (xp >= getXpForNextLevel(level)) {
    xp -= getXpForNextLevel(level);
    level += 1;
    bonusCoins += 75;
    leveledUp = true;
  }

  return {
    next: {
      ...progress,
      coins: progress.coins + coinsDelta + bonusCoins,
      xp,
      level,
    },
    leveledUp,
    newLevel: level,
  };
}

export function applyMatchOutcome(
  progress: PlayerProgress,
  result: Omit<MatchResult, 'leveledUp' | 'newLevel'>
): {next: PlayerProgress; finalResult: MatchResult} {
  const today = getTodayKey();
  const baseDaily =
    progress.daily.dateKey === today
      ? progress.daily
      : {
          dateKey: today,
          matchesPlayed: 0,
          matchesWon: 0,
          hitsLanded: 0,
          skillsUsed: 0,
          dodgesDone: 0,
          bossSlain: 0,
          runesCollected: 0,
          claimedIds: [],
        };

  const historyEntry: MatchHistoryEntry = {
    id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    playedAt: new Date().toISOString(),
    tierName: result.tierName,
    playerRoosterId: result.playerRoosterId || progress.selectedRoosterId,
    enemyRoosterId:
      result.enemyRoosterId ||
      ROOSTERS.find((r) => r.name === result.enemyRoosterName)?.id ||
      'volt',
    enemyRoosterName: result.enemyRoosterName,
    victory: result.victory,
    damageDealt: Math.round(result.stats.damageDealt),
    hitsLanded: result.stats.hitsLanded,
    coinsEarned: result.coinsEarned,
    xpEarned: result.xpEarned,
    durationSec: Math.round(result.stats.durationSec),
  };

  const withCounters: PlayerProgress = {
    ...progress,
    daily: {
      ...baseDaily,
      matchesPlayed: baseDaily.matchesPlayed + 1,
      matchesWon: baseDaily.matchesWon + (result.victory ? 1 : 0),
      hitsLanded: baseDaily.hitsLanded + result.stats.hitsLanded,
      skillsUsed: baseDaily.skillsUsed + result.stats.skillsUsed,
      dodgesDone: baseDaily.dodgesDone + result.stats.dodgesDone,
      bossSlain: (baseDaily.bossSlain ?? 0) + (result.stats.bossSlain ?? 0),
      runesCollected: (baseDaily.runesCollected ?? 0) + (result.stats.runesCollected ?? 0),
    },
    career: {
      ...progress.career,
      totalMatches: progress.career.totalMatches + 1,
      totalWins: progress.career.totalWins + (result.victory ? 1 : 0),
      totalHits: progress.career.totalHits + result.stats.hitsLanded,
      totalSkills: progress.career.totalSkills + result.stats.skillsUsed,
      totalDodges: progress.career.totalDodges + result.stats.dodgesDone,
      maxComboEver: Math.max(progress.career.maxComboEver, result.stats.maxCombo),
      flawlessWins:
        progress.career.flawlessWins + (result.victory && result.playerHpPercent >= 99 ? 1 : 0),
      bossSlainTotal: (progress.career.bossSlainTotal ?? 0) + (result.stats.bossSlain ?? 0),
      runesCollectedTotal:
        (progress.career.runesCollectedTotal ?? 0) + (result.stats.runesCollected ?? 0),
    },
    matchHistory: [historyEntry, ...(progress.matchHistory || [])].slice(0, MAX_MATCH_HISTORY),
  };

  const {next, leveledUp, newLevel} = applyXpAndCoins(
    withCounters,
    result.coinsEarned,
    result.xpEarned
  );

  saveProgress(next);

  return {
    next,
    finalResult: {
      ...result,
      leveledUp,
      newLevel,
    },
  };
}

export function getClaimableMissionsCount(progress: PlayerProgress): number {
  const today = getTodayKey();
  const daily = progress.daily.dateKey === today ? progress.daily : null;
  let count = 0;

  if (daily) {
    for (const m of DAILY_MISSIONS) {
      if (!daily.claimedIds.includes(m.id) && daily[m.metric] >= m.target) {
        count += 1;
      }
    }
  }

  for (const a of ACHIEVEMENTS) {
    if (!progress.career.claimedAchievements.includes(a.id) && a.checkValue(progress) >= a.target) {
      count += 1;
    }
  }

  return count;
}
