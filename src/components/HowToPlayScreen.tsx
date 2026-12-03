import {useEffect, useRef, useState} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Gamepad2,
  Shield,
  Smartphone,
  Sparkles,
  Swords,
  Wind,
  Zap,
} from 'lucide-react';
import {soundEngine} from '../audio/soundEngine';
import {ALL_COMBAT_SKILL_ORDER, COMBAT_SKILLS, ROOSTER_MAP, SKILL_KEY_MAP} from '../data/roosters';
import {drawTopDownRooster} from '../game/renderer';
import {CombatSkillId, RoosterDefinition} from '../types/game';
import {CombatSkillIcon} from './SkillIcon';

interface HowToPlayScreenProps {
  rooster: RoosterDefinition;
  isFirstTime?: boolean;
  onComplete: () => void;
  onStartBattle: () => void;
}

const TOTAL_PAGES = 5;

const SKILL_DEMO_STATS: Record<CombatSkillId, {potency: string; key: string}> = {
  FIRE_DASH: {potency: '155% ST cơ bản + đẩy lùi', key: 'K'},
  THUNDER_STRIKE: {potency: '178% ST + choáng 0.75s', key: 'L'},
  IRON_SHIELD: {potency: 'Giảm 55% ST nhận trong 3.5s', key: 'U'},
  WIND_SPIN: {potency: '152% ST diện rộng + hất văng', key: 'I'},
  HEALING_AURA: {potency: 'Hồi ngay 22% máu tối đa (2 lần/trận)', key: 'O'},
};

