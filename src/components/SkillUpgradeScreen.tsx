import {useRef, useState} from 'react';
import {AlertCircle, ArrowLeft, ArrowUpCircle, Check, Coins, Lock, Sparkles} from 'lucide-react';
import {soundEngine} from '../audio/soundEngine';
import {
  getCombatSkillUpgradeCost,
  getEffectiveCombatStats,
  getSkillStatPreview,
  getSkillTreeUpgradeCost,
  MAX_COMBAT_SKILL_LEVEL,
  MAX_SKILL_TREE_LEVEL,
} from '../data/progression';
import {ROOSTERS} from '../data/roosters';
import {getRoosterSkills} from '../game/skills/registry';
import {useKeyboardNavigation} from '../hooks/useKeyboardNavigation';
import {CombatSkillId, PlayerProgress, RoosterId, SkillStatKey} from '../types/game';
import {RoosterPreview} from './RoosterPreview';
import {CharacterSkillIcon, SkillStatIcon} from './SkillIcon';

interface SkillUpgradeScreenProps {
  progress: PlayerProgress;
  onUpgradeSkillStat: (roosterId: RoosterId, stat: SkillStatKey) => boolean;
  onUpgradeCombatSkill: (roosterId: RoosterId, skillId: CombatSkillId) => boolean;
  onUpgradeCharacterSkill?: (roosterId: RoosterId, skillId: string) => boolean;
  onBack: () => void;
}

const SKILL_TREE_NODES: {
  key: SkillStatKey;
  code: string;
  label: string;
  accent: string;
  barColor: string;
}[] = [
  {
    key: 'attack',
    code: 'ATTACK',
    label: 'Tăng sát thương',
    accent: 'bg-rose-100 text-rose-700',
    barColor: 'bg-rose-500',
  },
  {
    key: 'defense',
    code: 'DEFENSE',
    label: 'Máu & phòng thủ',
    accent: 'bg-emerald-100 text-emerald-700',
    barColor: 'bg-emerald-500',
  },
  {
    key: 'speed',
    code: 'SPEED',
    label: 'Tốc độ di chuyển',
    accent: 'bg-sky-100 text-sky-700',
    barColor: 'bg-sky-500',
  },
  {
    key: 'stamina',
    code: 'STAMINA',
    label: 'Năng lượng tối đa',
    accent: 'bg-amber-100 text-amber-700',
    barColor: 'bg-amber-500',
  },
  {
    key: 'critical',
    code: 'CRITICAL',
    label: 'Tỷ lệ chí mạng',
    accent: 'bg-orange-100 text-orange-700',
    barColor: 'bg-orange-500',
  },
  {
    key: 'recovery',
    code: 'RECOVERY',
    label: 'Hồi năng lượng',
    accent: 'bg-purple-100 text-purple-700',
    barColor: 'bg-purple-500',
  },
];

