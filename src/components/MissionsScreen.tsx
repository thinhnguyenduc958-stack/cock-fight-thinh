import {useRef, useState} from 'react';
import {ArrowLeft, CheckCircle2, Coins, Gift, Trophy} from 'lucide-react';
import {soundEngine} from '../audio/soundEngine';
import {ACHIEVEMENTS, DAILY_MISSIONS} from '../data/progression';
import {useKeyboardNavigation} from '../hooks/useKeyboardNavigation';
import {PlayerProgress} from '../types/game';

interface MissionsScreenProps {
  progress: PlayerProgress;
  onClaimDaily: (missionId: string) => void;
  onClaimAchievement: (achId: string) => void;
  onBack: () => void;
}

export function MissionsScreen({
  progress,
  onClaimDaily,
  onClaimAchievement,
  onBack,
}: MissionsScreenProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState<'daily' | 'achievements'>('daily');

  useKeyboardNavigation({
    containerRef,
    active: true,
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
          className="w-11 h-11 rounded-xl bg-white border-2 border-stone-900 shadow-[0_2px_0_#1c1917] flex items-center justify-center active:translate-y-0.5"
          aria-label="Quay lại"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="font-display text-xl font-extrabold">Nhiệm Vụ & Thành Tích</h1>
        <div className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white border-2 border-stone-900 font-display font-extrabold text-sm tabular-nums">
          <Coins className="w-4 h-4 text-amber-500" />
          <span>{progress.coins}</span>
        </div>
      </header>

      <div className="px-4 pt-3">
        <div className="grid grid-cols-2 gap-1.5 p-1 bg-amber-200/80 rounded-2xl border-2 border-stone-900">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setTab('daily');
            }}
            className={`py-2.5 rounded-xl text-xs font-extrabold transition-colors ${
              tab === 'daily'
                ? 'bg-orange-500 text-white shadow-sm'
                : 'text-stone-800 hover:bg-amber-100'
            }`}
          >
            Nhiệm Vụ Ngày
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setTab('achievements');
            }}
            className={`py-2.5 rounded-xl text-xs font-extrabold transition-colors ${
              tab === 'achievements'
                ? 'bg-orange-500 text-white shadow-sm'
                : 'text-stone-800 hover:bg-amber-100'
            }`}
          >
            Thành Tích
          </button>
        </div>
      </div>

      <div className="flex-1 menu-scroll p-4 space-y-2.5 pb-safe">
        {tab === 'daily'
          ? DAILY_MISSIONS.map((m) => {
              const current = Math.min(m.target, progress.daily[m.metric]);
              const claimed = progress.daily.claimedIds.includes(m.id);
              const ready = current >= m.target && !claimed;
              const pct = Math.min(100, (current / m.target) * 100);

              return (
                <div
                  key={m.id}
                  className="rounded-2xl bg-white border-2 border-stone-900 p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="flex-1 min-w-0">
                    <div className="font-display text-base font-extrabold">{m.title}</div>
                    <p className="text-xs text-stone-600">{m.description}</p>
                    <div className="flex items-center gap-2 mt-2">
                      <div className="flex-1 h-2 bg-stone-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 transition-[width] duration-200"
                          style={{width: `${pct}%`}}
                        />
                      </div>
                      <span className="text-[11px] font-extrabold tabular-nums text-stone-700">
                        {current}/{m.target}
                      </span>
                    </div>
                    <div className="text-[11px] font-bold text-amber-700 mt-1 tabular-nums">
                      Thưởng: +{m.rewardCoins} xu · +{m.rewardXp} XP
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!ready}
                    onClick={() => {
                      soundEngine.playPurchase();
                      onClaimDaily(m.id);
                    }}
                    className={`px-3.5 py-2.5 rounded-xl text-xs font-extrabold border-2 flex items-center gap-1 shrink-0 ${
                      claimed
                        ? 'bg-stone-100 text-stone-500 border-stone-300 cursor-default'
                        : ready
                          ? 'bg-emerald-500 text-white border-stone-900 shadow-[0_2px_0_#1c1917] active:translate-y-0.5'
                          : 'bg-stone-200 text-stone-400 border-stone-300 cursor-not-allowed'
                    }`}
                  >
                    {claimed ? (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Đã nhận</span>
                      </>
                    ) : (
                      <>
                        <Gift className="w-4 h-4" />
                        <span>Nhận</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })
          : ACHIEVEMENTS.map((a) => {
              const rawVal = a.checkValue(progress);
              const current = Math.min(a.target, rawVal);
              const claimed = progress.career.claimedAchievements.includes(a.id);
              const ready = current >= a.target && !claimed;
              const pct = Math.min(100, (current / a.target) * 100);

              return (
                <div
                  key={a.id}
                  className="rounded-2xl bg-white border-2 border-stone-900 p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <Trophy className="w-4 h-4 text-amber-500 shrink-0" />
                      <span className="font-display text-base font-extrabold truncate">
                        {a.title}
                      </span>
                    </div>
                    <p className="text-xs text-stone-600 mt-0.5">{a.description}</p>
                    <div className="flex items-center gap-2 mt-2">
                      <div className="flex-1 h-2 bg-stone-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-amber-500 transition-[width] duration-200"
                          style={{width: `${pct}%`}}
                        />
                      </div>
                      <span className="text-[11px] font-extrabold tabular-nums text-stone-700">
                        {current}/{a.target}
                      </span>
                    </div>
                    <div className="text-[11px] font-bold text-amber-700 mt-1 tabular-nums">
                      Thưởng: +{a.rewardCoins} xu
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={!ready}
                    onClick={() => {
                      soundEngine.playPurchase();
                      onClaimAchievement(a.id);
                    }}
                    className={`px-3.5 py-2.5 rounded-xl text-xs font-extrabold border-2 flex items-center gap-1 shrink-0 ${
                      claimed
                        ? 'bg-stone-100 text-stone-500 border-stone-300 cursor-default'
                        : ready
                          ? 'bg-amber-400 text-stone-900 border-stone-900 shadow-[0_2px_0_#1c1917] active:translate-y-0.5'
                          : 'bg-stone-200 text-stone-400 border-stone-300 cursor-not-allowed'
                    }`}
                  >
                    {claimed ? (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Đã đạt</span>
                      </>
                    ) : (
                      <>
                        <Gift className="w-4 h-4" />
                        <span>Nhận</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
      </div>
    </div>
  );
}
