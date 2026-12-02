import {Fighter, RoosterDefinition} from '../types/game';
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
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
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

function drawShrub(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.beginPath();
  ctx.arc(3, 4, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#15803D';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#22C55E';
  ctx.beginPath();
  ctx.arc(-r * 0.25, -r * 0.2, r * 0.65, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(r * 0.28, r * 0.15, r * 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawArenaBackground(
  ctx: CanvasRenderingContext2D,
  quality: ArenaWorld['quality'],
  time: number
): void {
  // Lush cartoon farm grass
  const grassGrad = ctx.createRadialGradient(
    ARENA_CENTER_X,
    ARENA_CENTER_Y,
    ARENA_RADIUS * 0.85,
    ARENA_CENTER_X,
    ARENA_CENTER_Y,
    WORLD_HEIGHT * 0.72
  );
  grassGrad.addColorStop(0, '#4D7C0F');
  grassGrad.addColorStop(0.65, '#3F6212');
  grassGrad.addColorStop(1, '#2C4A12');
  ctx.fillStyle = grassGrad;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // Subtle decorative grass patches outside arena
  if (quality !== 'low') {
    ctx.fillStyle = 'rgba(132, 204, 22, 0.18)';
    const patches = [
      [75, 110, 42],
      [645, 130, 38],
      [80, 710, 46],
      [635, 695, 44],
      [360, 58, 35],
      [360, 765, 36],
    ];
    for (const [px, py, pr] of patches) {
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Farm props around the circular arena
  drawHayBale(ctx, 92, 130, -0.35);
  drawHayBale(ctx, 628, 128, 0.35);
  drawBarrel(ctx, 88, 695);
  drawBarrel(ctx, 632, 695);
  drawShrub(ctx, 135, 738, 22);
  drawShrub(ctx, 582, 738, 22);
  drawShrub(ctx, 648, 200, 18);
  drawShrub(ctx, 72, 200, 18);

  // Wooden fence ring border (outer shadow)
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.arc(ARENA_CENTER_X, ARENA_CENTER_Y + 6, ARENA_RADIUS + 20, 0, Math.PI * 2);
  ctx.fill();

  // Wooden curb ring
  ctx.fillStyle = '#78350F';
  ctx.beginPath();
  ctx.arc(ARENA_CENTER_X, ARENA_CENTER_Y, ARENA_RADIUS + 18, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#451A03';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Warm sand/dirt fighting ring
  const dirtGrad = ctx.createRadialGradient(
    ARENA_CENTER_X,
    ARENA_CENTER_Y - 30,
    40,
    ARENA_CENTER_X,
    ARENA_CENTER_Y,
    ARENA_RADIUS
  );
  dirtGrad.addColorStop(0, '#FDE68A');
  dirtGrad.addColorStop(0.55, '#FCD34D');
  dirtGrad.addColorStop(0.92, '#D97706');
  dirtGrad.addColorStop(1, '#B45309');
  ctx.fillStyle = dirtGrad;
  ctx.beginPath();
  ctx.arc(ARENA_CENTER_X, ARENA_CENTER_Y, ARENA_RADIUS, 0, Math.PI * 2);
  ctx.fill();

  // Inner painted arena circle & battle markings
  ctx.strokeStyle = 'rgba(146, 64, 14, 0.35)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(ARENA_CENTER_X, ARENA_CENTER_Y, ARENA_RADIUS - 22, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(180, 83, 9, 0.25)';
  ctx.lineWidth = 3;
  ctx.setLineDash([14, 12]);
  ctx.beginPath();
  ctx.arc(ARENA_CENTER_X, ARENA_CENTER_Y, 108, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Center emblem
  ctx.fillStyle = 'rgba(180, 83, 9, 0.16)';
  ctx.beginPath();
  ctx.arc(ARENA_CENTER_X, ARENA_CENTER_Y, 44, 0, Math.PI * 2);
  ctx.fill();

  // Wooden fence posts evenly spaced around the perimeter
  const postCount = 16;
  for (let i = 0; i < postCount; i++) {
    const a = (i / postCount) * Math.PI * 2;
    const px = ARENA_CENTER_X + Math.cos(a) * (ARENA_RADIUS + 10);
    const py = ARENA_CENTER_Y + Math.sin(a) * (ARENA_RADIUS + 10);

    ctx.fillStyle = '#451A03';
    ctx.beginPath();
    ctx.arc(px, py, 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#B45309';
    ctx.beginPath();
    ctx.arc(px, py - 1.5, 7, 0, Math.PI * 2);
    ctx.fill();

    // Subtle festive corner lanterns on 4 diagonal posts
    if (quality === 'high' && i % 4 === 2) {
      const pulse = 0.75 + Math.sin(time * 4 + i) * 0.25;
      ctx.fillStyle = `rgba(253, 224, 71, ${0.35 * pulse})`;
      ctx.beginPath();
      ctx.arc(px, py, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(px, py - 1.5, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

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
    isShielded: boolean;
    isStealth: boolean;
    isPlayer: boolean;
    squashFactor: number;
    scale?: number;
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
    isShielded,
    isStealth,
    isPlayer,
    squashFactor,
    scale = 1,
  } = options;

  const p = rooster.palette;
  const wobble = Math.sin(walkCycle) * 0.14;
  const wingSpread = isAttacking ? 0.55 : Math.abs(Math.sin(walkCycle)) * 0.22;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  if (isStealth) {
    ctx.globalAlpha = 0.38;
  }

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
  ctx.beginPath();
  ctx.ellipse(2, 7, radius * 0.95, radius * 0.78, 0, 0, Math.PI * 2);
  ctx.fill();

  // Player / Enemy subtle ring indicator on ground
  ctx.strokeStyle = isPlayer ? 'rgba(34, 197, 94, 0.75)' : 'rgba(239, 68, 68, 0.7)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, radius + 5, 0, Math.PI * 2);
  ctx.stroke();

  // Rotate to facing angle
  ctx.rotate(angle);

  // Squash & stretch
  const sx = 1 + squashFactor * 0.16;
  const sy = 1 - squashFactor * 0.14;
  ctx.scale(sx, sy);

  // Tail feathers (back)
  ctx.save();
  ctx.rotate(wobble * 0.8);
  const tailAngles = [-0.42, 0, 0.42];
  for (let i = 0; i < tailAngles.length; i++) {
    ctx.save();
    ctx.rotate(tailAngles[i]);
    ctx.fillStyle = isHitFlash ? '#FFFFFF' : i === 1 ? p.accent : p.tail;
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(-radius * 0.92, 0, radius * 0.48, radius * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  // Left & Right Wings
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(0, side * radius * 0.68);
    ctx.rotate(side * (0.28 + wingSpread));
    ctx.fillStyle = isHitFlash ? '#FFFFFF' : p.wing;
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(-2, side * 3, radius * 0.56, radius * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Main chubby round body
  ctx.fillStyle = isHitFlash ? '#FFFFFF' : p.body;
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(0, 0, radius * 0.92, radius * 0.82, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Lighter chest/belly highlight
  if (!isHitFlash) {
    ctx.fillStyle = p.belly;
    ctx.beginPath();
    ctx.ellipse(radius * 0.26, 0, radius * 0.52, radius * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Beak (front)
  ctx.fillStyle = isHitFlash ? '#FFFFFF' : p.beak;
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(radius * 0.78, -7);
  ctx.lineTo(radius * 1.28, 0);
  ctx.lineTo(radius * 0.78, 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Expressive Cartoon Eyes
  for (const side of [-1, 1]) {
    const ex = radius * 0.44;
    const ey = side * radius * 0.34;
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(ex, ey, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(ex + 1.5, ey, 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(ex + 2.2, ey - 0.8, 0.9, 0, Math.PI * 2);
    ctx.fill();
  }

  // Comb / Crest on top of head (unique per breed!)
  ctx.fillStyle = isHitFlash ? '#FFFFFF' : p.comb;
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 2;
  if (rooster.combStyle === 'crown') {
    ctx.beginPath();
    ctx.moveTo(-6, -8);
    ctx.lineTo(8, -11);
    ctx.lineTo(14, -4);
    ctx.lineTo(18, 0);
    ctx.lineTo(14, 4);
    ctx.lineTo(8, 11);
    ctx.lineTo(-6, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (rooster.combStyle === 'horned') {
    ctx.beginPath();
    ctx.arc(4, 0, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Metallic horns
    ctx.fillStyle = '#E2E8F0';
    ctx.beginPath();
    ctx.moveTo(4, -8);
    ctx.lineTo(15, -15);
    ctx.lineTo(10, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(4, 8);
    ctx.lineTo(15, 15);
    ctx.lineTo(10, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (rooster.combStyle === 'lightning') {
    ctx.beginPath();
    ctx.moveTo(-8, -3);
    ctx.lineTo(6, -10);
    ctx.lineTo(3, -1);
    ctx.lineTo(16, -2);
    ctx.lineTo(2, 9);
    ctx.lineTo(5, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Classic 3-lobe fiery/crest comb
    ctx.beginPath();
    ctx.arc(-2, 0, 6.5, 0, Math.PI * 2);
    ctx.arc(6, 0, 7, 0, Math.PI * 2);
    ctx.arc(14, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Titan shield aura
  if (isShielded) {
    ctx.strokeStyle = '#60A5FA';
    ctx.fillStyle = 'rgba(59, 130, 246, 0.18)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, radius + 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

export function renderArenaWorld(
  ctx: CanvasRenderingContext2D,
  world: ArenaWorld
): void {
  ctx.save();

  // Gentle screen shake
  if (world.shakeTimer > 0) {
    const sx = (Math.random() - 0.5) * 2 * world.shakeIntensity;
    const sy = (Math.random() - 0.5) * 2 * world.shakeIntensity;
    ctx.translate(sx, sy);
  }

  drawArenaBackground(ctx, world.quality, world.elapsedTime);

  // Shockwaves
  for (const sw of world.shockwaves) {
    const alpha = Math.max(0, sw.life / sw.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha * 0.85;
    ctx.strokeStyle = sw.color;
    ctx.lineWidth = sw.lineWidth * alpha + 1;
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Slash arcs
  for (const sl of world.slashes) {
    const alpha = Math.max(0, sl.life / sl.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = sl.color;
    ctx.lineWidth = 10 * alpha + 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(
      sl.x,
      sl.y,
      sl.radius,
      sl.angle - sl.arcSpan * 0.5,
      sl.angle + sl.arcSpan * 0.5
    );
    ctx.stroke();
    ctx.restore();
  }

  // Draw fighters sorted by Y for subtle depth
  const fighters: Fighter[] =
    world.player.y < world.enemy.y
      ? [world.player, world.enemy]
      : [world.enemy, world.player];

  for (const f of fighters) {
    // Dodge afterimage
    if (f.dodgeTimer > 0 && world.quality !== 'low') {
      ctx.save();
      ctx.globalAlpha = 0.28;
      drawTopDownRooster(ctx, f.rooster, {
        x: f.x - f.dodgeDirX * 18,
        y: f.y - f.dodgeDirY * 18,
        angle: f.angle,
        radius: f.radius,
        walkCycle: f.walkCycle,
        isAttacking: false,
        isHitFlash: false,
        isShielded: false,
        isStealth: false,
        isPlayer: f.id === 'player',
        squashFactor: 0,
      });
      ctx.restore();
    }

    drawTopDownRooster(ctx, f.rooster, {
      x: f.x,
      y: f.y,
      angle: f.angle,
      radius: f.radius,
      walkCycle: f.walkCycle,
      isAttacking: f.attackActive > 0 || f.skillAnimTimer > 0,
      isHitFlash: f.hitFlashTimer > 0,
      isShielded: f.shieldTimer > 0,
      isStealth: f.stealthTimer > 0,
      isPlayer: f.id === 'player',
      squashFactor: f.squashTimer > 0 ? Math.sin((f.squashTimer / 0.18) * Math.PI) : 0,
    });

    // Healing Aura emerald/gold glow
    if (f.healingAuraTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.85, f.healingAuraTimer * 1.2);
      ctx.strokeStyle = '#4ADE80';
      ctx.fillStyle = 'rgba(74, 222, 128, 0.18)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.radius + 14 + Math.sin(world.elapsedTime * 16) * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Stun stars above head
    if (f.stunTimer > 0) {
      ctx.save();
      ctx.translate(f.x, f.y - 42);
      for (let i = 0; i < 3; i++) {
        const a = world.elapsedTime * 7 + (i * Math.PI * 2) / 3;
        ctx.fillStyle = '#FDE047';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 14, Math.sin(a) * 5, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // Lightning bolts (THUNDER_STRIKE)
  for (const lb of world.lightningBolts) {
    const alpha = Math.max(0, lb.life / lb.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#FFFFFF';
    ctx.shadowColor = lb.color;
    ctx.shadowBlur = 14;
    ctx.lineWidth = 6 * alpha + 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(lb.x1, lb.y1);
    const segments = 5;
    for (let s = 1; s < segments; s++) {
      const t = s / segments;
      const jx = lb.x1 + (lb.x2 - lb.x1) * t + (Math.random() - 0.5) * 28;
      const jy = lb.y1 + (lb.y2 - lb.y1) * t;
      ctx.lineTo(jx, jy);
    }
    ctx.lineTo(lb.x2, lb.y2);
    ctx.stroke();

    ctx.strokeStyle = lb.color;
    ctx.lineWidth = 10 * alpha + 3;
    ctx.globalAlpha = alpha * 0.45;
    ctx.stroke();
    ctx.restore();
  }

  // Particles
  for (const pt of world.particles) {
    ctx.save();
    ctx.globalAlpha = pt.alpha;
    ctx.translate(pt.x, pt.y);
    ctx.rotate(pt.rotation);
    ctx.fillStyle = pt.color;
    if (pt.kind === 'feather') {
      ctx.beginPath();
      ctx.ellipse(0, 0, pt.size, pt.size * 0.42, 0, 0, Math.PI * 2);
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

  // Comic Floating Texts
  for (const ft of world.floatingTexts) {
    const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `800 ${Math.round(22 * ft.scale)}px "Baloo 2", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = '#1E293B';
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }

  ctx.restore();
}
