import {
  CameraState,
  FloatingText,
  GraphicsQuality,
  LightningBoltEffect,
  LightningPoint,
  Particle,
  ParticleKind,
  ScreenFlashEffect,
  ShockwaveEffect,
  SlashEffect,
  TrailNode,
} from '../types/game';

export interface VfxWorld {
  particles: Particle[];
  particlePool: Particle[];
  trails: TrailNode[];
  trailPool: TrailNode[];
  floatingTexts: FloatingText[];
  floatingTextPool?: FloatingText[];
  slashes: SlashEffect[];
  shockwaves: ShockwaveEffect[];
  shockwavePool: ShockwaveEffect[];
  lightningBolts: LightningBoltEffect[];
  screenFlash: ScreenFlashEffect | null;
  camera: CameraState;
  shakeTimer: number;
  shakeIntensity: number;
  quality: GraphicsQuality;
  adaptiveScale: number;
  reduceShake: boolean;
  reduceFlash: boolean;
  screenShakeEnabled?: boolean;
  reducedMotion?: boolean;
  hitFlashIntensity?: number;
}

const MAX_PARTICLES: Record<GraphicsQuality, number> = {
  low: 70,
  medium: 145,
  high: 240,
};

const MAX_TRAILS: Record<GraphicsQuality, number> = {
  low: 10,
  medium: 24,
  high: 42,
};

export function createInitialCamera(centerX: number, centerY: number): CameraState {
  return {
    zoom: 1,
    targetZoom: 1,
    focusX: centerX,
    focusY: centerY,
    targetFocusX: centerX,
    targetFocusY: centerY,
    zoomTimer: 0,
  };
}

export function getQualityScale(quality: GraphicsQuality, adaptiveScale = 1): number {
  const base = quality === 'low' ? 0.45 : quality === 'medium' ? 0.75 : 1;
  return base * adaptiveScale;
}

export function getActiveVfxCount(world: VfxWorld): number {
  return (
    world.trails.length +
    world.shockwaves.length +
    world.slashes.length +
    world.lightningBolts.length +
    world.floatingTexts.length
  );
}

function acquireParticle(world: VfxWorld): Particle {
  const cap = Math.max(24, Math.round(MAX_PARTICLES[world.quality] * world.adaptiveScale));
  if (world.particles.length >= cap) {
    // Reuse oldest active particle directly to keep allocations zero
    const oldest = world.particles[0];
    world.particles[0] = world.particles[world.particles.length - 1];
    world.particles.pop();
    return oldest;
  }
  const pooled = world.particlePool.pop();
  if (pooled) return pooled;
  return {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    gravity: 0,
    drag: 0.08,
    size: 4,
    color: '#FFFFFF',
    alpha: 1,
    life: 0.3,
    maxLife: 0.3,
    kind: 'circle',
    rotation: 0,
    vRot: 0,
    additive: false,
  };
}

export function spawnParticles(
  world: VfxWorld,
  x: number,
  y: number,
  count: number,
  colors: string[],
  kind: ParticleKind,
  speedMin: number,
  speedMax: number,
  sizeMin: number,
  sizeMax: number,
  life = 0.45,
  opts?: {
    angleCenter?: number;
    spread?: number;
    gravity?: number;
    drag?: number;
    additive?: boolean;
  }
): void {
  const scaledCount = Math.max(
    1,
    Math.round(count * getQualityScale(world.quality, world.adaptiveScale))
  );
  const angleCenter = opts?.angleCenter ?? 0;
  const spread = opts?.spread ?? Math.PI * 2;
  const gravity = opts?.gravity ?? 0;
  const drag = opts?.drag ?? 0.08;
  const additive = opts?.additive ?? (kind === 'spark' || kind === 'ember' || kind === 'plus');

  for (let i = 0; i < scaledCount; i++) {
    const a = angleCenter + (Math.random() - 0.5) * spread;
    const spd = speedMin + Math.random() * (speedMax - speedMin);
    const pt = acquireParticle(world);
    pt.x = x;
    pt.y = y;
    pt.vx = Math.cos(a) * spd;
    pt.vy = Math.sin(a) * spd;
    pt.gravity = gravity;
    pt.drag = drag;
    pt.size = sizeMin + Math.random() * (sizeMax - sizeMin);
    pt.color = colors[i % colors.length];
    pt.alpha = 1;
    pt.life = life;
    pt.maxLife = life;
    pt.kind = kind;
    pt.rotation = Math.random() * Math.PI * 2;
    pt.vRot = (Math.random() - 0.5) * 10;
    pt.additive = additive;
    world.particles.push(pt);
  }
}

