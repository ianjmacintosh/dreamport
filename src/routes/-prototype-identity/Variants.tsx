// PROTOTYPE — throwaway (#300). Round 4: Marker (Crimson & Sky, with the
// dream reel inside the word) combined with Sorcerer's sparks, four ways.
// The variants differ only in where the sparks may live:
//   Everywhere    the whole hero; trail and click eruptions
//   From the Word sparks drip off "dream"; point at it or click it for more
//   Spark Band    the hero stays calm; a black night-sky band lower down
//   Button Magic  only Start free sparks, and erupts when you send the form
// Shared skeleton from rounds 1-3: no eyebrows, unnumbered features, the
// seven Dream Sequence Milestones in one edge-to-edge band.
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type ReactNode,
  type RefObject,
} from "react";

import { getPhysics, useSparks, type Spawn } from "./sparks";
import "./identity.css";

// ── Shared content ──────────────────────────────────────────────

const FEATURES = [
  {
    title: "Write every idea down",
    body: "Give each Product its own home. Jot Ideas as they come and Tag them by topic: pricing, style, staff, distribution.",
  },
  {
    title: "Follow a Path",
    body: "Dream Sequence, our free Path, takes you from a rough idea to paying customers, with a Worksheet for every step.",
  },
  {
    title: "Bring your agent",
    body: "Connect the AI agent you already use. It can read your Ideas and fill in a Worksheet, and you can undo anything it does.",
  },
];

// Dream Sequence's real Milestones and outcome lines (migrations 0007, 0010).
const MILESTONES = [
  {
    name: "Rough One-Pager",
    outcome: "Make a one-page summary of your understanding",
  },
  {
    name: "Real Talk",
    outcome: "Learn from future customers by hearing their perspective",
  },
  {
    name: "Solution Matchmaking",
    outcome: "Show a prototype and find its value",
  },
  { name: "Make It Real", outcome: "Build the essential core of your product" },
  {
    name: "Observe & Refine",
    outcome: "Hone your product to meet real user needs",
  },
  {
    name: "Open Enrollment",
    outcome: "Watch real users and make your product essential",
  },
  { name: "Growth", outcome: "Find your growth path" },
];

function SignUp({
  prefix,
  cta,
  onSent,
}: {
  prefix: string;
  cta: string;
  onSent?: (button: HTMLElement) => void;
}) {
  const [sent, setSent] = useState<string | null>(null);
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const button = e.currentTarget.querySelector<HTMLElement>("button");
    if (button) onSent?.(button);
    const email = new FormData(e.currentTarget).get("email");
    setSent(typeof email === "string" && email ? email : "you@example.com");
  }
  if (sent) {
    return (
      <p className={`${prefix}-sent`} role="status">
        We sent a sign-in code to <strong>{sent}</strong>. It’s good for 10
        minutes.
      </p>
    );
  }
  return (
    <form className={`${prefix}-signup`} onSubmit={submit}>
      <label className={`${prefix}-label`} htmlFor={`${prefix}-email`}>
        Email
      </label>
      <div className={`${prefix}-signup-row`}>
        <input
          id={`${prefix}-email`}
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          className={`${prefix}-input`}
        />
        <button type="submit" className={`${prefix}-button`}>
          {cta}
        </button>
      </div>
      <p className={`${prefix}-help`}>
        Free. No password, just a code by email.
      </p>
    </form>
  );
}

function Bar({ prefix }: { prefix: string }) {
  return (
    <header className={`${prefix}-bar`}>
      <div className={`${prefix}-bar-inner`}>
        <a href="#top" className={`${prefix}-wordmark`}>
          Dreamport
        </a>
        <a href="#login" className={`${prefix}-bar-button`}>
          Log In
        </a>
      </div>
    </header>
  );
}

