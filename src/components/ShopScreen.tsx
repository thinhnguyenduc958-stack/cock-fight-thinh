import {useRef, useState} from 'react';
import {ArrowLeft, ArrowUpCircle, Check, Coins, Lock, Palette, Sparkles} from 'lucide-react';
import {soundEngine} from '../audio/soundEngine';
import {
  getEffectiveRoosterStats,
  getUpgradeCost,
  MAX_UPGRADE_LEVEL,
} from '../data/progression';
import {ROOSTERS} from '../data/roosters';
import {getRoosterSkins} from '../data/skins';
import {useKeyboardNavigation} from '../hooks/useKeyboardNavigation';
import {PlayerProgress, RoosterId, StatKey} from '../types/game';
import {RoosterPreview} from './RoosterPreview';

interface ShopScreenProps {
  progress: PlayerProgress;
  onUnlockRooster: (id: RoosterId) => boolean;
  onUpgradeStat: (id: RoosterId, stat: StatKey) => boolean;
  onSelectRooster: (id: RoosterId) => void;
  onUnlockSkin?: (roosterId: RoosterId, skinId: string) => boolean;
  onEquipSkin?: (roosterId: RoosterId, skinId: string) => void;
  onOpenSkillUpgrade: () => void;
  onBack: () => void;
}

const STAT_LIST: {key: StatKey; label: string; desc: string}[] = [
  {key: 'power', label: 'Sức mạnh', desc: '+2 công mỗi cấp'},
  {key: 'speed', label: 'Tốc độ', desc: '+2 tốc chạy mỗi cấp'},
  {key: 'defense', label: 'Phòng thủ', desc: '+2 thủ & máu tối đa'},
  {key: 'energy', label: 'Năng lượng', desc: '+2 hồi & tối đa nội năng'},
];

