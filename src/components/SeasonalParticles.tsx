import { useEffect, useRef } from 'react';
import { ThemeMode } from '../lib/i18n';
import { SeasonalEffectMode } from '../types/product';

export type ActiveSeason = 'winter' | 'spring' | 'summer' | 'autumn';
export type DepthLayer = 0 | 1 | 2; // 0 = far, 1 = mid, 2 = foreground

export function detectCurrentSeason(date: Date = new Date()): ActiveSeason {
  const month = date.getMonth() + 1;
  if (month === 12 || month === 1 || month === 2) return 'winter';
  if (month >= 3 && month <= 5) return 'spring';
  if (month >= 6 && month <= 8) return 'summer';
  return 'autumn';
}

export function resolveSeasonalEffect(mode?: SeasonalEffectMode): ActiveSeason | 'off' {
  if (!mode || mode === 'auto') {
    return detectCurrentSeason();
  }
  return mode;
}

interface SeasonalParticlesProps {
  mode?: SeasonalEffectMode;
  theme: ThemeMode;
}

interface Particle {
  layer: DepthLayer;
  spriteIdx: number;
  x: number;
  y: number;
  drawSize: number;
  vx: number;
  vy: number;
  swayAmp: number;
  swaySpeed: number;
  phase: number;
  rotation: number;
  rotSpeed: number;
  alpha: number;
}

function createOffscreenCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D | null] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  return [c, c.getContext('2d')];
}

function buildSnowOrbSprite(theme: ThemeMode, layer: DepthLayer): HTMLCanvasElement {
  const size = 16;
  const [canvas, ctx] = createOffscreenCanvas(size);
  if (!ctx) return canvas;

  const half = size / 2;
  const radius = 6;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, radius);

  if (theme === 'dark') {
    const coreAlpha = layer === 0 ? 0.85 : layer === 1 ? 0.94 : 1;
    grad.addColorStop(0, `rgba(255, 255, 255, ${coreAlpha})`);
    grad.addColorStop(0.55, `rgba(255, 255, 255, ${coreAlpha * 0.72})`);
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  } else {
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
    grad.addColorStop(0.5, 'rgba(203, 213, 225, 0.92)');
    grad.addColorStop(0.85, 'rgba(148, 163, 184, 0.6)');
    grad.addColorStop(1, 'rgba(148, 163, 184, 0)');
  }

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(half, half, radius, 0, Math.PI * 2);
  ctx.fill();
  return canvas;
}

function buildPetalSprite(primaryColor: string, edgeColor: string): HTMLCanvasElement {
  const size = 48;
  const [canvas, ctx] = createOffscreenCanvas(size);
  if (!ctx) return canvas;

  const half = size / 2;
  ctx.save();
  ctx.translate(half, half);

  const grad = ctx.createLinearGradient(0, -16, 0, 14);
  grad.addColorStop(0, primaryColor);
  grad.addColorStop(1, edgeColor);

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.bezierCurveTo(13, -7, 12, 9, 0, 14);
  ctx.bezierCurveTo(-12, 9, -13, -7, 0, -16);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.quadraticCurveTo(1.5, 0, 0, 10);
  ctx.stroke();
  ctx.restore();

  return canvas;
}

function buildSunMoteSprite(coreColor: string, glowColor: string): HTMLCanvasElement {
  const size = 56;
  const [canvas, ctx] = createOffscreenCanvas(size);
  if (!ctx) return canvas;

  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, 22);
  grad.addColorStop(0, coreColor);
  grad.addColorStop(0.35, glowColor);
  grad.addColorStop(1, 'rgba(251, 191, 36, 0)');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(half, half, 22, 0, Math.PI * 2);
  ctx.fill();
  return canvas;
}

function buildLeafSprite(fillColor: string, tipColor: string): HTMLCanvasElement {
  const size = 56;
  const [canvas, ctx] = createOffscreenCanvas(size);
  if (!ctx) return canvas;

  const half = size / 2;
  ctx.save();
  ctx.translate(half, half);

  const grad = ctx.createLinearGradient(-10, -18, 10, 18);
  grad.addColorStop(0, tipColor);
  grad.addColorStop(1, fillColor);

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, -19);
  ctx.quadraticCurveTo(15, -3, 0, 19);
  ctx.quadraticCurveTo(-15, -3, 0, -19);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.lineTo(0, 18);
  ctx.moveTo(0, -4);
  ctx.lineTo(5, -9);
  ctx.moveTo(0, 3);
  ctx.lineTo(-5, -2);
  ctx.stroke();
  ctx.restore();

  return canvas;
}