export function SkillUpgradeScreen({
  progress,
  onUpgradeSkillStat,
  onUpgradeCombatSkill,
  onUpgradeCharacterSkill,
  onBack,
}: SkillUpgradeScreenProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [targetId, setTargetId] = useState<RoosterId>(progress.selectedRoosterId);
  const [flashKey, setFlashKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useKeyboardNavigation({
    containerRef,
    active: true,
    onBack,
  });

  const rooster = ROOSTERS.find((r) => r.id === targetId) || ROOSTERS[0];
  const isUnlocked = progress.unlockedRoosters.includes(rooster.id);
  const tree = progress.skillTrees[rooster.id];
  const effective = getEffectiveCombatStats(rooster.id, tree);

  const triggerFlash = (key: string) => {
    setFlashKey(key);
    window.setTimeout(() => {
      setFlashKey((prev) => (prev === key ? null : prev));
    }, 450);
  };

  const showInsufficientGold = (needed: number) => {
    soundEngine.playClick();
    setNotice(`Không đủ vàng! Cần thêm ${needed - progress.coins} xu.`);
    window.setTimeout(() => {
      setNotice(null);
    }, 2200);
  };

  return (
    <div
      ref={containerRef}
      className="flex flex-col w-full h-full bg-[#FEF3C7] text-stone-900 overflow-hidden"
    >
      {/* Header */}
      <header className="px-4 pt-safe pb-3 bg-[#FDE68A] border-b-2 border-stone-900 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onBack();
          }}
          className="w-11 h-11 rounded-xl bg-white border-2 border-stone-900 shadow-[0_2px_0_#1c1917] flex items-center justify-center active:translate-y-0.5"
          aria-label="Quay lại"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="text-center min-w-0">
          <h1 className="font-display text-lg font-extrabold leading-tight truncate">
            SKILL UPGRADE
          </h1>
          <div className="text-[11px] font-bold text-orange-800">
            Cây Kỹ Năng Chiến Kê
          </div>
        </div>
        <div className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border-2 border-stone-900 font-display font-extrabold text-sm tabular-nums shrink-0">
          <Coins className="w-4 h-4 text-amber-500" />
          <span>{progress.coins}</span>
        </div>
      </header>

      {/* Rooster Switcher Strip */}
      <div className="px-4 pt-3 pb-1 flex items-center gap-2 overflow-x-auto shrink-0">
        {ROOSTERS.map((r) => {
          const owned = progress.unlockedRoosters.includes(r.id);
          const active = r.id === rooster.id;
          return (
            <button
              key={r.id}
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setTargetId(r.id);
                setNotice(null);
              }}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-2xl border-2 shrink-0 transition-all ${
                active
                  ? 'bg-orange-500 text-white border-stone-900 shadow-[0_2px_0_#1c1917]'
                  : owned
                    ? 'bg-white text-stone-800 border-amber-300'
                    : 'bg-stone-200/80 text-stone-500 border-stone-300'
              }`}
            >
              <RoosterPreview rooster={r} size={30} animate={false} locked={!owned} />
              <span className="text-xs font-extrabold whitespace-nowrap">{r.name}</span>
              {!owned && <Lock className="w-3 h-3" />}
            </button>
          );
        })}
      </div>

      {/* Insufficient Gold Toast */}
      {notice && (
        <div className="mx-4 mt-2 px-3 py-2 rounded-xl bg-rose-600 text-white text-xs font-extrabold flex items-center gap-2 shadow-sm">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Scrollable Skill Tree Content */}
      <div className="flex-1 menu-scroll p-4 space-y-4 pb-safe">
        {/* Selected Rooster Overview Card */}
        <section className="rounded-3xl bg-[#FFFBEB] border-2 border-stone-900 shadow-[0_4px_0_#1c1917] p-3.5 flex items-center gap-3">
          <div className="w-20 h-20 rounded-2xl bg-amber-100 border-2 border-amber-300 flex items-center justify-center shrink-0">
            <RoosterPreview rooster={rooster} size={74} animate={isUnlocked} locked={!isUnlocked} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-[11px] font-bold text-orange-700">
              {rooster.element} · {isUnlocked ? 'Sẵn sàng nâng cấp' : 'Chưa mở khóa'}
            </div>
            <h2 className="font-display text-xl font-extrabold truncate">{rooster.name}</h2>
            <div className="text-[11px] font-bold text-stone-600 mt-1 tabular-nums">
              {effective.maxHp} HP · {effective.attackDamage} ST · {Math.round(effective.critChance * 100)}% Chí mạng
            </div>
          </div>
        </section>

        {!isUnlocked && (
          <div className="rounded-2xl bg-stone-200 border-2 border-stone-400 p-3 text-xs font-bold text-stone-700 text-center">
            Mở khóa {rooster.name} trong Cửa Hàng ({rooster.unlockCost} xu) để nâng cấp cây kỹ năng này.
          </div>
        )}

        {/* 6 Upgradeable Stats (Lv 0..10) */}
        <section className="space-y-2.5">
          <h3 className="font-display text-base font-extrabold text-stone-800">
            Chỉ Số Chiến Đấu (Tối đa cấp 10)
          </h3>

          {SKILL_TREE_NODES.map((node) => {
            const level = tree[node.key];
            const isMax = level >= MAX_SKILL_TREE_LEVEL;
            const cost = getSkillTreeUpgradeCost(level);
            const canAfford = progress.coins >= cost;
            const beforeVal = getSkillStatPreview(rooster.id, tree, node.key, 0);
            const afterVal = getSkillStatPreview(rooster.id, tree, node.key, 1);
            const isFlashing = flashKey === node.key;

            return (
              <div
                key={node.key}
                className={`rounded-2xl border-2 p-3 transition-all duration-200 ${
                  isFlashing
                    ? 'bg-amber-100 border-emerald-600 scale-[1.02] shadow-md'
                    : 'bg-white border-stone-900'
                }`}
              >
                <div className="flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <div
                      className={`w-10 h-10 rounded-xl ${node.accent} border border-stone-900/15 flex items-center justify-center shrink-0`}
                    >
                      <SkillStatIcon stat={node.key} className="w-5 h-5" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-display text-sm font-extrabold">{node.code}</span>
                        <span className="text-[11px] font-bold text-stone-500 truncate">
                          {node.label}
                        </span>
                      </div>

                      <div className="text-xs font-bold mt-0.5 tabular-nums">
                        <span className="text-stone-700">{beforeVal}</span>
                        {!isMax && (
                          <span className="text-emerald-700"> → {afterVal}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!isUnlocked || isMax}
                    onClick={() => {
                      if (!isUnlocked || isMax) return;
                      if (!canAfford) {
                        showInsufficientGold(cost);
                        return;
                      }
                      const ok = onUpgradeSkillStat(rooster.id, node.key);
                      if (ok) {
                        soundEngine.playPurchase();
                        triggerFlash(node.key);
                      }
                    }}
                    className={`px-3 py-2 rounded-xl text-xs font-extrabold border-2 flex items-center gap-1 shrink-0 tabular-nums min-h-[40px] ${
                      !isUnlocked
                        ? 'bg-stone-200 text-stone-400 border-stone-300 cursor-not-allowed'
                        : isMax
                          ? 'bg-emerald-100 text-emerald-800 border-emerald-400 cursor-default'
                          : canAfford
                            ? 'bg-amber-400 text-stone-900 border-stone-900 shadow-[0_2px_0_#1c1917] active:translate-y-0.5'
                            : 'bg-stone-100 text-stone-500 border-stone-300'
                    }`}
                  >
                    {isMax ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>MAX</span>
                      </>
                    ) : (
                      <>
                        <ArrowUpCircle className="w-4 h-4" />
                        <span>{cost} xu</span>
                      </>
                    )}
                  </button>
                </div>

                {/* 10-Level Progress Bar */}
                <div className="mt-2.5 flex items-center gap-2">
                  <div className="flex-1 grid grid-cols-10 gap-1">
                    {Array.from({length: MAX_SKILL_TREE_LEVEL}).map((_, i) => (
                      <div
                        key={i}
                        className={`h-2 rounded-full transition-colors ${
                          i < level ? node.barColor : 'bg-stone-200'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-[11px] font-extrabold text-stone-700 tabular-nums shrink-0">
                    Lv.{level}/{MAX_SKILL_TREE_LEVEL}
                  </span>
                </div>
              </div>
            );
          })}
        </section>

        {/* 5 Signature Skills Upgrade (K, L, U, I, O) */}
        <section className="space-y-2.5 pt-1">
          <h3 className="font-display text-base font-extrabold text-stone-800 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-amber-600" />
            <span>Bộ 5 Kỹ Năng Riêng — {rooster.name} (K L U I O · Đánh J)</span>
          </h3>

          {getRoosterSkills(rooster.id).map((def) => {
            const legacyLv = def.legacyLink
              ? progress.skillLevels[rooster.id]?.[def.legacyLink] ?? 1
              : 1;
            const lv = progress.characterSkillLevels?.[rooster.id]?.[def.id] ?? legacyLv;
            const isMax = lv >= MAX_COMBAT_SKILL_LEVEL;
            const cost = getCombatSkillUpgradeCost(lv);
            const canAfford = progress.coins >= cost;
            const flashId = `skill_${def.id}`;
            const isFlashing = flashKey === flashId;
            const effectiveCd = Math.max(def.cooldown * 0.78, def.cooldown - (lv - 1) * 0.22);

            return (
              <div
                key={def.id}
                className={`rounded-2xl border-2 p-3 transition-all duration-200 ${
                  isFlashing
                    ? 'bg-amber-100 border-emerald-600 scale-[1.02]'
                    : 'bg-[#FFFBEB] border-stone-900'
                }`}
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    <div
                      className="w-10 h-10 rounded-xl border-2 border-stone-900 flex items-center justify-center shrink-0 text-stone-950"
                      style={{backgroundColor: def.accentColor}}
                    >
                      <CharacterSkillIcon iconId={def.iconId} className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="px-1.5 py-0.5 rounded bg-stone-900 text-amber-300 text-[10px] font-extrabold">
                          {def.key}
                        </span>
                        <span className="font-display text-sm font-extrabold">
                          {def.name}
                        </span>
                        <span className="text-[10px] font-bold text-stone-500">
                          Lv.{lv}/{MAX_COMBAT_SKILL_LEVEL}
                        </span>
                        {def.slotIndex === 4 && (
                          <span className="text-[10px] font-extrabold text-orange-700">
                            · Tuyệt Chiêu Cuối
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-stone-600 mt-0.5 leading-snug">
                        {def.description}
                      </p>
                      <div className="text-[10px] font-bold text-amber-800 mt-1 tabular-nums">
                        {def.energyCost === 0
                          ? `Hồi +${def.energyGainOnHit ?? 11} NL khi trúng`
                          : `${def.energyCost} NL`}{' '}
                        · Hồi {effectiveCd.toFixed(1)}s
                        {def.maxCharges ? ` · Tối đa ${def.maxCharges} lần/trận` : ''}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!isUnlocked || isMax}
                    onClick={() => {
                      if (!isUnlocked || isMax) return;
                      if (!canAfford) {
                        showInsufficientGold(cost);
                        return;
                      }
                      const ok = onUpgradeCharacterSkill
                        ? onUpgradeCharacterSkill(rooster.id, def.id)
                        : def.legacyLink
                          ? onUpgradeCombatSkill(rooster.id, def.legacyLink)
                          : false;
                      if (ok) {
                        soundEngine.playPurchase();
                        triggerFlash(flashId);
                      }
                    }}
                    className={`px-3 py-2 rounded-xl text-xs font-extrabold border-2 flex items-center gap-1 shrink-0 tabular-nums min-h-[40px] ${
                      !isUnlocked
                        ? 'bg-stone-200 text-stone-400 border-stone-300 cursor-not-allowed'
                        : isMax
                          ? 'bg-emerald-100 text-emerald-800 border-emerald-400 cursor-default'
                          : canAfford
                            ? 'bg-emerald-500 text-white border-stone-900 shadow-[0_2px_0_#1c1917] active:translate-y-0.5'
                            : 'bg-stone-100 text-stone-500 border-stone-300'
                    }`}
                  >
                    {isMax ? (
                      <span>MAX</span>
                    ) : (
                      <>
                        <ArrowUpCircle className="w-3.5 h-3.5" />
                        <span>{cost} xu</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </section>
      </div>
    </div>
  );
}
