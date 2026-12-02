import {
  AchievementDef,
  CombatSkillId,
  MatchResult,
  MissionDef,
  PlayerProgress,
  RoosterId,
  RoosterSkillTree,
  RoosterUpgrades,
  SkillStatKey,
  StatKey,
} from '../types/game';
import {ARENA_TIERS, COMBAT_SKILLS, ROOSTER_MAP, ROOSTERS} from './roosters';

const STORAGE_KEY = 'rooster_arena_save_v1';
const CURRENT_SCHEMA_VERSION = 2;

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
    map[r.id] = [...r.combatSkills];
  }
  return map;
}

function createDefaultSkillLevels(): Record<RoosterId, Partial<Record<CombatSkillId, number>>> {
  const map = {} as Record<RoosterId, Partial<Record<CombatSkillId, number>>>;
  for (const r of ROOSTERS) {
    map[r.id] = {
      [r.combatSkills[0]]: 1,
      [r.combatSkills[1]]: 1,
      [r.combatSkills[2]]: 1,
    };
  }
  return map;
}

export function createDefaultProgress(): PlayerProgress {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    coins: 250,
    xp: 0,
    level: 1,
    selectedRoosterId: 'pyro',
    selectedTierId: 'rookie',
    unlockedRoosters: ['pyro'],
    upgrades: createEmptyUpgrades(),
    skillTrees: createEmptySkillTrees(),
    unlockedSkills: createDefaultUnlockedSkills(),
    skillLevels: createDefaultSkillLevels(),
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

function clampInt(val: unknown, min: number, max: number, fallback = min): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(num)));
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
            power: clampInt(u.power, 0, MAX_UPGRADE_LEVEL, 0),
            speed: clampInt(u.speed, 0, MAX_UPGRADE_LEVEL, 0),
            defense: clampInt(u.defense, 0, MAX_UPGRADE_LEVEL, 0),
            energy: clampInt(u.energy, 0, MAX_UPGRADE_LEVEL, 0),
          };
        }
      }
    }

    // Migrate v1 4-stat upgrades into v2 6-stat skillTrees seamlessly without losing progress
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
          for (const required of r.combatSkills) {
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
          for (const sid of r.combatSkills) {
            skillLevels[r.id][sid] = clampInt(lvMap[sid], 1, MAX_COMBAT_SKILL_LEVEL, 1);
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

    const dailyMatchesDate = parsed.daily?.dateKey === today;

    const migrated: PlayerProgress = {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      coins: typeof parsed.coins === 'number' && parsed.coins >= 0 ? Math.floor(parsed.coins) : fallback.coins,
      xp: typeof parsed.xp === 'number' && parsed.xp >= 0 ? Math.floor(parsed.xp) : fallback.xp,
      level: typeof parsed.level === 'number' && parsed.level >= 1 ? Math.floor(parsed.level) : fallback.level,
      selectedRoosterId,
      selectedTierId,
      unlockedRoosters: unlocked,
      upgrades,
      skillTrees,
      unlockedSkills,
      skillLevels,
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
      daily:
        dailyMatchesDate && parsed.daily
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

    // Persist migrated v2 format cleanly if upgrading from v1
    if ((parsed.schemaVersion || 1) < CURRENT_SCHEMA_VERSION) {
      saveProgress(migrated);
    }

    return migrated;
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

export function getEffectiveCombatStats(
  roosterId: RoosterId,
  skillTree: RoosterSkillTree
): {
  attackDamage: number;
  maxHp: number;
  damageReduction: number;
  moveSpeed: number;
  maxEnergy: number;
  critChance: number;
  energyRegen: number;
} {
  const base = ROOSTER_MAP[roosterId].baseStats;
  return {
    attackDamage: Math.round(13 + base.power * 1.1 + skillTree.attack * 1.6),
    maxHp: Math.round(155 + base.defense * 6 + skillTree.defense * 9),
    damageReduction: Math.min(0.48, base.defense * 0.011 + skillTree.defense * 0.015),
    moveSpeed: Math.round(185 + base.speed * 6.8 + skillTree.speed * 7.5),
    maxEnergy: Math.round(90 + base.energy * 2.2 + skillTree.stamina * 6.5),
    critChance: Math.min(0.4, 0.12 + skillTree.critical * 0.022),
    energyRegen: Number((6.5 + base.energy * 0.3 + skillTree.recovery * 0.72).toFixed(1)),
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
