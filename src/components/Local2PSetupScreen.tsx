import {useRef} from 'react';
import {ArrowLeft, Check, Keyboard, MapPin, Play, Swords} from 'lucide-react';
import {soundEngine} from '../audio/soundEngine';
import {ARENA_MAPS, ROOSTER_MAP, ROOSTERS} from '../data/roosters';
import {getRoosterSkills} from '../game/skills/registry';
import {ResolvedLayout} from '../hooks/useDeviceLayout';
import {useKeyboardNavigation} from '../hooks/useKeyboardNavigation';
import {ArenaMapId, RoosterId} from '../types/game';
import {RoosterPreview} from './RoosterPreview';
import {CharacterSkillIcon} from './SkillIcon';
import {StatBars} from './StatBars';

interface Local2PSetupScreenProps {
  layout: ResolvedLayout;
  p1RoosterId: RoosterId;
  p2RoosterId: RoosterId;
  selectedMapId: ArenaMapId;
  p2KeyScheme: 'numpad' | 'compact';
  onChangeP2KeyScheme: (scheme: 'numpad' | 'compact') => void;
  onSelectP1Rooster: (id: RoosterId) => void;
  onSelectP2Rooster: (id: RoosterId) => void;
  onSelectMap: (mapId: ArenaMapId) => void;
  onStartMatch: () => void;
  onBack: () => void;
}

const P2_SKILL_KEYS_BY_SCHEME: Record<'numpad' | 'compact', string[]> = {
  numpad: ['Num2', 'Num3', 'Num4', 'Num5', 'Num6'],
  compact: [',', '.', '/', ';', "'"],
};