function FooterLinks({ prefix }: { prefix: string }) {
  return (
    <footer className={`${prefix}-footer`}>
      <div className={`${prefix}-footer-inner`}>
        <span className={`${prefix}-footer-mark`}>Dreamport</span>
        <nav aria-label="Footer" className={`${prefix}-footer-links`}>
          <a href="#about">About</a>
          <a href="#privacy">Privacy Policy</a>
          <a href="#terms">Terms of Service</a>
        </nav>
        <small>© 2026 Dreamport</small>
      </div>
    </footer>
  );
}

function Features({ prefix }: { prefix: string }) {
  return (
    <section className={`${prefix}-features`} aria-label="What you can do">
      {FEATURES.map((f) => (
        <article key={f.title} className={`${prefix}-feature`}>
          <h2>{f.title}</h2>
          <p>{f.body}</p>
        </article>
      ))}
    </section>
  );
}

// The free Path: a real sequence, so it is numbered. Each Milestone opens to
// show its outcome, enough to make you curious, not the whole Worksheet.
function PathList({ prefix }: { prefix: string }) {
  return (
    <ol className={`${prefix}-path-list`}>
      {MILESTONES.map((m, i) => (
        <li key={m.name}>
          <details>
            <summary>
              <span className={`${prefix}-path-num`}>{i + 1}</span>
              <span className={`${prefix}-path-name`}>{m.name}</span>
            </summary>
            <p>{m.outcome}</p>
          </details>
        </li>
      ))}
    </ol>
  );
}

function PathSection({ prefix, lede }: { prefix: string; lede: string }) {
  return (
    <section className={`${prefix}-path`}>
      <h2>Dream Sequence, our free Path</h2>
      <p className={`${prefix}-path-lede`}>{lede}</p>
      <PathList prefix={prefix} />
    </section>
  );
}

const PATH_LEDE =
  "Seven Milestones from a rough idea to a business that grows. Open one to see where it takes you.";

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// ── 1. Marker ───────────────────────────────────────────────────

// The dream reel: four scenes, each REEL_SCENE seconds, cross-fading into
// the next. Drawn into a canvas the size of the word, then cut to the
// word's own glyphs, so the type becomes a window onto the footage.
const REEL_SCENE = 3.2;
const REEL_FADE = 0.7;

function hash(n: number) {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
}

