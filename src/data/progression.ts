import {
  AchievementDef,
  MatchResult,
  MissionDef,
  PlayerProgress,
  RoosterId,
  RoosterUpgrades,
  StatKey,
} from '../types/game';
import {ARENA_TIERS, ROOSTER_MAP, ROOSTERS} from './roosters';

const STORAGE_KEY = 'rooster_arena_save_v1';

export const MAX_UPGRADE_LEVEL = 5;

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
    description: 'Nâng một chỉ số bất kỳ lên cấp 5',
    target: 5,
    rewardCoins: 350,
    checkValue: (p) => {
      let maxVal = 0;
      for (const id of Object.keys(p.upgrades) as RoosterId[]) {
        const u = p.upgrades[id];
        maxVal = Math.max(maxVal, u.power, u.speed, u.defense, u.energy);
      }
      return maxVal;
    },
  },
];

function createEmptyUpgrades(): Record<RoosterId, RoosterUpgrades> {
  const map = {} as Record<RoosterId, RoosterUpgrades>;
  for (const r of ROOSTERS) {
    map[r.id] = {power: 0, speed: 0, defense: 0, energy: 0};
  }
  return map;
}

export function createDefaultProgress(): PlayerProgress {
  return {
    coins: 200,
    xp: 0,
    level: 1,
    selectedRoosterId: 'pyro',
    selectedTierId: 'rookie',
    unlockedRoosters: ['pyro'],
    upgrades: createEmptyUpgrades(),
    settings: {
      musicVolume: 0.45,
      sfxVolume: 0.75,
      vibration: true,
      quality: 'high',
    },
    daily: {
      dateKey: getTodayKey(),
      matchesPlayed: 0,
      matchesWon: 0,
      hitsLanded: 0,
      skillsUsed: 0,
      dodgesDone: 0,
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
      claimedAchievements: [],
    },
  };
}

export function loadProgress(): PlayerProgress {
  const fallback = createDefaultProgress();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    const today = getTodayKey();

    const upgrades = createEmptyUpgrades();
    if (parsed.upgrades) {
      for (const r of ROOSTERS) {
        const u = parsed.upgrades[r.id];
        if (u) {
          upgrades[r.id] = {
            power: Math.min(MAX_UPGRADE_LEVEL, Math.max(0, Number(u.power) || 0)),
            speed: Math.min(MAX_UPGRADE_LEVEL, Math.max(0, Number(u.speed) || 0)),
            defense: Math.min(MAX_UPGRADE_LEVEL, Math.max(0, Number(u.defense) || 0)),
            energy: Math.min(MAX_UPGRADE_LEVEL, Math.max(0, Number(u.energy) || 0)),
          };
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

    const dailyMatchesDate = parsed.daily?.dateKey === today;

    return {
      coins: typeof parsed.coins === 'number' && parsed.coins >= 0 ? Math.floor(parsed.coins) : fallback.coins,
      xp: typeof parsed.xp === 'number' && parsed.xp >= 0 ? Math.floor(parsed.xp) : fallback.xp,
      level: typeof parsed.level === 'number' && parsed.level >= 1 ? Math.floor(parsed.level) : fallback.level,
      selectedRoosterId,
      selectedTierId,
      unlockedRoosters: unlocked,
      upgrades,
      settings: {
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
      },
      daily: dailyMatchesDate && parsed.daily
        ? {
            dateKey: today,
            matchesPlayed: Number(parsed.daily.matchesPlayed) || 0,
            matchesWon: Number(parsed.daily.matchesWon) || 0,
            hitsLanded: Number(parsed.daily.hitsLanded) || 0,
            skillsUsed: Number(parsed.daily.skillsUsed) || 0,
            dodgesDone: Number(parsed.daily.dodgesDone) || 0,
            claimedIds: Array.isArray(parsed.daily.claimedIds) ? parsed.daily.claimedIds : [],
          }
        : {
            dateKey: today,
            matchesPlayed: 0,
            matchesWon: 0,
            hitsLanded: 0,
            skillsUsed: 0,
            dodgesDone: 0,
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
        claimedAchievements: Array.isArray(parsed.career?.claimedAchievements)
          ? parsed.career.claimedAchievements
          : [],
      },
    };
  } catch {
    return fallback;
  }
}

export function saveProgress(progress: PlayerProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function resetProgress(): PlayerProgress {
  const fresh = createDefaultProgress();
  saveProgress(fresh);
  return fresh;
}

export function getEffectiveRoosterStats(
  roosterId: RoosterId,
  upgrades: RoosterUpgrades
): Record<StatKey, number> {
  const base = ROOSTER_MAP[roosterId].baseStats;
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
          claimedIds: [],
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
    },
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
