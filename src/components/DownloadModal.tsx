import {useRef} from 'react';
import {CheckCircle2, Download, Share, Smartphone, WifiOff, X} from 'lucide-react';
import {soundEngine} from '../audio/soundEngine';
import {useKeyboardNavigation} from '../hooks/useKeyboardNavigation';
import {BrowserPlatform} from '../hooks/usePWAInstall';

interface DownloadModalProps {
  open: boolean;
  onClose: () => void;
  isInstallable: boolean;
  isInstalled: boolean;
  platform: BrowserPlatform;
  isEmbedded: boolean;
  onTriggerInstall: () => Promise<boolean>;
}

export function DownloadModal({
  open,
  onClose,
  isInstallable,
  isInstalled,
  platform,
  isEmbedded,
  onTriggerInstall,
}: DownloadModalProps) {
  const modalRef = useRef<HTMLDivElement>(null);

  useKeyboardNavigation({
    containerRef: modalRef,
    active: open,
    onBack: onClose,
  });

  if (!open) return null;

  return (
    <div
      ref={modalRef}
      className="absolute inset-0 z-50 bg-stone-950/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="w-full max-w-sm rounded-3xl bg-[#FEF3C7] border-3 border-stone-900 shadow-[0_8px_0_#1c1917] p-5 text-stone-900 relative">
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onClose();
          }}
          aria-label="Đóng"
          className="absolute top-3.5 right-3.5 w-9 h-9 rounded-xl bg-white border-2 border-stone-900 flex items-center justify-center active:translate-y-0.5"
        >
          <X className="w-4.5 h-4.5" />
        </button>

        {/* App Header */}
        <div className="flex items-center gap-3.5 mb-4 pr-8">
          <img
            src="/pwa-192x192.png"
            alt="Rooster Arena Icon"
            className="w-16 h-16 rounded-2xl border-2 border-stone-900 shadow-sm shrink-0"
          />
          <div>
            <h2 className="font-display text-xl font-extrabold leading-tight">
              ROOSTER ARENA
            </h2>
            <p className="text-xs font-semibold text-stone-600 mt-0.5">
              Cài đặt ứng dụng PWA · Chơi mượt cả khi ngoại tuyến
            </p>
          </div>
        </div>

        {/* Offline Capability Notice */}
        <div className="rounded-2xl bg-emerald-100 border border-emerald-400 p-3 mb-4 flex items-start gap-2.5 text-xs text-emerald-950">
          <WifiOff className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
          <div>
            <span className="font-extrabold">Hỗ trợ chơi Offline: </span>
            <span>
              Tài nguyên game và dữ liệu chiến kê được lưu cache an toàn trên thiết bị sau khi cài đặt.
            </span>
          </div>
        </div>

        {isInstalled ? (
          <div className="rounded-2xl bg-white border-2 border-emerald-500 p-4 text-center space-y-2">
            <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
            <div className="font-display text-base font-extrabold text-emerald-800">
              Game đã được cài đặt trên thiết bị!
            </div>
            <p className="text-xs text-stone-600">
              Bạn đang mở Rooster Arena ở chế độ ứng dụng độc lập.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {isInstallable && (
              <button
                type="button"
                onClick={async () => {
                  soundEngine.playClick();
                  const accepted = await onTriggerInstall();
                  if (accepted) {
                    soundEngine.playPurchase();
                    onClose();
                  }
                }}
                className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-b from-emerald-400 to-emerald-600 text-white font-display text-lg font-extrabold border-2 border-stone-900 shadow-[0_4px_0_#1c1917] flex items-center justify-center gap-2 active:translate-y-0.5"
              >
                <Download className="w-5 h-5" />
                <span>Cài Đặt Lên Màn Hình Chính</span>
              </button>
            )}

            {/* Browser-specific instructions */}
            <div className="rounded-2xl bg-white border-2 border-amber-300 p-3.5 text-xs space-y-2">
              <div className="flex items-center gap-1.5 font-extrabold text-stone-900">
                <Smartphone className="w-4 h-4 text-orange-600" />
                <span>
                  {platform === 'ios'
                    ? 'Hướng dẫn cho iPhone / iPad (Safari)'
                    : platform === 'android'
                      ? 'Hướng dẫn cho Android (Chrome)'
                      : 'Hướng dẫn cài đặt trên trình duyệt'}
                </span>
              </div>

              {platform === 'ios' ? (
                <ol className="list-decimal list-inside space-y-1.5 text-stone-700 leading-relaxed">
                  <li>
                    Mở trang bằng trình duyệt <strong>Safari</strong>.
                  </li>
                  <li className="flex items-center gap-1 flex-wrap">
                    <span>1. Nhấn biểu tượng</span>
                    <Share className="w-3.5 h-3.5 inline text-sky-600" />
                    <strong>Chia sẻ (Share)</strong> ở thanh dưới cùng.
                  </li>
                  <li>
                    Chọn <strong>Thêm vào MH chính (Add to Home Screen)</strong> rồi nhấn{' '}
                    <strong>Thêm</strong>.
                  </li>
                </ol>
              ) : platform === 'android' ? (
                <ol className="list-decimal list-inside space-y-1.5 text-stone-700 leading-relaxed">
                  <li>
                    Nhấn nút <strong>Cài Đặt</strong> ở trên (hoặc mở menu <strong>⋮</strong> của Chrome).
                  </li>
                  <li>
                    Chọn <strong>Cài đặt ứng dụng / Thêm vào màn hình chính</strong>.
                  </li>
                  <li>Xác nhận để tạo biểu tượng ROOSTER ARENA trên điện thoại.</li>
                </ol>
              ) : (
                <ol className="list-decimal list-inside space-y-1.5 text-stone-700 leading-relaxed">
                  <li>
                    Mở game trên trình duyệt <strong>Chrome</strong> hoặc <strong>Edge</strong> (cửa sổ chính, không phải khung nhúng).
                  </li>
                  <li>
                    Nhấn biểu tượng <strong>Cài đặt (Install)</strong> trên thanh địa chỉ hoặc menu trình duyệt để lưu thành ứng dụng.
                  </li>
                </ol>
              )}

              {isEmbedded && (
                <p className="text-[11px] font-semibold text-amber-800 bg-amber-100 rounded-xl p-2 mt-1">
                  Lưu ý: Bạn đang xem trong khung nhúng. Để trình duyệt hiện hộp thoại cài đặt PWA, hãy mở liên kết game trực tiếp trên tab trình duyệt điện thoại.
                </p>
              )}
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onClose();
          }}
          className="mt-4 w-full py-2.5 rounded-xl bg-stone-200 text-stone-800 font-extrabold text-xs border-2 border-stone-900"
        >
          Đóng
        </button>
      </div>
    </div>
  );
}
