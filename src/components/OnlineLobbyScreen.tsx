import {useEffect, useState} from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Globe,
  Loader2,
  MapPin,
  Play,
  PlusCircle,
  Radio,
  Sparkles,
  Swords,
  Users,
  Wifi,
  WifiOff,
  Zap,
} from 'lucide-react';
import {soundEngine} from '../audio/soundEngine';
import {ARENA_MAPS, ROOSTER_MAP, ROOSTERS} from '../data/roosters';
import {getRoosterSkins, getSkinById} from '../data/skins';
import {NetRoomState} from '../game/netTypes';
import {ResolvedLayout} from '../hooks/useDeviceLayout';
import {
  ConnectionState,
  MatchStartPayload,
  multiplayerClient,
} from '../services/multiplayerClient';
import {ArenaMapId, PlayerProgress, RoosterId} from '../types/game';
import {RoosterPreview} from './RoosterPreview';

interface OnlineLobbyScreenProps {
  progress: PlayerProgress;
  layout: ResolvedLayout;
  onMatchStart: (payload: MatchStartPayload) => void;
  onBack: () => void;
}

export function OnlineLobbyScreen({
  progress,
  layout,
  onMatchStart,
  onBack,
}: OnlineLobbyScreenProps) {
  const [connState, setConnState] = useState<ConnectionState>(
    multiplayerClient.getConnectionState()
  );
  const [pingMs, setPingMs] = useState<number>(multiplayerClient.pingMs);
  const [room, setRoom] = useState<NetRoomState | null>(multiplayerClient.currentRoom);
  const [quickWaiting, setQuickWaiting] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [selectedHero, setSelectedHero] = useState<RoosterId>(progress.selectedRoosterId || 'pyro');
  const [selectedSkin, setSelectedSkin] = useState<string>(
    progress.equippedSkins?.[progress.selectedRoosterId || 'pyro'] || 'default'
  );
  const [selectedMap, setSelectedMap] = useState<ArenaMapId>(progress.selectedMapId || 'farm');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [copiedCode, setCopiedCode] = useState(false);

  const isDesktop = layout === 'desktop';

  useEffect(() => {
    multiplayerClient.connect();
    const unsub = multiplayerClient.subscribe({
      onConnectionChange: (s) => setConnState(s),
      onPingMs: (ms) => setPingMs(ms),
      onRoomState: (nextRoom) => {
        setRoom(nextRoom);
        if (nextRoom) {
          setQuickWaiting(false);
          setErrorMsg('');
          setSelectedMap(nextRoom.mapId);
        }
      },
      onQuickMatchWaiting: (waiting) => setQuickWaiting(waiting),
      onError: (msg) => setErrorMsg(msg),
      onRoomClosed: (reason) => {
        setRoom(null);
        setErrorMsg(reason);
      },
      onMatchStart: (payload) => {
        onMatchStart(payload);
      },
    });
    return () => {
      unsub();
    };
  }, [onMatchStart]);

  const unlockedSkinsForHero = progress.unlockedSkins?.[selectedHero] || ['default'];
  const skinsForHero = getRoosterSkins(selectedHero);
  const effectiveSkin = unlockedSkinsForHero.includes(selectedSkin) ? selectedSkin : 'default';

  const handleChooseHero = (heroId: RoosterId) => {
    soundEngine.playClick();
    setSelectedHero(heroId);
    const equipped = progress.equippedSkins?.[heroId] || 'default';
    setSelectedSkin(equipped);
    if (room) {
      multiplayerClient.selectHero(heroId, equipped);
    }
  };

  const handleChooseSkin = (skinId: string) => {
    if (!unlockedSkinsForHero.includes(skinId)) return;
    soundEngine.playClick();
    setSelectedSkin(skinId);
    if (room) {
      multiplayerClient.selectHero(selectedHero, skinId);
    }
  };

  const handleChooseMap = (mapId: ArenaMapId) => {
    soundEngine.playClick();
    setSelectedMap(mapId);
    if (room && room.yourRole === 'player') {
      multiplayerClient.selectMap(mapId);
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Fallback ignored
    }
  };

  const handleLeaveBack = () => {
    soundEngine.playClick();
    if (quickWaiting) multiplayerClient.cancelQuickMatch();
    if (room) multiplayerClient.leaveRoom();
    onBack();
  };

  const hostPlayer = room?.players.find((p) => p.role === 'player') || null;
  const guestPlayer = room?.players.find((p) => p.role === 'enemy') || null;
  const mySlot = room?.players.find((p) => p.role === room.yourRole) || null;
  const isHost = room?.yourRole === 'player';

  return (
    <div className="flex flex-col w-full h-full bg-gradient-to-br from-[#0f172a] via-[#1e1b4b] to-[#111827] text-stone-900 overflow-hidden">
      {/* Header */}
      <header className="px-4 sm:px-6 pt-safe pb-3 bg-stone-950/90 border-b-2 border-cyan-500/40 flex items-center justify-between gap-3 shrink-0">
        <button
          type="button"
          onClick={handleLeaveBack}
          className="px-3.5 h-11 rounded-xl bg-amber-100 hover:bg-white text-stone-950 border-2 border-stone-900 shadow-[0_2px_0_#000] flex items-center gap-1.5 font-display text-sm font-extrabold whitespace-nowrap shrink-0 active:translate-y-0.5"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Quay lại</span>
        </button>

        <div className="text-center min-w-0">
          <h1 className="font-display text-xl sm:text-2xl font-extrabold text-cyan-200 truncate flex items-center justify-center gap-2">
            <Globe className="w-5 h-5 text-cyan-400 shrink-0" />
            <span>Đấu Online PvP Thời Gian Thực</span>
          </h1>
          <p className="text-[11px] font-semibold text-cyan-300/80 truncate">
            Server WebSocket · Đồng bộ 60Hz · Chiến đấu công bằng 1v1
          </p>
        </div>

        <div
          className={`px-3 h-10 rounded-xl border text-xs font-extrabold flex items-center gap-1.5 shrink-0 tabular-nums ${
            connState === 'connected'
              ? 'bg-emerald-950/80 border-emerald-400/60 text-emerald-300'
              : connState === 'connecting'
                ? 'bg-amber-950/80 border-amber-400/60 text-amber-300'
                : 'bg-rose-950/80 border-rose-400/60 text-rose-300'
          }`}
        >
          {connState === 'connected' ? (
            <>
              <Wifi className="w-3.5 h-3.5" />
              <span>{pingMs > 0 ? `${pingMs} ms` : 'Online'}</span>
            </>
          ) : connState === 'connecting' ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Kết nối...</span>
            </>
          ) : (
            <>
              <WifiOff className="w-3.5 h-3.5" />
              <span>Mất mạng</span>
            </>
          )}
        </div>
      </header>

      <main className="flex-1 menu-scroll p-4 sm:p-6">
        <div className="max-w-5xl mx-auto space-y-4">
          {errorMsg && (
            <div className="rounded-2xl bg-rose-950/90 border-2 border-rose-400 px-4 py-2.5 text-xs font-extrabold text-rose-100 flex items-center justify-between gap-2">
              <span>{errorMsg}</span>
              <button
                type="button"
                onClick={() => setErrorMsg('')}
                className="px-2.5 py-1 rounded-lg bg-rose-800 hover:bg-rose-700 text-white"
              >
                Đóng
              </button>
            </div>
          )}

          {!room ? (
            /* ===================== PRE-ROOM MATCHMAKING & CREATE/JOIN ===================== */
            <div className={`grid gap-4 items-stretch ${isDesktop ? 'grid-cols-[1.1fr_1fr]' : 'grid-cols-1'}`}>
              {/* Left: Matchmaking & Room Code */}
              <section className="rounded-3xl bg-gradient-to-b from-[#ECFEFF] to-[#CFFAFE] border-3 border-stone-900 shadow-[0_6px_0_#000] p-5 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display text-2xl font-extrabold text-stone-900">
                        Ghép Trận & Phòng Đấu
                      </h2>
                      <p className="text-xs font-semibold text-cyan-800">
                        Người chơi: <strong>{progress.username}</strong> (Lv.{progress.level})
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-xl bg-stone-900 text-cyan-300 text-xs font-black">
                      PvP 1v1
                    </span>
                  </div>

                  {/* Quick Match */}
                  <div className="rounded-2xl bg-white/90 border-2 border-cyan-300 p-4 space-y-2.5">
                    <div className="flex items-center gap-2 font-display text-base font-extrabold text-stone-900">
                      <Zap className="w-5 h-5 text-amber-500" />
                      <span>Tìm Trận Nhanh (Quick Match)</span>
                    </div>
                    <p className="text-xs text-stone-600">
                      Hệ thống tự động ghép bạn với đối thủ online đang tìm trận trên server.
                    </p>
                    {quickWaiting ? (
                      <div className="flex items-center gap-2">
                        <div className="flex-1 py-2.5 px-3 rounded-xl bg-amber-100 border border-amber-400 text-amber-900 text-xs font-extrabold flex items-center gap-2">
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Đang tìm đối thủ online...</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            multiplayerClient.cancelQuickMatch();
                            setQuickWaiting(false);
                          }}
                          className="px-3.5 py-2.5 rounded-xl bg-rose-500 text-white text-xs font-extrabold border-2 border-stone-900"
                        >
                          Hủy
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={connState !== 'connected'}
                        onClick={() => {
                          soundEngine.unlock();
                          soundEngine.playClick();
                          setErrorMsg('');
                          multiplayerClient.quickMatch({
                            playerId: progress.id,
                            name: progress.username,
                            roosterId: selectedHero,
                            skinId: effectiveSkin,
                            mapId: selectedMap,
                          });
                        }}
                        className="w-full py-3 px-4 rounded-xl bg-gradient-to-b from-amber-400 to-orange-500 hover:brightness-105 disabled:opacity-50 text-stone-950 font-display text-base font-extrabold border-2 border-stone-900 shadow-[0_3px_0_#1c1917] flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                      >
                        <Radio className="w-4.5 h-4.5" />
                        <span>Tìm Trận Ngay</span>
                      </button>
                    )}
                  </div>

                  {/* Create Room & Join by Code */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="rounded-2xl bg-white/90 border-2 border-cyan-300 p-3.5 flex flex-col justify-between gap-2.5">
                      <div>
                        <div className="font-display text-sm font-extrabold text-stone-900 flex items-center gap-1.5">
                          <PlusCircle className="w-4 h-4 text-emerald-600" />
                          <span>Tạo Phòng Riêng</span>
                        </div>
                        <p className="text-[11px] text-stone-600 mt-1">
                          Nhận mã 6 ký tự để gửi bạn bè vào đấu cùng phòng.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={connState !== 'connected'}
                        onClick={() => {
                          soundEngine.unlock();
                          soundEngine.playClick();
                          setErrorMsg('');
                          multiplayerClient.createRoom({
                            playerId: progress.id,
                            name: progress.username,
                            roosterId: selectedHero,
                            skinId: effectiveSkin,
                            mapId: selectedMap,
                          });
                        }}
                        className="w-full py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-white font-display text-sm font-extrabold border-2 border-stone-900 shadow-[0_2px_0_#1c1917] cursor-pointer whitespace-nowrap"
                      >
                        Tạo Phòng Mới
                      </button>
                    </div>

                    <div className="rounded-2xl bg-white/90 border-2 border-cyan-300 p-3.5 flex flex-col justify-between gap-2.5">
                      <div>
                        <div className="font-display text-sm font-extrabold text-stone-900 flex items-center gap-1.5">
                          <Users className="w-4 h-4 text-sky-600" />
                          <span>Vào Bằng Mã Phòng</span>
                        </div>
                        <input
                          type="text"
                          value={joinCode}
                          maxLength={6}
                          onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                          placeholder="VD: A7K9P2"
                          className="mt-1.5 w-full px-3 py-1.5 rounded-xl bg-stone-100 border-2 border-stone-300 focus:border-sky-500 outline-none font-display text-sm font-extrabold tracking-widest uppercase text-stone-900"
                        />
                      </div>
                      <button
                        type="button"
                        disabled={connState !== 'connected' || joinCode.trim().length < 4}
                        onClick={() => {
                          soundEngine.unlock();
                          soundEngine.playClick();
                          setErrorMsg('');
                          multiplayerClient.joinRoom({
                            roomId: joinCode.trim().toUpperCase(),
                            playerId: progress.id,
                            name: progress.username,
                            roosterId: selectedHero,
                            skinId: effectiveSkin,
                          });
                        }}
                        className="w-full py-2.5 px-3 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-white font-display text-sm font-extrabold border-2 border-stone-900 shadow-[0_2px_0_#1c1917] cursor-pointer whitespace-nowrap"
                      >
                        Vào Phòng
                      </button>
                    </div>
                  </div>
                </div>
              </section>

              {/* Right: Quick Hero & Skin & Map Pre-Picker */}
              <section className="rounded-3xl bg-stone-950/85 border-2 border-stone-700 p-5 text-amber-100 space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-18 h-18 rounded-2xl bg-amber-100 border-2 border-cyan-400 flex items-center justify-center shrink-0">
                    <RoosterPreview
                      rooster={ROOSTER_MAP[selectedHero]}
                      skinId={effectiveSkin}
                      size={66}
                      animate={true}
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-extrabold text-cyan-300">
                      {ROOSTER_MAP[selectedHero].roleLabel} · {ROOSTER_MAP[selectedHero].element}
                    </div>
                    <div className="font-display text-xl font-extrabold text-white truncate">
                      {ROOSTER_MAP[selectedHero].name}
                    </div>
                    <div className="text-xs text-amber-300 truncate">
                      Trang phục: {getSkinById(selectedHero, effectiveSkin).name}
                    </div>
                  </div>
                </div>

                <div>
                  <div className="text-xs font-extrabold text-cyan-200 mb-1.5">Chọn Chiến Kê</div>
                  <div className="grid grid-cols-3 gap-2">
                    {ROOSTERS.map((r) => {
                      const active = r.id === selectedHero;
                      return (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => handleChooseHero(r.id)}
                          className={`rounded-xl border-2 p-2 flex flex-col items-center text-center transition-all cursor-pointer ${
                            active
                              ? 'bg-cyan-400/20 border-cyan-400 text-white'
                              : 'bg-stone-900 border-stone-700 text-stone-300 hover:bg-stone-800'
                          }`}
                        >
                          <RoosterPreview
                            rooster={r}
                            skinId={progress.equippedSkins?.[r.id]}
                            size={44}
                            animate={active}
                          />
                          <div className="font-display text-[11px] font-extrabold truncate w-full mt-1">
                            {r.name}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-extrabold text-cyan-200 mb-1.5 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                    <span>Chọn Trang Phục</span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {skinsForHero.map((sk) => {
                      const owned = unlockedSkinsForHero.includes(sk.id);
                      const active = effectiveSkin === sk.id;
                      return (
                        <button
                          key={sk.id}
                          type="button"
                          disabled={!owned}
                          onClick={() => handleChooseSkin(sk.id)}
                          className={`px-2 py-2 rounded-xl border text-[11px] font-bold truncate cursor-pointer ${
                            active
                              ? 'bg-amber-400 text-stone-950 border-stone-950 font-extrabold'
                              : owned
                                ? 'bg-stone-900 text-amber-100 border-stone-700 hover:bg-stone-800'
                                : 'bg-stone-900/50 text-stone-500 border-stone-800 opacity-60 cursor-not-allowed'
                          }`}
                        >
                          {owned ? sk.name.split(' ').slice(0, 2).join(' ') : 'Chưa mở'}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-extrabold text-cyan-200 mb-1.5 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Bản Đồ Ưu Tiên Khi Tạo Phòng</span>
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {ARENA_MAPS.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => handleChooseMap(m.id)}
                        className={`py-1.5 px-1 rounded-xl border text-center cursor-pointer ${
                          selectedMap === m.id
                            ? 'bg-cyan-400 text-stone-950 border-stone-950 font-extrabold'
                            : 'bg-stone-900 text-stone-300 border-stone-700'
                        }`}
                      >
                        <div className="font-display text-[10px] truncate">
                          {m.englishName.replace(' ARENA', '')}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </section>
            </div>
          ) : (
            /* ===================== INSIDE LIVE ONLINE ROOM ===================== */
            <div className="space-y-4">
              {/* Room Banner */}
              <div className="rounded-2xl bg-stone-950/90 border-2 border-cyan-400/60 p-4 flex flex-wrap items-center justify-between gap-3 text-white">
                <div className="flex items-center gap-3">
                  <div className="px-3.5 py-2 rounded-xl bg-cyan-500/20 border border-cyan-400">
                    <div className="text-[10px] font-bold text-cyan-300">MÃ PHÒNG ĐẤU</div>
                    <div className="font-display text-2xl font-extrabold tracking-widest text-white">
                      {room.roomId}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyCode(room.roomId)}
                    className="px-3 py-2 rounded-xl bg-stone-800 hover:bg-stone-700 border border-stone-600 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedCode ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                    <span>{copiedCode ? 'Đã sao chép' : 'Sao chép mã'}</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    multiplayerClient.leaveRoom();
                  }}
                  className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white border-2 border-stone-950 text-xs font-extrabold cursor-pointer"
                >
                  Rời Phòng
                </button>
              </div>

              {/* 2-Player Room Matchup Cards */}
              <div className={`grid gap-4 ${isDesktop ? 'grid-cols-2' : 'grid-cols-1'}`}>
                {[
                  {label: 'CHỦ PHÒNG (P1)', slot: hostPlayer, accent: 'border-emerald-400'},
                  {label: 'THÁCH ĐẤU (P2)', slot: guestPlayer, accent: 'border-rose-400'},
                ].map(({label, slot, accent}) => {
                  const hero = slot ? ROOSTER_MAP[slot.roosterId] : null;
                  const isMe = slot?.role === room.yourRole;
                  return (
                    <div
                      key={label}
                      className={`rounded-3xl bg-stone-950/85 border-2 ${accent} p-4 flex items-center justify-between gap-3 text-white`}
                    >
                      {slot && hero ? (
                        <>
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-18 h-18 rounded-2xl bg-amber-50 border-2 border-stone-900 flex items-center justify-center shrink-0">
                              <RoosterPreview
                                rooster={hero}
                                skinId={slot.skinId}
                                size={66}
                                animate={true}
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="text-[10px] font-extrabold text-cyan-300">
                                {label} {isMe ? '· BẠN' : ''}
                              </div>
                              <div className="font-display text-xl font-extrabold truncate">
                                {slot.name}
                              </div>
                              <div className="text-xs text-amber-300 truncate">
                                {hero.name} · {getSkinById(hero.id, slot.skinId).name}
                              </div>
                            </div>
                          </div>
                          <span
                            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border shrink-0 ${
                              slot.ready
                                ? 'bg-emerald-500 text-stone-950 border-emerald-300'
                                : 'bg-stone-800 text-amber-200 border-stone-600'
                            }`}
                          >
                            {slot.ready ? 'SẴN SÀNG' : 'CHƯA SẴN SÀNG'}
                          </span>
                        </>
                      ) : (
                        <div className="w-full py-6 text-center text-sm font-bold text-stone-400 flex items-center justify-center gap-2">
                          <Loader2 className="w-4 h-4 animate-spin text-cyan-400" />
                          <span>Đang chờ đối thủ nhập mã phòng {room.roomId}...</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Hero, Skin & Map Controls in Room */}
              <div className="rounded-3xl bg-stone-950/85 border-2 border-stone-700 p-4 space-y-3 text-white">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-extrabold text-cyan-200">
                    Đổi Chiến Kê & Trang Phục Trong Phòng
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {skinsForHero.map((sk) => {
                      const owned = unlockedSkinsForHero.includes(sk.id);
                      const active = effectiveSkin === sk.id;
                      return (
                        <button
                          key={sk.id}
                          type="button"
                          disabled={!owned}
                          onClick={() => handleChooseSkin(sk.id)}
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${
                            active
                              ? 'bg-amber-400 text-stone-950 border-stone-950 font-extrabold'
                              : owned
                                ? 'bg-stone-900 text-amber-100 border-stone-700'
                                : 'bg-stone-900/40 text-stone-500 border-stone-800 opacity-50'
                          }`}
                        >
                          {sk.name.split(' ').slice(0, 2).join(' ')}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {ROOSTERS.map((r) => {
                    const active = r.id === selectedHero;
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => handleChooseHero(r.id)}
                        className={`rounded-xl border-2 p-2 flex flex-col items-center cursor-pointer ${
                          active
                            ? 'bg-cyan-500/20 border-cyan-400'
                            : 'bg-stone-900 border-stone-700 hover:bg-stone-800'
                        }`}
                      >
                        <RoosterPreview
                          rooster={r}
                          skinId={progress.equippedSkins?.[r.id]}
                          size={44}
                          animate={active}
                        />
                        <div className="font-display text-[11px] font-extrabold truncate w-full text-center mt-1">
                          {r.name}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Map Strip */}
                <div className="pt-2 border-t border-stone-800">
                  <div className="text-xs font-extrabold text-cyan-200 mb-1.5">
                    Bản Đồ: {ARENA_MAPS.find((m) => m.id === room.mapId)?.name}{' '}
                    {!isHost && '(Chủ phòng chọn)'}
                  </div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {ARENA_MAPS.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        disabled={!isHost}
                        onClick={() => handleChooseMap(m.id)}
                        className={`py-1.5 px-1 rounded-xl border text-center cursor-pointer disabled:cursor-default ${
                          room.mapId === m.id
                            ? 'bg-amber-400 text-stone-950 border-stone-950 font-extrabold'
                            : 'bg-stone-900 text-stone-300 border-stone-700'
                        }`}
                      >
                        <div className="font-display text-[10px] truncate">
                          {m.englishName.replace(' ARENA', '')}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Ready / Start CTA */}
              <div className="flex flex-wrap items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.unlock();
                    soundEngine.playClick();
                    multiplayerClient.toggleReady(!mySlot?.ready);
                  }}
                  className={`flex-1 sm:flex-none sm:min-w-[220px] py-3.5 px-6 rounded-2xl font-display text-lg font-extrabold border-3 border-stone-900 shadow-[0_4px_0_#000] flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap ${
                    mySlot?.ready
                      ? 'bg-amber-400 text-stone-950'
                      : 'bg-emerald-500 hover:bg-emerald-400 text-white'
                  }`}
                >
                  <Check className="w-5 h-5" />
                  <span>{mySlot?.ready ? 'Đã Sẵn Sàng (Nhấn để hủy)' : 'Sẵn Sàng Chiến Đấu'}</span>
                </button>

                {isHost && guestPlayer && guestPlayer.ready && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.unlock();
                      soundEngine.playClick();
                      multiplayerClient.startMatch();
                    }}
                    className="flex-1 sm:flex-none sm:min-w-[220px] py-3.5 px-6 rounded-2xl bg-gradient-to-b from-cyan-400 to-blue-600 text-white font-display text-lg font-extrabold border-3 border-stone-900 shadow-[0_4px_0_#000] flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <Swords className="w-5 h-5" />
                    <span>Bắt Đầu Ngay</span>
                    <Play className="w-4 h-4 fill-current" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
