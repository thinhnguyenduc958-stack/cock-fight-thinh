import {useMemo, useRef, useState} from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  Check,
  Flame,
  Info,
  Lock,
  Sparkles,
  Swords,
  X,
} from 'lucide-react';
import {soundEngine} from '../audio/soundEngine';
import {getEffectiveCombatStats} from '../data/progression';
import {ROOSTER_MAP, ROOSTERS} from '../data/roosters';
import {getRoosterSkills} from '../game/skills/registry';
import {useKeyboardNavigation} from '../hooks/useKeyboardNavigation';
import {PlayerProgress, RoosterDefinition, RoosterId} from '../types/game';
import {HeroInfoModal} from './HeroInfoModal';
import {RoosterPreview} from './RoosterPreview';
import {CharacterSkillIcon} from './SkillIcon';

interface RoosterSelectScreenProps {
  progress: PlayerProgress;
  onSelectRooster: (id: RoosterId) => void;
  onUnlockRooster: (id: RoosterId) => boolean;
  onBack: () => void;
  onStartBattle: () => void;
}

const FEATURED_HERO_IDS: RoosterId[] = ['pyro', 'volt', 'iron', 'gale'];

interface StatBarMeta {
  key: 'maxHp' | 'attackDamage' | 'armor' | 'moveSpeed' | 'attackRate';
  label: string;
  max: number;
  color: string;
  format: (val: number, reductionPct?: number) => string;
}

const HERO_STAT_BARS: StatBarMeta[] = [
  {
    key: 'maxHp',
    label: 'HP tối đa',
    max: 2100,
    color: 'bg-emerald-500',
    format: (v) => `${v}`,
  },
  {
    key: 'attackDamage',
    label: 'Tấn công',
    max: 80,
    color: 'bg-rose-500',
    format: (v) => `${v}`,
  },
  {
    key: 'armor',
    label: 'Phòng thủ',
    max: 32,
    color: 'bg-sky-500',
    format: (v, red) => `${v}${red !== undefined ? ` (${red}%)` : ''}`,
  },
  {
    key: 'moveSpeed',
    label: 'Tốc chạy',
    max: 400,
    color: 'bg-amber-500',
    format: (v) => `${v}`,
  },
  {
    key: 'attackRate',
    label: 'Tốc đánh',
    max: 4.2,
    color: 'bg-violet-500',
    format: (v) => `${v.toFixed(1)}/s`,
  },
];