function TutorialDemoCanvas({
  mode,
  rooster,
  activeSkill,
}: {
  mode: 'movement' | 'combat' | 'skill';
  rooster: RoosterDefinition;
  activeSkill: CombatSkillId;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dummy = ROOSTER_MAP.iron;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const start = performance.now();

    const draw = (now: number) => {
      const t = (now - start) / 1000;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Clean mini-arena floor
      const grad = ctx.createRadialGradient(w / 2, h / 2, 12, w / 2, h / 2, w * 0.55);
      grad.addColorStop(0, '#FEF3C7');
      grad.addColorStop(0.75, '#FCD34D');
      grad.addColorStop(1, '#D97706');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(146, 64, 14, 0.3)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, Math.min(w, h) * 0.42, 0, Math.PI * 2);
      ctx.stroke();

      if (mode === 'movement') {
        const phase = t % 4;
        let dx = 0;
        let dy = 0;
        if (phase < 1) dy = -1; // W
        else if (phase < 2) dx = 1; // D
        else if (phase < 3) dy = 1; // S
        else dx = -1; // A

        const rx = w / 2 + Math.sin((t * Math.PI) / 2) * 58;
        const ry = h / 2 + Math.cos((t * Math.PI) / 2) * 34;
        const angle = Math.atan2(dy, dx);

        // Dust puff behind moving rooster
        ctx.fillStyle = 'rgba(255, 251, 235, 0.75)';
        ctx.beginPath();
        ctx.arc(rx - Math.cos(angle) * 24, ry - Math.sin(angle) * 24, 6, 0, Math.PI * 2);
        ctx.fill();

        drawTopDownRooster(ctx, rooster, {
          x: rx,
          y: ry,
          angle,
          radius: 22,
          walkCycle: t * 14,
          isAttacking: false,
          isHitFlash: false,
          isShielded: false,
          isStealth: false,
          isPlayer: true,
          squashFactor: 0,
        });
      } else if (mode === 'combat') {
        const cycle = t % 1.4;
        const attacking = cycle > 0.45 && cycle < 0.72;
        const lunge = attacking ? Math.sin(((cycle - 0.45) / 0.27) * Math.PI) * 22 : 0;
        const px = w * 0.34 + lunge;
        const py = h * 0.52;
        const ex = w * 0.68;
        const ey = h * 0.52;

        drawTopDownRooster(ctx, dummy, {
          x: ex,
          y: ey,
          angle: Math.PI,
          radius: 22,
          walkCycle: 0,
          isAttacking: false,
          isHitFlash: cycle > 0.54 && cycle < 0.72,
          isShielded: false,
          isStealth: false,
          isPlayer: false,
          squashFactor: cycle > 0.54 && cycle < 0.72 ? 0.6 : 0,
        });

        drawTopDownRooster(ctx, rooster, {
          x: px,
          y: py,
          angle: 0,
          radius: 22,
          walkCycle: t * 6,
          isAttacking: attacking,
          isHitFlash: false,
          isShielded: false,
          isStealth: false,
          isPlayer: true,
          squashFactor: attacking ? 0.5 : 0,
        });

        if (cycle > 0.5 && cycle < 0.85) {
          const alpha = 1 - (cycle - 0.5) / 0.35;
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.strokeStyle = rooster.palette.accent;
          ctx.lineWidth = 6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(px + 20, py, 38, -0.9, 0.9);
          ctx.stroke();

          ctx.font = '800 16px "Baloo 2", sans-serif';
          ctx.fillStyle = '#FACC15';
          ctx.strokeStyle = '#1E293B';
          ctx.lineWidth = 3;
          ctx.strokeText('-28!', ex - 10, ey - 30);
          ctx.fillText('-28!', ex - 10, ey - 30);
          ctx.restore();
        }
      } else {
        const cycle = t % 2.0;
        const px =
          activeSkill === 'FIRE_DASH'
            ? w * 0.25 + Math.min(1, cycle / 0.6) * (w * 0.42)
            : w * 0.36;
        const py = h * 0.54;
        const ex = w * 0.72;
        const ey = h * 0.54;

        if (activeSkill !== 'IRON_SHIELD' && activeSkill !== 'HEALING_AURA') {
          drawTopDownRooster(ctx, dummy, {
            x: ex,
            y: ey,
            angle: Math.PI,
            radius: 20,
            walkCycle: 0,
            isAttacking: false,
            isHitFlash: cycle > 0.45 && cycle < 0.75,
            isShielded: false,
            isStealth: false,
            isPlayer: false,
            squashFactor: 0,
          });
        }

        drawTopDownRooster(ctx, rooster, {
          x: px,
          y: py,
          angle: 0,
          radius: 22,
          walkCycle: t * 8,
          isAttacking: cycle < 0.7,
          isHitFlash: false,
          isShielded: activeSkill === 'IRON_SHIELD',
          isStealth: false,
          isPlayer: true,
          squashFactor: 0,
        });

        // Skill VFX preview
        const fxAlpha = Math.max(0, 1 - cycle / 1.2);
        if (activeSkill === 'FIRE_DASH') {
          ctx.fillStyle = `rgba(249, 115, 22, ${fxAlpha * 0.75})`;
          ctx.beginPath();
          ctx.arc(px - 26, py, 16, 0, Math.PI * 2);
          ctx.fill();
        } else if (activeSkill === 'THUNDER_STRIKE' && cycle < 0.85) {
          ctx.strokeStyle = '#38BDF8';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(ex - 10, 12);
          ctx.lineTo(ex + 8, ey - 35);
          ctx.lineTo(ex - 6, ey - 16);
          ctx.lineTo(ex, ey);
          ctx.stroke();
        } else if (activeSkill === 'WIND_SPIN') {
          ctx.strokeStyle = `rgba(16, 185, 129, ${Math.max(0.2, fxAlpha)})`;
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.arc(px, py, 32 + (cycle % 0.9) * 48, 0, Math.PI * 1.75);
          ctx.stroke();
        } else if (activeSkill === 'HEALING_AURA') {
          ctx.strokeStyle = '#4ADE80';
          ctx.fillStyle = 'rgba(74, 222, 128, 0.22)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(px, py, 32 + Math.sin(t * 7) * 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [mode, rooster, activeSkill, dummy]);

  return (
    <canvas
      ref={canvasRef}
      width={340}
      height={165}
      className="w-full h-[155px] sm:h-[175px] rounded-2xl border-2 border-stone-900 shadow-inner object-cover"
    />
  );
}

export function HowToPlayScreen({
  rooster,
  isFirstTime = false,
  onComplete,
  onStartBattle,
}: HowToPlayScreenProps) {
  const [page, setPage] = useState(0);
  const [selectedDemoSkill, setSelectedDemoSkill] = useState<CombatSkillId>('FIRE_DASH');
  const [activeKeyPulse, setActiveKeyPulse] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setActiveKeyPulse((v) => (v + 1) % 4);
    }, 900);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      const k = e.key.toLowerCase();
      if (k === 'escape') {
        e.preventDefault();
        onComplete();
      } else if (k === 'arrowright') {
        e.preventDefault();
        setPage((p) => Math.min(TOTAL_PAGES - 1, p + 1));
      } else if (k === 'arrowleft') {
        e.preventDefault();
        setPage((p) => Math.max(0, p - 1));
      } else if (k === 'enter') {
        e.preventDefault();
        soundEngine.playClick();
        setPage((p) => {
          if (p < TOTAL_PAGES - 1) return p + 1;
          onComplete();
          return p;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onComplete]);

  const pageTitles = [
    'Trang 1: Movement · Di Chuyển',
    'Trang 2: Combat · Đánh Thường',
    'Trang 3: Special Skills · Tuyệt Kỹ',
    'Trang 4: Mobile Controls · Cảm Ứng',
    'Trang 5: Battle Tips · Mẹo Chiến Đấu',
  ];

  const wasdOrder = ['W', 'D', 'S', 'A'];
  const highlightedWasd = wasdOrder[activeKeyPulse];

  return (
    <div className="flex flex-col w-full h-full bg-[#FEF3C7] text-stone-900 overflow-hidden">
      {/* Header */}
      <header className="px-4 pt-safe pb-3 bg-[#FDE68A] border-b-2 border-stone-900 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-orange-500 text-white border-2 border-stone-900 flex items-center justify-center shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-lg sm:text-xl font-extrabold leading-tight truncate">
              HOW TO PLAY · HƯỚNG DẪN CHƠI
            </h1>
            <p className="text-[11px] font-bold text-orange-800 truncate">
              {isFirstTime ? 'Chào mừng chiến kê mới! Làm quen điều khiển trước khi ra sân' : pageTitles[page]}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onComplete();
          }}
          className="px-3.5 py-2 rounded-xl bg-white border-2 border-stone-900 shadow-[0_2px_0_#1c1917] text-xs font-extrabold whitespace-nowrap shrink-0 hover:bg-stone-100 active:translate-y-0.5"
        >
          SKIP
        </button>
      </header>

      {/* Stepper Tabs */}
      <div className="px-4 pt-3 pb-1 flex items-center gap-1.5 max-w-3xl w-full mx-auto shrink-0">
        {Array.from({length: TOTAL_PAGES}).map((_, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setPage(idx);
            }}
            className={`flex-1 h-2.5 rounded-full border border-stone-900 transition-all ${
              idx === page
                ? 'bg-orange-500 scale-y-110'
                : idx < page
                  ? 'bg-emerald-500'
                  : 'bg-white'
            }`}
            aria-label={`Trang ${idx + 1}`}
          />
        ))}
      </div>

      {/* Main Content */}
      <div className="flex-1 menu-scroll p-4 max-w-3xl w-full mx-auto space-y-4">
        <div className="flex items-center justify-between">
          <span className="font-display text-base sm:text-lg font-extrabold text-stone-900">
            {pageTitles[page]}
          </span>
          <span className="text-xs font-extrabold text-stone-600 tabular-nums">
            {page + 1} / {TOTAL_PAGES}
          </span>
        </div>

        {/* Page 1: Movement */}
        {page === 0 && (
          <div className="rounded-3xl bg-[#FFFBEB] border-2 border-stone-900 shadow-[0_4px_0_#1c1917] p-4 space-y-4">
            <TutorialDemoCanvas mode="movement" rooster={rooster} activeSkill="FIRE_DASH" />

            <div className="flex flex-col sm:flex-row items-center gap-4">
              {/* WASD Cluster */}
              <div className="flex flex-col items-center gap-1.5 shrink-0">
                <div
                  className={`w-12 h-12 rounded-xl border-2 border-stone-900 shadow-[0_3px_0_#1c1917] flex items-center justify-center font-display text-lg font-extrabold transition-colors ${
                    highlightedWasd === 'W' ? 'bg-orange-500 text-white' : 'bg-white text-stone-900'
                  }`}
                >
                  W
                </div>
                <div className="flex items-center gap-1.5">
                  {['A', 'S', 'D'].map((k) => (
                    <div
                      key={k}
                      className={`w-12 h-12 rounded-xl border-2 border-stone-900 shadow-[0_3px_0_#1c1917] flex items-center justify-center font-display text-lg font-extrabold transition-colors ${
                        highlightedWasd === k ? 'bg-orange-500 text-white' : 'bg-white text-stone-900'
                      }`}
                    >
                      {k}
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5 text-center sm:text-left">
                <div className="font-display text-base font-extrabold text-stone-900">
                  Use WASD to move your rooster around the arena.
                </div>
                <p className="text-xs text-stone-700 leading-relaxed">
                  Nhấn giữ <strong>W / A / S / D</strong> để di chuyển 4 hướng, hoặc nhấn kết hợp 2 phím (ví dụ <strong>W+D</strong>) để chạy chéo với tốc độ chuẩn hóa.
                </p>
                <p className="text-xs font-bold text-sky-800">
                  Mẹo: Nhấn thêm <strong>Space</strong> hoặc <strong>Shift</strong> để lướt né đòn (có miễn nhiễm sát thương chớp nhoáng).
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Page 2: Combat */}
        {page === 1 && (
          <div className="rounded-3xl bg-[#FFFBEB] border-2 border-stone-900 shadow-[0_4px_0_#1c1917] p-4 space-y-4">
            <TutorialDemoCanvas mode="combat" rooster={rooster} activeSkill="FIRE_DASH" />

            <div className="flex flex-col sm:flex-row items-center gap-4">
              <div className="px-5 py-3 rounded-2xl bg-rose-500 text-white border-2 border-stone-900 shadow-[0_4px_0_#1c1917] font-display text-lg font-extrabold shrink-0 flex items-center gap-2">
                <Swords className="w-5 h-5" />
                <span>J – BASIC ATTACK</span>
              </div>
              <div className="space-y-1.5 text-center sm:text-left">
                <div className="font-display text-base font-extrabold text-stone-900">
                  Đánh thường cận chiến & tích Năng Lượng
                </div>
                <p className="text-xs text-stone-700 leading-relaxed">
                  Nhấn phím <strong>J</strong> để lao nhẹ về hướng đối thủ và tung cú mổ cự ly gần. Mỗi đòn trúng đích sẽ hồi <strong>+11 Năng Lượng</strong> giúp bạn tung kỹ năng đặc biệt liên tiếp.
                </p>
                <p className="text-xs font-bold text-amber-800">
                  Kết hợp: <strong>J (Đánh thường) → K (Hỏa Tốc)</strong> để kích hoạt chuỗi Combo sát thương cao!
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Page 3: Special Skills */}
        {page === 2 && (
          <div className="rounded-3xl bg-[#FFFBEB] border-2 border-stone-900 shadow-[0_4px_0_#1c1917] p-4 space-y-3">
            <TutorialDemoCanvas
              mode="skill"
              rooster={rooster}
              activeSkill={selectedDemoSkill}
            />
            <div className="text-[11px] font-bold text-stone-600 text-center">
              Chọn từng kỹ năng bên dưới để xem mô phỏng trực tiếp:
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {ALL_COMBAT_SKILL_ORDER.map((sid) => {
                const def = COMBAT_SKILLS[sid];
                const info = SKILL_DEMO_STATS[sid];
                const active = selectedDemoSkill === sid;
                return (
                  <button
                    key={sid}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setSelectedDemoSkill(sid);
                    }}
                    className={`text-left rounded-2xl border-2 p-2.5 flex items-start gap-2.5 transition-all ${
                      active
                        ? 'bg-amber-100 border-stone-900 shadow-[0_3px_0_#1c1917]'
                        : 'bg-white border-stone-300 hover:border-stone-500'
                    }`}
                  >
                    <div
                      className="w-10 h-10 rounded-xl border-2 border-stone-900 flex items-center justify-center shrink-0 text-stone-950 font-display font-extrabold"
                      style={{backgroundColor: def.accentColor}}
                    >
                      <CombatSkillIcon skillId={sid} className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-display text-xs font-extrabold text-stone-900 truncate">
                        {SKILL_KEY_MAP[sid]} – {def.codeName} ({def.name})
                      </div>
                      <p className="text-[11px] text-stone-600 leading-snug mt-0.5">
                        {def.description}
                      </p>
                      <div className="text-[10px] font-extrabold text-orange-800 mt-1 tabular-nums">
                        {info.potency} · Hồi {def.cooldown}s
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Page 4: Mobile Controls */}
        {page === 3 && (
          <div className="rounded-3xl bg-[#FFFBEB] border-2 border-stone-900 shadow-[0_4px_0_#1c1917] p-4 space-y-4">
            <div className="rounded-2xl bg-stone-900 text-amber-100 p-4 border-2 border-stone-800 flex items-center justify-between gap-4">
              {/* Left Virtual Joystick Diagram */}
              <div className="flex flex-col items-center">
                <div className="w-24 h-24 rounded-full bg-stone-800 border-2 border-amber-300/50 flex items-center justify-center relative">
                  <div className="w-10 h-10 rounded-full bg-amber-400 border-2 border-stone-900 animate-pulse" />
                </div>
                <span className="mt-1.5 text-[11px] font-extrabold text-amber-200">
                  Joystick Trái (Di chuyển)
                </span>
              </div>

              <div className="text-center hidden sm:block">
                <Smartphone className="w-8 h-8 text-sky-400 mx-auto mb-1" />
                <div className="text-xs font-extrabold text-white">Cảm ứng đa điểm</div>
                <div className="text-[11px] text-stone-400">Vừa di chuyển vừa đánh</div>
              </div>

              {/* Right Combat Pad Diagram */}
              <div className="flex flex-col items-end gap-2">
                <div className="flex gap-1.5">
                  <div className="w-9 h-9 rounded-full bg-orange-400 border-2 border-stone-950 flex items-center justify-center text-stone-950">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div className="w-9 h-9 rounded-full bg-sky-400 border-2 border-stone-950 flex items-center justify-center text-stone-950">
                    <Zap className="w-4 h-4" />
                  </div>
                  <div className="w-9 h-9 rounded-full bg-emerald-400 border-2 border-stone-950 flex items-center justify-center text-stone-950">
                    <Shield className="w-4 h-4" />
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-10 h-10 rounded-full bg-sky-400 border-2 border-stone-950 flex items-center justify-center text-stone-950">
                    <Wind className="w-5 h-5" />
                  </div>
                  <div className="w-14 h-14 rounded-full bg-rose-500 border-2 border-stone-950 flex items-center justify-center text-white">
                    <Swords className="w-6 h-6" />
                  </div>
                </div>
                <span className="text-[11px] font-extrabold text-rose-200">
                  Nút Đánh, Né & Tuyệt Kỹ (Phải)
                </span>
              </div>
            </div>

            <div className="space-y-1.5 text-xs text-stone-700 leading-relaxed">
              <p>
                <strong>Trên điện thoại & máy tính bảng:</strong> Giao diện tự động chuyển sang bố cục dọc tối ưu một tay. Ngón cái trái giữ Joystick để di chuyển mượt mà mọi góc 360°, ngón cái phải chạm nút Đánh, Né hoặc Kỹ Năng Đặc Biệt.
              </p>
              <p className="font-bold text-stone-800">
                Bạn có thể đổi thủ công giữa chế độ Desktop và Mobile trong phần Cài Đặt bất kỳ lúc nào.
              </p>
            </div>
          </div>
        )}

        {/* Page 5: Battle Tips */}
        {page === 4 && (
          <div className="rounded-3xl bg-[#FFFBEB] border-2 border-stone-900 shadow-[0_4px_0_#1c1917] p-4 space-y-2.5">
            <div className="flex items-center gap-2 font-display text-base font-extrabold text-orange-800 mb-1">
              <Gamepad2 className="w-5 h-5" />
              <span>Bí Quyết Thắng Mọi Đối Thủ AI</span>
            </div>
            {[
              {
                title: '1. Giữ khoảng cách với đối thủ',
                desc: 'Không đứng yên trao đổi chiêu thức; di chuyển vòng quanh để chờ đối thủ tung hụt đòn rồi áp sát phản công.',
              },
              {
                title: '2. Không sử dụng kỹ năng liên tục',
                desc: 'Canh lượng Năng Lượng hợp lý. Xả hết chiêu cùng lúc sẽ khiến bạn cạn năng lượng khi cần phòng thủ hoặc dứt điểm.',
              },
              {
                title: '3. Tận dụng né tránh',
                desc: 'Né tránh (Space/Shift hoặc nút Né) giúp miễn nhiễm sát thương chớp nhoáng và mở cửa sổ phản công Combo.',
              },
              {
                title: '4. Sử dụng phòng thủ đúng thời điểm',
                desc: 'Bật U – Iron Shield ngay khi AI áp sát để giảm 55% sát thương nhận vào.',
              },
              {
                title: '5. Kết hợp di chuyển và kỹ năng',
                desc: 'Tạo chuỗi liên hoàn như Đánh thường (J) → Hỏa tốc (K) hoặc Né → Sấm sét (L) để nhận thưởng sát thương Combo x2, x3, x4!',
              },
            ].map((tip) => (
              <div
                key={tip.title}
                className="rounded-2xl bg-white border-2 border-amber-200 px-3.5 py-2.5"
              >
                <div className="font-display text-sm font-extrabold text-stone-900">
                  {tip.title}
                </div>
                <p className="text-xs text-stone-600 mt-0.5 leading-snug">{tip.desc}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Bottom Action Footer */}
      <footer className="px-4 py-3 pb-safe bg-[#FFFBEB] border-t-2 border-stone-900 shrink-0">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={page === 0}
            onClick={() => {
              soundEngine.playClick();
              setPage((p) => Math.max(0, p - 1));
            }}
            className={`px-4 py-2.5 rounded-xl border-2 font-display text-xs font-extrabold flex items-center gap-1.5 transition-all ${
              page === 0
                ? 'bg-stone-200 text-stone-400 border-stone-300 cursor-not-allowed'
                : 'bg-white text-stone-900 border-stone-900 shadow-[0_2px_0_#1c1917] active:translate-y-0.5'
            }`}
          >
            <ArrowLeft className="w-4 h-4" />
            <span>PREVIOUS</span>
          </button>

          <div className="flex items-center gap-2">
            {page < TOTAL_PAGES - 1 ? (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setPage((p) => Math.min(TOTAL_PAGES - 1, p + 1));
                }}
                className="px-5 py-2.5 rounded-xl bg-amber-400 text-stone-950 border-2 border-stone-900 shadow-[0_3px_0_#1c1917] font-display text-xs font-extrabold flex items-center gap-1.5 hover:bg-amber-300 active:translate-y-0.5"
              >
                <span>NEXT</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onComplete();
                }}
                className="px-4 py-2.5 rounded-xl bg-sky-500 text-white border-2 border-stone-900 shadow-[0_3px_0_#1c1917] font-display text-xs font-extrabold hover:bg-sky-400 active:translate-y-0.5"
              >
                HOÀN TẤT
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                soundEngine.unlock();
                soundEngine.playClick();
                onStartBattle();
              }}
              className="px-5 py-2.5 rounded-xl bg-emerald-500 text-white border-2 border-stone-900 shadow-[0_3px_0_#1c1917] font-display text-xs font-extrabold flex items-center gap-1.5 hover:bg-emerald-400 active:translate-y-0.5"
            >
              <Swords className="w-4 h-4" />
              <span>START BATTLE</span>
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
