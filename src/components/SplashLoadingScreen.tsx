import {useCallback, useEffect, useRef, useState} from 'react';
import {AlertTriangle, Play, RotateCcw, Sparkles} from 'lucide-react';
import splashBgUrl from '../assets/images/splash_arena_bg_1796902125923.jpg';
import {soundEngine} from '../audio/soundEngine';
import {ROOSTERS} from '../data/roosters';
import {getRoosterSkills} from '../game/skills/registry';

interface SplashLoadingScreenProps {
  musicVolume: number;
  onEnterGame: () => void;
}

function preloadImage(src: string): Promise<boolean> {
  return new Promise((resolve) => {
    const img = new Image();
    const timer = window.setTimeout(() => resolve(false), 6000);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(true);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(false);
    };
    img.src = src;
  });
}

export function SplashLoadingScreen({musicVolume, onEnterGame}: SplashLoadingScreenProps) {
  const [progressPct, setProgressPct] = useState(0);
  const [statusLabel, setStatusLabel] = useState('Đang chuẩn bị đấu trường...');
  const [isReady, setIsReady] = useState(false);
  const [criticalError, setCriticalError] = useState(false);
  const enteredRef = useRef(false);

  const runPreload = useCallback(async () => {
    setCriticalError(false);
    setIsReady(false);
    setProgressPct(8);
    setStatusLabel('Đang tải hình nền đấu trường...');

    const stepsTotal = 5;
    let completed = 0;
    const advance = (label: string) => {
      completed += 1;
      setStatusLabel(label);
      setProgressPct(Math.min(100, Math.round((completed / stepsTotal) * 100)));
    };

    // 1. Critical key art asset
    const bgOk = await preloadImage(splashBgUrl);
    if (!bgOk) {
      setCriticalError(true);
      setStatusLabel('Không thể tải tài nguyên đồ họa chính. Vui lòng thử lại.');
      return;
    }
    advance('Đang nạp phông chữ & giao diện...');

    // 2. Document fonts readiness (safe bounded timeout)
    await Promise.race([
      typeof document !== 'undefined' && document.fonts ? document.fonts.ready : Promise.resolve(),
      new Promise<void>((resolve) => window.setTimeout(resolve, 1200)),
    ]);
    advance('Đang kiểm tra biểu tượng ứng dụng...');

    // 3. Non-critical PWA / app icons (graceful fallback if skipped)
    await Promise.all([preloadImage('/icon.svg'), preloadImage('/pwa-192x192.png')]);
    advance('Đang khởi tạo bộ kỹ năng 6 chiến kê...');

    // 4. Warm up skill registry for all 6 heroes
    for (const r of ROOSTERS) {
      getRoosterSkills(r.id);
    }
    advance('Đang đồng bộ âm thanh & đấu trường...');

    // 5. Final polish settle
    await new Promise<void>((resolve) => window.setTimeout(resolve, 180));
    advance('Sẵn sàng vào Đấu Trường Gà Chiến!');
    setIsReady(true);
  }, []);

  useEffect(() => {
    void runPreload();
  }, [runPreload]);

  const handleEnter = useCallback(() => {
    if (!isReady || criticalError || enteredRef.current) return;
    enteredRef.current = true;
    soundEngine.unlock();
    soundEngine.playClick();
    if (musicVolume > 0.01) {
      soundEngine.startMenuMusic();
    }
    onEnterGame();
  }, [criticalError, isReady, musicVolume, onEnterGame]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.key === 'Enter' || e.key === ' ') && isReady && !criticalError) {
        e.preventDefault();
        handleEnter();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [criticalError, handleEnter, isReady]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-stone-950 text-amber-50 flex flex-col justify-between">
      {/* Bespoke Fantasy Cartoon Colosseum Key Art */}
      <img
        src={splashBgUrl}
        alt="Đấu Trường Gà Chiến"
        className="absolute inset-0 w-full h-full object-cover object-center scale-[1.02]"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-stone-950/80 via-stone-950/35 to-stone-950/92" />

      {/* Top Brand Header */}
      <header className="relative z-10 pt-safe px-5 sm:px-10 pt-6 flex items-center justify-between">
        <div className="inline-flex items-center gap-2.5 bg-stone-950/75 border-2 border-amber-400/70 rounded-2xl px-3.5 py-2 backdrop-blur-xs">
          <svg width="28" height="28" viewBox="0 0 64 64" aria-hidden="true">
            <circle cx="32" cy="34" r="24" fill="#EA580C" stroke="#1C1917" strokeWidth="4" />
            <path
              d="M22 14 C24 6, 30 6, 32 13 C35 5, 42 7, 41 16"
              fill="#EF4444"
              stroke="#1C1917"
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
            <polygon points="48,30 60,35 48,40" fill="#FACC15" stroke="#1C1917" strokeWidth="3.5" />
            <circle cx="39" cy="28" r="5" fill="#FFFFFF" stroke="#1C1917" strokeWidth="2.5" />
            <circle cx="40.5" cy="28" r="2.2" fill="#1C1917" />
          </svg>
          <span className="font-display text-sm sm:text-base font-extrabold tracking-wide text-amber-300">
            ROOSTER ARENA
          </span>
        </div>

        <div className="text-[11px] sm:text-xs font-extrabold text-amber-200/90 bg-stone-950/70 px-3 py-1.5 rounded-xl border border-amber-500/35">
          6 Chiến Kê · MOBA Action 1v1
        </div>
      </header>

      {/* Center Hero Title */}
      <main className="relative z-10 px-6 text-center max-w-2xl mx-auto my-auto">
        <div className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-black uppercase tracking-widest text-amber-300 mb-2 drop-shadow">
          <Sparkles className="w-4 h-4 text-amber-400" />
          <span>Đấu Trường Hành Động Thời Gian Thực</span>
        </div>
        <h1 className="font-display text-4xl sm:text-6xl font-extrabold tracking-tight text-white drop-shadow-[0_5px_0_#1c1917]">
          GÀ CHIẾN HUYỀN THOẠI
        </h1>
        <p className="mt-3 text-sm sm:text-base font-semibold text-amber-100/90 max-w-xl mx-auto drop-shadow">
          Làm chủ chuỗi đánh 4 nhịp, né đòn phản công, tích 100 Nộ bùng nổ Tuyệt Kỹ và lên đồ MOBA ngay trong trận.
        </p>
      </main>

      {/* Bottom Real Preload Progress + Play CTA */}
      <footer className="relative z-10 px-5 sm:px-10 pb-safe pb-7 max-w-xl w-full mx-auto space-y-4">
        <div className="rounded-2xl bg-stone-950/85 border-2 border-stone-700/90 p-3.5 backdrop-blur-md shadow-2xl">
          <div className="flex items-center justify-between text-xs font-extrabold mb-2">
            <span className={criticalError ? 'text-rose-400' : 'text-amber-200'}>
              {statusLabel}
            </span>
            <span className="tabular-nums text-amber-300">{progressPct}%</span>
          </div>
          <div className="h-3 rounded-full bg-stone-900 border border-stone-700 overflow-hidden">
            <div
              className={`h-full transition-[width] duration-200 ${
                criticalError
                  ? 'bg-rose-500'
                  : isReady
                    ? 'bg-gradient-to-r from-emerald-400 to-lime-300'
                    : 'bg-gradient-to-r from-amber-500 to-yellow-300'
              }`}
              style={{width: `${progressPct}%`}}
            />
          </div>
        </div>

        {criticalError ? (
          <button
            type="button"
            onClick={() => void runPreload()}
            className="w-full py-3.5 px-6 rounded-2xl bg-rose-500 hover:bg-rose-400 text-white font-display text-lg font-extrabold border-3 border-stone-900 shadow-[0_5px_0_#1c1917] flex items-center justify-center gap-2 cursor-pointer"
          >
            <AlertTriangle className="w-5 h-5" />
            <RotateCcw className="w-4 h-4" />
            <span>THỬ LẠI</span>
          </button>
        ) : (
          <button
            type="button"
            disabled={!isReady}
            onClick={handleEnter}
            className={`w-full py-4 px-6 rounded-2xl font-display text-xl font-extrabold border-3 border-stone-900 flex items-center justify-center gap-2.5 transition-all ${
              isReady
                ? 'bg-gradient-to-b from-emerald-400 via-emerald-500 to-emerald-600 hover:from-emerald-300 hover:to-emerald-500 text-white shadow-[0_5px_0_#1c1917] hover:-translate-y-0.5 active:translate-y-1 cursor-pointer'
                : 'bg-stone-800 text-stone-400 cursor-not-allowed opacity-80'
            }`}
          >
            <Play className="w-5 h-5 fill-current" />
            <span>{isReady ? 'CHƠI NGAY' : `ĐANG TẢI (${progressPct}%)`}</span>
          </button>
        )}
      </footer>
    </div>
  );
}
