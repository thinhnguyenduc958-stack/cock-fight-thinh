import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Coins, Shield, Sparkles, Sword, Trash2, X, Zap} from 'lucide-react';
import {
  EQUIPMENT_CATEGORIES,
  EQUIPMENT_ITEMS,
  EQUIPMENT_MAP,
  MAX_INVENTORY_SLOTS,
  ROOSTER_RECOMMENDED_BUILD,
  SUGGESTED_BUILD_LIST,
} from '../data/equipment';
import {getSellValue} from '../game/equipmentSystem';
import {
  BuildArchetypeId,
  ComputedCombatStats,
  EquipmentCategory,
  EquipmentDef,
  EquipmentIconId,
  EquippedItemEntry,
  GameMode,
  RoosterId,
} from '../types/game';
import {EquipmentIcon} from './EquipmentIcon';

export interface ShopFighterSnapshot {
  id: 'player' | 'enemy';
  name: string;
  roosterId: RoosterId;
  level?: number;
  gold: number;
  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  inventory: EquippedItemEntry[];
  computedStats: ComputedCombatStats;
}

interface EquipmentShopModalProps {
  open: boolean;
  mode: GameMode;
  activeBuyer: 'player' | 'enemy';
  onChangeBuyer: (buyer: 'player' | 'enemy') => void;
  autoBuyEnabled: boolean;
  p2AutoBuyEnabled?: boolean;
  onToggleAutoBuy: (buyer: 'player' | 'enemy') => void;
  playerSnapshot: ShopFighterSnapshot;
  enemySnapshot: ShopFighterSnapshot;
  onBuyItem: (buyer: 'player' | 'enemy', itemId: EquipmentIconId) => void;
  onSellSlot: (buyer: 'player' | 'enemy', slotIndex: number) => void;
  onClose: () => void;
}