export function RoosterSelectScreen({
  progress,
  onSelectRooster,
  onUnlockRooster,
  onBack,
  onStartBattle,
}: RoosterSelectScreenProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const compareModalRef = useRef<HTMLDivElement>(null);
  const [filterMode, setFilterMode] = useState<'all' | 'featured'>('all');
  const [infoRooster, setInfoRooster] = useState<RoosterDefinition | null>(null);
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareHeroId, setCompareHeroId] = useState<RoosterId>(() =>
    progress.selectedRoosterId === 'pyro' ? 'volt' : 'pyro'
  );
  const [justSelectedId, setJustSelectedId] = useState<RoosterId | null>(null);
  const [activeSkillIdx, setActiveSkillIdx] = useState<number>(0);

  useKeyboardNavigation({
    containerRef,
    active: !compareOpen && !infoRooster,
    onBack,
    initialFocusSelector: '[data-kb-primary="true"]',
  });

  useKeyboardNavigation({
    containerRef: compareModalRef,
    active: compareOpen,
    onBack: () => setCompareOpen(false),
  });

  const activeId = progress.selectedRoosterId;
  const activeRooster = ROOSTER_MAP[activeId] || ROOSTERS[0];
  const compareRooster = ROOSTER_MAP[compareHeroId] || ROOSTERS[1];

  const displayedRoosters = useMemo(() => {
    if (filterMode === 'featured') {
      return ROOSTERS.filter((r) => FEATURED_HERO_IDS.includes(r.id));
    }
    return ROOSTERS;
  }, [filterMode]);

  const activeCombatStats = useMemo(
    () => getEffectiveCombatStats(activeRooster.id, progress.skillTrees[activeRooster.id]),
    [activeRooster.id, progress.skillTrees]
  );

  const compareCombatStats = useMemo(
    () => getEffectiveCombatStats(compareRooster.id, progress.skillTrees[compareRooster.id]),
    [compareRooster.id, progress.skillTrees]
  );

  const activeSkills = useMemo(() => getRoosterSkills(activeRooster.id), [activeRooster.id]);
  const basicSkills = activeSkills.slice(0, 4);
  const ultimateSkill = activeSkills[4];
  const selectedSkillPreview = activeSkills[activeSkillIdx] || activeSkills[0];

  const handleSelectWithFeedback = (id: RoosterId) => {
    soundEngine.playClick();
    onSelectRooster(id);
    setJustSelectedId(id);
    window.setTimeout(() => {
      setJustSelectedId((cur) => (cur === id ? null : cur));
    }, 500);
  };

  return (
    <div
      ref={containerRef}
      className="flex flex-col w-full h-full bg-[#FEF3C7] text-stone-900 overflow-hidden"
    >
      {/* Top Bar */}
      <header className="px-4 pt-safe pb-3 bg-[#FDE68A] border-b-2 border-stone-900 flex items-center justify-between gap-3 shrink-0">
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onBack();
          }}
          className="w-11 h-11 rounded-xl bg-white border-2 border-stone-900 shadow-[0_2px_0_#1c1917] flex items-center justify-center active:translate-y-0.5 cursor-pointer"
          aria-label="Quay lại"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="text-center min-w-0">
          <h1 className="font-display text-xl font-extrabold truncate">Chọn Chiến Kê</h1>
          <p className="text-[11px] font-bold text-orange-800 truncate">
            {progress.unlockedRoosters.length}/{ROOSTERS.length} đã mở khóa
          </p>
        </div>
        <div className="px-3 py-1.5 rounded-xl bg-white border-2 border-stone-900 font-display font-extrabold text-sm tabular-nums shrink-0">
          {progress.coins} xu
        </div>
      </header>

      {/* Scrollable Body */}
      <div className="flex-1 menu-scroll p-3.5 sm:p-4 space-y-3.5">
        {/* Selected Hero Spotlight */}
        <section className="rounded-3xl bg-[#FFFBEB] border-2 border-stone-900 shadow-[0_4px_0_#1c1917] p-3.5 sm:p-4 space-y-3">
          <div className="flex items-start gap-3">
            <div className="w-22 h-22 sm:w-24 sm:h-24 rounded-2xl bg-gradient-to-br from-amber-100 to-orange-100 border-2 border-stone-900 flex items-center justify-center shrink-0">
              <RoosterPreview
                rooster={activeRooster}
                skinId={progress.equippedSkins?.[activeRooster.id]}
                size={84}
                animate={true}
              />
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-extrabold text-orange-700 truncate">
                  {activeRooster.roleLabel} · {activeRooster.element}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setCompareHeroId(activeRooster.id === 'pyro' ? 'volt' : 'pyro');
                      setCompareOpen(true);
                    }}
                    className="px-2.5 py-1 rounded-xl bg-amber-200 hover:bg-amber-300 text-stone-900 border border-stone-900 text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                    <span>So sánh</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setInfoRooster(activeRooster);
                    }}
                    className="px-2.5 py-1 rounded-xl bg-sky-100 hover:bg-sky-200 text-sky-900 border border-sky-400 text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
                  >
                    <Info className="w-3.5 h-3.5" />
                    <span>Chi tiết</span>
                  </button>
                </div>
              </div>

              <h2 className="font-display text-2xl font-extrabold text-stone-900 truncate mt-0.5">
                {activeRooster.name}
              </h2>
              <p className="text-xs text-stone-600 line-clamp-2 mt-0.5">{activeRooster.lore}</p>
            </div>
          </div>

          {/* 5 Combat Stats with Bars + Exact Values */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 rounded-2xl bg-white border border-amber-300 p-3">
            {HERO_STAT_BARS.map((meta) => {
              const rawVal = activeCombatStats[meta.key];
              const pct = Math.min(100, Math.round((rawVal / meta.max) * 100));
              const armorRed = Math.round(activeCombatStats.damageReduction * 100);
              return (
                <div key={meta.key} className="text-xs">
                  <div className="flex items-center justify-between font-bold text-stone-700 mb-0.5">
                    <span>{meta.label}</span>
                    <span className="tabular-nums font-extrabold text-stone-900">
                      {meta.format(rawVal, meta.key === 'armor' ? armorRed : undefined)}
                    </span>
                  </div>
                  <div className="h-2 bg-stone-200 rounded-full overflow-hidden border border-stone-300">
                    <div
                      className={`h-full ${meta.color} transition-[width] duration-200`}
                      style={{width: `${pct}%`}}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Separated Passive + 5 Normal Skills + Highlighted Ultimate */}
          <div className="space-y-2">
            {/* Passive Card */}
            <div className="rounded-2xl bg-amber-100/80 border border-amber-400 p-2.5 flex items-start gap-2">
              <Sparkles className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div className="text-xs min-w-0">
                <div className="font-extrabold text-amber-950">
                  Nội tại · {activeRooster.passive.name}
                </div>
                <p className="text-[11px] text-stone-700 leading-snug mt-0.5">
                  {activeRooster.passive.description}
                </p>
              </div>
            </div>

            {/* 4 Skills (K L U I) + Highlighted Ultimate (O) · Normal Attack (J) */}
            <div className="grid grid-cols-1 sm:grid-cols-[1.4fr_1fr] gap-2">
              <div className="rounded-2xl bg-white border border-stone-300 p-2.5">
                <div className="text-[11px] font-extrabold text-stone-700 mb-1.5">
                  Đánh thường (J) · 4 Kỹ năng (K · L · U · I)
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {basicSkills.map((sk, idx) => {
                    const active = activeSkillIdx === idx;
                    return (
                      <button
                        key={sk.id}
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          setActiveSkillIdx(idx);
                        }}
                        className={`p-1.5 rounded-xl border-2 flex flex-col items-center text-center transition-all cursor-pointer ${
                          active
                            ? 'border-stone-900 bg-amber-100 shadow-[0_2px_0_#1c1917]'
                            : 'border-stone-200 bg-stone-50 hover:border-stone-400'
                        }`}
                      >
                        <div
                          className="w-7 h-7 rounded-lg border border-stone-900 flex items-center justify-center"
                          style={{backgroundColor: sk.accentColor}}
                        >
                          <CharacterSkillIcon iconId={sk.iconId} className="w-4 h-4 text-stone-950" />
                        </div>
                        <span className="text-[10px] font-black text-stone-900 mt-1">{sk.key}</span>
                        <span className="text-[9px] font-bold text-stone-600 truncate w-full">
                          {sk.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {ultimateSkill && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setActiveSkillIdx(4);
                  }}
                  className={`rounded-2xl border-2 p-2.5 text-left flex items-start gap-2.5 transition-all cursor-pointer ${
                    activeSkillIdx === 4
                      ? 'bg-gradient-to-br from-amber-200 to-orange-200 border-stone-900 shadow-[0_3px_0_#1c1917]'
                      : 'bg-gradient-to-br from-amber-50 to-orange-100 border-amber-500 hover:border-stone-900'
                  }`}
                >
                  <div
                    className="w-10 h-10 rounded-xl border-2 border-stone-900 flex items-center justify-center shrink-0"
                    style={{backgroundColor: ultimateSkill.accentColor}}
                  >
                    <CharacterSkillIcon iconId={ultimateSkill.iconId} className="w-5 h-5 text-stone-950" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[10px] font-black uppercase text-orange-900">
                        Tuyệt kỹ ({ultimateSkill.key})
                      </span>
                      <span className="text-[10px] font-black text-amber-900 tabular-nums">
                        100 Nộ
                      </span>
                    </div>
                    <div className="font-display text-sm font-extrabold text-stone-900 truncate">
                      {ultimateSkill.name}
                    </div>
                    <p className="text-[10px] text-stone-700 line-clamp-2 leading-snug mt-0.5">
                      {ultimateSkill.shortDesc}
                    </p>
                  </div>
                </button>
              )}
            </div>

            {/* Selected Skill Tooltip Strip */}
            {selectedSkillPreview && (
              <div className="rounded-xl bg-stone-900 text-amber-50 px-3 py-2 text-xs flex items-start gap-2">
                <Flame className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <span className="font-extrabold text-amber-300">
                    {selectedSkillPreview.key} · {selectedSkillPreview.name}
                  </span>
                  <span className="text-stone-300 tabular-nums ml-2 text-[11px]">
                    Hồi {selectedSkillPreview.cooldown}s · {selectedSkillPreview.energyCost} NL
                    {selectedSkillPreview.slotIndex === 4 ? ' · Cần 100 Nộ' : ''}
                  </span>
                  <p className="text-[11px] text-stone-200 mt-0.5">{selectedSkillPreview.description}</p>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Filter Tabs (Featured 4 vs All 6) */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-extrabold text-stone-700">Danh sách Chiến Kê</span>
          <div className="inline-flex rounded-xl bg-amber-200/70 border-2 border-stone-900 p-0.5">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setFilterMode('all');
              }}
              className={`px-3 py-1 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                filterMode === 'all' ? 'bg-stone-900 text-amber-300' : 'text-stone-800'
              }`}
            >
              Tất cả ({ROOSTERS.length})
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setFilterMode('featured');
              }}
              className={`px-3 py-1 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                filterMode === 'featured' ? 'bg-stone-900 text-amber-300' : 'text-stone-800'
              }`}
            >
              Nổi bật ({FEATURED_HERO_IDS.length})
            </button>
          </div>
        </div>

        {/* Hero Selection Cards Grid */}
        <section className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pb-2">
          {displayedRoosters.map((rooster) => {
            const isUnlocked = progress.unlockedRoosters.includes(rooster.id);
            const isSelected = rooster.id === activeId;
            const justPicked = justSelectedId === rooster.id;
            const canAfford = progress.coins >= rooster.unlockCost;

            return (
              <div
                key={rooster.id}
                className={`relative rounded-2xl border-2 p-3 flex flex-col items-center text-center transition-all ${
                  isSelected
                    ? 'bg-orange-100 border-stone-900 shadow-[0_3px_0_#1c1917] ring-2 ring-emerald-500/50'
                    : 'bg-white border-amber-300 hover:border-stone-700'
                } ${justPicked ? 'scale-[1.02]' : ''}`}
              >
                {isSelected && (
                  <div className="absolute top-2 left-2 px-1.5 py-0.5 rounded-md bg-emerald-500 text-white text-[9px] font-black flex items-center gap-0.5 border border-stone-900">
                    <Check className="w-2.5 h-2.5" />
                    <span>ĐANG CHỌN</span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setInfoRooster(rooster);
                  }}
                  title={`Chi tiết ${rooster.name}`}
                  aria-label={`Chi tiết ${rooster.name}`}
                  className="absolute top-2 right-2 w-7 h-7 rounded-lg bg-sky-100 hover:bg-sky-200 text-sky-800 border border-sky-300 flex items-center justify-center cursor-pointer"
                >
                  <Info className="w-3.5 h-3.5" />
                </button>

                <div className="relative mt-2">
                  <RoosterPreview
                    rooster={rooster}
                    skinId={progress.equippedSkins?.[rooster.id]}
                    size={70}
                    animate={isSelected}
                    locked={!isUnlocked}
                  />
                  {!isUnlocked && (
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="w-7 h-7 rounded-full bg-stone-900/80 text-white flex items-center justify-center">
                        <Lock className="w-3.5 h-3.5" />
                      </div>
                    </div>
                  )}
                </div>

                <div className="font-display text-base font-extrabold mt-1 truncate w-full">
                  {rooster.name}
                </div>
                <div className="text-[11px] font-semibold text-stone-500 mb-2 truncate w-full">
                  {rooster.roleLabel}
                </div>

                {isUnlocked ? (
                  <button
                    type="button"
                    onClick={() => handleSelectWithFeedback(rooster.id)}
                    className={`w-full py-2 px-3 rounded-xl text-xs font-extrabold border-2 flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-emerald-500 text-white border-stone-900'
                        : 'bg-amber-300 text-stone-900 border-stone-900 hover:bg-amber-400'
                    }`}
                  >
                    {isSelected && <Check className="w-3.5 h-3.5" />}
                    <span>{isSelected ? 'Đã chọn' : 'Chọn gà này'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => {
                      const ok = onUnlockRooster(rooster.id);
                      if (ok) {
                        soundEngine.playPurchase();
                        handleSelectWithFeedback(rooster.id);
                      }
                    }}
                    className={`w-full py-2 px-3 rounded-xl text-xs font-extrabold border-2 tabular-nums ${
                      canAfford
                        ? 'bg-amber-400 text-stone-900 border-stone-900 cursor-pointer hover:bg-amber-300'
                        : 'bg-stone-200 text-stone-400 border-stone-300 cursor-not-allowed'
                    }`}
                  >
                    Mở {rooster.unlockCost} xu
                  </button>
                )}
              </div>
            );
          })}
        </section>
      </div>

      {/* Bottom Sticky Confirm / Back Actions */}
      <footer className="px-4 py-2.5 pb-safe bg-[#FFFBEB] border-t-2 border-stone-900 grid grid-cols-[auto_1fr] gap-2.5 shrink-0">
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onBack();
          }}
          className="px-4 py-3 rounded-2xl bg-stone-200 hover:bg-stone-300 text-stone-900 font-display text-sm font-extrabold border-2 border-stone-900 shadow-[0_3px_0_#1c1917] active:translate-y-0.5 cursor-pointer"
        >
          QUAY LẠI
        </button>
        <button
          type="button"
          data-kb-primary="true"
          onClick={() => {
            soundEngine.unlock();
            soundEngine.playClick();
            onStartBattle();
          }}
          className="py-3 px-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white font-display text-base sm:text-lg font-extrabold border-2 border-stone-900 shadow-[0_3px_0_#1c1917] flex items-center justify-center gap-2 active:translate-y-0.5 cursor-pointer"
        >
          <Swords className="w-5 h-5 shrink-0" />
          <span className="truncate">XÁC NHẬN · ĐẤU VỚI {activeRooster.name.toUpperCase()}</span>
        </button>
      </footer>

      {/* Hero Comparison Modal */}
      {compareOpen && (
        <div
          ref={compareModalRef}
          className="fixed inset-0 z-50 bg-stone-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
          onClick={() => setCompareOpen(false)}
        >
          <div
            className="w-full max-w-xl max-h-[90dvh] flex flex-col rounded-3xl bg-[#FEF3C7] border-3 border-stone-900 shadow-[0_10px_0_#1c1917] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <header className="px-4 py-3 bg-[#FDE68A] border-b-2 border-stone-900 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ArrowLeftRight className="w-4 h-4 text-orange-800" />
                <h2 className="font-display text-lg font-extrabold">So Sánh Chiến Kê</h2>
              </div>
              <button
                type="button"
                onClick={() => setCompareOpen(false)}
                aria-label="Đóng so sánh"
                className="w-9 h-9 rounded-xl bg-white border-2 border-stone-900 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </header>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {/* Target Selector */}
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-extrabold text-stone-700 mr-1">So với:</span>
                {ROOSTERS.filter((r) => r.id !== activeRooster.id).map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setCompareHeroId(r.id);
                    }}
                    className={`px-2.5 py-1 rounded-xl border text-xs font-extrabold cursor-pointer ${
                      compareHeroId === r.id
                        ? 'bg-stone-900 text-amber-300 border-stone-900'
                        : 'bg-white text-stone-800 border-stone-300'
                    }`}
                  >
                    {r.name}
                  </button>
                ))}
              </div>

              {/* Dual Hero Header */}
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-emerald-50 border-2 border-emerald-600 p-2.5 flex items-center gap-2.5">
                  <RoosterPreview
                    rooster={activeRooster}
                    skinId={progress.equippedSkins?.[activeRooster.id]}
                    size={48}
                    animate={false}
                  />
                  <div className="min-w-0">
                    <div className="text-[10px] font-black text-emerald-800">ĐANG CHỌN</div>
                    <div className="font-display text-sm font-extrabold truncate">
                      {activeRooster.name}
                    </div>
                    <div className="text-[10px] text-stone-600 truncate">{activeRooster.roleLabel}</div>
                  </div>
                </div>

                <div className="rounded-2xl bg-white border-2 border-stone-900 p-2.5 flex items-center gap-2.5">
                  <RoosterPreview
                    rooster={compareRooster}
                    skinId={progress.equippedSkins?.[compareRooster.id]}
                    size={48}
                    animate={false}
                  />
                  <div className="min-w-0">
                    <div className="text-[10px] font-black text-stone-500">ĐỐI CHIẾU</div>
                    <div className="font-display text-sm font-extrabold truncate">
                      {compareRooster.name}
                    </div>
                    <div className="text-[10px] text-stone-600 truncate">{compareRooster.roleLabel}</div>
                  </div>
                </div>
              </div>

              {/* Stat Diff Table */}
              <div className="rounded-2xl bg-white border-2 border-stone-900 p-3 space-y-2 text-xs tabular-nums">
                {HERO_STAT_BARS.map((meta) => {
                  const leftVal = activeCombatStats[meta.key];
                  const rightVal = compareCombatStats[meta.key];
                  const diff = Number((leftVal - rightVal).toFixed(1));
                  const diffText = diff > 0 ? `+${diff}` : diff < 0 ? `${diff}` : '0';
                  return (
                    <div
                      key={meta.key}
                      className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 py-1 border-b last:border-b-0 border-stone-100"
                    >
                      <div className="font-extrabold text-stone-900">
                        {meta.format(leftVal)}
                        {diff !== 0 && (
                          <span
                            className={`ml-1.5 text-[11px] font-black ${
                              diff > 0 ? 'text-emerald-600' : 'text-rose-600'
                            }`}
                          >
                            ({diffText})
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-bold text-stone-500 text-center">
                        {meta.label}
                      </div>
                      <div className="font-extrabold text-stone-800 text-right">
                        {meta.format(rightVal)}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Passive Side-by-Side */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-2xl bg-emerald-50/80 border border-emerald-300 p-2.5">
                  <div className="font-extrabold text-emerald-900 mb-1">
                    Nội tại: {activeRooster.passive.name}
                  </div>
                  <p className="text-[11px] text-stone-700 leading-snug">
                    {activeRooster.passive.description}
                  </p>
                </div>
                <div className="rounded-2xl bg-white border border-stone-300 p-2.5">
                  <div className="font-extrabold text-stone-900 mb-1">
                    Nội tại: {compareRooster.passive.name}
                  </div>
                  <p className="text-[11px] text-stone-700 leading-snug">
                    {compareRooster.passive.description}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <HeroInfoModal
        open={Boolean(infoRooster)}
        rooster={infoRooster}
        skinId={infoRooster ? progress.equippedSkins?.[infoRooster.id] : 'default'}
        onClose={() => setInfoRooster(null)}
      />
    </div>
  );
}
