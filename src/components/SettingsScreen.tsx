import {useState} from 'react';
import {ArrowLeft, Monitor, Smartphone, Trash2, Volume2} from 'lucide-react';
import {soundEngine} from '../audio/soundEngine';
import {GameSettings, GraphicsQuality} from '../types/game';

interface SettingsScreenProps {
  settings: GameSettings;
  onUpdateSettings: (partial: Partial<GameSettings>) => void;
  onResetProgress: () => void;
  onBack: () => void;
}

export function SettingsScreen({
  settings,
  onUpdateSettings,
  onResetProgress,
  onBack,
}: SettingsScreenProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  const qualities: {value: GraphicsQuality; label: string; desc: string}[] = [
    {value: 'low', label: 'Thấp', desc: 'Tiết kiệm pin · Mượt máy yếu'},
    {value: 'medium', label: 'Trung bình', desc: 'Cân bằng hiệu năng'},
    {value: 'high', label: 'Cao', desc: 'Đầy đủ hiệu ứng ánh sáng'},
  ];

  return (
    <div className="flex flex-col w-full h-full bg-[#FEF3C7] text-stone-900 overflow-hidden">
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
        <h1 className="font-display text-xl font-extrabold">Cài Đặt</h1>
        <div className="w-11" />
      </header>

      <div className="flex-1 menu-scroll p-4 space-y-4 pb-safe">
        {/* Audio Section */}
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

        {/* Save Data Management */}
        <section className="rounded-3xl bg-white border-2 border-stone-900 p-4">
          <div className="font-display text-base font-extrabold mb-1">Dữ Liệu Trò Chơi</div>
          <p className="text-xs text-stone-500 mb-3">
            Tiến trình xu, cấp độ, gà đã mở khóa và nhiệm vụ được lưu tự động trên thiết bị này.
          </p>
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setConfirmReset(true);
              }}
              className="w-full py-2.5 rounded-xl bg-rose-100 text-rose-700 border-2 border-rose-300 text-xs font-extrabold flex items-center justify-center gap-1.5"
            >
              <Trash2 className="w-4 h-4" />
              <span>Đặt Lại Tiến Trình</span>
            </button>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setConfirmReset(false);
                }}
                className="py-2.5 rounded-xl bg-stone-200 text-stone-800 text-xs font-extrabold border-2 border-stone-900"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onResetProgress();
                  setConfirmReset(false);
                }}
                className="py-2.5 rounded-xl bg-rose-600 text-white text-xs font-extrabold border-2 border-stone-900"
              >
                Xác nhận xóa
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