export function spawnTrailNode(
  world: VfxWorld,
  node: Omit<TrailNode, 'alpha'>
): void {
  const cap = MAX_TRAILS[world.quality];
  let target: TrailNode;
  if (world.trails.length >= cap) {
    target = world.trails.shift()!;
  } else {
    target = world.trailPool.pop() || {
      x: 0,
      y: 0,
      angle: 0,
      radius: 20,
      color: '#FFFFFF',
      alpha: 1,
      life: 0.2,
      maxLife: 0.2,
      kind: 'dodge',
    };
  }
  target.x = node.x;
  target.y = node.y;
  target.angle = node.angle;
  target.radius = node.radius;
  target.color = node.color;
  target.secondaryColor = node.secondaryColor;
  target.alpha = 1;
  target.life = node.life;
  target.maxLife = node.maxLife;
  target.kind = node.kind;
  world.trails.push(target);
}

export function spawnShockwave(
  world: VfxWorld,
  opts: {
    x: number;
    y: number;
    startRadius?: number;
    maxRadius: number;
    color: string;
    life: number;
    lineWidth: number;
    dashed?: boolean;
    contract?: boolean;
  }
): void {
  let sw: ShockwaveEffect;
  if (world.shockwaves.length >= 26) {
    sw = world.shockwaves.shift()!;
  } else {
    sw = world.shockwavePool.pop() || {
      x: 0,
      y: 0,
      radius: 18,
      startRadius: 18,
      maxRadius: 100,
      color: '#FFFFFF',
      life: 0.3,
      maxLife: 0.3,
      lineWidth: 5,
    };
  }
  const startRadius = opts.startRadius ?? (opts.contract ? opts.maxRadius : 18);
  sw.x = opts.x;
  sw.y = opts.y;
  sw.radius = startRadius;
  sw.startRadius = startRadius;
  sw.maxRadius = opts.maxRadius;
  sw.color = opts.color;
  sw.life = opts.life;
  sw.maxLife = opts.life;
  sw.lineWidth = opts.lineWidth;
  sw.dashed = opts.dashed;
  sw.contract = opts.contract;
  world.shockwaves.push(sw);
}

export function spawnSlash(
  world: VfxWorld,
  opts: {
    x: number;
    y: number;
    angle: number;
    radius: number;
    color: string;
    coreColor?: string;
    life: number;
    arcSpan: number;
    thickness?: number;
  }
): void {
  if (world.slashes.length > 18) {
    world.slashes.shift();
  }
  world.slashes.push({
    x: opts.x,
    y: opts.y,
    angle: opts.angle,
    radius: opts.radius,
    color: opts.color,
    coreColor: opts.coreColor ?? '#FFFFFF',
    life: opts.life,
    maxLife: opts.life,
    arcSpan: opts.arcSpan,
    thickness: opts.thickness ?? 11,
  });
}

