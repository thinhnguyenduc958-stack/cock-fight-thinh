import {useEffect, useState} from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  History,
  Monitor,
  RotateCcw,
  Smartphone,
  UserCheck,
  Users,
  Volume2,
} from 'lucide-react';
import {soundEngine} from '../audio/soundEngine';
import {
  GameSettings,
  GraphicsQuality,
  PlayerProfileSummary,
  PlayerProgress,
} from '../types/game';
import {ProfileModal} from './ProfileModal';

interface SettingsScreenProps {
  progress: PlayerProgress;
  profiles: PlayerProfileSummary[];
  onUpdateSettings: (partial: Partial<GameSettings>) => void;
  onResetProgress: () => void;
  onCreateProfile: (username: string) => void;
  onSwitchProfile: (playerId: string) => void;
  onRenameProfile: (newUsername: string) => void;
  onDeleteProfile: (playerId: string) => void;
  onBack: () => void;
}

export function SettingsScreen({
  progress,
  profiles,
  onUpdateSettings,
  onResetProgress,
  onCreateProfile,
  onSwitchProfile,
  onRenameProfile,
  onDeleteProfile,
  onBack,
}: SettingsScreenProps) {
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [resetSuccessBanner, setResetSuccessBanner] = useState(false);
  const [profileModalTab, setProfileModalTab] = useState<'profiles' | 'history' | null>(null);

  const settings = progress.settings;

  useEffect(() => {
    if (!resetSuccessBanner) return;
    const timer = window.setTimeout(() => setResetSuccessBanner(false), 4500);
    return () => window.clearTimeout(timer);
  }, [resetSuccessBanner]);

  const qualities: {value: GraphicsQuality; label: string; desc: string}[] = [
    {value: 'low', label: 'Thấp', desc: 'Tiết kiệm pin · Mượt máy yếu'},
    {value: 'medium', label: 'Trung bình', desc: 'Cân bằng hiệu năng'},
    {value: 'high', label: 'Cao', desc: 'Đầy đủ hiệu ứng ánh sáng'},
  ];

  return (
    <div className="relative flex flex-col w-full h-full bg-[#FEF3C7] text-stone-900 overflow-hidden">
      <header className="px-4 pt-safe pb-3 bg-[#FDE68A] border-b-2 border-stone-900 flex items-center justify-between gap-3 shrink-0">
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
        <h1 className="font-display text-xl font-extrabold tracking-wide">SETTINGS · CÀI ĐẶT</h1>
        <div className="w-11" />
      </header>

      <div className="flex-1 menu-scroll p-4 space-y-4 pb-safe">
        {/* 1. RESET GAME PROGRESS — Placed at the very top right below SETTINGS */}
        <section
          aria-labelledby="reset-progress-heading"
          className="rounded-3xl bg-gradient-to-b from-rose-50 to-orange-50 border-3 border-stone-900 shadow-[0_4px_0_#9f1239] p-4 space-y-3"
        >
          <div className="flex items-start gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-rose-600 text-white border-2 border-stone-900 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-rose-700">
                RESET GAME PROGRESS
              </div>
              <h2
                id="reset-progress-heading"
                className="font-display text-base font-extrabold text-stone-900 leading-tight"
              >
                Đặt Lại Tiến Trình Người Chơi
              </h2>
              <p className="text-xs text-stone-600 mt-0.5">
                Chỉ đặt lại dữ liệu tiến trình của hồ sơ{' '}
                <strong className="text-stone-900">{progress.username}</strong>. Cài đặt âm thanh, đồ họa và dữ liệu của người chơi khác được giữ nguyên.
              </p>
            </div>
          </div>

          {resetSuccessBanner && (
            <div
              role="status"
              className="rounded-2xl bg-emerald-100 border-2 border-emerald-700 px-3 py-2.5 flex items-center gap-2 text-emerald-900 text-xs font-extrabold"
            >
              <CheckCircle2 className="w-4.5 h-4.5 text-emerald-700 shrink-0" />
              <span>Đặt lại tiến trình thành công! Hồ sơ đã trở về trạng thái ban đầu.</span>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setConfirmModalOpen(true);
            }}
            className="w-full py-3 px-4 rounded-2xl bg-gradient-to-b from-rose-500 to-rose-700 text-white border-2 border-stone-900 shadow-[0_3px_0_#1c1917] font-display text-sm font-extrabold tracking-wide flex items-center justify-center gap-2 active:translate-y-0.5 transition-transform"
          >
            <RotateCcw className="w-4.5 h-4.5 shrink-0" />
            <span>ĐẶT LẠI TIẾN TRÌNH</span>
          </button>
        </section>

        {/* Active Player Profile & Match History */}
        <section className="rounded-3xl bg-white border-2 border-stone-900 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-display text-base font-extrabold">
              <UserCheck className="w-5 h-5 text-emerald-600" />
              <span>Hồ Sơ Người Chơi</span>
            </div>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-stone-100 border border-stone-300 text-stone-600">
              {progress.id}
            </span>
          </div>

          <div className="rounded-2xl bg-amber-50 border border-amber-300 px-3 py-2.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="font-display text-sm font-extrabold text-stone-900 truncate">
                {progress.username}
              </div>
              <div className="text-[11px] text-stone-600">
                Lv.{progress.level} · {progress.coins} xu · {progress.unlockedRoosters.length}/6 chiến kê · {progress.matchHistory.length} trận đã lưu
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setProfileModalTab('profiles');
              }}
              className="py-2.5 px-3 rounded-xl bg-sky-500 text-white border-2 border-stone-900 shadow-[0_2px_0_#1c1917] text-xs font-extrabold flex items-center justify-center gap-1.5 active:translate-y-0.5"
            >
              <Users className="w-4 h-4 shrink-0" />
              <span>Đổi / Tạo Hồ Sơ</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setProfileModalTab('history');
              }}
              className="py-2.5 px-3 rounded-xl bg-amber-300 text-stone-900 border-2 border-stone-900 shadow-[0_2px_0_#1c1917] text-xs font-extrabold flex items-center justify-center gap-1.5 active:translate-y-0.5"
            >
              <History className="w-4 h-4 shrink-0" />
              <span>Lịch Sử Đấu</span>
            </button>
          </div>
        </section>

        {/* Audio Section (Per-Player Personal Settings) */}
        <section className="rounded-3xl bg-white border-2 border-stone-900 p-4 space-y-4">
          <div className="flex items-center gap-2 font-display text-lg font-extrabold">
            <Volume2 className="w-5 h-5 text-orange-600" />
            <span>Âm Thanh</span>
          </div>

          <div>
            <div className="flex justify-between text-xs font-bold mb-1">
              <span>Nhạc nền đấu trường</span>
              <span className="tabular-nums">{Math.round(settings.musicVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(settings.musicVolume * 100)}
              onChange={(e) => onUpdateSettings({musicVolume: Number(e.target.value) / 100})}
              className="w-full accent-orange-500 h-2.5 bg-stone-200 rounded-lg cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-bold mb-1">
              <span>Hiệu ứng chiến đấu (SFX)</span>
              <span className="tabular-nums">{Math.round(settings.sfxVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(settings.sfxVolume * 100)}
              onChange={(e) => {
                onUpdateSettings({sfxVolume: Number(e.target.value) / 100});
              }}
              onPointerUp={() => soundEngine.playClick()}
              className="w-full accent-orange-500 h-2.5 bg-stone-200 rounded-lg cursor-pointer"
            />
          </div>
        </section>

        {/* Haptic Vibration */}
        <section className="rounded-3xl bg-white border-2 border-stone-900 p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center">
              <Smartphone className="w-5 h-5 text-amber-700" />
            </div>
            <div>
              <div className="font-display text-base font-extrabold">Rung phản hồi</div>
              <div className="text-xs text-stone-500">Rung nhẹ khi tung đòn hoặc nhận sát thương</div>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={settings.vibration}
            onClick={() => {
              soundEngine.playClick();
              onUpdateSettings({vibration: !settings.vibration});
            }}
            className={`w-14 h-8 rounded-full border-2 border-stone-900 p-0.5 transition-colors ${
              settings.vibration ? 'bg-emerald-500' : 'bg-stone-300'
            }`}
          >
            <div
              className={`w-6 h-6 rounded-full bg-white border border-stone-900 transition-transform ${
                settings.vibration ? 'translate-x-6' : 'translate-x-0'
              }`}
            />
          </button>
        </section>

        {/* Graphics Quality */}
        <section className="rounded-3xl bg-white border-2 border-stone-900 p-4 space-y-2.5">
          <div className="flex items-center gap-2 font-display text-lg font-extrabold">
            <Monitor className="w-5 h-5 text-sky-600" />
            <span>Chất Lượng Đồ Họa</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {qualities.map((q) => {
              const active = settings.quality === q.value;
              return (
                <button
                  key={q.value}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onUpdateSettings({quality: q.value});
                  }}
                  className={`p-2.5 rounded-2xl border-2 text-center transition-all ${
                    active
                      ? 'bg-sky-500 text-white border-stone-900 shadow-[0_2px_0_#1c1917]'
                      : 'bg-stone-100 text-stone-800 border-stone-300'
                  }`}
                >
                  <div className="font-display text-sm font-extrabold">{q.label}</div>
                </button>
              );
            })}
          </div>
          <p className="text-xs text-stone-500">
            {qualities.find((q) => q.value === settings.quality)?.desc}
          </p>
        </section>
      </div>

      {/* Two-step Reset Confirmation Dialog */}
      {confirmModalOpen && (
        <div
          className="absolute inset-0 z-50 bg-stone-950/75 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-dialog-title"
        >
          <div className="w-full max-w-sm rounded-3xl bg-[#FFFBEB] border-3 border-stone-900 shadow-[0_8px_0_#1c1917] p-5 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-rose-600 text-white border-2 border-stone-900 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-rose-700">
                  Cảnh báo đặt lại
                </div>
                <h3 id="reset-dialog-title" className="font-display text-lg font-extrabold text-stone-900">
                  ĐẶT LẠI TIẾN TRÌNH
                </h3>
              </div>
            </div>

            <p className="text-sm font-semibold text-stone-700 leading-relaxed">
              Bạn có chắc chắn muốn đặt lại toàn bộ tiến trình? Tất cả vàng, chiến kê, cấp độ, kỹ năng và thành tích sẽ bị xóa.
            </p>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setConfirmModalOpen(false);
                }}
                className="py-3 px-3 rounded-2xl bg-stone-200 text-stone-900 border-2 border-stone-900 shadow-[0_2px_0_#1c1917] font-display text-xs font-extrabold active:translate-y-0.5"
              >
                HỦY
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onResetProgress();
                  setConfirmModalOpen(false);
                  setResetSuccessBanner(true);
                }}
                className="py-3 px-3 rounded-2xl bg-rose-600 text-white border-2 border-stone-900 shadow-[0_2px_0_#1c1917] font-display text-xs font-extrabold active:translate-y-0.5"
              >
                XÁC NHẬN ĐẶT LẠI
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Profile Manager & Match History Modal */}
      {profileModalTab && (
        <ProfileModal
          open={true}
          initialTab={profileModalTab}
          progress={progress}
          profiles={profiles}
          onClose={() => setProfileModalTab(null)}
          onCreateProfile={(name) => {
            onCreateProfile(name);
            setProfileModalTab(null);
          }}
          onSwitchProfile={(pid) => {
            onSwitchProfile(pid);
            setProfileModalTab(null);
          }}
          onRenameProfile={onRenameProfile}
          onDeleteProfile={onDeleteProfile}
        />
      )}
    </div>
  );
}