function sceneFire(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  t: number,
) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#3a0400");
  g.addColorStop(0.6, "#b31200");
  g.addColorStop(1, "#ff7a00");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 90; i++) {
    const p = (t * (0.5 + hash(i) * 0.6) + hash(i + 7)) % 1;
    const x = hash(i + 3) * W + Math.sin(t * 3 + i) * H * 0.06;
    const y = H * 1.1 - p * H * 1.3;
    const r = (1 - p) * H * (0.12 + hash(i + 9) * 0.14);
    ctx.fillStyle = `hsl(${15 + p * 40} 100% ${50 + p * 25}% / ${0.55 * (1 - p)})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = "source-over";
}

function sceneButterflies(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  t: number,
) {
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, "#00c2ff");
  g.addColorStop(1, "#ff3d9a");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const colors = ["#ffd400", "#ff6a00", "#ffffff", "#1a1aff", "#00e08a"];
  for (let i = 0; i < 14; i++) {
    const x =
      ((hash(i) * W + t * W * (0.08 + hash(i + 2) * 0.1)) % (W * 1.2)) -
      W * 0.1;
    const y = H * (0.2 + hash(i + 4) * 0.6) + Math.sin(t * 2 + i) * H * 0.12;
    const s = H * (0.12 + hash(i + 6) * 0.12);
    const flap = 0.25 + 0.75 * Math.abs(Math.sin(t * 9 + i * 1.3));
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.3 + hash(i + 8) * 0.6);
    ctx.fillStyle = colors[i % colors.length];
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(
        side * s * 0.5 * flap,
        -s * 0.25,
        s * 0.5 * flap,
        s * 0.42,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(
        side * s * 0.35 * flap,
        s * 0.28,
        s * 0.33 * flap,
        s * 0.28,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
    ctx.fillStyle = "#111";
    ctx.fillRect(-s * 0.05, -s * 0.5, s * 0.1, s);
    ctx.restore();
  }
}

function sceneCrystals(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  t: number,
) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#14005c");
  g.addColorStop(1, "#5a00c9");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 26; i++) {
    const grow = Math.min(1, Math.max(0, (t - hash(i) * 1.8) * 1.4));
    if (!grow) continue;
    const cx = hash(i + 1) * W;
    const cy = H * (0.3 + hash(i + 2) * 0.8);
    const len = H * (0.3 + hash(i + 3) * 0.6) * grow;
    const wid = len * 0.22;
    const a = -Math.PI / 2 + (hash(i + 4) - 0.5) * 1.2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a + Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, -len);
    ctx.lineTo(wid, -len * 0.75);
    ctx.lineTo(wid, 0);
    ctx.lineTo(-wid, 0);
    ctx.lineTo(-wid, -len * 0.75);
    ctx.closePath();
    ctx.fillStyle = `hsl(${180 + hash(i + 5) * 80} 100% 65% / 0.5)`;
    ctx.fill();
    ctx.strokeStyle = "hsl(190 100% 92% / 0.9)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }
  ctx.globalCompositeOperation = "source-over";
}

function sceneLaunch(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  t: number,
) {
  const g = ctx.createRadialGradient(
    W * 0.7,
    H * 0.2,
    0,
    W * 0.7,
    H * 0.2,
    W * 0.8,
  );
  g.addColorStop(0, "#ff2d75");
  g.addColorStop(0.35, "#4b0fa8");
  g.addColorStop(1, "#050018");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#fff";
  for (let i = 0; i < 70; i++) {
    const r = hash(i + 30) * 1.6 + 0.4;
    ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(t * 3 + i));
    ctx.fillRect(hash(i) * W, hash(i + 11) * H, r, r);
  }
  ctx.globalAlpha = 1;
  // The rocket climbs from bottom-left to top-right, exhaust blooming behind.
  const p = Math.min(1, t / (REEL_SCENE + REEL_FADE));
  const rx = W * (0.05 + p * 0.95);
  const ry = H * (1.05 - p * 1.0);
  ctx.globalCompositeOperation = "lighter";
  for (let k = 0; k < 40; k++) {
    const back = k / 40;
    const x = rx - back * W * 0.45 + Math.sin(k * 3 + t * 20) * 4;
    const y = ry + back * H * 0.5;
    ctx.fillStyle = `hsl(${40 - back * 30} 100% ${70 - back * 30}% / ${0.5 * (1 - back)})`;
    ctx.beginPath();
    ctx.arc(x, y, H * 0.05 + back * H * 0.12, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(rx, ry, H * 0.04, 0, Math.PI * 2);
  ctx.fill();
}

const SCENES = [sceneFire, sceneButterflies, sceneCrystals, sceneLaunch];

function drawReel(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  t: number,
) {
  const total = SCENES.length * REEL_SCENE;
  const tt = t % total;
  const i = Math.floor(tt / REEL_SCENE);
  const local = tt - i * REEL_SCENE;
  SCENES[i](ctx, W, H, local + REEL_FADE);
  if (local > REEL_SCENE - REEL_FADE) {
    const next = (i + 1) % SCENES.length;
    ctx.globalAlpha = (local - (REEL_SCENE - REEL_FADE)) / REEL_FADE;
    SCENES[next](ctx, W, H, local - (REEL_SCENE - REEL_FADE));
    ctx.globalAlpha = 1;
  }
}

function DreamWord({
  word,
  outerRef,
}: {
  word: string;
  outerRef?: RefObject<HTMLSpanElement | null>;
}) {
  const spanRef = useRef<HTMLSpanElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const span = spanRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!span || !canvas || !ctx) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const start = performance.now();
    function frame(now: number) {
      if (!span || !canvas || !ctx) return;
      const cs = getComputedStyle(span);
      const size = parseFloat(cs.fontSize);
      const pad = size * 0.2;
      const w = span.offsetWidth + pad * 2;
      const h = span.offsetHeight + pad * 2;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(w * dpr))
        canvas.width = Math.round(w * dpr);
      if (canvas.height !== Math.round(h * dpr))
        canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      canvas.style.left = canvas.style.top = `${-pad}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = "source-over";
      ctx.clearRect(0, 0, w, h);
      drawReel(ctx, w, h, still ? 1.5 : Math.max(0, now - start) / 1000);
      // Keep only what falls inside the word's own letters.
      ctx.globalCompositeOperation = "destination-in";
      ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      ctx.letterSpacing = cs.letterSpacing;
      ctx.textBaseline = "alphabetic";
      ctx.fillStyle = "#000";
      const m = ctx.measureText(word);
      const asc = m.fontBoundingBoxAscent;
      const desc = m.fontBoundingBoxDescent;
      const baseline = pad + (span.offsetHeight - (asc + desc)) / 2 + asc;
      ctx.fillText(word, pad, baseline);
      if (!still) raf = requestAnimationFrame(frame);
    }
    let cancelled = false;
    void document.fonts.ready.then(() => {
      if (!cancelled) raf = requestAnimationFrame(frame);
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, [word]);
  return (
    <span
      ref={(el) => {
        spanRef.current = el;
        if (outerRef) outerRef.current = el;
      }}
      className="mk-dream"
    >
      <span className="mk-dream-text">{word}</span>
      <canvas ref={canvasRef} className="mk-dream-reel" aria-hidden="true" />
    </span>
  );
}