export function spawnLightningBolt(
  world: VfxWorld,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  life = 0.36,
  thickness = 5.5,
  jitter = 26,
  branchCount = 2
): void {
  const segments = 6;
  const points: LightningPoint[] = [{x: x1, y: y1}];
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const perpX = -dy / len;
  const perpY = dx / len;

  for (let s = 1; s < segments; s++) {
    const t = s / segments;
    const offset = (Math.random() - 0.5) * 2 * jitter * (1 - Math.abs(t - 0.5));
    points.push({
      x: x1 + dx * t + perpX * offset,
      y: y1 + dy * t + perpY * offset,
    });
  }
  points.push({x: x2, y: y2});

  const branches: LightningPoint[][] = [];
  const actualBranches = world.quality === 'low' ? Math.min(1, branchCount) : branchCount;
  for (let b = 0; b < actualBranches; b++) {
    const anchorIdx = 1 + Math.floor(Math.random() * (points.length - 2));
    const anchor = points[anchorIdx];
    const side = b % 2 === 0 ? 1 : -1;
    const branchAngle = Math.atan2(dy, dx) + side * (0.45 + Math.random() * 0.45);
    const branchLen = len * (0.24 + Math.random() * 0.16);
    const midX = anchor.x + Math.cos(branchAngle) * (branchLen * 0.5) + (Math.random() - 0.5) * 14;
    const midY = anchor.y + Math.sin(branchAngle) * (branchLen * 0.5) + (Math.random() - 0.5) * 14;
    const endX = anchor.x + Math.cos(branchAngle) * branchLen;
    const endY = anchor.y + Math.sin(branchAngle) * branchLen;
    branches.push([anchor, {x: midX, y: midY}, {x: endX, y: endY}]);
  }

  if (world.lightningBolts.length > 18) {
    world.lightningBolts.shift();
  }
  world.lightningBolts.push({
    x1,
    y1,
    x2,
    y2,
    points,
    branches,
    color,
    life,
    maxLife: life,
    thickness,
  });
}

export function spawnFloatingText(
  world: VfxWorld,
  x: number,
  y: number,
  text: string,
  color: string,
  scale = 1,
  opts?: {isCombo?: boolean; strokeColor?: string; life?: number}
): void {
  const pool = world.floatingTextPool;
  let ft: FloatingText | undefined;
  if (world.floatingTexts.length >= 24) {
    ft = world.floatingTexts.shift();
  } else if (pool && pool.length > 0) {
    ft = pool.pop();
  }
  const life = opts?.life ?? (opts?.isCombo ? 0.78 : 0.56);
  const nextX = x + (Math.random() - 0.5) * 18;
  const nextY = y - 24;
  const nextVy = opts?.isCombo ? -68 : -64;
  const strokeColor = opts?.strokeColor ?? '#1E293B';
  if (ft) {
    ft.x = nextX;
    ft.y = nextY;
    ft.vy = nextVy;
    ft.text = text;
    ft.color = color;
    ft.strokeColor = strokeColor;
    ft.scale = scale;
    ft.life = life;
    ft.maxLife = life;
    ft.isCombo = opts?.isCombo;
    world.floatingTexts.push(ft);
  } else {
    world.floatingTexts.push({
      x: nextX,
      y: nextY,
      vy: nextVy,
      text,
      color,
      strokeColor,
      scale,
      life,
      maxLife: life,
      isCombo: opts?.isCombo,
    });
  }
}

export function triggerShake(world: VfxWorld, intensity: number, duration: number): void {
  if (world.quality === 'low' || world.screenShakeEnabled === false) return;
  const softened = world.reduceShake || world.reducedMotion;
  const scale = softened ? 0.25 : 1;
  const maxIntensity = softened ? 3.5 : 14;
  world.shakeIntensity = Math.min(
    maxIntensity,
    Math.max(world.shakeIntensity, intensity * scale)
  );
  world.shakeTimer = Math.max(world.shakeTimer, duration * (softened ? 0.6 : 1));
}

export function triggerScreenFlash(
  world: VfxWorld,
  color: string,
  alpha: number,
  duration = 0.14
): void {
  if (world.reduceFlash || world.reducedMotion) return;
  const intensityMult = world.hitFlashIntensity ?? 1;
  if (intensityMult <= 0.02) return;
  const clampedAlpha =
    (world.quality === 'low' ? alpha * 0.45 : alpha) * Math.max(0, Math.min(1.2, intensityMult));
  if (world.screenFlash) {
    world.screenFlash.color = color;
    world.screenFlash.alpha = Math.min(0.45, clampedAlpha);
    world.screenFlash.life = duration;
    world.screenFlash.maxLife = duration;
  } else {
    world.screenFlash = {
      color,
      alpha: Math.min(0.45, clampedAlpha),
      life: duration,
      maxLife: duration,
    };
  }
}