function buildSeasonSprites(season: ActiveSeason, theme: ThemeMode): HTMLCanvasElement[] {
  if (season === 'winter') {
    // Tiny soft snow dot sprites ONLY across far, mid, and foreground depth layers
    return [
      buildSnowOrbSprite(theme, 0),
      buildSnowOrbSprite(theme, 1),
      buildSnowOrbSprite(theme, 2),
    ];
  }

  if (season === 'spring') {
    return theme === 'dark'
      ? [
          buildPetalSprite('#FBCFE8', '#F9A8D4'),
          buildPetalSprite('#FCE7F3', '#F472B6'),
          buildPetalSprite('#E9D5FF', '#FBCFE8'),
          buildPetalSprite('#FEF3C7', '#FDE68A'),
        ]
      : [
          buildPetalSprite('#F9A8D4', '#F472B6'),
          buildPetalSprite('#FBCFE8', '#EC4899'),
          buildPetalSprite('#DDD6FE', '#C084FC'),
          buildPetalSprite('#FDE68A', '#F59E0B'),
        ];
  }

  if (season === 'summer') {
    return theme === 'dark'
      ? [
          buildSunMoteSprite('rgba(255, 251, 235, 0.95)', 'rgba(253, 230, 138, 0.48)'),
          buildSunMoteSprite('rgba(254, 243, 199, 0.9)', 'rgba(251, 191, 36, 0.42)'),
          buildSunMoteSprite('rgba(253, 230, 138, 0.92)', 'rgba(245, 158, 11, 0.38)'),
        ]
      : [
          buildSunMoteSprite('rgba(251, 191, 36, 0.78)', 'rgba(217, 119, 6, 0.28)'),
          buildSunMoteSprite('rgba(245, 158, 11, 0.74)', 'rgba(180, 83, 9, 0.24)'),
          buildSunMoteSprite('rgba(253, 224, 71, 0.8)', 'rgba(217, 119, 6, 0.26)'),
        ];
  }

  // Autumn leaves
  return theme === 'dark'
    ? [
        buildLeafSprite('#D97706', '#FBBF24'),
        buildLeafSprite('#EA580C', '#F59E0B'),
        buildLeafSprite('#B45309', '#FDE68A'),
        buildLeafSprite('#C2410C', '#FB923C'),
      ]
    : [
        buildLeafSprite('#92400E', '#D97706'),
        buildLeafSprite('#B45309', '#F59E0B'),
        buildLeafSprite('#9A3412', '#EA580C'),
        buildLeafSprite('#78350F', '#B45309'),
      ];
}

function pickDepthLayer(index: number, total: number): DepthLayer {
  const ratio = index / Math.max(1, total);
  if (ratio < 0.45) return 0; // Far layer (~45%)
  if (ratio < 0.83) return 1; // Mid layer (~38%)
  return 2; // Foreground layer (~17%)
}

function createParticle(
  width: number,
  height: number,
  season: ActiveSeason,
  layer: DepthLayer,
  spriteCount: number,
  randomY: boolean
): Particle {
  const y = randomY ? Math.random() * height : season === 'summer' ? height + 24 : -28;
  const x = Math.random() * width;

  if (season === 'winter') {
    const spriteIdx = layer;
    // Circle covers 75% of sprite -> drawSize 2.0-5.3px yields delicate 1.5px-4px visible snow dots
    const drawSize =
      layer === 0
        ? 2.0 + Math.random() * 1.0
        : layer === 1
        ? 3.0 + Math.random() * 1.2
        : 4.2 + Math.random() * 1.1;
    const vy =
      layer === 0
        ? 0.28 + Math.random() * 0.22
        : layer === 1
        ? 0.45 + Math.random() * 0.28
        : 0.65 + Math.random() * 0.32;
    const swayAmp = layer === 0 ? 0.14 : layer === 1 ? 0.32 : 0.44;
    const alpha =
      layer === 0
        ? 0.45 + Math.random() * 0.18
        : layer === 1
        ? 0.62 + Math.random() * 0.2
        : 0.78 + Math.random() * 0.16;

    return {
      layer,
      spriteIdx,
      x,
      y,
      drawSize,
      vx: (Math.random() - 0.5) * 0.12,
      vy,
      swayAmp,
      swaySpeed: 0.007 + Math.random() * 0.008,
      phase: Math.random() * Math.PI * 2,
      rotation: 0,
      rotSpeed: 0,
      alpha,
    };
  }

  if (season === 'spring') {
    const spriteIdx = Math.floor(Math.random() * spriteCount);
    const drawSize =
      layer === 0
        ? 9 + Math.random() * 4
        : layer === 1
        ? 14 + Math.random() * 4
        : 20 + Math.random() * 6;
    return {
      layer,
      spriteIdx,
      x,
      y,
      drawSize,
      vx: 0.14 + layer * 0.08 + Math.random() * 0.12,
      vy: 0.3 + layer * 0.18 + Math.random() * 0.22,
      swayAmp: 0.25 + layer * 0.15,
      swaySpeed: 0.009 + Math.random() * 0.01,
      phase: Math.random() * Math.PI * 2,
      rotation: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 0.018,
      alpha: layer === 0 ? 0.42 : layer === 1 ? 0.62 : 0.8,
    };
  }

  if (season === 'summer') {
    const spriteIdx = Math.floor(Math.random() * spriteCount);
    const drawSize =
      layer === 0
        ? 10 + Math.random() * 5
        : layer === 1
        ? 16 + Math.random() * 6
        : 24 + Math.random() * 8;
    return {
      layer,
      spriteIdx,
      x,
      y: Math.random() * height,
      drawSize,
      vx: (Math.random() - 0.5) * 0.12,
      vy: -(0.12 + layer * 0.08 + Math.random() * 0.12),
      swayAmp: 0.14 + layer * 0.08,
      swaySpeed: 0.008 + Math.random() * 0.008,
      phase: Math.random() * Math.PI * 2,
      rotation: 0,
      rotSpeed: 0,
      alpha: layer === 0 ? 0.24 : layer === 1 ? 0.36 : 0.48,
    };
  }

  // Autumn
  const spriteIdx = Math.floor(Math.random() * spriteCount);
  const drawSize =
    layer === 0
      ? 11 + Math.random() * 4
      : layer === 1
      ? 16 + Math.random() * 5
      : 23 + Math.random() * 7;
  return {
    layer,
    spriteIdx,
    x,
    y,
    drawSize,
    vx: (Math.random() - 0.3) * (0.18 + layer * 0.06),
    vy: 0.36 + layer * 0.2 + Math.random() * 0.24,
    swayAmp: 0.3 + layer * 0.18,
    swaySpeed: 0.009 + Math.random() * 0.009,
    phase: Math.random() * Math.PI * 2,
    rotation: Math.random() * Math.PI * 2,
    rotSpeed: (Math.random() - 0.5) * 0.02,
    alpha: layer === 0 ? 0.46 : layer === 1 ? 0.66 : 0.84,
  };
}