// Sorcerer's night sky, reused by Spark Band.
const SOR_BLUE = "#7ec8ff";
const SOR_RED = "#e0262f";

type StarKind = "four" | "five" | "six" | "dot";

function starPoints(kind: StarKind) {
  const n = kind === "five" ? 5 : 6;
  const inner = kind === "five" ? 0.42 : 0.55;
  return Array.from({ length: n * 2 }, (_, i) => {
    const a = (Math.PI / n) * i - Math.PI / 2;
    const r = i % 2 ? 12 * inner : 12;
    return `${(12 + Math.cos(a) * r).toFixed(2)},${(12 + Math.sin(a) * r).toFixed(2)}`;
  }).join(" ");
}

function SkyStar({ kind, style }: { kind: StarKind; style: CSSProperties }) {
  return (
    <svg
      className="sor-star"
      viewBox="0 0 24 24"
      aria-hidden="true"
      style={style}
    >
      {kind === "four" && (
        <path d="M12 0C12.9 7.6 16.4 11.1 24 12 16.4 12.9 12.9 16.4 12 24 11.1 16.4 7.6 12.9 0 12 7.6 11.1 11.1 7.6 12 0Z" />
      )}
      {(kind === "five" || kind === "six") && (
        <polygon points={starPoints(kind)} />
      )}
      {kind === "dot" && <circle cx="12" cy="12" r="5" />}
    </svg>
  );
}

const SKY = (() => {
  const r = seeded(31);
  const kinds: StarKind[] = ["four", "five", "six", "dot", "dot"];
  return Array.from({ length: 46 }, () => {
    const roll = r();
    return {
      kind: kinds[Math.floor(r() * kinds.length)],
      x: r() * 100,
      y: r() * 100,
      size: 6 + Math.pow(r(), 2.5) * 26,
      color: roll < 0.6 ? "#ffffff" : roll < 0.9 ? SOR_BLUE : SOR_RED,
      delay: Math.round(r() * 5000),
      dur: 3000 + Math.round(r() * 3000),
    };
  });
})();

