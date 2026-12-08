import {
  ArenaMapId,
  Fighter,
  FighterAnimState,
  HazardZone,
  Projectile,
  RoosterDefinition,
  ShadowClone,
  TelegraphEffect,
} from '../types/game';
import {
  ARENA_CENTER_X,
  ARENA_CENTER_Y,
  ARENA_RADIUS,
  ArenaWorld,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './engine';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, r);
    return;
  }
  const radius = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawHayBale(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  drawRoundedRect(ctx, -26, -15, 56, 36, 8);
  ctx.fill();

  ctx.fillStyle = '#EAB308';
  ctx.strokeStyle = '#92400E';
  ctx.lineWidth = 2.5;
  drawRoundedRect(ctx, -28, -18, 56, 36, 7);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#CA8A04';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-12, -18);
  ctx.lineTo(-12, 18);
  ctx.moveTo(12, -18);
  ctx.lineTo(12, 18);
  ctx.stroke();
  ctx.restore();
}

function drawBarrel(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.arc(3, 5, 22, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#9A3412';
  ctx.strokeStyle = '#431407';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, 21, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#B45309';
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 18, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawAmbientMapEffects(
  ctx: CanvasRenderingContext2D,
  mapId: ArenaMapId,
  quality: ArenaWorld['quality'],
  time: number
): void {
  if (quality === 'low') return;
  const count = quality === 'high' ? 14 : 7;

  ctx.save();
  if (mapId === 'volcanic') {
    for (let i = 0; i < count; i++) {
      const x = (i * 97 + time * 24) % WORLD_WIDTH;
      const y = WORLD_HEIGHT - ((i * 73 + time * 48) % WORLD_HEIGHT);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(251, 146, 60, 0.42)' : 'rgba(250, 204, 21, 0.36)';
      ctx.beginPath();
      ctx.arc(x, y, 2.2 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (mapId === 'ice') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    for (let i = 0; i < count; i++) {
      const x = (((i * 89 + Math.sin(time + i) * 28) % WORLD_WIDTH) + WORLD_WIDTH) % WORLD_WIDTH;
      const y = (i * 61 + time * 36) % WORLD_HEIGHT;
      ctx.beginPath();
      ctx.arc(x, y, 2 + (i % 2.5), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (mapId === 'thunder') {
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.24)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < count; i++) {
      const x = (i * 113 + time * 95) % WORLD_WIDTH;
      const y = (i * 79 + time * 260) % WORLD_HEIGHT;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 6, y + 16);
      ctx.stroke();
    }
  } else if (mapId === 'legendary') {
    for (let i = 0; i < count; i++) {
      const x = (((i * 103 + Math.sin(time * 1.4 + i) * 22) % WORLD_WIDTH) + WORLD_WIDTH) % WORLD_WIDTH;
      const y = (i * 67 + time * 30) % WORLD_HEIGHT;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(250, 204, 21, 0.38)' : 'rgba(244, 63, 94, 0.3)';
      ctx.fillRect(x, y, 5, 3);
    }
  } else {
    ctx.fillStyle = 'rgba(254, 249, 195, 0.34)';
    for (let i = 0; i < count; i++) {
      const x = (i * 93 + time * 14) % WORLD_WIDTH;
      const y = (((i * 71 + Math.sin(time + i) * 18) % WORLD_HEIGHT) + WORLD_HEIGHT) % WORLD_HEIGHT;
      ctx.beginPath();
      ctx.arc(x, y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

const BG_CACHE_PAD = 40;
const staticArenaCache = new Map<ArenaMapId, HTMLCanvasElement>();

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

function drawStaticArenaLayer(
  ctx: CanvasRenderingContext2D,
  mapId: ArenaMapId
): void {
  const outerGrad = ctx.createRadialGradient(
    ARENA_CENTER_X,
    ARENA_CENTER_Y,
    ARENA_RADIUS * 0.85,
    ARENA_CENTER_X,
    ARENA_CENTER_Y,
    WORLD_HEIGHT * 0.72
  );

  if (mapId === 'volcanic') {
    outerGrad.addColorStop(0, '#571B0C');
    outerGrad.addColorStop(0.65, '#3B1209');
    outerGrad.addColorStop(1, '#1C0A05');
  } else if (mapId === 'thunder') {
    outerGrad.addColorStop(0, '#1E293B');
    outerGrad.addColorStop(0.65, '#0F172A');
    outerGrad.addColorStop(1, '#020617');
  } else if (mapId === 'ice') {
    outerGrad.addColorStop(0, '#0E7490');
    outerGrad.addColorStop(0.65, '#0C4A6E');
    outerGrad.addColorStop(1, '#082F49');
  } else if (mapId === 'legendary') {
    outerGrad.addColorStop(0, '#7F1D1D');
    outerGrad.addColorStop(0.65, '#450A0A');
    outerGrad.addColorStop(1, '#260505');
  } else {
    outerGrad.addColorStop(0, '#4D7C0F');
    outerGrad.addColorStop(0.65, '#3F6212');
    outerGrad.addColorStop(1, '#2C4A12');
  }
  ctx.fillStyle = outerGrad;
  ctx.fillRect(-BG_CACHE_PAD, -BG_CACHE_PAD, WORLD_WIDTH + BG_CACHE_PAD * 2, WORLD_HEIGHT + BG_CACHE_PAD * 2);

  if (mapId === 'farm') {
    drawHayBale(ctx, 84, 118, -0.35);
    drawHayBale(ctx, 636, 118, 0.35);
    drawBarrel(ctx, 82, 704);
    drawBarrel(ctx, 638, 704);
  } else if (mapId === 'ice') {
    for (const [ix, iy] of [[78, 114], [642, 114], [78, 706], [642, 706]]) {
      ctx.fillStyle = '#BAE6FD';
      ctx.strokeStyle = '#0369A1';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ix, iy - 24);
      ctx.lineTo(ix + 18, iy);
      ctx.lineTo(ix, iy + 24);
      ctx.lineTo(ix - 18, iy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.save();
  ctx.strokeStyle =
    mapId === 'volcanic'
      ? 'rgba(124, 45, 18, 0.55)'
      : mapId === 'thunder'
        ? 'rgba(30, 58, 138, 0.45)'
        : mapId === 'ice'
          ? 'rgba(14, 116, 144, 0.45)'
          : mapId === 'legendary'
            ? 'rgba(180, 83, 9, 0.55)'
            : 'rgba(120, 53, 15, 0.45)';
  ctx.lineWidth = 28;
  ctx.beginPath();
  ctx.arc(ARENA_CENTER_X, ARENA_CENTER_Y, ARENA_RADIUS + 46, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.beginPath();
  ctx.arc(ARENA_CENTER_X, ARENA_CENTER_Y + 6, ARENA_RADIUS + 20, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle =
    mapId === 'volcanic'
      ? '#44403C'
      : mapId === 'thunder'
        ? '#1E293B'
        : mapId === 'ice'
          ? '#0284C7'
          : mapId === 'legendary'
            ? '#B45309'
            : '#78350F';
  ctx.beginPath();
  ctx.arc(ARENA_CENTER_X, ARENA_CENTER_Y, ARENA_RADIUS + 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = mapId === 'legendary' ? '#FDE047' : '#1C1917';
  ctx.lineWidth = 4;
  ctx.stroke();

  const floorGrad = ctx.createRadialGradient(
    ARENA_CENTER_X,
    ARENA_CENTER_Y - 30,
    40,
    ARENA_CENTER_X,
    ARENA_CENTER_Y,
    ARENA_RADIUS
  );

  if (mapId === 'volcanic') {
    floorGrad.addColorStop(0, '#9A3412');
    floorGrad.addColorStop(0.6, '#7C2D12');
    floorGrad.addColorStop(0.95, '#431407');
    floorGrad.addColorStop(1, '#292524');
  } else if (mapId === 'thunder') {
    floorGrad.addColorStop(0, '#475569');
    floorGrad.addColorStop(0.6, '#334155');
    floorGrad.addColorStop(0.95, '#1E293B');
    floorGrad.addColorStop(1, '#0F172A');
  } else if (mapId === 'ice') {
    floorGrad.addColorStop(0, '#F0F9FF');
    floorGrad.addColorStop(0.6, '#BAE6FD');
    floorGrad.addColorStop(0.95, '#7DD3FC');
    floorGrad.addColorStop(1, '#38BDF8');
  } else if (mapId === 'legendary') {
    floorGrad.addColorStop(0, '#FFFBEB');
    floorGrad.addColorStop(0.58, '#FDE68A');
    floorGrad.addColorStop(0.94, '#D97706');
    floorGrad.addColorStop(1, '#92400E');
  } else {
    floorGrad.addColorStop(0, '#FDE68A');
    floorGrad.addColorStop(0.55, '#FCD34D');
    floorGrad.addColorStop(0.92, '#D97706');
    floorGrad.addColorStop(1, '#B45309');
  }

  ctx.fillStyle = floorGrad;
  ctx.beginPath();
  ctx.arc(ARENA_CENTER_X, ARENA_CENTER_Y, ARENA_RADIUS, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle =
    mapId === 'thunder'
      ? 'rgba(56, 189, 248, 0.35)'
      : mapId === 'volcanic'
        ? 'rgba(251, 146, 60, 0.35)'
        : mapId === 'ice'
          ? 'rgba(2, 132, 199, 0.3)'
          : 'rgba(146, 64, 14, 0.35)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(ARENA_CENTER_X, ARENA_CENTER_Y, ARENA_RADIUS - 22, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle =
    mapId === 'thunder'
      ? 'rgba(125, 211, 252, 0.25)'
      : mapId === 'ice'
        ? 'rgba(14, 165, 233, 0.25)'
        : 'rgba(180, 83, 9, 0.25)';
  ctx.lineWidth = 3;
  ctx.setLineDash([14, 12]);
  ctx.beginPath();
  ctx.arc(ARENA_CENTER_X, ARENA_CENTER_Y, 108, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle =
    mapId === 'thunder'
      ? 'rgba(56, 189, 248, 0.14)'
      : mapId === 'volcanic'
        ? 'rgba(249, 115, 22, 0.18)'
        : 'rgba(180, 83, 9, 0.15)';
  ctx.beginPath();
  ctx.arc(ARENA_CENTER_X, ARENA_CENTER_Y, 44, 0, Math.PI * 2);
  ctx.fill();

  const postCount = 16;
  for (let i = 0; i < postCount; i++) {
    const a = (i / postCount) * Math.PI * 2;
    const px = ARENA_CENTER_X + Math.cos(a) * (ARENA_RADIUS + 10);
    const py = ARENA_CENTER_Y + Math.sin(a) * (ARENA_RADIUS + 10);

    ctx.fillStyle = '#1C1917';
    ctx.beginPath();
    ctx.arc(px, py, 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle =
      mapId === 'ice'
        ? '#38BDF8'
        : mapId === 'thunder'
          ? '#6366F1'
          : mapId === 'legendary'
            ? '#FACC15'
            : '#B45309';
    ctx.beginPath();
    ctx.arc(px, py - 1.5, 7, 0, Math.PI * 2);
    ctx.fill();
  }
}

function getStaticArenaCanvas(mapId: ArenaMapId): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const cached = staticArenaCache.get(mapId);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = WORLD_WIDTH + BG_CACHE_PAD * 2;
  canvas.height = WORLD_HEIGHT + BG_CACHE_PAD * 2;
  const cctx = canvas.getContext('2d');
  if (!cctx) return null;

  cctx.save();
  cctx.translate(BG_CACHE_PAD, BG_CACHE_PAD);
  drawStaticArenaLayer(cctx, mapId);
  cctx.restore();
  staticArenaCache.set(mapId, canvas);
  return canvas;
}

export function drawArenaBackground(
  ctx: CanvasRenderingContext2D,
  quality: ArenaWorld['quality'],
  time: number,
  mapId: ArenaMapId = 'farm',
  crowdExcitementTimer = 0
): void {
  const staticCanvas = getStaticArenaCanvas(mapId);
  if (staticCanvas) {
    ctx.drawImage(staticCanvas, -BG_CACHE_PAD, -BG_CACHE_PAD);
  } else {
    drawStaticArenaLayer(ctx, mapId);
  }

  if (mapId === 'volcanic') {
    for (const [lx, ly] of [[78, 112], [642, 112], [78, 708], [642, 708]]) {
      const pulse = 0.75 + Math.sin(time * 3 + lx) * 0.2;
      ctx.fillStyle = `rgba(249, 115, 22, ${0.42 * pulse})`;
      ctx.beginPath();
      ctx.arc(lx, ly, 42, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(lx, ly, 16, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const spectatorCount = quality === 'low' ? 12 : 20;
  const ringRadius = ARENA_RADIUS + 46;
  const cheerSpeed = crowdExcitementTimer > 0 ? 15 : 4.2;
  const cheerAmp = crowdExcitementTimer > 0 ? 5.5 : 2.0;
  const shirtColors =
    mapId === 'volcanic'
      ? ['#FB923C', '#FACC15', '#EF4444', '#FDBA74']
      : mapId === 'thunder'
        ? ['#38BDF8', '#A78BFA', '#FDE047', '#60A5FA']
        : mapId === 'ice'
          ? ['#67E8F9', '#BAE6FD', '#F472B6', '#FFFFFF']
          : mapId === 'legendary'
            ? ['#FACC15', '#EF4444', '#FDE047', '#FB923C']
            : ['#EF4444', '#38BDF8', '#FACC15', '#4ADE80', '#FB923C'];

  for (let i = 0; i < spectatorCount; i++) {
    const a = (i / spectatorCount) * Math.PI * 2 + 0.14;
    const bounce = Math.abs(Math.sin(time * cheerSpeed + i * 1.3)) * cheerAmp;
    const sx = ARENA_CENTER_X + Math.cos(a) * ringRadius;
    const sy = ARENA_CENTER_Y + Math.sin(a) * ringRadius - bounce;

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(a + Math.PI);

    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.arc(0, 3 + bounce * 0.4, 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = shirtColors[i % shirtColors.length];
    ctx.strokeStyle = '#1C1917';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.moveTo(7, -3);
    ctx.lineTo(12, 0);
    ctx.lineTo(7, 3);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.arc(-1, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  drawAmbientMapEffects(ctx, mapId, quality, time);
}

function drawHexShieldBubble(
  ctx: CanvasRenderingContext2D,
  radius: number,
  time: number,
  shieldRatio: number,
  shieldHitTimer: number,
  shieldHitAngle: number,
  quality: ArenaWorld['quality']
): void {
  const shieldR = radius + 16;
  const expiring = shieldRatio < 0.22;
  const flicker = expiring ? 0.55 + Math.sin(time * 42) * 0.35 : 1;

  ctx.save();
  ctx.globalAlpha = Math.max(0.25, flicker);

  const domeGrad = ctx.createRadialGradient(0, -shieldR * 0.25, 4, 0, 0, shieldR);
  domeGrad.addColorStop(0, 'rgba(191, 219, 254, 0.08)');
  domeGrad.addColorStop(0.68, 'rgba(59, 130, 246, 0.2)');
  domeGrad.addColorStop(1, 'rgba(96, 165, 250, 0.48)');
  ctx.fillStyle = domeGrad;
  ctx.beginPath();
  ctx.arc(0, 0, shieldR, 0, Math.PI * 2);
  ctx.fill();

  if (quality !== 'low') {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, shieldR - 1, 0, Math.PI * 2);
    ctx.clip();

    ctx.strokeStyle = 'rgba(147, 197, 253, 0.42)';
    ctx.lineWidth = 1.25;
    const hexR = 11;
    const dx = hexR * 1.5;
    const dy = hexR * Math.sqrt(3);
    const drift = (time * 16) % dx;

    ctx.beginPath();
    for (let col = -4; col <= 4; col++) {
      for (let row = -3; row <= 3; row++) {
        const cx = col * dx - drift;
        const cy = row * dy + (col % 2 !== 0 ? dy * 0.5 : 0);
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI) / 3;
          const px = cx + Math.cos(a) * hexR;
          const py = cy + Math.sin(a) * hexR;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  ctx.strokeStyle = expiring ? '#FACC15' : '#60A5FA';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, shieldR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.05, shieldRatio));
  ctx.stroke();

  if (shieldHitTimer > 0) {
    const hitProgress = Math.min(1, shieldHitTimer / 0.28);
    const hx = Math.cos(shieldHitAngle) * shieldR;
    const hy = Math.sin(shieldHitAngle) * shieldR;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(224, 242, 254, ${0.85 * hitProgress})`;
    ctx.beginPath();
    ctx.arc(hx, hy, 14 * hitProgress + 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Distinct 2D Cartoon Fantasy Rooster Renderer with Rooster-Specific Silhouettes & Full State Animations.
 */
export function drawTopDownRooster(
  ctx: CanvasRenderingContext2D,
  rooster: RoosterDefinition,
  options: {
    x: number;
    y: number;
    angle: number;
    radius: number;
    walkCycle: number;
    isAttacking: boolean;
    isHitFlash: boolean;
    hitFlashColor?: string;
    isShielded: boolean;
    shieldRatio?: number;
    shieldHitTimer?: number;
    shieldHitAngle?: number;
    isStealth: boolean;
    isPlayer: boolean;
    squashFactor: number;
    scale?: number;
    isChargingFire?: boolean;
    isFireDashing?: boolean;
    isWindSpinning?: boolean;
    spinAngle?: number;
    elapsedTime?: number;
    quality?: ArenaWorld['quality'];
    animState?: FighterAnimState;
  }
): void {
  const {
    x,
    y,
    angle,
    radius,
    walkCycle,
    isAttacking,
    isHitFlash,
    hitFlashColor = '#FFFFFF',
    isShielded,
    shieldRatio = 1,
    shieldHitTimer = 0,
    shieldHitAngle = 0,
    isStealth,
    isPlayer,
    squashFactor,
    scale = 1,
    isChargingFire = false,
    isFireDashing = false,
    isWindSpinning = false,
    spinAngle = angle,
    elapsedTime = 0,
    quality = 'high',
    animState = isAttacking ? 'attack' : 'idle',
  } = options;

  const p = rooster.palette;
  const rid = rooster.id;
  const isVictory = animState === 'victory';
  const isDefeat = animState === 'defeat';
  const isRun = animState === 'run';
  const isSkill = animState === 'skill';

  const idleBreath = Math.sin(elapsedTime * 3.8) * 0.035;
  const victoryHop = isVictory ? Math.abs(Math.sin(elapsedTime * 9)) * 7 : 0;
  const wobble = isDefeat ? 0.35 : Math.sin(walkCycle + elapsedTime * 2.2) * (isRun ? 0.16 : 0.06);
  const wingSpread = isWindSpinning
    ? 0.78
    : isVictory
      ? 0.55 + Math.sin(elapsedTime * 16) * 0.22
      : isSkill
        ? 0.62
        : isAttacking
          ? 0.52
          : isDefeat
            ? -0.18
            : isRun
              ? 0.18 + Math.abs(Math.sin(walkCycle)) * 0.26
              : 0.12 + Math.sin(elapsedTime * 3) * 0.05;

  ctx.save();
  ctx.translate(x, y - victoryHop);
  ctx.scale(scale, scale);

  if (isStealth) {
    ctx.globalAlpha = 0.36;
  } else if (isDefeat) {
    ctx.globalAlpha = 0.82;
  }

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.beginPath();
  ctx.ellipse(2, 8 + victoryHop * 0.5, radius * 0.98, radius * 0.78, 0, 0, Math.PI * 2);
  ctx.fill();

  // Player / Enemy ground ring indicator
  ctx.strokeStyle = isPlayer ? 'rgba(34, 197, 94, 0.9)' : 'rgba(239, 68, 68, 0.88)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, radius + 6, 0, Math.PI * 2);
  ctx.stroke();

  const renderAngle = isWindSpinning ? spinAngle : angle;
  ctx.rotate(renderAngle);

  // Squash & stretch by combat state
  const sx = isChargingFire
    ? 0.82
    : isFireDashing
      ? 1.24
      : isDefeat
        ? 1.12
        : 1 + squashFactor * 0.16 + idleBreath;
  const sy = isChargingFire
    ? 1.18
    : isFireDashing
      ? 0.82
      : isDefeat
        ? 0.88
        : 1 - squashFactor * 0.14 - idleBreath * 0.7;
  ctx.scale(sx, sy);

  // Fire/Dash hot aura
  if (isFireDashing) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const flameGrad = ctx.createRadialGradient(radius * 0.5, 0, 4, 0, 0, radius * 1.65);
    flameGrad.addColorStop(0, 'rgba(254, 240, 138, 0.85)');
    flameGrad.addColorStop(0.5, 'rgba(249, 115, 22, 0.55)');
    flameGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
    ctx.fillStyle = flameGrad;
    ctx.beginPath();
    ctx.ellipse(radius * 0.2, 0, radius * 1.6, radius * 1.15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Animated Feet / Talons (visible stepping stride on run & forward claw kick on attack)
  const leftFootStride = isRun ? Math.sin(walkCycle) * 8 : isAttacking ? 8 : 0;
  const rightFootStride = isRun ? -Math.sin(walkCycle) * 8 : isAttacking ? -4 : 0;
  for (const [side, stride] of [
    [-1, leftFootStride],
    [1, rightFootStride],
  ] as const) {
    ctx.save();
    ctx.translate(radius * 0.12 + stride, side * radius * 0.44);
    ctx.fillStyle = isHitFlash ? hitFlashColor : rid === 'iron' ? '#94A3B8' : '#F59E0B';
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-4, -3);
    ctx.lineTo(10, -4 * side);
    ctx.lineTo(7, 0);
    ctx.lineTo(11, 3 * side);
    ctx.lineTo(-4, 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Rooster-Specific Tail Plumes
  ctx.save();
  ctx.rotate(wobble * 0.85);
  if (rid === 'pyro') {
    // 5 jagged flame plumes
    const angles = [-0.55, -0.28, 0, 0.28, 0.55];
    for (let i = 0; i < angles.length; i++) {
      ctx.save();
      ctx.rotate(angles[i]);
      ctx.fillStyle = isHitFlash ? hitFlashColor : i % 2 === 0 ? p.tail : p.accent;
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-radius * 0.55, 0);
      ctx.quadraticCurveTo(-radius * 1.1, -6, -radius * (1.42 - Math.abs(i - 2) * 0.12), 0);
      ctx.quadraticCurveTo(-radius * 1.1, 6, -radius * 0.55, 0);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  } else if (rid === 'volt') {
    // Jagged thunderbolt tail spines
    for (const s of [-0.36, 0, 0.36]) {
      ctx.save();
      ctx.rotate(s);
      ctx.fillStyle = isHitFlash ? hitFlashColor : s === 0 ? '#7DD3FC' : '#FDE047';
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-radius * 0.55, -4);
      ctx.lineTo(-radius * 1.05, -7);
      ctx.lineTo(-radius * 0.92, -1);
      ctx.lineTo(-radius * 1.45, 0);
      ctx.lineTo(-radius * 0.95, 5);
      ctx.lineTo(-radius * 0.55, 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  } else if (rid === 'iron') {
    // Riveted steel armored fan blades
    for (const s of [-0.42, 0, 0.42]) {
      ctx.save();
      ctx.rotate(s);
      ctx.fillStyle = isHitFlash ? hitFlashColor : s === 0 ? '#94A3B8' : '#475569';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2.2;
      drawRoundedRect(ctx, -radius * 1.24, -4.5, radius * 0.68, 9, 3);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  } else if (rid === 'gale') {
    // Long flowing swallow-tail emerald ribbons
    for (const s of [-0.28, 0.28]) {
      ctx.save();
      ctx.rotate(s);
      ctx.fillStyle = isHitFlash ? hitFlashColor : '#34D399';
      ctx.strokeStyle = '#064E3B';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-radius * 0.52, -4);
      ctx.quadraticCurveTo(-radius * 1.2, -11 * Math.sign(s), -radius * 1.56, 2 * Math.sign(s));
      ctx.quadraticCurveTo(-radius * 1.15, 2, -radius * 0.52, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  } else if (rid === 'shadow') {
    // Twin curved obsidian crescent blades
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.scale(1, s);
      ctx.fillStyle = isHitFlash ? hitFlashColor : '#6D28D9';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-radius * 0.55, 3);
      ctx.quadraticCurveTo(-radius * 1.25, 16, -radius * 1.52, 4);
      ctx.quadraticCurveTo(-radius * 1.05, 8, -radius * 0.6, -2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  } else {
    // Solar: 5-plume golden royal phoenix fan + sun halo behind
    for (let i = -2; i <= 2; i++) {
      ctx.save();
      ctx.rotate(i * 0.26);
      ctx.fillStyle = isHitFlash ? hitFlashColor : i % 2 === 0 ? '#FACC15' : '#FB7185';
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(-radius * 1.02, 0, radius * 0.48, radius * 0.17, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();

  // Rooster-Specific Wings / Shoulder Armor
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(0, side * radius * 0.72);
    ctx.rotate(side * (0.24 + wingSpread));
    ctx.fillStyle = isHitFlash ? hitFlashColor : p.wing;
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 2.2;

    if (rid === 'iron') {
      // Steel shoulder pauldron plate
      drawRoundedRect(ctx, -radius * 0.5, -radius * 0.28, radius * 0.96, radius * 0.54, 8);
      ctx.fill();
      ctx.stroke();
      if (!isHitFlash) {
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.arc(radius * 0.16, 0, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (rid === 'volt' || rid === 'shadow') {
      // Swept pointed pinions
      ctx.beginPath();
      ctx.moveTo(radius * 0.36, -3 * side);
      ctx.quadraticCurveTo(0, side * radius * 0.45, -radius * 0.72, side * radius * 0.25);
      ctx.lineTo(-radius * 0.44, 0);
      ctx.lineTo(-radius * 0.64, -side * 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Layered cartoon plumage wing with bright trim
      ctx.beginPath();
      ctx.ellipse(-3, side * 3, radius * 0.6, radius * 0.31, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (!isHitFlash) {
        ctx.fillStyle = p.accent;
        ctx.beginPath();
        ctx.ellipse(-7, side * 4, radius * 0.34, radius * 0.14, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // Muscular / Stylized Torso Body (slightly sculpted silhouette per type)
  const bodyRx = rid === 'iron' ? radius * 0.96 : rid === 'gale' ? radius * 0.95 : radius * 0.9;
  const bodyRy = rid === 'iron' ? radius * 0.88 : rid === 'gale' ? radius * 0.75 : radius * 0.82;
  ctx.fillStyle = isHitFlash ? hitFlashColor : p.body;
  ctx.strokeStyle = isChargingFire ? '#FDE047' : '#1E293B';
  ctx.lineWidth = isChargingFire ? 3.2 : 2.6;
  ctx.beginPath();
  ctx.ellipse(0, 0, bodyRx, bodyRy, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (!isHitFlash) {
    // Chest armor / belly plumage
    ctx.fillStyle = p.belly;
    ctx.beginPath();
    ctx.ellipse(radius * 0.26, 0, radius * 0.5, radius * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (rid === 'iron') {
      // Steel chest plate trim
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(radius * 0.22, 0, radius * 0.48, -0.85, 0.85);
      ctx.stroke();
    } else if (rid === 'solar') {
      // Golden sun crest on chest
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(radius * 0.28, 0, radius * 0.3, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Beak (sharp hooked fighter beak)
  ctx.fillStyle = isHitFlash ? hitFlashColor : p.beak;
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(radius * 0.76, -7.5);
  ctx.quadraticCurveTo(radius * 1.12, -4, radius * 1.32, 0);
  ctx.quadraticCurveTo(radius * 1.12, 4, radius * 0.76, 7.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Expressive Eyes (angry/intense during attack/skill, X/swirl on defeat, happy arc on victory)
  for (const side of [-1, 1]) {
    const ex = radius * 0.45;
    const ey = side * radius * 0.34;
    if (isDefeat) {
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(ex - 3, ey - 3);
      ctx.lineTo(ex + 3, ey + 3);
      ctx.moveTo(ex + 3, ey - 3);
      ctx.lineTo(ex - 3, ey + 3);
      ctx.stroke();
    } else {
      ctx.fillStyle = rid === 'shadow' ? '#FBCFE8' : '#FFFFFF';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(ex, ey, 5.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = rid === 'shadow' ? '#DB2777' : rid === 'volt' ? '#0284C7' : '#0F172A';
      ctx.beginPath();
      ctx.arc(ex + 1.5, ey, 2.6, 0, Math.PI * 2);
      ctx.fill();

      // Determined eyebrow slant
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ex - 2, ey - side * 5.2);
      ctx.lineTo(ex + 4.5, ey - side * 2.5);
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex + 2.2, ey - 0.8, 0.95, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Rooster-Specific Comb / Helmet / Crown
  ctx.fillStyle = isHitFlash ? hitFlashColor : p.comb;
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 2;
  if (rooster.combStyle === 'crown') {
    ctx.beginPath();
    ctx.moveTo(-6, -8);
    ctx.lineTo(6, -12);
    ctx.lineTo(13, -4);
    ctx.lineTo(20, 0);
    ctx.lineTo(13, 4);
    ctx.lineTo(6, 12);
    ctx.lineTo(-6, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (rooster.combStyle === 'horned') {
    ctx.beginPath();
    ctx.arc(4, 0, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#E2E8F0';
    ctx.beginPath();
    ctx.moveTo(4, -8);
    ctx.lineTo(16, -16);
    ctx.lineTo(11, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(4, 8);
    ctx.lineTo(16, 16);
    ctx.lineTo(11, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (rooster.combStyle === 'lightning') {
    ctx.beginPath();
    ctx.moveTo(-9, -3);
    ctx.lineTo(6, -11);
    ctx.lineTo(3, -1);
    ctx.lineTo(18, -2);
    ctx.lineTo(2, 10);
    ctx.lineTo(5, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (rooster.combStyle === 'crescent') {
    ctx.beginPath();
    ctx.arc(2, 0, 8.5, -Math.PI * 0.72, Math.PI * 0.72);
    ctx.lineTo(16, -9);
    ctx.lineTo(9, 0);
    ctx.lineTo(16, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (rooster.combStyle === 'crest') {
    ctx.beginPath();
    ctx.moveTo(-10, -4);
    ctx.quadraticCurveTo(4, -10, 18, 0);
    ctx.quadraticCurveTo(4, 10, -10, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Flame 3-peak comb
    ctx.beginPath();
    ctx.arc(-3, 0, 6.5, 0, Math.PI * 2);
    ctx.arc(6, 0, 7.2, 0, Math.PI * 2);
    ctx.arc(15, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();

  // Victory crown sparkles
  if (isVictory) {
    ctx.save();
    ctx.translate(x, y - victoryHop - radius - 14);
    ctx.fillStyle = '#FACC15';
    for (let i = 0; i < 3; i++) {
      const a = elapsedTime * 5 + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 16, Math.sin(a) * 5, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Defeat dizzy stars
  if (isDefeat) {
    ctx.save();
    ctx.translate(x, y - radius - 12);
    ctx.fillStyle = '#FDE047';
    for (let i = 0; i < 3; i++) {
      const a = elapsedTime * 4 + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 15, Math.sin(a) * 5, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  if (isShielded) {
    ctx.save();
    ctx.translate(x, y - victoryHop);
    ctx.scale(scale, scale);
    drawHexShieldBubble(
      ctx,
      radius,
      elapsedTime,
      shieldRatio,
      shieldHitTimer,
      shieldHitAngle,
      quality
    );
    ctx.restore();
  }
}

function drawTelegraphs(ctx: CanvasRenderingContext2D, telegraphs: TelegraphEffect[]): void {
  for (const tg of telegraphs) {
    const progress = 1 - Math.max(0, tg.life / Math.max(0.01, tg.maxLife));
    ctx.save();
    if (tg.shape === 'circle') {
      ctx.fillStyle = tg.color;
      ctx.globalAlpha = 0.14 + progress * 0.22;
      ctx.beginPath();
      ctx.arc(tg.x, tg.y, tg.radius * Math.max(0.15, progress), 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = tg.color;
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 7]);
      ctx.beginPath();
      ctx.arc(tg.x, tg.y, tg.radius, 0, Math.PI * 2);
      ctx.stroke();
    } else if (tg.shape === 'cone') {
      ctx.translate(tg.x, tg.y);
      ctx.rotate(tg.angle);
      ctx.fillStyle = tg.color;
      ctx.globalAlpha = 0.18 + progress * 0.22;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, tg.radius, -tg.width, tg.width);
      ctx.closePath();
      ctx.fill();

      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = tg.color;
      ctx.lineWidth = 2.8;
      ctx.stroke();
    } else if (tg.shape === 'line') {
      ctx.translate(tg.x, tg.y);
      ctx.rotate(tg.angle);
      ctx.fillStyle = tg.color;
      ctx.globalAlpha = 0.18 + progress * 0.22;
      ctx.fillRect(0, -tg.width * 0.5, tg.length, tg.width);

      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = tg.color;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([10, 8]);
      ctx.strokeRect(0, -tg.width * 0.5, tg.length, tg.width);
    }
    ctx.restore();
  }
}

function drawHazardZones(
  ctx: CanvasRenderingContext2D,
  zones: HazardZone[],
  time: number
): void {
  for (const hz of zones) {
    const fade = Math.min(1, hz.life / Math.min(0.4, hz.maxLife));
    ctx.save();
    ctx.translate(hz.x, hz.y);
    ctx.globalAlpha = 0.72 * fade;

    if (hz.kind === 'tornado') {
      for (let ring = 0; ring < 3; ring++) {
        const r = hz.radius * (0.38 + ring * 0.28);
        const rot = time * (10 - ring * 2) * (ring % 2 === 0 ? 1 : -1);
        ctx.strokeStyle = ring === 1 ? hz.secondaryColor : hz.color;
        ctx.lineWidth = 5 - ring;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, r, rot, rot + Math.PI * 1.35);
        ctx.stroke();
      }
    } else if (hz.kind === 'thunder_field') {
      const grad = ctx.createRadialGradient(0, 0, 8, 0, 0, hz.radius);
      grad.addColorStop(0, 'rgba(56, 189, 248, 0.08)');
      grad.addColorStop(0.75, 'rgba(56, 189, 248, 0.24)');
      grad.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, hz.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#7DD3FC';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.arc(0, 0, hz.radius, time * 2, time * 2 + Math.PI * 2);
      ctx.stroke();
    } else {
      // Flame trail / meteor rain pool
      const grad = ctx.createRadialGradient(0, 0, 6, 0, 0, hz.radius);
      grad.addColorStop(0, 'rgba(254, 240, 138, 0.36)');
      grad.addColorStop(0.6, 'rgba(249, 115, 22, 0.28)');
      grad.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, hz.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = hz.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, hz.radius * (0.88 + Math.sin(time * 9) * 0.06), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawProjectiles(
  ctx: CanvasRenderingContext2D,
  projectiles: Projectile[],
  time: number,
  alphaT: number
): void {
  for (const pr of projectiles) {
    const px = lerp(pr.prevX, pr.x, alphaT);
    const py = lerp(pr.prevY, pr.y, alphaT);
    const angle = Math.atan2(pr.vy, pr.vx);

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(angle);

    if (pr.style === 'wind_blade') {
      ctx.strokeStyle = pr.color;
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-6, 0, pr.radius, -1.05, 1.05);
      ctx.stroke();
      ctx.strokeStyle = pr.coreColor;
      ctx.lineWidth = 3;
      ctx.stroke();
    } else if (pr.style === 'feather') {
      ctx.fillStyle = pr.color;
      ctx.strokeStyle = '#064E3B';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(pr.radius * 1.2, 0);
      ctx.lineTo(-pr.radius * 0.9, -5);
      ctx.lineTo(-pr.radius * 0.6, 0);
      ctx.lineTo(-pr.radius * 0.9, 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (pr.style === 'shadow_spear') {
      ctx.fillStyle = pr.color;
      ctx.strokeStyle = '#312E81';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pr.radius * 1.8, 0);
      ctx.lineTo(-pr.radius * 1.4, -7);
      ctx.lineTo(-pr.radius * 0.9, 0);
      ctx.lineTo(-pr.radius * 1.4, 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (pr.style === 'steel_cannon') {
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, pr.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = pr.coreColor;
      ctx.beginPath();
      ctx.arc(4, -4, pr.radius * 0.35, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Glowing energy orb (fireball, lightning_orb, dark_orb, solar_orb)
      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, pr.radius * 1.55);
      glow.addColorStop(0, pr.coreColor);
      glow.addColorStop(0.55, pr.color);
      glow.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, pr.radius * 1.55, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = pr.coreColor;
      ctx.beginPath();
      ctx.arc(0, 0, pr.radius * 0.65 + Math.sin(time * 24) * 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

function drawClones(
  ctx: CanvasRenderingContext2D,
  clones: ShadowClone[],
  shadowRooster: RoosterDefinition,
  alphaT: number,
  elapsedTime: number
): void {
  for (const cl of clones) {
    const cx = lerp(cl.prevX, cl.x, alphaT);
    const cy = lerp(cl.prevY, cl.y, alphaT);
    ctx.save();
    ctx.globalAlpha = 0.62 * Math.min(1, cl.life / 0.6);
    drawTopDownRooster(ctx, shadowRooster, {
      x: cx,
      y: cy,
      angle: cl.angle,
      radius: cl.radius,
      walkCycle: cl.walkCycle,
      isAttacking: cl.attackCooldown > 0.45,
      isHitFlash: false,
      isShielded: false,
      isStealth: false,
      isPlayer: cl.ownerId === 'player',
      squashFactor: 0,
      elapsedTime,
      animState: 'run',
    });
    ctx.restore();
  }
}

function drawFighterUnderlayAuras(
  ctx: CanvasRenderingContext2D,
  f: Fighter,
  world: ArenaWorld,
  fx: number,
  fy: number
): void {
  const t = world.elapsedTime;

  if (f.comboCount >= 3) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const auraColor = f.comboCount >= 4 ? 'rgba(56, 189, 248, 0.35)' : 'rgba(251, 146, 60, 0.35)';
    ctx.strokeStyle = auraColor;
    ctx.lineWidth = 3 + Math.sin(t * 14) * 1;
    ctx.beginPath();
    ctx.arc(fx, fy, f.radius + 14 + Math.sin(t * 10) * 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  if (f.shieldTimer > 0) {
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(t * 2.2);
    ctx.strokeStyle = 'rgba(96, 165, 250, 0.65)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.arc(0, 0, f.radius + 20, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  if (f.windSpinTimer > 0) {
    const spinNorm = Math.max(0, f.windSpinTimer / Math.max(0.1, f.windSpinDuration));
    const maxR = f.radius + 76;
    ctx.save();
    ctx.translate(fx, fy);
    ctx.globalAlpha = Math.min(0.9, spinNorm * 1.8);
    for (let ring = 0; ring < 3; ring++) {
      const r = 34 + (maxR - 34) * ((ring + 1) / 3);
      const rot = f.spinAngle * (ring % 2 === 0 ? 1 : -0.8) + ring * 1.4;
      ctx.strokeStyle = ring === 1 ? '#A7F3D0' : '#10B981';
      ctx.lineWidth = 6 - ring * 1.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, r, rot, rot + Math.PI * 1.35);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (f.healingAuraTimer > 0) {
    const alpha = Math.min(0.9, f.healingAuraTimer * 1.35);
    const pulse = Math.sin(t * 14) * 4;
    ctx.save();
    ctx.globalAlpha = alpha;
    const healGrad = ctx.createRadialGradient(fx, fy, 8, fx, fy, f.radius + 26 + pulse);
    healGrad.addColorStop(0, 'rgba(134, 239, 172, 0.15)');
    healGrad.addColorStop(0.65, 'rgba(74, 222, 128, 0.38)');
    healGrad.addColorStop(1, 'rgba(74, 222, 128, 0)');
    ctx.fillStyle = healGrad;
    ctx.beginPath();
    ctx.arc(fx, fy, f.radius + 26 + pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function renderArenaWorld(
  ctx: CanvasRenderingContext2D,
  world: ArenaWorld,
  interpAlpha = 1
): void {
  const alphaT = Math.min(1, Math.max(0, interpAlpha));
  ctx.save();

  const cam = world.camera;
  ctx.translate(WORLD_WIDTH * 0.5, WORLD_HEIGHT * 0.5);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.focusX, -cam.focusY);

  if (world.shakeTimer > 0) {
    const sx = (Math.random() - 0.5) * 2 * world.shakeIntensity;
    const sy = (Math.random() - 0.5) * 2 * world.shakeIntensity;
    ctx.translate(sx, sy);
  }

  drawArenaBackground(
    ctx,
    world.quality,
    world.elapsedTime,
    world.mapId,
    world.crowdExcitementTimer
  );

  // Ground hazard zones & skill telegraphs
  drawHazardZones(ctx, world.hazardZones, world.elapsedTime);
  drawTelegraphs(ctx, world.telegraphs);

  // Motion Trails
  for (const tr of world.trails) {
    ctx.save();
    if (tr.kind === 'flame') {
      ctx.globalCompositeOperation = world.quality === 'low' ? 'source-over' : 'lighter';
      ctx.globalAlpha = tr.alpha * 0.7;
      const r = tr.radius * (0.55 + tr.alpha * 0.45);
      const grad = ctx.createRadialGradient(tr.x, tr.y, 2, tr.x, tr.y, r * 1.15);
      grad.addColorStop(0, tr.secondaryColor || '#FDE047');
      grad.addColorStop(0.55, tr.color);
      grad.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(tr.x, tr.y, r * 1.15, 0, Math.PI * 2);
      ctx.fill();
    } else if (tr.kind === 'wind') {
      ctx.globalAlpha = tr.alpha * 0.65;
      ctx.strokeStyle = tr.color;
      ctx.lineWidth = 4 * tr.alpha + 1;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(tr.x, tr.y, tr.radius, tr.angle, tr.angle + 1.15);
      ctx.stroke();
    } else {
      ctx.globalAlpha = tr.alpha * 0.38;
      ctx.fillStyle = tr.color;
      ctx.beginPath();
      ctx.arc(tr.x, tr.y, tr.radius * 0.85, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Shockwaves
  for (const sw of world.shockwaves) {
    const alpha = Math.max(0, sw.life / sw.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha * 0.88;
    ctx.strokeStyle = sw.color;
    ctx.lineWidth = sw.lineWidth * alpha + 1.2;
    if (sw.dashed) {
      ctx.setLineDash([12, 8]);
    }
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, Math.max(2, sw.radius), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Slashes
  for (const sl of world.slashes) {
    const alpha = Math.max(0, sl.life / sl.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    if (world.quality !== 'low') {
      ctx.globalCompositeOperation = 'lighter';
    }
    ctx.lineCap = 'round';
    ctx.strokeStyle = sl.color;
    ctx.lineWidth = (sl.thickness ?? 11) * alpha + 2.5;
    ctx.beginPath();
    ctx.arc(
      sl.x,
      sl.y,
      sl.radius,
      sl.angle - sl.arcSpan * 0.5,
      sl.angle + sl.arcSpan * 0.5
    );
    ctx.stroke();

    ctx.strokeStyle = sl.coreColor ?? '#FFFFFF';
    ctx.lineWidth = Math.max(1.5, ((sl.thickness ?? 11) * 0.42) * alpha);
    ctx.beginPath();
    ctx.arc(
      sl.x,
      sl.y,
      sl.radius + 1,
      sl.angle - sl.arcSpan * 0.42,
      sl.angle + sl.arcSpan * 0.42
    );
    ctx.stroke();
    ctx.restore();
  }

  const pInterp = {
    fighter: world.player,
    x: lerp(world.player.prevX, world.player.x, alphaT),
    y: lerp(world.player.prevY, world.player.y, alphaT),
    angle: lerpAngle(world.player.prevAngle, world.player.angle, alphaT),
  };
  const eInterp = {
    fighter: world.enemy,
    x: lerp(world.enemy.prevX, world.enemy.x, alphaT),
    y: lerp(world.enemy.prevY, world.enemy.y, alphaT),
    angle: lerpAngle(world.enemy.prevAngle, world.enemy.angle, alphaT),
  };
  const ordered = pInterp.y < eInterp.y ? [pInterp, eInterp] : [eInterp, pInterp];

  for (const item of ordered) {
    drawFighterUnderlayAuras(ctx, item.fighter, world, item.x, item.y);
  }

  // Render Shadow Clones
  if (world.clones.length > 0) {
    const ownerRooster =
      world.clones[0].ownerId === 'player' ? world.player.rooster : world.enemy.rooster;
    drawClones(ctx, world.clones, ownerRooster, alphaT, world.elapsedTime);
  }

  // Render Fighters
  for (const item of ordered) {
    const f: Fighter = item.fighter;
    const fx = item.x;
    const fy = item.y;
    const fAngle = item.angle;
    const isElectrocuted = f.stunTimer > 0 && f.hitFlashColor === '#7DD3FC';
    const jitterX = isElectrocuted ? Math.sin(world.elapsedTime * 78) * 3 : 0;
    const jitterY = isElectrocuted ? Math.cos(world.elapsedTime * 64) * 2.2 : 0;

    if (f.dodgeTimer > 0 && world.quality !== 'low') {
      ctx.save();
      ctx.globalAlpha = 0.26;
      drawTopDownRooster(ctx, f.rooster, {
        x: fx - f.dodgeDirX * 18,
        y: fy - f.dodgeDirY * 18,
        angle: fAngle,
        radius: f.radius,
        walkCycle: f.walkCycle,
        isAttacking: false,
        isHitFlash: false,
        isShielded: false,
        isStealth: false,
        isPlayer: f.id === 'player',
        squashFactor: 0,
        elapsedTime: world.elapsedTime,
        animState: 'run',
      });
      ctx.restore();
    }

    drawTopDownRooster(ctx, f.rooster, {
      x: fx + f.recoilX + jitterX,
      y: fy + f.recoilY + jitterY,
      angle: fAngle,
      radius: f.radius,
      walkCycle: f.walkCycle,
      isAttacking: f.attackActive > 0 || f.skillAnimTimer > 0,
      isHitFlash: f.hitFlashTimer > 0,
      hitFlashColor: f.hitFlashColor,
      isShielded: f.shieldTimer > 0,
      shieldRatio: f.shieldMaxTimer > 0 ? f.shieldTimer / f.shieldMaxTimer : 1,
      shieldHitTimer: f.shieldHitTimer,
      shieldHitAngle: f.shieldHitAngle,
      isStealth: f.stealthTimer > 0,
      isPlayer: f.id === 'player',
      squashFactor: f.squashTimer > 0 ? Math.sin((f.squashTimer / 0.18) * Math.PI) : 0,
      isChargingFire: f.castLockTimer > 0,
      isFireDashing: f.dashTimer > 0 && f.dashLeaveFlameTrail,
      isWindSpinning: f.windSpinTimer > 0,
      spinAngle: f.spinAngle,
      elapsedTime: world.elapsedTime,
      quality: world.quality,
      animState: f.animState,
    });

    if (f.stunTimer > 0) {
      ctx.save();
      ctx.translate(fx, fy - 42);
      for (let i = 0; i < 3; i++) {
        const a = world.elapsedTime * 7 + (i * Math.PI * 2) / 3;
        ctx.fillStyle = isElectrocuted ? '#7DD3FC' : '#FDE047';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 14, Math.sin(a) * 5, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Overhead fighter tag (crucial in Local 2P mirror matches)
    const isP1 = f.id === 'player';
    const tagText = world.mode === 'LOCAL_2P' ? (isP1 ? 'P1' : 'P2') : isP1 ? 'BẠN' : 'AI';
    ctx.save();
    ctx.translate(fx, fy - f.radius - (f.stunTimer > 0 ? 30 : 18));
    ctx.font = '800 11px "Baloo 2", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const tagW = tagText.length * 7 + 12;
    ctx.fillStyle = isP1 ? 'rgba(16, 185, 129, 0.92)' : 'rgba(225, 29, 72, 0.92)';
    ctx.strokeStyle = '#1C1917';
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, -tagW / 2, -9, tagW, 18, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(tagText, 0, 0.5);
    ctx.restore();
  }

  // Render Projectiles
  drawProjectiles(ctx, world.projectiles, world.elapsedTime, alphaT);

  // Lightning Bolts
  for (const lb of world.lightningBolts) {
    const alpha = Math.max(0, lb.life / lb.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    if (world.quality !== 'low') {
      ctx.globalCompositeOperation = 'lighter';
    }
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const drawPath = (pts: {x: number; y: number}[]) => {
      if (pts.length < 2) return;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.stroke();
    };

    ctx.strokeStyle = lb.color;
    ctx.lineWidth = ((lb.thickness ?? 5.5) * 2.1) * alpha + 2;
    ctx.globalAlpha = alpha * 0.45;
    drawPath(lb.points);

    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = (lb.thickness ?? 5.5) * alpha + 1.5;
    drawPath(lb.points);

    ctx.strokeStyle = lb.color;
    ctx.lineWidth = Math.max(1.4, (lb.thickness ?? 5.5) * 0.55 * alpha);
    for (const branch of lb.branches) {
      drawPath(branch);
    }
    ctx.restore();
  }

  // Particles
  for (const pt of world.particles) {
    ctx.save();
    ctx.globalAlpha = pt.alpha;
    if (pt.additive && world.quality !== 'low') {
      ctx.globalCompositeOperation = 'lighter';
    }
    ctx.translate(pt.x, pt.y);
    ctx.rotate(pt.rotation);
    ctx.fillStyle = pt.color;
    ctx.strokeStyle = pt.color;

    if (pt.kind === 'feather') {
      ctx.beginPath();
      ctx.ellipse(0, 0, pt.size, pt.size * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (pt.kind === 'leaf') {
      ctx.beginPath();
      ctx.moveTo(-pt.size, 0);
      ctx.quadraticCurveTo(0, -pt.size * 0.65, pt.size, 0);
      ctx.quadraticCurveTo(0, pt.size * 0.65, -pt.size, 0);
      ctx.fill();
    } else if (pt.kind === 'plus') {
      const arm = pt.size * 0.85;
      const thick = Math.max(2, pt.size * 0.34);
      ctx.fillRect(-arm, -thick * 0.5, arm * 2, thick);
      ctx.fillRect(-thick * 0.5, -arm, thick, arm * 2);
    } else if (pt.kind === 'shard') {
      ctx.beginPath();
      ctx.moveTo(0, -pt.size);
      ctx.lineTo(pt.size * 0.65, 0);
      ctx.lineTo(0, pt.size);
      ctx.lineTo(-pt.size * 0.65, 0);
      ctx.closePath();
      ctx.fill();
    } else if (pt.kind === 'spark' || pt.kind === 'ember') {
      const stretch = pt.kind === 'spark' ? 1.8 : 1.3;
      ctx.beginPath();
      ctx.ellipse(0, 0, pt.size * stretch * 0.7, pt.size * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (pt.kind === 'smoke') {
      ctx.globalAlpha = pt.alpha * 0.52;
      ctx.beginPath();
      ctx.arc(0, 0, pt.size * (1.2 - pt.alpha * 0.3), 0, Math.PI * 2);
      ctx.fill();
    } else if (pt.kind === 'star') {
      ctx.beginPath();
      for (let j = 0; j < 4; j++) {
        const r1 = pt.size;
        const r2 = pt.size * 0.4;
        const a1 = (j * Math.PI) / 2;
        const a2 = a1 + Math.PI / 4;
        if (j === 0) ctx.moveTo(Math.cos(a1) * r1, Math.sin(a1) * r1);
        else ctx.lineTo(Math.cos(a1) * r1, Math.sin(a1) * r1);
        ctx.lineTo(Math.cos(a2) * r2, Math.sin(a2) * r2);
      }
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, pt.size * 0.65, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Floating Damage & Combo Text
  for (const ft of world.floatingTexts) {
    const progress = 1 - ft.life / ft.maxLife;
    const popScale = progress < 0.16 ? 0.75 + (progress / 0.16) * 0.4 : 1.05 - progress * 0.12;
    const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.45);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(ft.x, ft.y);
    ctx.scale(popScale, popScale);
    ctx.font = `800 ${Math.round(22 * ft.scale)}px "Baloo 2", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = ft.isCombo ? 5.5 : 4.5;
    ctx.strokeStyle = ft.strokeColor ?? '#1E293B';
    ctx.strokeText(ft.text, 0, 0);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, 0, 0);
    ctx.restore();
  }

  ctx.restore();

  if (world.screenFlash && !world.reduceFlash) {
    const flashAlpha =
      world.screenFlash.alpha * Math.max(0, world.screenFlash.life / world.screenFlash.maxLife);
    ctx.save();
    ctx.globalAlpha = flashAlpha;
    ctx.fillStyle = world.screenFlash.color;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    ctx.restore();
  }

  if (world.slowMoTimer > 0) {
    ctx.save();
    const grad = ctx.createRadialGradient(
      ARENA_CENTER_X,
      ARENA_CENTER_Y,
      ARENA_RADIUS * 0.45,
      ARENA_CENTER_X,
      ARENA_CENTER_Y,
      WORLD_HEIGHT * 0.65
    );
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.42)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    ctx.restore();
  }
}