export function triggerCameraZoom(
  world: VfxWorld,
  targetZoom: number,
  focusX: number,
  focusY: number,
  duration = 0.26
): void {
  if (world.quality === 'low' || world.reduceShake || world.reducedMotion) return;
  world.camera.targetZoom = Math.min(1.16, Math.max(1.0, targetZoom));
  world.camera.targetFocusX = focusX;
  world.camera.targetFocusY = focusY;
  world.camera.zoomTimer = Math.max(world.camera.zoomTimer, duration);
}

export function stepVfxWorld(
  world: VfxWorld,
  dt: number,
  defaultCenterX: number,
  defaultCenterY: number
): void {
  // Swap-and-pop particle updates + object pooling
  const particles = world.particles;
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      const last = particles[particles.length - 1];
      particles[i] = last;
      particles.pop();
      if (world.particlePool.length < 260) {
        world.particlePool.push(p);
      }
      continue;
    }
    p.vy += p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    const damp = Math.pow(p.drag, dt);
    p.vx *= damp;
    p.vy *= damp;
    p.rotation += p.vRot * dt;
    p.alpha = p.life / p.maxLife;
  }

  // Trails (preserve chronological order, pool expired objects)
  const trails = world.trails;
  for (let i = trails.length - 1; i >= 0; i--) {
    const tr = trails[i];
    tr.life -= dt;
    if (tr.life <= 0) {
      trails.splice(i, 1);
      if (world.trailPool.length < 48) {
        world.trailPool.push(tr);
      }
      continue;
    }
    tr.alpha = tr.life / tr.maxLife;
  }

  const floatingTexts = world.floatingTexts;
  for (let i = floatingTexts.length - 1; i >= 0; i--) {
    const ft = floatingTexts[i];
    ft.life -= dt;
    if (ft.life <= 0) {
      floatingTexts.splice(i, 1);
      if (world.floatingTextPool && world.floatingTextPool.length < 30) {
        world.floatingTextPool.push(ft);
      }
      continue;
    }
    ft.y += ft.vy * dt;
    ft.vy *= Math.pow(0.24, dt);
  }

  const slashes = world.slashes;
  for (let i = slashes.length - 1; i >= 0; i--) {
    const s = slashes[i];
    s.life -= dt;
    if (s.life <= 0) slashes.splice(i, 1);
  }

  const shockwaves = world.shockwaves;
  for (let i = shockwaves.length - 1; i >= 0; i--) {
    const sw = shockwaves[i];
    sw.life -= dt;
    if (sw.life <= 0) {
      const last = shockwaves[shockwaves.length - 1];
      shockwaves[i] = last;
      shockwaves.pop();
      if (world.shockwavePool.length < 32) {
        world.shockwavePool.push(sw);
      }
      continue;
    }
    const progress = 1 - sw.life / sw.maxLife;
    const eased = 1 - Math.pow(1 - progress, 2);
    if (sw.contract) {
      sw.radius = sw.startRadius + (24 - sw.startRadius) * eased;
    } else {
      sw.radius = sw.startRadius + (sw.maxRadius - sw.startRadius) * eased;
    }
  }

  const bolts = world.lightningBolts;
  for (let i = bolts.length - 1; i >= 0; i--) {
    const lb = bolts[i];
    lb.life -= dt;
    if (lb.life <= 0) bolts.splice(i, 1);
  }

  if (world.screenFlash) {
    world.screenFlash.life -= dt;
    if (world.screenFlash.life <= 0) {
      world.screenFlash = null;
    }
  }

  const cam = world.camera;
  if (cam.zoomTimer > 0) {
    cam.zoomTimer = Math.max(0, cam.zoomTimer - dt);
  } else {
    cam.targetZoom = 1;
    cam.targetFocusX = defaultCenterX;
    cam.targetFocusY = defaultCenterY;
  }
  const zoomRate = 1 - Math.exp(-11 * dt);
  cam.zoom += (cam.targetZoom - cam.zoom) * zoomRate;
  cam.focusX += (cam.targetFocusX - cam.focusX) * zoomRate;
  cam.focusY += (cam.targetFocusY - cam.focusY) * zoomRate;
}
