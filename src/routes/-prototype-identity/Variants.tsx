// PROTOTYPE — throwaway (#300). Round 2. Four visual identities for
// Dreamport, each drawn as the signed-out landing page. Round 1's favourite
// (All a Dream) set the shared skeleton: a big headline, three features
// that aren't numbered, and all seven Dream Sequence Milestones, each one
// opening to show what it gets you. No eyebrow labels anywhere.
//   Marker          editorial type; a hand-drawn ring circles a word
//   Daylight Stars  surreal: a constellation in a bright noon sky
//   Kaleidoscope    a generative loop of flowers, crystals, rockets, orbits
//   Sorcerer        Fantasia's palette; sparks follow the pointer and erupt
//
// Round 3: Marker's ring became a dream reel inside the word, the free Path
// runs edge to edge as one band, Starfall became Sorcerer.
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react";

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

function SignUp({ prefix, cta }: { prefix: string; cta: string }) {
  const [sent, setSent] = useState<string | null>(null);
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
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

function DreamWord({ word }: { word: string }) {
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
    void document.fonts.ready.then(() => {
      raf = requestAnimationFrame(frame);
    });
    return () => cancelAnimationFrame(raf);
  }, [word]);
  return (
    <span ref={spanRef} className="mk-dream">
      <span className="mk-dream-text">{word}</span>
      <canvas ref={canvasRef} className="mk-dream-reel" aria-hidden="true" />
    </span>
  );
}

export function Marker({ palette = 0 }: { palette?: number }) {
  return (
    <div className="idv idv-mk" data-palette={palette}>
      <div className="mk-top">
        <Bar prefix="mk" />
        <section className="mk-hero">
          <h1 className="mk-title">
            It was all a <DreamWord word="dream" />.
          </h1>
          <div className="mk-intro">
            <p className="mk-lede">
              Then you wrote it down, broke it into steps, and built it.
              Dreamport is a free place to put your product ideas in order. Your
              creativity is the only limit.
            </p>
            <SignUp prefix="mk" cta="Start free" />
          </div>
        </section>
      </div>
      <main className="mk-main">
        <Features prefix="mk" />
        <PathSection prefix="mk" lede={PATH_LEDE} />
      </main>
      <FooterLinks prefix="mk" />
    </div>
  );
}

// ── 2. Daylight Stars ───────────────────────────────────────────

// Seven stars, one per Milestone, climbing left to right across the sky.
const DAY_STARS = [
  { x: 40, y: 250 },
  { x: 170, y: 205 },
  { x: 290, y: 235 },
  { x: 420, y: 150 },
  { x: 560, y: 175 },
  { x: 690, y: 90 },
  { x: 840, y: 40 },
];

const DAY_DUST = (() => {
  const r = seeded(11);
  return Array.from({ length: 40 }, () => ({
    x: r() * 880,
    y: r() * 290,
    s: 2 + r() * 4,
  }));
})();

function StarShape({ x, y, s }: { x: number; y: number; s: number }) {
  // A five-point star centred on (x, y), outer radius s.
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rad = i % 2 ? s * 0.45 : s;
    return `${(x + Math.cos(a) * rad).toFixed(1)},${(y + Math.sin(a) * rad).toFixed(1)}`;
  }).join(" ");
  return <polygon points={pts} />;
}

