import { useEffect, useRef, type RefObject } from 'react';

interface UseKeyboardNavigationOptions {
  containerRef: RefObject<HTMLElement | null>;
  active?: boolean;
  onBack?: () => void;
  autoFocusFirst?: boolean;
  initialFocusSelector?: string;
  allowWASD?: boolean;
}

const FOCUSABLE_SELECTOR = [
  'button:not(:disabled)',
  '[role="button"]:not([aria-disabled="true"])',
  'a[href]',
  'input:not(:disabled)',
  'select:not(:disabled)',
  '[data-kb-item="true"]:not([aria-disabled="true"])',
].join(', ');

function isVisibleFocusable(el: HTMLElement): boolean {
  if (el.dataset.kbSkip === 'true') return false;
  if (el.getAttribute('aria-hidden') === 'true') return false;
  if (el.getClientRects().length === 0) return false;
  const style = window.getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden' || style.pointerEvents === 'none') {
    return false;
  }
  return true;
}

function getFocusableItems(container: HTMLElement | null): HTMLElement[] {
  if (!container) return [];
  const raw = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
  return raw.filter(isVisibleFocusable);
}

function findDirectionalNext(
  items: HTMLElement[],
  current: HTMLElement,
  dir: 'up' | 'down' | 'left' | 'right'
): HTMLElement | null {
  const curRect = current.getBoundingClientRect();
  const cx = curRect.left + curRect.width / 2;
  const cy = curRect.top + curRect.height / 2;

  let best: HTMLElement | null = null;
  let bestScore = Infinity;

  for (const item of items) {
    if (item === current) continue;
    const r = item.getBoundingClientRect();
    const ix = r.left + r.width / 2;
    const iy = r.top + r.height / 2;
    const dx = ix - cx;
    const dy = iy - cy;

    let primary = 0;
    let secondary = 0;

    if (dir === 'right') {
      if (dx <= 6) continue;
      primary = dx;
      secondary = Math.abs(dy);
    } else if (dir === 'left') {
      if (dx >= -6) continue;
      primary = -dx;
      secondary = Math.abs(dy);
    } else if (dir === 'down') {
      if (dy <= 6) continue;
      primary = dy;
      secondary = Math.abs(dx);
    } else {
      if (dy >= -6) continue;
      primary = -dy;
      secondary = Math.abs(dx);
    }

    const score = primary + secondary * 2.1;
    if (score < bestScore) {
      bestScore = score;
      best = item;
    }
  }

  return best;
}

export function useKeyboardNavigation({
  containerRef,
  active = true,
  onBack,
  autoFocusFirst = true,
  initialFocusSelector,
  allowWASD = true,
}: UseKeyboardNavigationOptions) {
  const focusedRef = useRef<HTMLElement | null>(null);
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;

  useEffect(() => {
    if (!active) return;

    const clearMarkers = () => {
      const container = containerRef.current;
      if (!container) return;
      container.querySelectorAll<HTMLElement>('[data-kb-focused="true"]').forEach((el) => {
        el.removeAttribute('data-kb-focused');
      });
    };

    const setFocusedElement = (el: HTMLElement | null) => {
      clearMarkers();
      focusedRef.current = el;
      if (!el) return;
      el.setAttribute('data-kb-focused', 'true');
      el.focus({ preventScroll: true });
      el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    };

    const ensureFocused = (): HTMLElement | null => {
      const items = getFocusableItems(containerRef.current);
      if (items.length === 0) return null;

      const activeEl = document.activeElement as HTMLElement | null;
      if (activeEl && items.includes(activeEl)) {
        focusedRef.current = activeEl;
        activeEl.setAttribute('data-kb-focused', 'true');
        return activeEl;
      }

      if (focusedRef.current && items.includes(focusedRef.current)) {
        return focusedRef.current;
      }

      const preferred = initialFocusSelector
        ? items.find((el) => el.matches(initialFocusSelector))
        : undefined;
      const target = preferred || items[0];
      setFocusedElement(target);
      return target;
    };

    const rafId = requestAnimationFrame(() => {
      if (!autoFocusFirst) return;
      const container = containerRef.current;
      if (!container) return;
      const items = getFocusableItems(container);
      if (items.length === 0) return;
      const activeEl = document.activeElement as HTMLElement | null;
      if (activeEl && items.includes(activeEl)) {
        setFocusedElement(activeEl);
        return;
      }
      const preferred = initialFocusSelector
        ? items.find((el) => el.matches(initialFocusSelector))
        : undefined;
      setFocusedElement(preferred || items[0]);
    });

    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      const container = containerRef.current;
      if (!container || !target || !container.contains(target)) return;
      const interactive = target.closest(FOCUSABLE_SELECTOR) as HTMLElement | null;
      if (interactive && isVisibleFocusable(interactive)) {
        clearMarkers();
        focusedRef.current = interactive;
      } else {
        clearMarkers();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const container = containerRef.current;
      if (!container) return;

      const targetEl = e.target as HTMLElement | null;
      const isTextInput =
        targetEl instanceof HTMLInputElement
          ? ['text', 'search', 'password', 'email', 'url', 'tel'].includes(targetEl.type)
          : targetEl instanceof HTMLTextAreaElement;

      if (e.code === 'Escape') {
        if (onBackRef.current) {
          e.preventDefault();
          onBackRef.current();
        }
        return;
      }

      const items = getFocusableItems(container);
      if (items.length === 0) return;

      if (e.code === 'Tab') {
        e.preventDefault();
        const current = ensureFocused();
        const idx = current ? items.indexOf(current) : -1;
        const nextIdx =
          idx === -1
            ? 0
            : (idx + (e.shiftKey ? -1 : 1) + items.length) % items.length;
        setFocusedElement(items[nextIdx]);
        return;
      }

      if (isTextInput) {
        return;
      }

      let dir: 'up' | 'down' | 'left' | 'right' | null = null;
      if (e.code === 'ArrowUp' || (allowWASD && e.code === 'KeyW')) dir = 'up';
      else if (e.code === 'ArrowDown' || (allowWASD && e.code === 'KeyS')) dir = 'down';
      else if (e.code === 'ArrowLeft' || (allowWASD && e.code === 'KeyA')) dir = 'left';
      else if (e.code === 'ArrowRight' || (allowWASD && e.code === 'KeyD')) dir = 'right';

      if (dir) {
        e.preventDefault();
        const current = ensureFocused();
        if (!current) return;
        const next = findDirectionalNext(items, current, dir);
        if (next) {
          setFocusedElement(next);
        } else {
          // Linear fallback along vertical/horizontal axis when no strict directional candidate exists
          const idx = items.indexOf(current);
          if (dir === 'down' || dir === 'right') {
            const fallback = items[(idx + 1) % items.length];
            if (fallback) setFocusedElement(fallback);
          } else {
            const fallback = items[(idx - 1 + items.length) % items.length];
            if (fallback) setFocusedElement(fallback);
          }
        }
        return;
      }

      if (e.code === 'Enter' || e.code === 'NumpadEnter') {
        const current = ensureFocused();
        if (!current) return;
        if (current instanceof HTMLSelectElement) return;
        if (current instanceof HTMLInputElement && current.type === 'range') return;
        e.preventDefault();
        current.click();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('pointerdown', handlePointerDown);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('pointerdown', handlePointerDown);
      clearMarkers();
    };
  }, [active, allowWASD, autoFocusFirst, containerRef, initialFocusSelector]);
}
