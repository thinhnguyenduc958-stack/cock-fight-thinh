import {useEffect, useRef} from 'react';
import {getRoosterWithSkin} from '../data/skins';
import {drawTopDownRooster} from '../game/renderer';
import {RoosterDefinition} from '../types/game';

interface RoosterPreviewProps {
  rooster: RoosterDefinition;
  skinId?: string;
  size?: number;
  animate?: boolean;
  locked?: boolean;
  className?: string;
}

export function RoosterPreview({
  rooster,
  skinId,
  size = 92,
  animate = true,
  locked = false,
  className = '',
}: RoosterPreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const skinnedRooster = getRoosterWithSkin(rooster, skinId);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;

    let rafId = 0;
    let start = performance.now();

    const renderFrame = (now: number) => {
      const t = (now - start) / 1000;
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, size, size);

      if (locked) {
        ctx.filter = 'grayscale(0.85) brightness(0.65)';
      }

      const angle = animate ? -Math.PI / 2 + Math.sin(t * 1.8) * 0.25 : -Math.PI / 2;
      const walkCycle = animate ? t * 4.5 : 0;

      const isAtk = animate && Math.sin(t * 2.4) > 0.85;
      drawTopDownRooster(ctx, skinnedRooster, {
        x: size / 2,
        y: size / 2 + 2,
        angle,
        radius: size * 0.28,
        walkCycle,
        isAttacking: isAtk,
        isHitFlash: false,
        isShielded: false,
        isStealth: false,
        isPlayer: true,
        squashFactor: 0,
        elapsedTime: animate ? t : 0,
        animState: isAtk ? 'attack' : 'idle',
      });

      ctx.restore();
      if (animate) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [skinnedRooster, size, animate, locked]);

  return (
    <canvas
      ref={canvasRef}
      style={{width: size, height: size}}
      className={className}
      aria-label={rooster.name}
    />
  );
}
