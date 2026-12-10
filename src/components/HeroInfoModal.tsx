import {useRef} from 'react';
import {CheckCircle2, Flame, ShieldAlert, Sparkles, Swords, X} from 'lucide-react';
import {getRoosterSkills} from '../game/skills/registry';
import {useKeyboardNavigation} from '../hooks/useKeyboardNavigation';
import {RoosterDefinition} from '../types/game';
import {RoosterPreview} from './RoosterPreview';
import {CharacterSkillIcon} from './SkillIcon';

interface HeroInfoModalProps {
  open: boolean;
  rooster: RoosterDefinition | null;
  skinId?: string;
  onClose: () => void;
}

export function HeroInfoModal({open, rooster, skinId = 'default', onClose}: HeroInfoModalProps) {
  const modalRef = useRef<HTMLDivElement>(null);

  useKeyboardNavigation({
    containerRef: modalRef,
    active: open && Boolean(rooster),
    onBack: onClose,
  });

  if (!open || !rooster) return null;

  const skills = getRoosterSkills(rooster.id);

  return (
    <div
      ref={modalRef}
      className="fixed inset-0 z-50 bg-stone-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[92dvh] flex flex-col rounded-3xl bg-[#FEF3C7] border-3 border-stone-900 shadow-[0_10px_0_#1c1917] text-stone-900 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <header className="px-4 sm:px-5 py-3.5 bg-[#FDE68A] border-b-2 border-stone-900 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-14 h-14 rounded-2xl bg-white border-2 border-stone-900 flex items-center justify-center shrink-0">
              <RoosterPreview rooster={rooster} skinId={skinId} size={50} animate={true} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="px-2 py-0.5 rounded-lg bg-stone-900 text-amber-300 text-[10px] font-black uppercase tracking-wider">
                  {rooster.roleLabel}
                </span>
                <span className="text-[11px] font-extrabold text-orange-800">
                  {rooster.element}
                </span>
              </div>
              <h2 className="font-display text-2xl font-extrabold leading-tight truncate mt-0.5">
                {rooster.name} — {rooster.title}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng chi tiết chiến kê"
            className="w-10 h-10 rounded-xl bg-white hover:bg-rose-100 border-2 border-stone-900 shadow-[0_2px_0_#1c1917] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Lore + Signature Combo */}
          <div className="rounded-2xl bg-white border-2 border-stone-900 p-3.5 space-y-2.5">
            <p className="text-xs sm:text-sm text-stone-700 leading-relaxed">{rooster.lore}</p>
            <div className="rounded-xl bg-amber-100/90 border border-amber-300 p-2.5 flex items-start gap-2">
              <Swords className="w-4 h-4 text-orange-700 shrink-0 mt-0.5" />
              <div className="text-xs">
                <span className="font-extrabold text-orange-900">Combo Chuẩn MOBA: </span>
                <span className="font-bold text-stone-800">{rooster.signatureCombo}</span>
              </div>
            </div>
          </div>

          {/* Hero Passive */}
          <div className="rounded-2xl bg-gradient-to-r from-amber-50 to-orange-50 border-2 border-stone-900 p-3.5">
            <div className="flex items-center gap-2 mb-1">
              <Sparkles className="w-4 h-4 text-amber-600" />
              <span className="text-xs font-black uppercase tracking-wider text-amber-800">
                Nội Tại Riêng · {rooster.passive.name}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-stone-700 leading-relaxed">
              {rooster.passive.description}
            </p>
          </div>

          {/* Strengths & Weaknesses */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-2xl bg-emerald-50 border-2 border-emerald-700/50 p-3">
              <div className="flex items-center gap-1.5 text-xs font-black text-emerald-800 mb-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>Điểm Mạnh</span>
              </div>
              <ul className="space-y-1 text-xs text-emerald-950">
                {rooster.strengths.map((s, idx) => (
                  <li key={idx} className="flex items-start gap-1.5">
                    <span className="font-black text-emerald-600">•</span>
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl bg-rose-50 border-2 border-rose-700/40 p-3">
              <div className="flex items-center gap-1.5 text-xs font-black text-rose-800 mb-1.5">
                <ShieldAlert className="w-4 h-4" />
                <span>Điểm Yếu</span>
              </div>
              <ul className="space-y-1 text-xs text-rose-950">
                {rooster.weaknesses.map((w, idx) => (
                  <li key={idx} className="flex items-start gap-1.5">
                    <span className="font-black text-rose-500">•</span>
                    <span>{w}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* 5 Active Skills Breakdown */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-stone-700">
              <Flame className="w-4 h-4 text-orange-600" />
              <span>Đánh Thường (J) &amp; 5 Kỹ Năng Chiến Đấu (K · L · U · I · O)</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {skills.map((sk) => (
                <div
                  key={sk.id}
                  className="rounded-2xl bg-white border-2 border-stone-900 p-3 flex items-start gap-2.5"
                >
                  <div
                    className="w-10 h-10 rounded-xl border-2 border-stone-900 flex items-center justify-center shrink-0 text-stone-950"
                    style={{backgroundColor: sk.accentColor}}
                  >
                    <CharacterSkillIcon iconId={sk.iconId} className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-display text-sm font-extrabold truncate">
                        {sk.key} · {sk.name}
                      </span>
                      <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-stone-900 text-amber-300 shrink-0 tabular-nums">
                        x{sk.damageMultiplier.toFixed(1)} ST
                      </span>
                    </div>
                    <div className="text-[10px] font-bold text-stone-500 mt-0.5 tabular-nums">
                      Hồi {sk.cooldown}s · {sk.energyCost} NL
                      {sk.telegraphDuration > 0 ? ` · Ra chiêu ${sk.telegraphDuration}s` : ' · Tức thì'}
                    </div>
                    <p className="text-[11px] text-stone-700 leading-snug mt-1">
                      {sk.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