// ── Round 4: Marker × Sorcerer ──────────────────────────────────
// Crimson & Sky, the dream reel in the word, and Sorcerer's sparks. The
// four variants differ only in where the sparks are allowed to live.

// Red is invisible on crimson, so the hero's sparks are white, sky, gold, pink.
const CRIMSON_SPARKS = [
  "#ffffff",
  "#ffffff",
  "#8fdcff",
  "#8fdcff",
  "#fff3b0",
  "#ffc2cf",
];
const NIGHT_SPARKS = [
  "#ffffff",
  "#ffffff",
  SOR_BLUE,
  SOR_BLUE,
  SOR_RED,
  "#fff3b0",
];

/**
 * Sparks follow the pointer while it moves over `targetRef`, and erupt
 * where it clicks if `burst` is set. Coordinates are relative to `hostRef`,
 * the element the spark canvas covers.
 */
function usePointerSparks(
  hostRef: RefObject<HTMLElement | null>,
  targetRef: RefObject<HTMLElement | null>,
  spawn: Spawn,
  burst: boolean,
) {
  useEffect(() => {
    const host = hostRef.current;
    const target = targetRef.current;
    if (!host || !target) return;
    let prev: { x: number; y: number } | null = null;
    let carry = 0;
    const at = (e: PointerEvent) => {
      const r = host.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const move = (e: PointerEvent) => {
      const p = at(e);
      const d = prev ? Math.hypot(p.x - prev.x, p.y - prev.y) : 10;
      prev = p;
      carry += (getPhysics().trail * d) / 10;
      const n = Math.floor(carry);
      carry -= n;
      if (n) spawn(p.x, p.y, "trail", n);
    };
    const down = (e: PointerEvent) => {
      if (!burst) return;
      const p = at(e);
      spawn(p.x, p.y, "burst");
    };
    const leave = () => {
      prev = null;
    };
    target.addEventListener("pointermove", move);
    target.addEventListener("pointerdown", down);
    target.addEventListener("pointerleave", leave);
    return () => {
      target.removeEventListener("pointermove", move);
      target.removeEventListener("pointerdown", down);
      target.removeEventListener("pointerleave", leave);
    };
  }, [hostRef, targetRef, spawn, burst]);
}

function MarkerPage({
  topRef,
  wordRef,
  sparks,
  onSent,
  afterMain,
}: {
  topRef?: RefObject<HTMLDivElement | null>;
  wordRef?: RefObject<HTMLSpanElement | null>;
  sparks?: ReactNode;
  onSent?: (button: HTMLElement) => void;
  afterMain?: ReactNode;
}) {
  return (
    <div className="idv idv-mk" data-palette="1">
      <div className="mk-top" ref={topRef}>
        {sparks}
        <Bar prefix="mk" />
        <section className="mk-hero">
          <h1 className="mk-title">
            It was all a <DreamWord word="dream" outerRef={wordRef} />.
          </h1>
          <div className="mk-intro">
            <p className="mk-lede">
              Then you wrote it down, broke it into steps, and built it.
              Dreamport is a free place to put your product ideas in order. Your
              creativity is the only limit.
            </p>
            <SignUp prefix="mk" cta="Start free" onSent={onSent} />
          </div>
        </section>
      </div>
      <main className="mk-main">
        <Features prefix="mk" />
        <PathSection prefix="mk" lede={PATH_LEDE} />
      </main>
      {afterMain}
      <FooterLinks prefix="mk" />
    </div>
  );
}

// 1. Everywhere: the whole hero is the sorcerer's sky.
export function Everywhere() {
  const top = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const spawn = useSparks(top, canvas, CRIMSON_SPARKS);
  usePointerSparks(top, top, spawn, true);
  return (
    <MarkerPage
      topRef={top}
      sparks={<canvas ref={canvas} className="mk-sparks" aria-hidden="true" />}
    />
  );
}

// 2. From the Word: sparks drip off "dream" like a lit sparkler; point at
// the word and they follow, click it and it erupts. The rest stays still.
export function FromTheWord() {
  const top = useRef<HTMLDivElement>(null);
  const word = useRef<HTMLSpanElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const spawn = useSparks(top, canvas, CRIMSON_SPARKS);
  usePointerSparks(top, word, spawn, true);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => {
      const host = top.current;
      const w = word.current;
      if (!host || !w) return;
      const h = host.getBoundingClientRect();
      const r = w.getBoundingClientRect();
      spawn(
        r.left - h.left + Math.random() * r.width,
        r.top - h.top + r.height * (0.25 + Math.random() * 0.5),
        "drip",
        2,
      );
    }, 45);
    return () => window.clearInterval(id);
  }, [spawn]);
  return (
    <MarkerPage
      topRef={top}
      wordRef={word}
      sparks={<canvas ref={canvas} className="mk-sparks" aria-hidden="true" />}
    />
  );
}

