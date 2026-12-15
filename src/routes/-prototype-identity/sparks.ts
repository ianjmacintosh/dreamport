// PROTOTYPE — throwaway (#300). The spark physics every round-4 variant
// shares, and the store the physics panel edits. Values persist in
// localStorage so they survive switching variants and reloading.
import { useCallback, useEffect, useRef, type RefObject } from "react";

export type Physics = {
  /** Sparks per 10px the pointer travels. */
  trail: number;
  /** Sparks in one click (or one sign-up) eruption. */
  burst: number;
  /** Launch speed of an eruption, px/s. Trails launch at a quarter of it. */
  speed: number;
  /** Downward pull, px/s². */
  gravity: number;
  /** Air resistance: the share of speed lost each second. */
  drag: number;
  /** How long a spark lives, seconds (each varies around this). */
  life: number;
  /** Spark size, px. */
  size: number;
  /** Share of sparks drawn as four-point stars rather than dots. */
  stars: number;
};

export const PHYSICS_LIMITS: Record<
  keyof Physics,
  { min: number; max: number; step: number; label: string }
> = {
  trail: { min: 0, max: 40, step: 1, label: "Trail density" },
  burst: { min: 0, max: 1500, step: 10, label: "Burst size" },
  speed: { min: 50, max: 1500, step: 10, label: "Speed" },
  gravity: { min: -400, max: 1500, step: 10, label: "Gravity" },
  drag: { min: 0, max: 6, step: 0.1, label: "Drag" },
  life: { min: 0.2, max: 4, step: 0.1, label: "Lifetime" },
  size: { min: 1, max: 20, step: 0.5, label: "Size" },
  stars: { min: 0, max: 1, step: 0.05, label: "Stars vs. dots" },
};

export const DEFAULT_PHYSICS: Physics = {
  trail: 12,
  burst: 400,
  speed: 620,
  gravity: 480,
  drag: 1.6,
  life: 1.2,
  size: 5,
  stars: 0.45,
};

const KEY = "dreamport-prototype-spark-physics";

function load(): Physics {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...DEFAULT_PHYSICS, ...(JSON.parse(raw) as Physics) };
  } catch {
    // A missing or unreadable value just means the defaults.
  }
  return DEFAULT_PHYSICS;
}

let current = load();
const listeners = new Set<() => void>();

export function getPhysics() {
  return current;
}

export function setPhysics(next: Partial<Physics>) {
  current = { ...current, ...next };
  localStorage.setItem(KEY, JSON.stringify(current));
  listeners.forEach((l) => l());
}

export function subscribePhysics(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

type Spark = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  star: boolean;
};

export type Spawn = (
  x: number,
  y: number,
  kind: "trail" | "burst" | "drip",
  count?: number,
) => void;

/**
 * Draws sparks into `canvasRef`, sized to `hostRef`, and returns `spawn`,
 * which takes coordinates relative to the host. Does nothing at all when
 * the reader prefers reduced motion.
 */
export function useSparks(
  hostRef: RefObject<HTMLElement | null>,
  canvasRef: RefObject<HTMLCanvasElement | null>,
  colors: string[],
): Spawn {
  const spawnRef = useRef<Spawn>(() => {});

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!host || !canvas || !ctx) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const sparks: Spark[] = [];
    let raf = 0;
    let last = 0;

    function drawStar(x: number, y: number, s: number) {
      if (!ctx) return;
      ctx.beginPath();
      ctx.moveTo(x, y - s);
      ctx.quadraticCurveTo(x, y, x + s, y);
      ctx.quadraticCurveTo(x, y, x, y + s);
      ctx.quadraticCurveTo(x, y, x - s, y);
      ctx.quadraticCurveTo(x, y, x, y - s);
      ctx.fill();
    }

    function frame(now: number) {
      if (!canvas || !ctx || !host) return;
      const ph = getPhysics();
      const dt = Math.min(0.05, Math.max(0, now - last) / 1000);
      last = now;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = host.clientWidth;
      const h = host.clientHeight;
      if (canvas.width !== Math.round(w * dpr))
        canvas.width = Math.round(w * dpr);
      if (canvas.height !== Math.round(h * dpr))
        canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";
      const keep = Math.max(0, 1 - ph.drag * dt);
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i];
        p.life += dt;
        if (p.life >= p.max) {
          sparks.splice(i, 1);
          continue;
        }
        p.vy += ph.gravity * dt;
        p.vx *= keep;
        p.vy *= keep;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const k = 1 - p.life / p.max;
        ctx.globalAlpha = k;
        ctx.fillStyle = p.color;
        if (p.star) drawStar(p.x, p.y, p.size * (0.5 + k));
        else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 0.35 * k + 0.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      raf = sparks.length ? requestAnimationFrame(frame) : 0;
    }

    spawnRef.current = (x, y, kind, count) => {
      const ph = getPhysics();
      const n = count ?? (kind === "burst" ? ph.burst : ph.trail);
      const speed =
        kind === "burst"
          ? ph.speed
          : kind === "trail"
            ? ph.speed * 0.25
            : ph.speed * 0.08;
      for (let i = 0; i < n && sparks.length < 5000; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = speed * (0.25 + Math.random() * 0.75);
        sparks.push({
          x,
          y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v - (kind === "burst" ? speed * 0.3 : 0),
          life: 0,
          max: ph.life * (0.45 + Math.random() * 0.8),
          size: ph.size * (0.4 + Math.random() * 1.2),
          color: colors[Math.floor(Math.random() * colors.length)],
          star: Math.random() < ph.stars,
        });
      }
      if (!raf && sparks.length) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };

    return () => {
      cancelAnimationFrame(raf);
      spawnRef.current = () => {};
    };
  }, [hostRef, canvasRef, colors]);

  return useCallback<Spawn>((...args) => spawnRef.current(...args), []);
}
