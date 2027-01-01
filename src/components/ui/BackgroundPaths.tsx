import { type ReactNode, useEffect, useRef } from 'react';

interface BackgroundPathsProps {
  className?: string;
  children?: ReactNode;
  count?: number;
  spread?: number;
  angle?: number;
  speed?: number;
  interactive?: boolean;
}

const SAMPLES = 60;
const OVERSCAN = 0.06;
const DRAW_MS = 1400;
const DRAW_STAGGER_MS = 38;
const PART_RADIUS = 160;
const PART_PUSH = 50;

interface Layer {
  width: number;
  opacity: number;
  phase: number;
  pace: number;
  part: number;
}

const LAYERS: Layer[] = [
  { width: 0.85, opacity: 0.14, phase: 0.6, pace: 0.55, part: 0.4 },
  { width: 1.0, opacity: 0.24, phase: 0.3, pace: 0.7, part: 0.7 },
  { width: 1.25, opacity: 0.34, phase: 0, pace: 0.85, part: 1 },
];

interface Pointer {
  x: number;
  y: number;
  amount: number;
  on: boolean;
}

interface Frame {
  width: number;
  height: number;
  time: number;
  drawn: number[];
  pointer: Pointer;
}

interface Shape {
  count: number;
  spread: number;
  slope: number;
  interactive: boolean;
}

function lineY(s: number, u: number, layer: Layer, frame: Frame, shape: Shape, band: number) {
  const t = frame.time * layer.pace;
  const x = u * frame.width;
  const center =
    frame.height * 0.5 +
    shape.slope * (x - frame.width / 2) +
    band * 0.09 * Math.sin(Math.PI * 2 * (0.75 * u + 0.1) + layer.phase + t * 0.3);
  const turn = 0.22 + 0.08 * Math.sin(t * 0.18 + layer.phase);
  const breathe = 0.26 * Math.sin(t * 0.42 + s * 4 + layer.phase);
  const twist = Math.cos(Math.PI * (u - turn) + s * (0.6 + breathe) + layer.phase);
  return center + s * shape.spread * band * twist;
}

function part(x: number, y: number, frame: Frame, strength: number) {
  const { pointer } = frame;
  if (pointer.amount < 0.001) return y;
  const dx = x - pointer.x;
  const dy = y - pointer.y;
  const falloff = Math.exp(-(dx * dx + dy * dy) / (PART_RADIUS * PART_RADIUS));
  const side = dy / (Math.abs(dy) + 26);
  return y + side * falloff * PART_PUSH * strength * pointer.amount;
}

function drawLines(ctx: CanvasRenderingContext2D, frame: Frame, shape: Shape, color: string) {
  const { width, height } = frame;
  ctx.clearRect(0, 0, width, height);
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const band = Math.min(height, width * 1.1);
  const perLayer = Math.max(1, Math.round(shape.count / LAYERS.length));
  const xs = new Float32Array(SAMPLES + 1);
  const ys = new Float32Array(SAMPLES + 1);

  LAYERS.forEach((layer, layerIndex) => {
    ctx.lineWidth = layer.width;
    for (let i = 0; i < perLayer; i++) {
      const drawn = frame.drawn[layerIndex * perLayer + i] ?? 1;
      if (drawn <= 0) continue;
      const s = perLayer === 1 ? 0 : i / (perLayer - 1) - 0.5;
      const last = Math.max(1, Math.ceil(SAMPLES * drawn));
      for (let k = 0; k <= last; k++) {
        const u = -OVERSCAN + (k / SAMPLES) * (1 + OVERSCAN * 2);
        const x = u * width;
        const y = lineY(s, u, layer, frame, shape, band);
        xs[k] = x;
        ys[k] = shape.interactive ? part(x, y, frame, layer.part) : y;
      }
      ctx.globalAlpha = layer.opacity * (0.4 + 0.6 * (1 - Math.abs(s) * 2));
      ctx.beginPath();
      ctx.moveTo(xs[0], ys[0]);
      for (let k = 1; k < last; k++) {
        const mx = (xs[k] + xs[k + 1]) / 2;
        const my = (ys[k] + ys[k + 1]) / 2;
        ctx.quadraticCurveTo(xs[k], ys[k], mx, my);
      }
      ctx.lineTo(xs[last], ys[last]);
      ctx.stroke();
    }
  });
  ctx.globalAlpha = 1;
}