export function Local2PSetupScreen({
  layout,
  p1RoosterId,
  p2RoosterId,
  selectedMapId,
  p2KeyScheme,
  onChangeP2KeyScheme,
  onSelectP1Rooster,
  onSelectP2Rooster,
  onSelectMap,
  onStartMatch,
  onBack,
}: Local2PSetupScreenProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const p1Rooster = ROOSTER_MAP[p1RoosterId] || ROOSTERS[0];
  const p2Rooster = ROOSTER_MAP[p2RoosterId] || ROOSTERS[1];
  const selectedMap = ARENA_MAPS.find((m) => m.id === selectedMapId) || ARENA_MAPS[0];
  const isDesktop = layout === 'desktop';
  const p2SkillKeys = P2_SKILL_KEYS_BY_SCHEME[p2KeyScheme];

  useKeyboardNavigation({
    containerRef,
    active: true,
    onBack,
    initialFocusSelector: '[data-kb-primary="true"]',
  });

  const renderPlayerColumn = (
    playerIndex: 1 | 2,
    activeRoosterId: RoosterId,
    onSelect: (id: RoosterId) => void
  ) => {
    const isP1 = playerIndex === 1;
    const rooster = isP1 ? p1Rooster : p2Rooster;
    const skills = getRoosterSkills(rooster.id);

    return (
      <section
        className={`rounded-3xl border-3 border-stone-900 shadow-[0_5px_0_#000] p-4 flex flex-col gap-3 ${
          isP1
            ? 'bg-gradient-to-b from-[#ECFDF5] to-[#FEF3C7]'
            : 'bg-gradient-to-b from-[#EFF6FF] to-[#FFE4E6]'
        }`}
      >
        {/* Player Banner */}
        <div className="flex items-center justify-between gap-2 pb-2 border-b-2 border-stone-900/10">
          <div>
            <div
              className={`font-display text-lg font-extrabold leading-none ${
                isP1 ? 'text-emerald-800' : 'text-rose-700'
              }`}
            >
              {isP1 ? 'PLAYER 1' : 'PLAYER 2'}
            </div>
            <div className="text-[11px] font-bold text-stone-600 mt-0.5">
              {isP1
                ? 'WASD di chuyển · J đánh thường · K L U I kỹ năng · O tuyệt kỹ · Space né'
                : p2KeyScheme === 'compact'
                  ? "↑↓←→ di chuyển · M đánh · , . / ; ' kỹ năng · RShift né"
                  : '↑↓←→ di chuyển · Num1 đánh · Num2–6 kỹ năng · Num0 né'}
            </div>
          </div>
          <span
            className={`px-2.5 py-1 rounded-lg text-xs font-extrabold text-white border border-stone-900 shrink-0 ${
              isP1 ? 'bg-emerald-600' : 'bg-rose-600'
            }`}
          >
            {isP1 ? 'P1' : 'P2'}
          </span>
        </div>

        {/* Selected Rooster Spotlight */}
        <div className="rounded-2xl bg-white/90 border-2 border-stone-900 p-3 flex items-center gap-3">
          <div
            className={`w-20 h-20 rounded-2xl border-2 flex items-center justify-center shrink-0 ${
              isP1 ? 'bg-emerald-50 border-emerald-500' : 'bg-rose-50 border-rose-500'
            }`}
          >
            <RoosterPreview rooster={rooster} size={72} animate={true} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-[11px] font-extrabold text-orange-700 truncate">
              {rooster.element} · {rooster.title}
            </div>
            <h2 className="font-display text-xl font-extrabold text-stone-900 truncate">
              {rooster.name}
            </h2>
            <div className="mt-1.5">
              <StatBars
                roosterId={rooster.id}
                upgrades={{power: 0, speed: 0, defense: 0, energy: 0}}
                compact={true}
              />
            </div>
          </div>
        </div>

        {/* 5 Signature Skills */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-extrabold text-stone-700">
            Đánh ({isP1 ? 'J' : p2KeyScheme === 'compact' ? 'M' : 'Num1'}) + 5 Kỹ Năng ({isP1 ? 'K L U I O' : p2KeyScheme === 'compact' ? ", . / ; '" : 'Num 2–6'})
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {skills.map((sk, idx) => (
              <div
                key={sk.id}
                className="rounded-xl bg-white/90 border border-stone-300 px-2 py-1.5 flex items-center gap-2 min-w-0"
              >
                <div
                  className="w-7 h-7 rounded-lg border border-stone-900 flex items-center justify-center shrink-0 text-stone-950"
                  style={{backgroundColor: sk.accentColor}}
                >
                  <CharacterSkillIcon iconId={sk.iconId} className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-extrabold text-stone-900 truncate">
                    {isP1 ? sk.key : p2SkillKeys[idx]} · {sk.name}
                  </div>
                  <div className="text-[10px] text-stone-600 truncate tabular-nums">
                    {sk.energyCost === 0 ? '+NL' : `${sk.energyCost} NL`} · {sk.cooldown}s
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* All 6 Roosters Selection Grid */}
        <div>
          <div className="text-[11px] font-extrabold text-stone-700 mb-1.5">
            Chọn Chiến Kê Cho {isP1 ? 'Player 1' : 'Player 2'}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {ROOSTERS.map((r) => {
              const selected = r.id === activeRoosterId;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onSelect(r.id);
                  }}
                  className={`relative rounded-xl border-2 p-2 flex flex-col items-center text-center transition-all ${
                    selected
                      ? isP1
                        ? 'bg-emerald-100 border-stone-900 shadow-[0_2px_0_#1c1917]'
                        : 'bg-rose-100 border-stone-900 shadow-[0_2px_0_#1c1917]'
                      : 'bg-white/85 border-stone-300 hover:bg-white'
                  }`}
                >
                  <RoosterPreview rooster={r} size={46} animate={selected} />
                  <div className="font-display text-xs font-extrabold text-stone-900 truncate w-full mt-1">
                    {r.name}
                  </div>
                  {selected && (
                    <span
                      className={`absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full text-white border border-stone-900 flex items-center justify-center ${
                        isP1 ? 'bg-emerald-600' : 'bg-rose-600'
                      }`}
                    >
                      <Check className="w-3 h-3" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </section>
    );
  };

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
            Đấu 2 Người · Chọn Chiến Kê
          </h1>
          <p className="text-[11px] font-semibold text-sky-300 truncate">
            {p1Rooster.name} (P1) vs {p2Rooster.name} (P2) · Cân bằng chỉ số
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            soundEngine.unlock();
            soundEngine.playClick();
            onStartMatch();
          }}
          className="px-4 h-11 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white border-2 border-stone-900 shadow-[0_2px_0_#000] flex items-center gap-1.5 font-display text-sm font-extrabold whitespace-nowrap shrink-0 active:translate-y-0.5"
        >
          <Swords className="w-4 h-4" />
          <span className="hidden sm:inline">Bắt Đầu</span>
        </button>
      </header>

      {/* Main Scroll Area */}
      <main className="flex-1 menu-scroll p-4 sm:p-5">
        <div className="max-w-6xl mx-auto space-y-4">
          {/* P2 Key Scheme + Map Selector */}
          <section className="rounded-2xl bg-stone-950/70 border-2 border-stone-800 p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-stone-800">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-sky-300">
                <Keyboard className="w-4 h-4" />
                <span>Kiểu Phím Player 2:</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onChangeP2KeyScheme('numpad');
                  }}
                  className={`px-3 py-1 rounded-lg text-[11px] font-extrabold border transition cursor-pointer ${
                    p2KeyScheme === 'numpad'
                      ? 'bg-sky-500 text-slate-950 border-sky-300'
                      : 'bg-stone-900 text-stone-300 border-stone-700 hover:bg-stone-800'
                  }`}
                >
                  Numpad (Num1–6 · Num0)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onChangeP2KeyScheme('compact');
                  }}
                  className={`px-3 py-1 rounded-lg text-[11px] font-extrabold border transition cursor-pointer ${
                    p2KeyScheme === 'compact'
                      ? 'bg-sky-500 text-slate-950 border-sky-300'
                      : 'bg-stone-900 text-stone-300 border-stone-700 hover:bg-stone-800'
                  }`}
                >
                  Laptop Gọn (M · , . / ; &apos; · RShift)
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs font-extrabold text-amber-200">
              <span className="flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-amber-400" />
                <span>Đấu Trường: {selectedMap.name}</span>
              </span>
              <span className="text-stone-400 text-[11px]">{selectedMap.englishName}</span>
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
                    className={`py-1.5 px-1.5 rounded-xl border-2 text-center transition-all ${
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

          {/* P1 & P2 Rooster Selectors */}
          <div className={`grid gap-4 items-stretch ${isDesktop ? 'grid-cols-2' : 'grid-cols-1'}`}>
            {renderPlayerColumn(1, p1RoosterId, onSelectP1Rooster)}
            {renderPlayerColumn(2, p2RoosterId, onSelectP2Rooster)}
          </div>
        </div>
      </main>

      {/* Bottom Launch Bar */}
      <footer className="px-4 sm:px-6 py-3 pb-safe bg-stone-950/90 border-t-2 border-amber-500/40 shrink-0">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
          <div className="hidden sm:block text-xs text-amber-100 font-semibold">
            <strong>{p1Rooster.name}</strong> vs <strong>{p2Rooster.name}</strong> · Sân{' '}
            {selectedMap.name}
          </div>
          <button
            type="button"
            data-kb-primary="true"
            onClick={() => {
              soundEngine.unlock();
              soundEngine.playClick();
              onStartMatch();
            }}
            className="w-full sm:w-auto sm:min-w-[280px] py-3.5 px-6 rounded-2xl bg-gradient-to-b from-emerald-400 to-emerald-600 hover:from-emerald-300 hover:to-emerald-500 text-white font-display text-xl font-extrabold border-2 border-stone-900 shadow-[0_4px_0_#1c1917] flex items-center justify-center gap-2 whitespace-nowrap active:translate-y-0.5 ml-auto"
          >
            <Swords className="w-5 h-5" />
            <span>Bắt Đầu Trận Đấu</span>
            <Play className="w-5 h-5 fill-current" />
          </button>
        </div>
      </footer>
    </div>
  );
}
