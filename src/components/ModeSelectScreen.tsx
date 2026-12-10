import {useRef} from 'react';
import {ArrowLeft, Bot, MapPin, Play, Shield, Swords, Target, Users} from 'lucide-react';
import {soundEngine} from '../audio/soundEngine';
import {AI_DIFFICULTIES, ARENA_MAPS, ROOSTER_MAP} from '../data/roosters';
import {ResolvedLayout} from '../hooks/useDeviceLayout';
import {useKeyboardNavigation} from '../hooks/useKeyboardNavigation';
import {AIDifficulty, ArenaMapId, PlayerProgress} from '../types/game';
import {RoosterPreview} from './RoosterPreview';

interface ModeSelectScreenProps {
  progress: PlayerProgress;
  layout: ResolvedLayout;
  selectedDifficulty: AIDifficulty;
  onSelectDifficulty: (diff: AIDifficulty) => void;
  onSelectMap: (mapId: ArenaMapId) => void;
  onStartAI: () => void;
  onStartTraining?: () => void;
  onGoToLocal2PSetup: () => void;
  onChangeRooster: () => void;
  onBack: () => void;
}

export function ModeSelectScreen({
  progress,
  layout,
  selectedDifficulty,
  onSelectDifficulty,
  onSelectMap,
  onStartAI,
  onStartTraining,
  onGoToLocal2PSetup,
  onChangeRooster,
  onBack,
}: ModeSelectScreenProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const playerRooster = ROOSTER_MAP[progress.selectedRoosterId] || ROOSTER_MAP.pyro;
  const rivalPreview =
    ROOSTER_MAP[playerRooster.id === 'volt' ? 'pyro' : 'volt'] || ROOSTER_MAP.volt;
  const selectedMap = ARENA_MAPS.find((m) => m.id === progress.selectedMapId) || ARENA_MAPS[0];
  const isDesktop = layout === 'desktop';

  useKeyboardNavigation({
    containerRef,
    active: true,
    onBack,
    initialFocusSelector: '[data-kb-primary="true"]',
  });

  return (
    <div
      ref={containerRef}
      className="flex flex-col w-full h-full bg-gradient-to-br from-[#1b140d] via-[#2c1d11] to-[#121c12] text-stone-900 overflow-hidden"
    >
      {/* Header */}
      <header className="px-4 sm:px-6 pt-safe pb-3 bg-stone-950/85 border-b-2 border-amber-500/40 flex items-center justify-between gap-3 shrink-0">
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onBack();
          }}
          className="px-3.5 h-11 rounded-xl bg-amber-100 hover:bg-white text-stone-950 border-2 border-stone-900 shadow-[0_2px_0_#000] flex items-center gap-1.5 font-display text-sm font-extrabold whitespace-nowrap shrink-0 active:translate-y-0.5"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Quay lại</span>
        </button>

        <div className="text-center min-w-0">
          <h1 className="font-display text-xl sm:text-2xl font-extrabold text-amber-200 truncate">
            Chọn Chế Độ Đấu
          </h1>
          <p className="text-[11px] font-semibold text-amber-400/90 truncate">
            Đấu 2 người cùng máy · Đấu đơn với AI 3 cấp độ
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onChangeRooster();
          }}
          className="px-3 h-11 rounded-xl bg-stone-800 hover:bg-stone-700 text-amber-200 border border-stone-600 text-xs font-extrabold whitespace-nowrap shrink-0"
        >
          {playerRooster.name}
        </button>
      </header>

      {/* Main Content */}
      <main className="flex-1 menu-scroll p-4 sm:p-6">
        <div className="max-w-5xl mx-auto space-y-4">
          {/* Map Strip */}
          <section className="rounded-2xl bg-stone-950/70 border-2 border-stone-800 p-3">
            <div className="flex items-center justify-between text-xs font-extrabold text-amber-200 mb-2">
              <span className="flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-amber-400" />
                <span>Sân Đấu: {selectedMap.name}</span>
              </span>
              <span className="text-stone-400 hidden sm:inline">{selectedMap.subtitle}</span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {ARENA_MAPS.map((m) => {
                const active = m.id === selectedMap.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onSelectMap(m.id);
                    }}
                    className={`py-2 px-1.5 rounded-xl border-2 text-center transition-all ${
                      active
                        ? 'bg-amber-400 text-stone-950 border-stone-900 shadow-[0_2px_0_#000]'
                        : 'bg-stone-900 text-stone-200 border-stone-700 hover:bg-stone-800'
                    }`}
                  >
                    <div
                      className="w-full h-1.5 rounded-full mb-1"
                      style={{backgroundColor: m.badgeColor}}
                    />
                    <div className="font-display text-[11px] font-extrabold truncate">
                      {m.englishName.replace(' ARENA', '')}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Two Core Mode Cards */}
          <div className={`grid gap-4 items-stretch ${isDesktop ? 'grid-cols-2' : 'grid-cols-1'}`}>
            {/* MODE 1: PLAYER VS AI */}
            <section className="rounded-3xl bg-gradient-to-b from-[#FFFBEB] to-[#FDE68A] border-3 border-stone-900 shadow-[0_6px_0_#000] p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-11 h-11 rounded-2xl bg-orange-500 text-white border-2 border-stone-900 shadow-[0_2px_0_#1c1917] flex items-center justify-center shrink-0">
                      <Bot className="w-6 h-6" />
                    </div>
                    <div>
                      <h2 className="font-display text-2xl font-extrabold text-stone-900 leading-none">
                        Đấu Với Máy
                      </h2>
                      <p className="text-xs font-semibold text-orange-800 mt-1">
                        Player vs AI · 3 Cấp Độ Chiến Thuật
                      </p>
                    </div>
                  </div>

                  <div className="w-16 h-16 rounded-2xl bg-white border-2 border-stone-900 flex items-center justify-center shrink-0">
                    <RoosterPreview rooster={playerRooster} size={58} animate={true} />
                  </div>
                </div>

                {/* 3 AI Difficulty Buttons */}
                <div className="space-y-2">
                  <div className="text-xs font-extrabold text-stone-700">
                    Chọn Độ Khó AI
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    {AI_DIFFICULTIES.map((diff) => {
                      const active = diff.id === selectedDifficulty;
                      return (
                        <button
                          key={diff.id}
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            onSelectDifficulty(diff.id);
                          }}
                          className={`w-full text-left rounded-2xl border-2 px-3.5 py-2.5 transition-all flex items-center justify-between gap-2 ${
                            active
                              ? 'bg-stone-900 text-amber-100 border-stone-950 shadow-[0_3px_0_#ea580c]'
                              : 'bg-white/90 text-stone-800 border-amber-300 hover:bg-white'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{backgroundColor: diff.accentColor}}
                              />
                              <span className="font-display text-base font-extrabold">
                                {diff.englishName} · {diff.name}
                              </span>
                            </div>
                            <p
                              className={`text-[11px] mt-0.5 truncate ${
                                active ? 'text-stone-300' : 'text-stone-600'
                              }`}
                            >
                              {diff.subtitle}
                            </p>
                          </div>

                          <div
                            className={`text-right text-[11px] font-extrabold tabular-nums shrink-0 ${
                              active ? 'text-amber-300' : 'text-amber-700'
                            }`}
                          >
                            +{diff.rewardCoins} xu · +{diff.rewardXp} XP
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <button
                type="button"
                data-kb-primary="true"
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playClick();
                  onStartAI();
                }}
                className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-b from-emerald-400 to-emerald-600 hover:from-emerald-300 hover:to-emerald-500 text-white font-display text-xl font-extrabold border-2 border-stone-900 shadow-[0_4px_0_#1c1917] flex items-center justify-center gap-2 whitespace-nowrap active:translate-y-0.5"
              >
                <Swords className="w-5 h-5" />
                <span>Vào Đấu Với Máy</span>
                <Play className="w-5 h-5 fill-current" />
              </button>
            </section>

            {/* MODE 2: LOCAL 2 PLAYER */}
            <section className="rounded-3xl bg-gradient-to-b from-[#EFF6FF] to-[#DBEAFE] border-3 border-stone-900 shadow-[0_6px_0_#000] p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-11 h-11 rounded-2xl bg-sky-600 text-white border-2 border-stone-900 shadow-[0_2px_0_#1c1917] flex items-center justify-center shrink-0">
                      <Users className="w-6 h-6" />
                    </div>
                    <div>
                      <h2 className="font-display text-2xl font-extrabold text-stone-900 leading-none">
                        Đấu 2 Người
                      </h2>
                      <p className="text-xs font-semibold text-sky-800 mt-1">
                        Local 2 Player · Cùng 1 Máy Tính
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <div className="w-13 h-13 rounded-xl bg-white border-2 border-emerald-600 flex items-center justify-center">
                      <RoosterPreview rooster={playerRooster} size={46} animate={true} />
                    </div>
                    <span className="font-display text-sm font-extrabold text-stone-800">VS</span>
                    <div className="w-13 h-13 rounded-xl bg-white border-2 border-rose-600 flex items-center justify-center">
                      <RoosterPreview rooster={rivalPreview} size={46} animate={true} />
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl bg-white/90 border-2 border-sky-200 p-3.5 space-y-2.5">
                  <div className="flex items-start justify-between gap-3 pb-2.5 border-b border-sky-100">
                    <div>
                      <div className="font-display text-sm font-extrabold text-emerald-700">
                        PLAYER 1 (Trái)
                      </div>
                      <div className="text-xs text-stone-600 mt-0.5">
                        Di chuyển: <strong>W A S D</strong> · Đánh thường: <strong>J</strong> · Né: <strong>Space</strong>
                      </div>
                      <div className="text-xs text-stone-600">
                        4 Kỹ năng: <strong>K · L · U · I</strong> · Tuyệt kỹ: <strong>O</strong>
                      </div>
                    </div>
                    <Shield className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  </div>

                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="font-display text-sm font-extrabold text-rose-700">
                        PLAYER 2 (Phải)
                      </div>
                      <div className="text-xs text-stone-600 mt-0.5">
                        Di chuyển: <strong>↑ ↓ ← →</strong> · Đánh: <strong>Num 1</strong> · Né: <strong>Num 0</strong>
                      </div>
                      <div className="text-xs text-stone-600">
                        5 Kỹ năng: <strong>Num 2–5 + Num 6</strong> (hỗ trợ kiểu Laptop)
                      </div>
                    </div>
                    <Swords className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                  </div>
                </div>

                <p className="text-xs text-slate-700 leading-relaxed">
                  Hai chiến kê hoạt động hoàn toàn độc lập với thanh HP, Năng Lượng, Nộ và Cooldown riêng biệt. Cả hai có thể tự do chọn bất kỳ trong 6 chiến kê trước trận.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playClick();
                  onGoToLocal2PSetup();
                }}
                className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-b from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-white font-display text-lg font-extrabold border-2 border-stone-900 shadow-[0_4px_0_#1c1917] flex items-center justify-center gap-2 whitespace-nowrap active:translate-y-0.5"
              >
                <Users className="w-5 h-5" />
                <span>Chọn Gà & Đấu 2 Người</span>
                <Play className="w-5 h-5 fill-current" />
              </button>
            </section>
          </div>

          {/* MODE 4: TRAINING DOJO */}
          {onStartTraining && (
            <section className="rounded-3xl bg-gradient-to-r from-emerald-950/95 via-teal-950/95 to-stone-900 border-3 border-emerald-400/70 shadow-[0_6px_0_#000] p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-4 text-white">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500 text-stone-950 border-2 border-stone-900 shadow-[0_2px_0_#1c1917] flex items-center justify-center shrink-0">
                  <Target className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="font-display text-xl font-extrabold text-emerald-200 leading-none">
                      Phòng Tập Luyện (Training Mode)
                    </h2>
                    <span className="text-[11px] font-extrabold text-amber-300">
                      9.999 Vàng · Đo DPS · Hitbox
                    </span>
                  </div>
                  <p className="text-xs text-stone-300 mt-1">
                    Thử combo 4 đòn, né hoàn hảo, tuyệt kỹ 100 Nộ, đổi hành vi bia tập (Đứng yên / Di chuyển / AI) và bật hitbox. Không ảnh hưởng chỉ số sự nghiệp.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEngine.unlock();
                  soundEngine.playClick();
                  onStartTraining();
                }}
                className="w-full sm:w-auto px-6 py-3 rounded-2xl bg-gradient-to-b from-emerald-400 to-teal-500 hover:from-emerald-300 hover:to-teal-400 text-stone-950 font-display text-base font-extrabold border-2 border-stone-900 shadow-[0_3px_0_#1c1917] flex items-center justify-center gap-2 whitespace-nowrap shrink-0 active:translate-y-0.5 cursor-pointer"
              >
                <Target className="w-4.5 h-4.5" />
                <span>Vào Phòng Tập</span>
                <Play className="w-4 h-4 fill-current" />
              </button>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