const EASE_OUT = (t: number) => 1 - (1 - t) ** 3;

/**
 * Adapted from Kokonut UI `background-paths.tsx` (MIT).
 * Subtle flowing hairline ribbons that gently part around the cursor and follow theme CSS vars.
 */
export function BackgroundPaths({
  className = '',
  children,
  count = 27,
  spread = 0.9,
  angle = -7,
  speed = 0.55,
  interactive = true,
}: BackgroundPathsProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!(root && canvas && ctx)) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const shape: Shape = {
      count,
      spread,
      slope: Math.tan((angle * Math.PI) / 180),
      interactive: interactive && !reduceMotion,
    };
    const perLayer = Math.max(1, Math.round(count / LAYERS.length));
    const total = perLayer * LAYERS.length;
    const frame: Frame = {
      width: 0,
      height: 0,
      time: 40,
      drawn: new Array(total).fill(reduceMotion ? 1 : 0),
      pointer: { x: 0, y: 0, amount: 0, on: false },
    };

    const getColor = () => getComputedStyle(document.documentElement).getPropertyValue('--path-color').trim() || 'rgba(201,169,110,0.22)';
    let color = getColor();
    let start = 0;
    let last = 0;
    let raf = 0;
    let visible = !document.hidden;

    const paint = () => drawLines(ctx, frame, shape, color);

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      frame.width = rect.width;
      frame.height = rect.height;
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      paint();
    };

    const loop = (now: number) => {
      raf = 0;
      if (!start) {
        start = now;
        last = now;
      }
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      frame.time += dt * speed;
      const elapsed = now - start;
      for (let i = 0; i < frame.drawn.length; i++) {
        if (frame.drawn[i] < 1) {
          const local = (elapsed - (i % perLayer) * DRAW_STAGGER_MS) / DRAW_MS;
          frame.drawn[i] = EASE_OUT(Math.min(Math.max(local, 0), 1));
        }
      }
      frame.pointer.amount += ((frame.pointer.on ? 1 : 0) - frame.pointer.amount) * 0.08;
      paint();
      const settling =
        frame.drawn.some((d) => d < 1) ||
        (frame.pointer.amount > 0.001 && !frame.pointer.on) ||
        frame.pointer.on;
      if (visible && (speed > 0 || settling)) {
        raf = requestAnimationFrame(loop);
      }
    };

    const play = () => {
      if (!raf && visible && !reduceMotion) {
        last = performance.now();
        raf = requestAnimationFrame(loop);
      }
    };

    resize();
    canvas.style.opacity = '1';
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);

    const onVisibility = () => {
      visible = !document.hidden;
      if (visible) play();
    };
    document.addEventListener('visibilitychange', onVisibility);

    const colorTimer = window.setInterval(() => {
      if (!visible) return;
      const next = getColor();
      if (next !== color) {
        color = next;
        paint();
      }
    }, 400);

    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' || !shape.interactive) return;
      frame.pointer.x = event.clientX;
      frame.pointer.y = event.clientY;
      frame.pointer.on = true;
      play();
    };
    const onLeave = () => {
      frame.pointer.on = false;
      play();
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerleave', onLeave);
    play();

    return () => {
      cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearInterval(colorTimer);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerleave', onLeave);
    };
  }, [count, spread, angle, speed, interactive]);

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-0 overflow-hidden ${className}`}
      style={{
        maskImage: 'linear-gradient(to bottom, transparent, #000 18%, #000 84%, transparent)',
        WebkitMaskImage: 'linear-gradient(to bottom, transparent, #000 18%, #000 84%, transparent)',
      }}
    >
      <canvas ref={canvasRef} className="h-full w-full opacity-0 transition-opacity duration-700" />
      {children}
    </div>
  );
}

export default BackgroundPaths;