// 3. Spark Band: Marker's hero stays exactly as it was; Sorcerer's black
// sky becomes a closing band near the bottom of the page.
export function SparkBand() {
  const band = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const spawn = useSparks(band, canvas, NIGHT_SPARKS);
  usePointerSparks(band, band, spawn, true);
  return (
    <MarkerPage
      afterMain={
        <section className="mk-band" ref={band}>
          <div className="sor-sky" aria-hidden="true">
            {SKY.map((s, i) => (
              <SkyStar
                key={i}
                kind={s.kind}
                style={{
                  left: `${s.x}%`,
                  top: `${s.y}%`,
                  width: s.size,
                  height: s.size,
                  fill: s.color,
                  animationDelay: `${s.delay}ms`,
                  animationDuration: `${s.dur}ms`,
                }}
              />
            ))}
          </div>
          <canvas ref={canvas} className="mk-sparks" aria-hidden="true" />
          <div className="mk-band-inner">
            <h2>Point at the sky. Make something happen.</h2>
            <p className="mk-band-lede">
              Every Product on Dreamport started as somebody’s idea. Yours is
              next.
            </p>
            <SignUp prefix="mkb" cta="Start free" />
          </div>
        </section>
      }
    />
  );
}

// 4. Button Magic: nothing moves until the pointer reaches Start free.
// Over the button, sparks pour off it; sending the form makes it erupt.
export function ButtonMagic() {
  const top = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const spawn = useSparks(top, canvas, CRIMSON_SPARKS);
  useEffect(() => {
    const host = top.current;
    if (!host) return;
    let carry = 0;
    let prev: { x: number; y: number } | null = null;
    const move = (e: PointerEvent) => {
      if (!(e.target as HTMLElement).closest(".mk-button")) {
        prev = null;
        return;
      }
      const r = host.getBoundingClientRect();
      const p = { x: e.clientX - r.left, y: e.clientY - r.top };
      if (!prev) spawn(p.x, p.y, "burst", Math.round(getPhysics().burst / 8));
      const d = prev ? Math.hypot(p.x - prev.x, p.y - prev.y) : 10;
      prev = p;
      carry += (getPhysics().trail * Math.max(d, 4)) / 10;
      const n = Math.floor(carry);
      carry -= n;
      if (n) spawn(p.x, p.y, "trail", n);
    };
    host.addEventListener("pointermove", move);
    return () => host.removeEventListener("pointermove", move);
  }, [spawn]);
  return (
    <MarkerPage
      topRef={top}
      sparks={<canvas ref={canvas} className="mk-sparks" aria-hidden="true" />}
      onSent={(button) => {
        const host = top.current;
        if (!host) return;
        const h = host.getBoundingClientRect();
        const b = button.getBoundingClientRect();
        const x = b.left - h.left + b.width / 2;
        const y = b.top - h.top + b.height / 2;
        spawn(x, y, "burst", getPhysics().burst * 2);
      }}
    />
  );
}