export const EquipmentShopModal: React.FC<EquipmentShopModalProps> = ({
  open,
  mode,
  activeBuyer,
  onChangeBuyer,
  autoBuyEnabled,
  p2AutoBuyEnabled = false,
  onToggleAutoBuy,
  playerSnapshot,
  enemySnapshot,
  onBuyItem,
  onSellSlot,
  onClose,
}) => {
  const [category, setCategory] = useState<EquipmentCategory>('all');
  const [selectedBuildId, setSelectedBuildId] = useState<BuildArchetypeId | null>(null);
  const [selectedItemId, setSelectedItemId] = useState<EquipmentIconId>('kiem_cuong_phong');
  const [feedbackMsg, setFeedbackMsg] = useState<{text: string; ok: boolean} | null>(null);
  const itemCardRefs = useRef<Partial<Record<EquipmentIconId, HTMLDivElement | null>>>({});

  const buyer =
    mode === 'LOCAL_2P' && activeBuyer === 'enemy' ? enemySnapshot : playerSnapshot;
  const buyerAutoBuy = buyer.id === 'enemy' ? p2AutoBuyEnabled : autoBuyEnabled;
  const recommendedArch = ROOSTER_RECOMMENDED_BUILD[buyer.roosterId];

  useEffect(() => {
    if (!open) return;
    setSelectedBuildId(null);
  }, [open, buyer.id]);

  useEffect(() => {
    if (!feedbackMsg) return;
    const t = window.setTimeout(() => setFeedbackMsg(null), 1600);
    return () => window.clearTimeout(t);
  }, [feedbackMsg]);

  const ownedSet = useMemo(() => {
    const s = new Set<EquipmentIconId>();
    for (const entry of buyer.inventory) {
      s.add(entry.itemId);
    }
    return s;
  }, [buyer.inventory]);

  const filteredItems = useMemo(() => {
    let base: EquipmentDef[] = EQUIPMENT_ITEMS;
    if (selectedBuildId) {
      const build = SUGGESTED_BUILD_LIST.find((b) => b.id === selectedBuildId);
      if (build) {
        base = build.itemIds
          .map((id) => EQUIPMENT_MAP[id])
          .filter((x): x is EquipmentDef => Boolean(x));
      }
    } else if (category !== 'all') {
      base = EQUIPMENT_ITEMS.filter((item) => item.category === category);
    }
    return base;
  }, [category, selectedBuildId]);

  const selectedItem = EQUIPMENT_MAP[selectedItemId] ?? filteredItems[0] ?? EQUIPMENT_ITEMS[0];
  const selectedOwnedIndex = buyer.inventory.findIndex((i) => i.itemId === selectedItem.id);
  const isOwned = selectedOwnedIndex >= 0;
  const isFull = buyer.inventory.length >= MAX_INVENTORY_SLOTS;
  const canAfford = buyer.gold >= selectedItem.price;

  const handleBuy = useCallback(
    (itemId: EquipmentIconId) => {
      const def = EQUIPMENT_MAP[itemId];
      if (!def) return;
      if (ownedSet.has(itemId)) {
        setFeedbackMsg({text: 'Chiến kê đã sở hữu trang bị này!', ok: false});
        return;
      }
      if (buyer.inventory.length >= MAX_INVENTORY_SLOTS) {
        setFeedbackMsg({text: 'Túi đồ đã đầy (6/6 ô)! Hãy bán bớt 1 món.', ok: false});
        return;
      }
      if (buyer.gold < def.price) {
        setFeedbackMsg({
          text: `Cần thêm ${def.price - buyer.gold} Vàng để mua ${def.name}.`,
          ok: false,
        });
        return;
      }
      onBuyItem(buyer.id, itemId);
      setFeedbackMsg({text: `Đã trang bị ${def.name}!`, ok: true});
    },
    [buyer.gold, buyer.id, buyer.inventory.length, onBuyItem, ownedSet]
  );

  const handleSell = useCallback(
    (slotIdx: number) => {
      const entry = buyer.inventory[slotIdx];
      if (!entry) return;
      const def = EQUIPMENT_MAP[entry.itemId];
      const refund = getSellValue(entry.purchasePrice);
      onSellSlot(buyer.id, slotIdx);
      setFeedbackMsg({
        text: `Đã bán ${def?.name ?? 'trang bị'} (+${refund} Vàng)`,
        ok: true,
      });
    },
    [buyer.id, buyer.inventory, onSellSlot]
  );

  // Ensure selectedItemId stays in filtered list when switching category/build
  useEffect(() => {
    if (!open || filteredItems.length === 0) return;
    if (!filteredItems.some((item) => item.id === selectedItemId)) {
      setSelectedItemId(filteredItems[0].id);
    }
  }, [filteredItems, open, selectedItemId]);

  // Keyboard-only non-blocking Shop navigation (Arrows move items, Tab switches category, Enter buys/sells)
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'ArrowRight' || e.code === 'ArrowUp' || e.code === 'ArrowDown') {
        if (filteredItems.length === 0) return;
        e.preventDefault();
        e.stopPropagation();
        const cols = window.innerWidth >= 640 ? 2 : 1;
        const curIdx = Math.max(
          0,
          filteredItems.findIndex((it) => it.id === selectedItem.id)
        );
        let nextIdx = curIdx;
        if (e.code === 'ArrowRight') nextIdx = (curIdx + 1) % filteredItems.length;
        else if (e.code === 'ArrowLeft')
          nextIdx = (curIdx - 1 + filteredItems.length) % filteredItems.length;
        else if (e.code === 'ArrowDown')
          nextIdx = curIdx + cols < filteredItems.length ? curIdx + cols : curIdx % cols;
        else if (e.code === 'ArrowUp')
          nextIdx =
            curIdx - cols >= 0
              ? curIdx - cols
              : Math.max(
                  0,
                  Math.min(
                    filteredItems.length - 1,
                    curIdx + Math.floor((filteredItems.length - 1) / cols) * cols
                  )
                );
        const nextItem = filteredItems[nextIdx];
        if (nextItem) {
          setSelectedItemId(nextItem.id);
          itemCardRefs.current[nextItem.id]?.scrollIntoView({block: 'nearest'});
        }
        return;
      }

      if (e.code === 'Tab') {
        e.preventDefault();
        e.stopPropagation();
        const catIds = EQUIPMENT_CATEGORIES.map((c) => c.id);
        const curCatIdx = selectedBuildId ? -1 : catIds.indexOf(category);
        const delta = e.shiftKey ? -1 : 1;
        const nextCatIdx =
          curCatIdx === -1
            ? 0
            : (curCatIdx + delta + catIds.length) % catIds.length;
        setSelectedBuildId(null);
        setCategory(catIds[nextCatIdx]);
        return;
      }

      if (e.code === 'Enter' || e.code === 'NumpadEnter') {
        e.preventDefault();
        e.stopPropagation();
        if (selectedOwnedIndex >= 0) {
          handleSell(selectedOwnedIndex);
        } else {
          handleBuy(selectedItem.id);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [
    category,
    filteredItems,
    handleBuy,
    handleSell,
    open,
    selectedBuildId,
    selectedItem.id,
    selectedOwnedIndex,
  ]);

  if (!open) return null;

  return (
    <div className="pointer-events-none fixed inset-y-0 right-0 z-30 flex items-center justify-end p-2 sm:p-3 w-full max-w-[540px] md:max-w-[600px]">
      <div className="pointer-events-auto w-full max-h-[94dvh] flex flex-col rounded-2xl border-2 border-amber-400/65 bg-slate-900/95 text-white shadow-2xl overflow-hidden">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2.5 bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 border-b border-white/10">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-400/50 flex items-center justify-center text-amber-300 shrink-0">
              <Sword className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display font-black text-sm sm:text-base tracking-wide text-amber-300">
                  CỬA HÀNG TRANG BỊ
                </h2>
                <span className="hidden sm:inline text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                  VỪA ĐÁNH VỪA MUA
                </span>
              </div>
              <p className="text-[10px] text-slate-300">
                <span className="font-bold text-white">↑↓←→</span> Chọn ·{' '}
                <span className="font-bold text-white">Tab</span> Mục ·{' '}
                <span className="font-bold text-white">Enter</span> Mua/Bán ·{' '}
                <span className="font-bold text-white">B/ESC</span> Đóng
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onToggleAutoBuy(buyer.id)}
            className={`px-2.5 py-1.5 rounded-xl text-[11px] font-black border flex items-center gap-1 transition cursor-pointer ${
              buyerAutoBuy
                ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                : 'bg-slate-800 border-white/15 text-slate-300 hover:text-white'
            }`}
            title="Bật/Tắt Tự Động Mua Trang Bị (Phím R)"
          >
            <Zap className="w-3.5 h-3.5" />
            <span>[R] Tự mua: {buyerAutoBuy ? 'BẬT' : 'TẮT'}</span>
          </button>

          {/* Local 2P Buyer Switcher */}
          {mode === 'LOCAL_2P' && (
            <div className="flex items-center gap-1.5 bg-slate-950/80 p-1 rounded-xl border border-white/10">
              <button
                type="button"
                onClick={() => onChangeBuyer('player')}
                className={`px-3 py-1.5 rounded-lg text-xs font-black transition cursor-pointer ${
                  buyer.id === 'player'
                    ? 'bg-emerald-500 text-slate-950 shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                P1 ({playerSnapshot.gold}G)
              </button>
              <button
                type="button"
                onClick={() => onChangeBuyer('enemy')}
                className={`px-3 py-1.5 rounded-lg text-xs font-black transition cursor-pointer ${
                  buyer.id === 'enemy'
                    ? 'bg-rose-500 text-white shadow'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                P2 ({enemySnapshot.gold}G)
              </button>
            </div>
          )}

          {/* Gold Readout + Close */}
          <div className="flex items-center gap-2.5 ml-auto sm:ml-0">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-400/45 tabular-nums">
              <Coins className="w-4 h-4 text-amber-300" />
              <span className="font-display font-black text-base text-amber-300">{buyer.gold}</span>
              <span className="text-[11px] font-bold text-amber-200/80">VÀNG</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng cửa hàng"
              className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-rose-600/80 border border-white/15 flex items-center justify-center transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Live Stats + 6 Inventory Slots Strip */}
        <div className="px-3 sm:px-5 py-2 bg-slate-950/65 border-b border-white/10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2">
          {/* Computed Combat Stats */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] sm:text-xs font-bold tabular-nums">
            <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
              Lv.{buyer.level ?? 1}
            </span>
            <span className="text-rose-300">Công: {buyer.computedStats.attackDamage}</span>
            <span className="text-emerald-300">HP: {buyer.maxHp}</span>
            <span className="text-sky-300">Giáp: {buyer.computedStats.armor}</span>
            <span className="text-teal-300">Tốc chạy: {buyer.computedStats.moveSpeed}</span>
            <span className="text-orange-300">
              Tốc đánh: +{Math.round(buyer.computedStats.attackSpeedBonus * 100)}%
            </span>
            <span className="text-yellow-300">
              Chí mạng: {Math.round(buyer.computedStats.critChance * 100)}%
            </span>
            <span className="text-pink-300">
              Hút máu: {Math.round(buyer.computedStats.lifesteal * 100)}%
            </span>
            <span className="text-cyan-300">
              Giảm hồi: {Math.round(buyer.computedStats.cooldownReduction * 100)}%
            </span>
            <span className="text-amber-300">
              Xuyên giáp: {Math.round(buyer.computedStats.armorPenetration * 100)}%
            </span>
          </div>

          {/* 6 Equipped Slots */}
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[11px] font-extrabold text-slate-400 mr-1">
              TÚI ({buyer.inventory.length}/6)
            </span>
            {Array.from({length: MAX_INVENTORY_SLOTS}).map((_, idx) => {
              const entry = buyer.inventory[idx];
              const def = entry ? EQUIPMENT_MAP[entry.itemId] : null;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => def && setSelectedItemId(def.id)}
                  title={def ? `${def.name} (Nhấn để xem / bán)` : 'Ô trống'}
                  className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl border flex items-center justify-center transition ${
                    def
                      ? selectedItem.id === def.id
                        ? 'bg-slate-800 border-amber-400 shadow-[0_0_0_1px_rgba(251,191,36,0.6)] cursor-pointer'
                        : 'bg-slate-800/90 border-white/25 hover:border-amber-300 cursor-pointer'
                      : 'bg-slate-900/70 border-white/10 border-dashed cursor-default'
                  }`}
                >
                  {def ? (
                    <EquipmentIcon iconId={def.id} className="w-6 h-6" />
                  ) : (
                    <span className="text-[10px] font-bold text-slate-600">{idx + 1}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Category + Suggested Build Bar */}
        <div className="px-3 sm:px-5 py-2 bg-slate-900/80 border-b border-white/10 flex flex-col gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {EQUIPMENT_CATEGORIES.map((cat) => {
              const active = !selectedBuildId && category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setSelectedBuildId(null);
                    setCategory(cat.id);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-black whitespace-nowrap transition cursor-pointer ${
                    active
                      ? 'bg-amber-400 text-slate-950 shadow'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <span className="text-[11px] font-extrabold text-amber-300/90 flex items-center gap-1 shrink-0 mr-1">
              <Sparkles className="w-3.5 h-3.5" /> LỐI LÊN ĐỒ:
            </span>
            {SUGGESTED_BUILD_LIST.map((b) => {
              const isActive = selectedBuildId === b.id;
              const isRec = b.id === recommendedArch;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setSelectedBuildId(isActive ? null : b.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold whitespace-nowrap border transition cursor-pointer flex items-center gap-1 ${
                    isActive
                      ? 'bg-sky-500/25 border-sky-400 text-sky-200'
                      : isRec
                        ? 'bg-amber-500/15 border-amber-400/45 text-amber-200 hover:bg-amber-500/25'
                        : 'bg-slate-800/80 border-white/10 text-slate-300 hover:text-white'
                  }`}
                >
                  {b.name}
                  {isRec && (
                    <span className="text-[9px] px-1 rounded bg-amber-400 text-slate-950 font-black">
                      GỢI Ý
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Main Body: Items Grid + Inspector Drawer */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
          {/* Items Grid */}
          <div className="flex-1 overflow-y-auto p-3 sm:p-4">
            {selectedBuildId && (
              <div className="mb-3 px-3 py-2 rounded-xl bg-sky-500/10 border border-sky-400/30 flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-black text-sky-300">
                    Bộ trang bị gợi ý: {SUGGESTED_BUILD_LIST.find((b) => b.id === selectedBuildId)?.name} —{' '}
                    {SUGGESTED_BUILD_LIST.find((b) => b.id === selectedBuildId)?.roleLabel}
                  </div>
                  <div className="text-[11px] text-slate-300">
                    {SUGGESTED_BUILD_LIST.find((b) => b.id === selectedBuildId)?.summary}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedBuildId(null)}
                  className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 shrink-0 cursor-pointer"
                >
                  Xem tất cả
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {filteredItems.map((item) => {
                const owned = ownedSet.has(item.id);
                const affordable = buyer.gold >= item.price;
                const isSelected = selectedItem.id === item.id;

                return (
                  <div
                    key={item.id}
                    ref={(el) => {
                      itemCardRefs.current[item.id] = el;
                    }}
                    onClick={() => setSelectedItemId(item.id)}
                    className={`rounded-xl border p-2.5 flex flex-col justify-between gap-2 transition cursor-pointer ${
                      isSelected
                        ? 'bg-slate-800 border-amber-400 shadow-[0_0_0_2px_rgba(251,191,36,0.55)]'
                        : owned
                          ? 'bg-emerald-950/35 border-emerald-500/45 hover:border-emerald-400'
                          : 'bg-slate-800/65 border-white/10 hover:border-white/30'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <div
                        className="w-11 h-11 rounded-xl border border-white/15 bg-slate-900 flex items-center justify-center shrink-0"
                        style={{boxShadow: `inset 0 0 12px ${item.accentColor}28`}}
                      >
                        <EquipmentIcon iconId={item.id} className="w-7 h-7" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <h3 className="font-display font-black text-sm text-white truncate">
                            {item.name}
                          </h3>
                        </div>
                        <div className="flex items-center gap-1.5 mt-0.5 tabular-nums">
                          <span
                            className={`text-xs font-black ${
                              owned
                                ? 'text-emerald-300'
                                : affordable
                                  ? 'text-amber-300'
                                  : 'text-rose-400'
                            }`}
                          >
                            {item.price} Vàng
                          </span>
                          {owned && (
                            <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                              ĐÃ CÓ
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1">
                      {item.statBadges.map((b, i) => (
                        <span
                          key={i}
                          className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-900/90 text-slate-200 border border-white/10"
                        >
                          {b}
                        </span>
                      ))}
                    </div>

                    <button
                      type="button"
                      disabled={owned || isFull || !affordable}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedItemId(item.id);
                        handleBuy(item.id);
                      }}
                      className={`w-full py-1.5 rounded-lg text-xs font-black transition tabular-nums ${
                        owned
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 cursor-default'
                          : isFull
                            ? 'bg-slate-700/60 text-slate-400 cursor-not-allowed'
                            : affordable
                              ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer'
                              : 'bg-slate-700/60 text-slate-400 cursor-not-allowed'
                      }`}
                    >
                      {owned
                        ? 'ĐÃ SỞ HỮU'
                        : isFull
                          ? 'ĐẦY 6 Ô'
                          : affordable
                            ? `MUA (${item.price}G)`
                            : 'CHƯA ĐỦ VÀNG'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Detail Inspector Drawer */}
          <div className="w-full md:w-56 shrink-0 border-t md:border-t-0 md:border-l border-white/10 bg-slate-950/75 p-3 flex flex-col justify-between gap-3">
            <div className="space-y-3 overflow-y-auto">
              <div className="flex items-center gap-3">
                <div
                  className="w-14 h-14 rounded-2xl border-2 border-white/20 bg-slate-900 flex items-center justify-center shrink-0"
                  style={{boxShadow: `inset 0 0 18px ${selectedItem.accentColor}35`}}
                >
                  <EquipmentIcon iconId={selectedItem.id} className="w-9 h-9" />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                    Cấp {selectedItem.tier} •{' '}
                    {EQUIPMENT_CATEGORIES.find((c) => c.id === selectedItem.category)?.label}
                  </div>
                  <h3 className="font-display font-black text-base text-white leading-tight">
                    {selectedItem.name}
                  </h3>
                  <div className="text-sm font-black text-amber-300 tabular-nums mt-0.5">
                    Giá: {selectedItem.price} Vàng
                  </div>
                </div>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">{selectedItem.description}</p>

              <div className="space-y-1.5">
                <div className="text-[11px] font-black text-slate-400 uppercase tracking-wider">
                  Chỉ số cộng thêm
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedItem.statBadges.map((badge, i) => (
                    <span
                      key={i}
                      className="text-xs font-extrabold px-2 py-1 rounded-lg bg-slate-800 border border-white/10 text-amber-200"
                    >
                      {badge}
                    </span>
                  ))}
                </div>
              </div>

              {selectedItem.passiveName && selectedItem.passiveDesc && (
                <div className="rounded-xl bg-amber-500/10 border border-amber-400/35 p-2.5 space-y-1">
                  <div className="flex items-center gap-1.5 text-xs font-black text-amber-300">
                    <Shield className="w-3.5 h-3.5" /> Nội tại: {selectedItem.passiveName}
                  </div>
                  <p className="text-[11px] text-amber-100/90 leading-relaxed">
                    {selectedItem.passiveDesc}
                  </p>
                </div>
              )}

              {feedbackMsg && (
                <div
                  className={`rounded-xl px-3 py-2 text-xs font-black border ${
                    feedbackMsg.ok
                      ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                      : 'bg-rose-500/15 border-rose-400/40 text-rose-200'
                  }`}
                >
                  {feedbackMsg.text}
                </div>
              )}
            </div>

            <div className="space-y-2 pt-2 border-t border-white/10">
              {isOwned ? (
                <button
                  type="button"
                  onClick={() => handleSell(selectedOwnedIndex)}
                  className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-display font-black text-sm flex items-center justify-center gap-2 transition cursor-pointer tabular-nums"
                >
                  <Trash2 className="w-4 h-4" />
                  BÁN TRANG BỊ (+{getSellValue(buyer.inventory[selectedOwnedIndex].purchasePrice)}G)
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isFull || !canAfford}
                  onClick={() => handleBuy(selectedItem.id)}
                  className={`w-full py-2.5 rounded-xl font-display font-black text-sm transition tabular-nums ${
                    isFull || !canAfford
                      ? 'bg-slate-800 text-slate-500 border border-white/10 cursor-not-allowed'
                      : 'bg-gradient-to-r from-amber-400 to-orange-400 hover:from-amber-300 hover:to-orange-300 text-slate-950 shadow-lg cursor-pointer'
                  }`}
                >
                  {isFull
                    ? 'TÚI ĐỒ ĐÃ ĐẦY (6/6)'
                    : canAfford
                      ? `MUA TRANG BỊ (${selectedItem.price} VÀNG)`
                      : `THIẾU ${selectedItem.price - buyer.gold} VÀNG`}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
