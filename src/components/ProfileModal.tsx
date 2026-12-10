import {useRef, useState} from 'react';
import {
  Check,
  Coins,
  Edit3,
  History,
  Plus,
  Swords,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {soundEngine} from '../audio/soundEngine';
import {ROOSTER_MAP} from '../data/roosters';
import {useKeyboardNavigation} from '../hooks/useKeyboardNavigation';
import {PlayerProfileSummary, PlayerProgress} from '../types/game';

interface ProfileModalProps {
  open: boolean;
  initialTab?: 'profiles' | 'history';
  progress: PlayerProgress;
  profiles: PlayerProfileSummary[];
  onClose: () => void;
  onCreateProfile: (username: string) => void;
  onSwitchProfile: (playerId: string) => void;
  onRenameProfile: (newUsername: string) => void;
  onDeleteProfile: (playerId: string) => void;
}

export function ProfileModal({
  open,
  initialTab = 'profiles',
  progress,
  profiles,
  onClose,
  onCreateProfile,
  onSwitchProfile,
  onRenameProfile,
  onDeleteProfile,
}: ProfileModalProps) {
  const modalRef = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState<'profiles' | 'history'>(initialTab);
  const [newName, setNewName] = useState('');
  const [editingName, setEditingName] = useState(false);
  const [renameValue, setRenameValue] = useState(progress.username);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useKeyboardNavigation({
    containerRef: modalRef,
    active: open,
    onBack: onClose,
  });

  if (!open) return null;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    soundEngine.playClick();
    onCreateProfile(newName);
    setNewName('');
  };

  const handleRenameSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    soundEngine.playClick();
    if (renameValue.trim()) {
      onRenameProfile(renameValue.trim());
    }
    setEditingName(false);
  };

  return (
    <div
      ref={modalRef}
      className="absolute inset-0 z-50 bg-stone-950/70 backdrop-blur-[2px] flex items-center justify-center p-3"
      role="dialog"
      aria-modal="true"
      aria-label="Hồ sơ người chơi"
    >
      <div className="w-full max-w-sm max-h-[88dvh] flex flex-col rounded-3xl bg-[#FFFBEB] border-3 border-stone-900 shadow-[0_8px_0_#1c1917] overflow-hidden text-stone-900">
        {/* Header */}
        <div className="px-4 py-3 bg-[#FDE68A] border-b-2 border-stone-900 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Users className="w-5 h-5 text-orange-700 shrink-0" />
            <h2 className="font-display text-lg font-extrabold truncate">
              Hồ Sơ Người Chơi
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            className="w-9 h-9 rounded-xl bg-white border-2 border-stone-900 flex items-center justify-center active:translate-y-0.5"
            aria-label="Đóng"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        {/* Sub-Tabs */}
        <div className="px-4 pt-3 pb-2 bg-[#FEF3C7] border-b border-amber-200 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setTab('profiles');
            }}
            className={`py-2 rounded-xl border-2 text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all ${
              tab === 'profiles'
                ? 'bg-orange-500 text-white border-stone-900 shadow-[0_2px_0_#1c1917]'
                : 'bg-white text-stone-700 border-stone-300'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Hồ sơ ({profiles.length})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setTab('history');
            }}
            className={`py-2 rounded-xl border-2 text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all ${
              tab === 'history'
                ? 'bg-sky-500 text-white border-stone-900 shadow-[0_2px_0_#1c1917]'
                : 'bg-white text-stone-700 border-stone-300'
            }`}
          >
            <History className="w-4 h-4" />
            <span>Lịch sử đấu ({progress.matchHistory.length})</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 menu-scroll p-4 space-y-3">
          {tab === 'profiles' ? (
            <>
              <p className="text-[11px] font-semibold text-stone-600 bg-amber-100/80 border border-amber-300 rounded-xl px-3 py-2">
                Mỗi hồ sơ lưu độc lập trên thiết bị này (ID, vàng, cấp độ, chiến kê, kỹ năng, thành tích, nhiệm vụ, lịch sử đấu và cài đặt riêng).
              </p>

              {/* Current Active Profile Card */}
              <div className="rounded-2xl bg-white border-2 border-stone-900 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-extrabold uppercase tracking-wide px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 border border-emerald-300">
                    Đang hoạt động
                  </span>
                  <span className="text-[10px] font-mono text-stone-500 truncate">
                    ID: {progress.id}
                  </span>
                </div>

                {editingName ? (
                  <form onSubmit={handleRenameSubmit} className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={renameValue}
                      maxLength={24}
                      onChange={(e) => setRenameValue(e.target.value)}
                      placeholder="Nhập tên mới..."
                      className="flex-1 px-2.5 py-1.5 rounded-xl border-2 border-stone-900 text-sm font-bold bg-[#FFFBEB] focus:outline-none"
                      autoFocus
                    />
                    <button
                      type="submit"
                      className="px-2.5 py-1.5 rounded-xl bg-emerald-500 text-white border-2 border-stone-900 text-xs font-extrabold flex items-center gap-1"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingName(false);
                        setRenameValue(progress.username);
                      }}
                      className="px-2.5 py-1.5 rounded-xl bg-stone-200 text-stone-700 border-2 border-stone-900 text-xs font-extrabold"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </form>
                ) : (
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-display text-lg font-extrabold text-stone-900 truncate">
                        {progress.username}
                      </div>
                      <div className="text-xs text-stone-600 flex items-center gap-2">
                        <span>Lv.{progress.level}</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1 font-bold text-amber-700">
                          <Coins className="w-3.5 h-3.5" />
                          {progress.coins}
                        </span>
                        <span>·</span>
                        <span>{progress.unlockedRoosters.length}/6 gà</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setRenameValue(progress.username);
                        setEditingName(true);
                      }}
                      className="px-2.5 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 border border-stone-300 text-xs font-bold flex items-center gap-1 shrink-0"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Đổi tên</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Create New Profile */}
              <form
                onSubmit={handleCreate}
                className="rounded-2xl bg-amber-50 border-2 border-amber-300 p-3 space-y-2"
              >
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-stone-800">
                  <UserPlus className="w-4 h-4 text-orange-600" />
                  <span>Tạo Người Chơi Mới (Dữ liệu mới 100%)</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={newName}
                    maxLength={24}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder={`Chiến Kê ${profiles.length + 1}`}
                    className="flex-1 px-3 py-2 rounded-xl bg-white border-2 border-stone-900 text-xs font-bold focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="px-3 py-2 rounded-xl bg-emerald-500 text-white border-2 border-stone-900 shadow-[0_2px_0_#1c1917] text-xs font-extrabold flex items-center gap-1 active:translate-y-0.5 shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Tạo mới</span>
                  </button>
                </div>
              </form>

              {/* Other Profiles List */}
              <div className="space-y-2">
                <div className="text-xs font-extrabold text-stone-700">
                  Danh sách hồ sơ trên thiết bị ({profiles.length})
                </div>
                {profiles.map((p) => {
                  const isActive = p.id === progress.id;
                  const confirmingDelete = confirmDeleteId === p.id;
                  return (
                    <div
                      key={p.id}
                      className={`rounded-2xl border-2 p-2.5 flex items-center justify-between gap-2 ${
                        isActive
                          ? 'bg-emerald-50 border-emerald-600'
                          : 'bg-white border-stone-300'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-display text-sm font-extrabold text-stone-900 truncate flex items-center gap-1.5">
                          <span>{p.username}</span>
                          {isActive && <UserCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                        </div>
                        <div className="text-[11px] text-stone-600 truncate">
                          Lv.{p.level} · {p.coins} xu · {p.totalWins}/{p.totalMatches} thắng
                        </div>
                        <div className="text-[10px] font-mono text-stone-400 truncate">
                          {p.id}
                        </div>
                      </div>

                      {!isActive && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          {confirmingDelete ? (
                            <>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1.5 rounded-lg bg-stone-200 text-stone-800 text-[11px] font-extrabold"
                              >
                                Hủy
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  soundEngine.playClick();
                                  onDeleteProfile(p.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="px-2 py-1.5 rounded-lg bg-rose-600 text-white text-[11px] font-extrabold"
                              >
                                Xóa
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  soundEngine.playClick();
                                  onSwitchProfile(p.id);
                                }}
                                className="px-2.5 py-1.5 rounded-xl bg-sky-500 text-white border-2 border-stone-900 text-[11px] font-extrabold shadow-[0_2px_0_#1c1917] active:translate-y-0.5"
                              >
                                Chuyển
                              </button>
                              {profiles.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    soundEngine.playClick();
                                    setConfirmDeleteId(p.id);
                                  }}
                                  className="p-1.5 rounded-xl bg-rose-100 text-rose-700 border border-rose-300"
                                  aria-label={`Xóa hồ sơ ${p.username}`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="space-y-2">
              <div className="text-[11px] font-semibold text-stone-600">
                Lịch sử 30 trận gần nhất của <strong className="text-stone-900">{progress.username}</strong>:
              </div>
              {progress.matchHistory.length === 0 ? (
                <div className="rounded-2xl bg-white border-2 border-dashed border-stone-300 p-6 text-center space-y-1.5">
                  <Swords className="w-7 h-7 text-stone-400 mx-auto" />
                  <div className="font-display text-sm font-extrabold text-stone-700">
                    Chưa có trận đấu nào
                  </div>
                  <p className="text-xs text-stone-500">
                    Hãy vào đấu trường chiến đấu để ghi nhận lịch sử trận đấu của bạn.
                  </p>
                </div>
              ) : (
                progress.matchHistory.map((m) => {
                  const playerName = ROOSTER_MAP[m.playerRoosterId]?.name || m.playerRoosterId;
                  return (
                    <div
                      key={m.id}
                      className={`rounded-2xl border-2 p-2.5 flex items-center justify-between gap-2 ${
                        m.victory
                          ? 'bg-emerald-50 border-emerald-300'
                          : 'bg-rose-50 border-rose-300'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold ${
                              m.victory
                                ? 'bg-emerald-600 text-white'
                                : 'bg-rose-600 text-white'
                            }`}
                          >
                            {m.victory ? 'THẮNG' : 'THUA'}
                          </span>
                          <span className="font-display text-xs font-extrabold text-stone-900 truncate">
                            {playerName} vs {m.enemyRoosterName}
                          </span>
                        </div>
                        <div className="text-[11px] text-stone-600 mt-0.5 truncate">
                          {m.tierName} · {m.damageDealt} ST · {m.durationSec}s
                        </div>
                      </div>
                      <div className="text-right shrink-0 text-[11px] font-extrabold text-amber-800">
                        <div>+{m.coinsEarned} xu</div>
                        <div className="text-emerald-700">+{m.xpEarned} XP</div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
