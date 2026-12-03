import {useEffect, useState} from 'react';
import {LayoutMode} from '../types/game';

export type ResolvedLayout = 'desktop' | 'mobile';

function detectAutoLayout(): ResolvedLayout {
  if (typeof window === 'undefined') return 'mobile';
  const width = window.innerWidth;
  const height = window.innerHeight;
  const hasCoarsePointer =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;

  // Treat large landscape viewports without primary coarse touch (or tablets >= 900px wide landscape) as desktop
  if (width >= 900 && width > height * 1.05) {
    return 'desktop';
  }
  if (!hasCoarsePointer && width >= 820 && height >= 540) {
    return 'desktop';
  }
  return 'mobile';
}

export function useDeviceLayout(layoutMode: LayoutMode): {
  resolvedLayout: ResolvedLayout;
  autoDetected: ResolvedLayout;
} {
  const [autoDetected, setAutoDetected] = useState<ResolvedLayout>(() => detectAutoLayout());

  useEffect(() => {
    const update = () => {
      setAutoDetected(detectAutoLayout());
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  const resolvedLayout: ResolvedLayout =
    layoutMode === 'auto' ? autoDetected : layoutMode;

  return {resolvedLayout, autoDetected};
}

export function isTextInputFocused(target?: EventTarget | null): boolean {
  const el = (target || (typeof document !== 'undefined' ? document.activeElement : null)) as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName?.toLowerCase();
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return true;
  if (el.isContentEditable) return true;
  return false;
}
