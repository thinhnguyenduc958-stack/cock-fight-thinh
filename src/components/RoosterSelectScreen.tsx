import {useState} from 'react';
import {ArrowLeft, Check, Info, Lock, Sparkles} from 'lucide-react';
import {soundEngine} from '../audio/soundEngine';
import {ROOSTERS} from '../data/roosters';
import {getRoosterSkills} from '../game/skills/registry';
import {PlayerProgress, RoosterDefinition, RoosterId} from '../types/game';
import {HeroInfoModal} from './HeroInfoModal';
import {RoosterPreview} from './RoosterPreview';
import {CharacterSkillIcon} from './SkillIcon';
import {StatBars} from './StatBars';

interface RoosterSelectScreenProps {
  progress: PlayerProgress;
  onSelectRooster: (id: RoosterId) => void;
  onUnlockRooster: (id: RoosterId) => boolean;
  onBack: () => void;
  onStartBattle: () => void;
}

export function RoosterSelectScreen({
  progress,
  onSelectRooster,
  onUnlockRooster,
  onBack,
  onStartBattle,
}: RoosterSelectScreenProps) {
  const [infoRooster, setInfoRooster] = useState<RoosterDefinition | null>(null);
  const activeId = progress.selectedRoosterId;
  const activeRooster = ROOSTERS.find((r) => r.id === activeId) || ROOSTERS[0];

  return (
    <div className="flex flex-col w-full h-full bg-[#FEF3C7] text-stone-900 overflow-hidden">
      {/* Top Bar */}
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
        <h1 className="font-display text-xl font-extrabold truncate">Chọn Chiến Kê</h1>
        <div className="px-3 py-1.5 rounded-xl bg-white border-2 border-stone-900 font-display font-extrabold text-sm tabular-nums">
          {progress.coins} xu
        </div>
      </header>

      {/* Scrollable Rooster Grid & Detail */}
      <div className="flex-1 menu-scroll p-4 space-y-4">
        {/* Selected Rooster Spotlight */}
        <section className="rounded-3xl bg-[#FFFBEB] border-2 border-stone-900 shadow-[0_4px_0_#1c1917] p-4">
          <div className="flex items-center gap-3.5 mb-3">
            <div className="w-24 h-24 rounded-2xl bg-amber-100 border-2 border-amber-300 flex items-center justify-center shrink-0">
              <RoosterPreview
                rooster={activeRooster}
                skinId={progress.equippedSkins?.[activeRooster.id]}
                size={86}
                animate={true}
              />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold text-orange-700 truncate">
                  {activeRooster.element} · {activeRooster.title}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setInfoRooster(activeRooster);
                  }}
                  className="px-2.5 py-1 rounded-xl bg-sky-100 hover:bg-sky-200 text-sky-900 border border-sky-400 text-[11px] font-extrabold flex items-center gap-1 shrink-0 whitespace-nowrap cursor-pointer"
                >
                  <Info className="w-3.5 h-3.5" />
                  <span>Chi tiết Chiến Kê</span>
                </button>
              </div>
              <h2 className="font-display text-2xl font-extrabold text-stone-900 truncate">
                {activeRooster.name}
              </h2>
              <div className="mt-1.5 flex items-start gap-1.5 text-xs text-stone-700 bg-amber-100/70 rounded-xl p-2">
                <Sparkles className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-extrabold">Bộ 6 Kỹ Năng (J K L U I O): </span>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {getRoosterSkills(activeRooster.id).map((sk) => (
                      <span
                        key={sk.id}
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-white border border-stone-300 text-[10px] font-bold text-stone-800"
                      >
                        <CharacterSkillIcon iconId={sk.iconId} className="w-3 h-3" />
                        <span>
                          {sk.key}: {sk.name}
                        </span>
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
          <StatBars
            roosterId={activeRooster.id}
            upgrades={progress.upgrades[activeRooster.id]}
            skillTree={progress.skillTrees[activeRooster.id]}
            compact={true}
          />
        </section>

        {/* All 6 Roosters Grid */}
        <section className="grid grid-cols-2 gap-3 pb-2">
          {ROOSTERS.map((rooster) => {
            const isUnlocked = progress.unlockedRoosters.includes(rooster.id);
            const isSelected = rooster.id === activeId;
            const canAfford = progress.coins >= rooster.unlockCost;

            return (
              <div
                key={rooster.id}
                className={`relative rounded-2xl border-2 p-3 flex flex-col items-center text-center transition-all ${
                  isSelected
                    ? 'bg-orange-100 border-stone-900 shadow-[0_3px_0_#1c1917]'
                    : 'bg-white border-amber-300'
                }`}
              >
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

                <div className="relative">
                  <RoosterPreview
                    rooster={rooster}
                    skinId={progress.equippedSkins?.[rooster.id]}
                    size={72}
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
                <div className="text-[11px] font-semibold text-stone-500 mb-2">
                  {rooster.roleLabel}
                </div>

                {isUnlocked ? (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onSelectRooster(rooster.id);
                    }}
                    className={`w-full py-2 px-3 rounded-xl text-xs font-extrabold border-2 flex items-center justify-center gap-1 cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-500 text-white border-stone-900'
                        : 'bg-amber-300 text-stone-900 border-stone-900 hover:bg-amber-400'
                    }`}
                  >
                    {isSelected && <Check className="w-3.5 h-3.5" />}
                    <span>{isSelected ? 'Đang chọn' : 'Chọn gà này'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => {
                      const ok = onUnlockRooster(rooster.id);
                      if (ok) {
                        soundEngine.playPurchase();
                        onSelectRooster(rooster.id);
                      }
                    }}
                    className={`w-full py-2 px-3 rounded-xl text-xs font-extrabold border-2 tabular-nums ${
                      canAfford
                        ? 'bg-amber-400 text-stone-900 border-stone-900 cursor-pointer'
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

      {/* Bottom Sticky Battle Button */}
      <footer className="px-4 pt-2 pb-safe bg-[#FFFBEB] border-t-2 border-stone-900">
        <button
          type="button"
          onClick={() => {
            soundEngine.unlock();
            soundEngine.playClick();
            onStartBattle();
          }}
          className="w-full py-3 rounded-2xl bg-emerald-500 text-white font-display text-lg font-extrabold border-2 border-stone-900 shadow-[0_3px_0_#1c1917] active:translate-y-0.5 cursor-pointer"
        >
          Vào Đấu Trường Với {activeRooster.name}
        </button>
      </footer>

      <HeroInfoModal
        open={Boolean(infoRooster)}
        rooster={infoRooster}
        skinId={infoRooster ? progress.equippedSkins?.[infoRooster.id] : 'default'}
        onClose={() => setInfoRooster(null)}
      />
    </div>
  );
}
