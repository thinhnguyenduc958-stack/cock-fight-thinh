import {useRef, useState} from 'react';
import {ArrowLeft, Info, Lock, Sparkles} from 'lucide-react';
import {soundEngine} from '../audio/soundEngine';
import {ROOSTERS} from '../data/roosters';
import {getRoosterSkills} from '../game/skills/registry';
import {useKeyboardNavigation} from '../hooks/useKeyboardNavigation';
import {PlayerProgress, RoosterId} from '../types/game';
import {HeroInfoModal} from './HeroInfoModal';
import {RoosterPreview} from './RoosterPreview';
import {CharacterSkillIcon} from './SkillIcon';
import {StatBars} from './StatBars';

interface CollectionScreenProps {
  progress: PlayerProgress;
  onSelectRooster: (id: RoosterId) => void;
  onGoToShop: () => void;
  onBack: () => void;
}

export function CollectionScreen({
  progress,
  onSelectRooster,
  onGoToShop,
  onBack,
}: CollectionScreenProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [inspectId, setInspectId] = useState<RoosterId>(progress.selectedRoosterId);
  const [showInfo, setShowInfo] = useState(false);
  const inspected = ROOSTERS.find((r) => r.id === inspectId) || ROOSTERS[0];
  const isUnlocked = progress.unlockedRoosters.includes(inspected.id);

  useKeyboardNavigation({
    containerRef,
    active: !showInfo,
    onBack,
  });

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
        <h1 className="font-display text-xl font-extrabold">Bộ Sưu Tập Gà</h1>
        <div className="text-xs font-extrabold text-stone-800 tabular-nums">
          {progress.unlockedRoosters.length}/{ROOSTERS.length}
        </div>
      </header>

      <div className="flex-1 menu-scroll p-4 space-y-4 pb-safe">
        {/* Detailed Inspection Card */}
        <section className="rounded-3xl bg-[#FFFBEB] border-2 border-stone-900 shadow-[0_4px_0_#1c1917] p-4">
          <div className="flex flex-col items-center text-center mb-3">
            <div className="w-28 h-28 rounded-3xl bg-amber-100 border-2 border-amber-300 flex items-center justify-center mb-2 relative">
              <RoosterPreview
                rooster={inspected}
                skinId={progress.equippedSkins?.[inspected.id]}
                size={104}
                animate={true}
                locked={!isUnlocked}
              />
              {!isUnlocked && (
                <div className="absolute bottom-1.5 right-1.5 w-7 h-7 rounded-full bg-stone-900 text-white flex items-center justify-center">
                  <Lock className="w-3.5 h-3.5" />
                </div>
              )}
            </div>

            <div className="text-xs font-bold text-orange-700">
              {inspected.roleLabel} · {inspected.element} · {inspected.title}
            </div>
            <h2 className="font-display text-2xl font-extrabold">{inspected.name}</h2>
            <p className="text-xs text-stone-600 mt-1 max-w-xs leading-relaxed">
              {inspected.lore}
            </p>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setShowInfo(true);
              }}
              className="mt-2 px-3 py-1.5 rounded-xl bg-sky-100 hover:bg-sky-200 text-sky-900 border border-sky-400 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Info className="w-3.5 h-3.5" />
              <span>Chi tiết Chiến Kê & Nội tại</span>
            </button>
          </div>

          <div className="rounded-2xl bg-amber-100/80 border border-amber-300 p-3 mb-3 text-xs space-y-2">
            <div className="flex items-center gap-1.5 font-extrabold text-amber-900">
              <Sparkles className="w-4 h-4 text-amber-600" />
              <span>Đánh Thường (J) &amp; 5 Kỹ Năng Riêng (K L U I O)</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {getRoosterSkills(inspected.id).map((sk) => (
                <div
                  key={sk.id}
                  className="flex items-start gap-2 rounded-xl bg-white/85 border border-amber-200 p-2"
                >
                  <div
                    className="w-7 h-7 rounded-lg border border-stone-900 flex items-center justify-center shrink-0 text-stone-950"
                    style={{backgroundColor: sk.accentColor}}
                  >
                    <CharacterSkillIcon iconId={sk.iconId} className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-extrabold text-[11px] text-stone-900">
                      {sk.key} – {sk.name}
                    </div>
                    <div className="text-[10px] text-stone-600 leading-snug">{sk.shortDesc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <StatBars
            roosterId={inspected.id}
            upgrades={progress.upgrades[inspected.id]}
            skillTree={progress.skillTrees[inspected.id]}
            compact={true}
          />

          <div className="mt-4">
            {isUnlocked ? (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onSelectRooster(inspected.id);
                }}
                className={`w-full py-2.5 rounded-xl font-extrabold text-xs border-2 border-stone-900 cursor-pointer ${
                  progress.selectedRoosterId === inspected.id
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-emerald-500 text-white shadow-[0_2px_0_#1c1917]'
                }`}
              >
                {progress.selectedRoosterId === inspected.id
                  ? 'Đang được chọn ra sân'
                  : 'Chọn gà này ra sân'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onGoToShop();
                }}
                className="w-full py-2.5 rounded-xl bg-amber-400 text-stone-900 font-extrabold text-xs border-2 border-stone-900 shadow-[0_2px_0_#1c1917] cursor-pointer"
              >
                Tới Cửa Hàng Để Mở Khóa ({inspected.unlockCost} xu)
              </button>
            )}
          </div>
        </section>

        {/* Roster Strip */}
        <section className="grid grid-cols-3 gap-2.5">
          {ROOSTERS.map((r) => {
            const owned = progress.unlockedRoosters.includes(r.id);
            const active = r.id === inspectId;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setInspectId(r.id);
                }}
                className={`p-2 rounded-2xl border-2 flex flex-col items-center transition-all cursor-pointer ${
                  active
                    ? 'bg-orange-100 border-stone-900 shadow-[0_2px_0_#1c1917]'
                    : 'bg-white border-amber-300'
                }`}
              >
                <RoosterPreview
                  rooster={r}
                  skinId={progress.equippedSkins?.[r.id]}
                  size={56}
                  animate={false}
                  locked={!owned}
                />
                <span className="text-[11px] font-extrabold mt-1 truncate w-full">
                  {r.name}
                </span>
                <span className="text-[10px] text-stone-500">
                  {owned ? 'Đã có' : `${r.unlockCost} xu`}
                </span>
              </button>
            );
          })}
        </section>
      </div>

      <HeroInfoModal
        open={showInfo}
        rooster={inspected}
        skinId={progress.equippedSkins?.[inspected.id]}
        onClose={() => setShowInfo(false)}
      />
    </div>
  );
}