export function ShopScreen({
  progress,
  onUnlockRooster,
  onUpgradeStat,
  onSelectRooster,
  onUnlockSkin,
  onEquipSkin,
  onOpenSkillUpgrade,
  onBack,
}: ShopScreenProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState<'upgrades' | 'roosters' | 'skins'>('upgrades');
  const [upgradeTargetId, setUpgradeTargetId] = useState<RoosterId>(progress.selectedRoosterId);

  useKeyboardNavigation({
    containerRef,
    active: true,
    onBack,
  });

  const targetRooster = ROOSTERS.find((r) => r.id === upgradeTargetId) || ROOSTERS[0];
  const targetUpgrades = progress.upgrades[targetRooster.id];
  const effectiveStats = getEffectiveRoosterStats(
    targetRooster.id,
    targetUpgrades,
    progress.skillTrees[targetRooster.id]
  );

  const targetEquippedSkin = progress.equippedSkins?.[targetRooster.id] || 'default';
  const targetUnlockedSkins = progress.unlockedSkins?.[targetRooster.id] || ['default'];
  const skinCatalog = getRoosterSkins(targetRooster.id);

  return (
    <div
      ref={containerRef}
      className="flex flex-col w-full h-full bg-[#FEF3C7] text-stone-900 overflow-hidden"
    >
      <header className="px-4 pt-safe pb-3 bg-[#FDE68A] border-b-2 border-stone-900 flex items-center justify-between gap-3">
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
        <h1 className="font-display text-xl font-extrabold">Cửa Hàng & Nâng Cấp</h1>
        <div className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border-2 border-stone-900 font-display font-extrabold text-sm tabular-nums">
          <Coins className="w-4 h-4 text-amber-500" />
          <span>{progress.coins}</span>
        </div>
      </header>

      {/* Segmented Control Tabs */}
      <div className="px-4 pt-3">
        <div className="grid grid-cols-3 gap-1.5 p-1 bg-amber-200/80 rounded-2xl border-2 border-stone-900">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setTab('upgrades');
            }}
            className={`py-2.5 rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
              tab === 'upgrades'
                ? 'bg-orange-500 text-white shadow-sm'
                : 'text-stone-800 hover:bg-amber-100'
            }`}
          >
            Nâng Cấp Chỉ Số
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setTab('roosters');
            }}
            className={`py-2.5 rounded-xl text-xs font-extrabold transition-colors cursor-pointer ${
              tab === 'roosters'
                ? 'bg-orange-500 text-white shadow-sm'
                : 'text-stone-800 hover:bg-amber-100'
            }`}
          >
            Mua Giống Gà
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setTab('skins');
            }}
            className={`py-2.5 rounded-xl text-xs font-extrabold transition-colors flex items-center justify-center gap-1 cursor-pointer ${
              tab === 'skins'
                ? 'bg-orange-500 text-white shadow-sm'
                : 'text-stone-800 hover:bg-amber-100'
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            <span>Trang Phục</span>
          </button>
        </div>
      </div>

      <div className="flex-1 menu-scroll p-4 space-y-3 pb-safe">
        {tab === 'upgrades' ? (
          <>
            {/* Unlocked Rooster Selector Strip */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {ROOSTERS.filter((r) => progress.unlockedRoosters.includes(r.id)).map((r) => {
                const active = r.id === targetRooster.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setUpgradeTargetId(r.id);
                    }}
                    className={`flex items-center gap-2 px-3 py-2 rounded-2xl border-2 shrink-0 transition-all cursor-pointer ${
                      active
                        ? 'bg-white border-stone-900 shadow-[0_2px_0_#1c1917]'
                        : 'bg-amber-100/70 border-amber-300 text-stone-700'
                    }`}
                  >
                    <RoosterPreview
                      rooster={r}
                      skinId={progress.equippedSkins?.[r.id]}
                      size={34}
                      animate={false}
                    />
                    <span className="text-xs font-extrabold whitespace-nowrap">{r.name}</span>
                  </button>
                );
              })}
            </div>

            {/* Target Rooster Summary */}
            <div className="rounded-2xl bg-[#FFFBEB] border-2 border-stone-900 p-3 flex items-center gap-3">
              <RoosterPreview
                rooster={targetRooster}
                skinId={targetEquippedSkin}
                size={64}
                animate={true}
              />
              <div className="flex-1 min-w-0">
                <div className="font-display text-lg font-extrabold">{targetRooster.name}</div>
                <div className="text-xs text-stone-600">{targetRooster.title}</div>
              </div>
              {progress.selectedRoosterId !== targetRooster.id && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onSelectRooster(targetRooster.id);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-sky-500 text-white text-xs font-extrabold border-2 border-stone-900 shrink-0 cursor-pointer"
                >
                  Trang bị
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onOpenSkillUpgrade();
              }}
              className="w-full py-2.5 px-4 rounded-2xl bg-gradient-to-r from-amber-300 to-orange-400 text-stone-950 font-display text-sm font-extrabold border-2 border-stone-900 shadow-[0_2px_0_#1c1917] cursor-pointer"
            >
              Mở Cây Kỹ Năng Chi Tiết (6 Chỉ Số Lv.10 + Tuyệt Kỹ) →
            </button>

            {/* 4 Upgradeable Stat Rows */}
            <div className="space-y-2.5">
              {STAT_LIST.map((st) => {
                const lv = targetUpgrades[st.key];
                const isMax = lv >= MAX_UPGRADE_LEVEL;
                const cost = getUpgradeCost(lv);
                const canAfford = progress.coins >= cost && !isMax;

                return (
                  <div
                    key={st.key}
                    className="rounded-2xl bg-white border-2 border-stone-900 p-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-display text-base font-extrabold">{st.label}</span>
                        <span className="text-xs font-bold text-emerald-700 tabular-nums">
                          Chỉ số: {effectiveStats[st.key]}
                        </span>
                      </div>
                      <div className="text-[11px] text-stone-500">{st.desc}</div>
                      <div className="flex gap-1 mt-1.5">
                        {Array.from({length: MAX_UPGRADE_LEVEL}).map((_, idx) => (
                          <div
                            key={idx}
                            className={`h-2 flex-1 rounded-full ${
                              idx < lv ? 'bg-amber-500' : 'bg-stone-200'
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => {
                        const ok = onUpgradeStat(targetRooster.id, st.key);
                        if (ok) soundEngine.playPurchase();
                      }}
                      className={`px-3.5 py-2.5 rounded-xl text-xs font-extrabold border-2 flex items-center gap-1 shrink-0 tabular-nums ${
                        isMax
                          ? 'bg-emerald-100 text-emerald-800 border-emerald-400 cursor-default'
                          : canAfford
                            ? 'bg-amber-400 text-stone-900 border-stone-900 shadow-[0_2px_0_#1c1917] active:translate-y-0.5 cursor-pointer'
                            : 'bg-stone-200 text-stone-400 border-stone-300 cursor-not-allowed'
                      }`}
                    >
                      {isMax ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Tối đa</span>
                        </>
                      ) : (
                        <>
                          <ArrowUpCircle className="w-4 h-4" />
                          <span>{cost} xu</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </>
        ) : tab === 'roosters' ? (
          <div className="space-y-3">
            {ROOSTERS.map((r) => {
              const unlocked = progress.unlockedRoosters.includes(r.id);
              const canAfford = progress.coins >= r.unlockCost;
              return (
                <div
                  key={r.id}
                  className="rounded-2xl bg-white border-2 border-stone-900 p-3 flex items-center gap-3"
                >
                  <RoosterPreview
                    rooster={r}
                    skinId={progress.equippedSkins?.[r.id]}
                    size={68}
                    animate={unlocked}
                    locked={!unlocked}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="text-[11px] font-bold text-orange-700">{r.element}</div>
                    <div className="font-display text-lg font-extrabold truncate">{r.name}</div>
                    <p className="text-xs text-stone-600 line-clamp-2">
                      {r.skill.name} — {r.skill.description}
                    </p>
                  </div>
                  {unlocked ? (
                    <span className="px-3 py-2 rounded-xl bg-emerald-100 text-emerald-800 border border-emerald-400 text-xs font-extrabold shrink-0">
                      Đã sở hữu
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => {
                        const ok = onUnlockRooster(r.id);
                        if (ok) {
                          soundEngine.playPurchase();
                          onSelectRooster(r.id);
                        }
                      }}
                      className={`px-3.5 py-2.5 rounded-xl text-xs font-extrabold border-2 flex items-center gap-1 shrink-0 tabular-nums ${
                        canAfford
                          ? 'bg-amber-400 text-stone-900 border-stone-900 shadow-[0_2px_0_#1c1917] active:translate-y-0.5 cursor-pointer'
                          : 'bg-stone-200 text-stone-400 border-stone-300 cursor-not-allowed'
                      }`}
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span>{r.unlockCost} xu</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          /* Cosmetic Skins Tab */
          <>
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {ROOSTERS.filter((r) => progress.unlockedRoosters.includes(r.id)).map((r) => {
                const active = r.id === targetRooster.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setUpgradeTargetId(r.id);
                    }}
                    className={`flex items-center gap-2 px-3 py-2 rounded-2xl border-2 shrink-0 transition-all cursor-pointer ${
                      active
                        ? 'bg-white border-stone-900 shadow-[0_2px_0_#1c1917]'
                        : 'bg-amber-100/70 border-amber-300 text-stone-700'
                    }`}
                  >
                    <RoosterPreview
                      rooster={r}
                      skinId={progress.equippedSkins?.[r.id]}
                      size={34}
                      animate={false}
                    />
                    <span className="text-xs font-extrabold whitespace-nowrap">{r.name}</span>
                  </button>
                );
              })}
            </div>

            <div className="rounded-2xl bg-amber-100/80 border border-amber-300 p-2.5 text-xs font-semibold text-amber-950 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                Trang phục thay đổi ngoại hình chiến kê trong mọi trận đấu Đấu Với Máy, 2 Người và Phòng Tập (không ảnh hưởng chỉ số cân bằng).
              </span>
            </div>

            <div className="space-y-3">
              {skinCatalog.map((skin) => {
                const unlocked = targetUnlockedSkins.includes(skin.id);
                const equipped = targetEquippedSkin === skin.id;
                const canAfford = progress.coins >= skin.cost;

                return (
                  <div
                    key={skin.id}
                    className={`rounded-2xl border-2 p-3 flex items-center gap-3 ${
                      equipped ? 'bg-emerald-50 border-stone-900' : 'bg-white border-stone-900'
                    }`}
                  >
                    <div className="w-18 h-18 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
                      <RoosterPreview
                        rooster={targetRooster}
                        skinId={skin.id}
                        size={66}
                        animate={equipped}
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-display text-base font-extrabold truncate">
                          {skin.name}
                        </span>
                        {skin.cost === 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-stone-200 text-stone-700 text-[9px] font-extrabold">
                            MẶC ĐỊNH
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-stone-600 mt-0.5">{skin.subtitle}</p>
                    </div>

                    {unlocked ? (
                      <button
                        type="button"
                        disabled={equipped}
                        onClick={() => {
                          soundEngine.playClick();
                          onEquipSkin?.(targetRooster.id, skin.id);
                        }}
                        className={`px-3.5 py-2.5 rounded-xl text-xs font-extrabold border-2 shrink-0 ${
                          equipped
                            ? 'bg-emerald-500 text-white border-stone-900 cursor-default'
                            : 'bg-sky-400 hover:bg-sky-300 text-stone-950 border-stone-900 shadow-[0_2px_0_#1c1917] cursor-pointer'
                        }`}
                      >
                        {equipped ? 'Đang mặc' : 'Trang bị'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => {
                          if (onUnlockSkin?.(targetRooster.id, skin.id)) {
                            soundEngine.playPurchase();
                            onEquipSkin?.(targetRooster.id, skin.id);
                          }
                        }}
                        className={`px-3.5 py-2.5 rounded-xl text-xs font-extrabold border-2 flex items-center gap-1 shrink-0 tabular-nums ${
                          canAfford
                            ? 'bg-amber-400 hover:bg-amber-300 text-stone-900 border-stone-900 shadow-[0_2px_0_#1c1917] cursor-pointer'
                            : 'bg-stone-200 text-stone-400 border-stone-300 cursor-not-allowed'
                        }`}
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>{skin.cost} xu</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