export function DaylightStars() {
  const d = DAY_STARS.map((p, i) => `${i ? "L" : "M"}${p.x} ${p.y}`).join(" ");
  return (
    <div className="idv idv-day">
      <div className="day-sky">
        <Bar prefix="day" />
        <section className="day-hero">
          <h1 className="day-title">Dream with your eyes open</h1>
          <p className="day-lede">
            Dreamport is a free place to put your product ideas in order, then
            follow them, star by star, to something real.
          </p>
          <SignUp prefix="day" cta="Start free" />
        </section>
        <svg
          className="day-constellation"
          viewBox="0 0 880 300"
          aria-hidden="true"
        >
          <g className="day-dust">
            {DAY_DUST.map((p, i) => (
              <StarShape key={i} x={p.x} y={p.y} s={p.s} />
            ))}
          </g>
          <path d={d} className="day-line" pathLength={1} />
          {DAY_STARS.map((p, i) => (
            <g
              key={i}
              className="day-star"
              style={{ animationDelay: `${250 + i * 160}ms` }}
            >
              <StarShape x={p.x} y={p.y} s={i === 6 ? 26 : 16} />
            </g>
          ))}
        </svg>
      </div>
      <main className="day-main">
        <Features prefix="day" />
        <PathSection
          prefix="day"
          lede="Seven Milestones, one for each star in the sky above. Open one to see where it takes you."
        />
      </main>
      <FooterLinks prefix="day" />
    </div>
  );
}

// ── 3. Kaleidoscope ─────────────────────────────────────────────

const SEGMENTS = 12;