export function SeasonalParticles({ mode = 'auto', theme }: SeasonalParticlesProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeSeason = resolveSeasonalEffect(mode);

  useEffect(() => {
    if (activeSeason === 'off') return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();

    // Pre-render all season sprites ONCE onto tiny offscreen canvases
    const sprites = buildSeasonSprites(activeSeason, theme);
    const spriteCount = sprites.length;

    const getTargetCount = (w: number) => (w < 768 ? 20 : 32);
    const initParticles = (count: number): Particle[] =>
      Array.from({ length: count }, (_, idx) =>
        createParticle(
          width,
          height,
          activeSeason,
          pickDepthLayer(idx, count),
          spriteCount,
          true
        )
      );

    let particles = initParticles(getTargetCount(width));
    let rafId = 0;
    let paused = document.hidden;
    let lastTime = performance.now();

    const tick = (now: number) => {
      if (paused) return;

      // Normalize movement to 60 FPS frame steps, capped to avoid jumps on resume
      const dt = Math.min((now - lastTime) / 16.6667, 2.5);
      lastTime = now;

      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        p.phase += p.swaySpeed * dt;
        p.x += (p.vx + Math.sin(p.phase) * p.swayAmp) * dt;
        p.y += p.vy * dt;
        p.rotation += p.rotSpeed * dt;

        if (activeSeason === 'summer') {
          if (p.y < -28 || p.x < -28 || p.x > width + 28) {
            particles[i] = createParticle(
              width,
              height,
              activeSeason,
              p.layer,
              spriteCount,
              false
            );
            particles[i].y = height + 20;
          }
        } else if (p.y > height + 30) {
          particles[i] = createParticle(
            width,
            height,
            activeSeason,
            p.layer,
            spriteCount,
            false
          );
        } else if (p.x > width + 28) {
          p.x = -24;
        } else if (p.x < -28) {
          p.x = width + 24;
        }

        const sprite = sprites[p.spriteIdx];
        const halfDraw = p.drawSize * 0.5;
        const alpha =
          activeSeason === 'summer'
            ? p.alpha * (0.68 + 0.32 * Math.sin(p.phase * 1.35))
            : p.alpha;

        ctx.globalAlpha = alpha;
        if (p.rotSpeed !== 0) {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.drawImage(sprite, -halfDraw, -halfDraw, p.drawSize, p.drawSize);
          ctx.restore();
        } else {
          ctx.drawImage(sprite, p.x - halfDraw, p.y - halfDraw, p.drawSize, p.drawSize);
        }
      }

      ctx.globalAlpha = 1;
      rafId = window.requestAnimationFrame(tick);
    };

    const handleVisibility = () => {
      paused = document.hidden;
      if (!paused) {
        lastTime = performance.now();
        window.cancelAnimationFrame(rafId);
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const handleResize = () => {
      const prevMobile = width < 768;
      resize();
      const nowMobile = width < 768;
      if (prevMobile !== nowMobile) {
        particles = initParticles(getTargetCount(width));
      }
    };

    window.addEventListener('resize', handleResize);
    document.addEventListener('visibilitychange', handleVisibility);
    if (!paused) {
      lastTime = performance.now();
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [activeSeason, theme]);

  if (activeSeason === 'off') return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{ transform: 'translateZ(0)', willChange: 'transform', contain: 'strict' }}
      className="pointer-events-none fixed inset-0 z-30 h-full w-full"
    />
  );
}

export { SeasonalParticles as SeasonalEffects };