function drawWedge(ctx: CanvasRenderingContext2D, R: number, t: number) {
  const wedge = (Math.PI * 2) / SEGMENTS;
  const hue = (t * 25) % 360;

  // Warp: stars streaming out from the centre.
  for (let k = 0; k < 14; k++) {
    const p = (t * (0.12 + hash(k) * 0.1) + hash(k + 40)) % 1;
    const a = wedge * hash(k + 80);
    const r = R * p * p;
    ctx.strokeStyle = `hsl(0 0% 100% / ${0.9 * p})`;
    ctx.lineWidth = 1 + p * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92);
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    ctx.stroke();
  }

  // Flowers: big petals blooming and turning, out along the wedge.
  for (let k = 0; k < 6; k++) {
    const r = R * (0.1 + k * 0.14);
    const a = wedge * (0.25 + 0.5 * (0.5 + 0.5 * Math.sin(t * 0.5 + k)));
    const bloom = 0.55 + 0.45 * Math.sin(t * 1.1 + k * 1.7);
    ctx.save();
    ctx.translate(Math.cos(a) * r, Math.sin(a) * r);
    ctx.rotate(t * 0.5 + k);
    ctx.fillStyle = `hsl(${(hue + k * 60) % 360} 100% 58% / 0.85)`;
    for (let p = 0; p < 7; p++) {
      ctx.rotate((Math.PI * 2) / 7);
      ctx.beginPath();
      ctx.ellipse(
        R * 0.05 * bloom,
        0,
        R * 0.055 * bloom,
        R * 0.02,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.012, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Crystals: filled hexagons that grow, flare, and start again.
  for (let k = 0; k < 4; k++) {
    const phase = (t * 0.3 + k / 4) % 1;
    const r = R * (0.2 + k * 0.2);
    const a = wedge * 0.55;
    const size = R * 0.16 * phase;
    ctx.save();
    ctx.translate(Math.cos(a) * r, Math.sin(a) * r);
    ctx.rotate(phase * 1.5);
    ctx.beginPath();
    for (let v = 0; v <= 6; v++) {
      const va = (Math.PI / 3) * v;
      if (v) ctx.lineTo(Math.cos(va) * size, Math.sin(va) * size);
      else ctx.moveTo(size, 0);
    }
    ctx.fillStyle = `hsl(${(hue + 170 + k * 35) % 360} 100% 60% / ${0.45 * (1 - phase)})`;
    ctx.fill();
    ctx.strokeStyle = `hsl(${(hue + 170 + k * 35) % 360} 100% 80% / ${1 - phase})`;
    ctx.lineWidth = Math.max(1.5, R * 0.005);
    ctx.stroke();
    ctx.restore();
  }

  // Supernovas: a burst of rays somewhere in the wedge every few seconds.
  const nova = (t * 0.28) % 1;
  const na = wedge * 0.4;
  const nr = R * 0.45;
  ctx.save();
  ctx.translate(Math.cos(na) * nr, Math.sin(na) * nr);
  ctx.strokeStyle = `hsl(${(hue + 300) % 360} 100% 70% / ${1 - nova})`;
  ctx.lineWidth = Math.max(2, R * 0.006);
  for (let ray = 0; ray < 9; ray++) {
    const ra = (Math.PI * 2 * ray) / 9;
    ctx.beginPath();
    ctx.moveTo(Math.cos(ra) * R * 0.02, Math.sin(ra) * R * 0.02);
    ctx.lineTo(Math.cos(ra) * R * 0.2 * nova, Math.sin(ra) * R * 0.2 * nova);
    ctx.stroke();
  }
  ctx.restore();

  // Rockets: climbing out from the centre with a fat, glowing trail.
  const launch = (t * 0.22) % 1;
  const ra = wedge * 0.18;
  const rr = R * (0.05 + launch * 0.95);
  const tipX = Math.cos(ra) * rr;
  const tipY = Math.sin(ra) * rr;
  const grad = ctx.createLinearGradient(tipX * 0.3, tipY * 0.3, tipX, tipY);
  grad.addColorStop(0, "hsl(20 100% 55% / 0)");
  grad.addColorStop(1, `hsl(${(hue + 40) % 360} 100% 65%)`);
  ctx.strokeStyle = grad;
  ctx.lineWidth = Math.max(3, R * 0.014);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(tipX * 0.3, tipY * 0.3);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(tipX, tipY, Math.max(2.5, R * 0.01), 0, Math.PI * 2);
  ctx.fill();

  // Orbits: planets on rings, like a diagram in a science textbook.
  for (let k = 0; k < 3; k++) {
    const r = R * (0.35 + k * 0.22);
    const a = (t * (0.2 + k * 0.09) + k) % wedge;
    ctx.fillStyle = `hsl(${(hue + 90 + k * 70) % 360} 100% 65%)`;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r, Math.sin(a) * r, R * 0.018, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "hsl(0 0% 100% / 0.25)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, wedge);
    ctx.stroke();
  }
}

function KaleidoCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const start = performance.now();

    function frame(now: number) {
      if (!canvas || !ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (canvas.width !== Math.round(w * dpr)) {
        canvas.width = Math.round(w * dpr);
      }
      if (canvas.height !== Math.round(h * dpr)) {
        canvas.height = Math.round(h * dpr);
      }
      const t = still ? 14 : (now - start) / 1000 + 14;
      const R = Math.hypot(w, h) / 2;
      const wedge = (Math.PI * 2) / SEGMENTS;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = "source-over";
      // Deep space with drifting nebulae of hot colour behind the scope.
      ctx.fillStyle = "#0a0420";
      ctx.fillRect(0, 0, w, h);
      const nebulae: [number, number, string][] = [
        [0.2 + 0.1 * Math.sin(t * 0.3), 0.3, "255 30 140"],
        [0.8, 0.25 + 0.1 * Math.cos(t * 0.25), "0 200 255"],
        [0.6 + 0.1 * Math.cos(t * 0.2), 0.85, "255 140 0"],
      ];
      for (const [nx, ny, rgb] of nebulae) {
        const ng = ctx.createRadialGradient(
          nx * w,
          ny * h,
          0,
          nx * w,
          ny * h,
          R * 0.7,
        );
        ng.addColorStop(0, `rgb(${rgb} / 0.55)`);
        ng.addColorStop(1, `rgb(${rgb} / 0)`);
        ctx.fillStyle = ng;
        ctx.fillRect(0, 0, w, h);
      }
      ctx.globalCompositeOperation = "lighter";
      ctx.translate(w / 2, h / 2);
      ctx.rotate(t * 0.05);
      for (let i = 0; i < SEGMENTS; i++) {
        ctx.save();
        ctx.rotate(i * wedge);
        if (i % 2) {
          ctx.rotate(wedge);
          ctx.scale(1, -1);
        }
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, R, 0, wedge);
        ctx.closePath();
        ctx.clip();
        drawWedge(ctx, R, t);
        ctx.restore();
      }
      if (!still) raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={ref} className="ka-canvas" aria-hidden="true" />;
}

export function Kaleidoscope() {
  return (
    <div className="idv idv-ka">
      <div className="ka-stage">
        <KaleidoCanvas />
        <Bar prefix="ka" />
        <section className="ka-hero">
          <h1 className="ka-title">
            Make something that didn’t exist yesterday
          </h1>
          <p className="ka-lede">
            Dreamport is a free place to put your product ideas in order, and a
            Path to follow from the first spark to paying customers.
          </p>
          <SignUp prefix="ka" cta="Start free" />
        </section>
      </div>
      <main className="ka-main">
        <Features prefix="ka" />
        <PathSection prefix="ka" lede={PATH_LEDE} />
      </main>
      <FooterLinks prefix="ka" />
    </div>
  );
}

// ── 4. Sorcerer ─────────────────────────────────────────────────
// Fantasia's apprentice: a light-blue hat, a red robe, white gloves, black
// and white. Stars of several shapes hang in a black sky; wave the pointer
// and sparks trail it, click (or tap) and they erupt.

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

function Sparkler() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const host = canvas?.parentElement;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !host || !ctx) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const sparks: Spark[] = [];
    const colors = [
      "#ffffff",
      "#ffffff",
      SOR_BLUE,
      SOR_BLUE,
      SOR_RED,
      "#fff3b0",
    ];
    let raf = 0;
    let last = 0;
    let prev: { x: number; y: number } | null = null;

    function spawn(x: number, y: number, n: number, speed: number) {
      for (let i = 0; i < n && sparks.length < 500; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = speed * (0.3 + Math.random() * 0.7);
        sparks.push({
          x,
          y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v - speed * 0.3,
          life: 0,
          max: 0.5 + Math.random() * 0.8,
          size: 2 + Math.random() * 6,
          color: colors[Math.floor(Math.random() * colors.length)],
          star: Math.random() < 0.45,
        });
      }
      if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    }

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
      const dt = Math.min(0.05, (now - last) / 1000);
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
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i];
        p.life += dt;
        if (p.life >= p.max) {
          sparks.splice(i, 1);
          continue;
        }
        p.vy += 520 * dt;
        p.vx *= 1 - 1.8 * dt;
        p.vy *= 1 - 1.8 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const k = 1 - p.life / p.max;
        ctx.globalAlpha = k;
        ctx.fillStyle = p.color;
        if (p.star) drawStar(p.x, p.y, p.size * (0.6 + k));
        else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 0.35 * k + 0.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      raf = sparks.length ? requestAnimationFrame(frame) : 0;
    }

    function local(e: PointerEvent) {
      const r = host!.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }
    function onMove(e: PointerEvent) {
      const p = local(e);
      const dist = prev ? Math.hypot(p.x - prev.x, p.y - prev.y) : 0;
      prev = p;
      spawn(p.x, p.y, Math.min(8, 1 + Math.round(dist / 6)), 140);
    }
    function onDown(e: PointerEvent) {
      const p = local(e);
      spawn(p.x, p.y, 70, 520);
    }
    function onLeave() {
      prev = null;
    }
    host.addEventListener("pointermove", onMove);
    host.addEventListener("pointerdown", onDown);
    host.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(raf);
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerdown", onDown);
      host.removeEventListener("pointerleave", onLeave);
    };
  }, []);
  return <canvas ref={ref} className="sor-sparks" aria-hidden="true" />;
}

export function Sorcerer() {
  return (
    <div className="idv idv-sor">
      <div className="sor-top">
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
        <Sparkler />
        <Bar prefix="sor" />
        <section className="sor-hero">
          <h1 className="sor-title">Every product starts as a glimmer</h1>
          <p className="sor-lede">
            Dreamport is a free place to put your product ideas in order: write
            them down, sort them out, and follow a Path to something real.
          </p>
          <SignUp prefix="sor" cta="Start free" />
        </section>
      </div>
      <main className="sor-main">
        <Features prefix="sor" />
        <PathSection prefix="sor" lede={PATH_LEDE} />
      </main>
      <FooterLinks prefix="sor" />
    </div>
  );
}
