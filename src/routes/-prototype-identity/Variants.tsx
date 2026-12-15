// PROTOTYPE — throwaway (#300). Round 2. Four visual identities for
// Dreamport, each drawn as the signed-out landing page. Round 1's favourite
// (All a Dream) set the shared skeleton: a big headline, three features
// that aren't numbered, and all seven Dream Sequence Milestones, each one
// opening to show what it gets you. No eyebrow labels anywhere.
//   Marker          editorial type; a hand-drawn ring circles a word
//   Daylight Stars  surreal: a constellation in a bright noon sky
//   Kaleidoscope    a generative loop of flowers, crystals, rockets, orbits
//   Starfall        a white page full of multicolour twinkling sparkles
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
              {m.name}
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

export function Marker() {
  return (
    <div className="idv idv-mk">
      <div className="mk-top">
        <Bar prefix="mk" />
        <section className="mk-hero">
          <h1 className="mk-title">
            It was all a{" "}
            <span className="mk-ringed">
              dream
              <svg viewBox="0 0 360 120" aria-hidden="true">
                <path
                  pathLength={1}
                  d="M78 20C150-2 326 0 350 50 370 98 262 120 172 118 72 116 4 98 6 62 8 30 84 10 196 8"
                />
              </svg>
            </span>
            .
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
  const hue = (t * 12) % 360;

  // Flowers: petals blooming and turning, out along the wedge.
  for (let k = 0; k < 4; k++) {
    const r = R * (0.16 + k * 0.2);
    const a = wedge * (0.3 + 0.4 * Math.sin(t * 0.4 + k));
    const bloom = 0.6 + 0.4 * Math.sin(t * 0.9 + k * 1.7);
    ctx.save();
    ctx.translate(Math.cos(a) * r, Math.sin(a) * r);
    ctx.rotate(t * 0.3 + k);
    ctx.fillStyle = `hsl(${(hue + k * 55) % 360} 95% 60% / 0.55)`;
    for (let p = 0; p < 5; p++) {
      ctx.rotate((Math.PI * 2) / 5);
      ctx.beginPath();
      ctx.ellipse(
        R * 0.035 * bloom,
        0,
        R * 0.04 * bloom,
        R * 0.014,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
    ctx.restore();
  }

  // Crystals: hexagons that grow, fade, and start again.
  for (let k = 0; k < 3; k++) {
    const phase = (t * 0.25 + k / 3) % 1;
    const r = R * (0.25 + k * 0.25);
    const a = wedge * 0.5;
    const size = R * 0.11 * phase;
    ctx.save();
    ctx.translate(Math.cos(a) * r, Math.sin(a) * r);
    ctx.rotate(phase * 1.2);
    ctx.strokeStyle = `hsl(${(hue + 180 + k * 40) % 360} 100% 72% / ${1 - phase})`;
    ctx.lineWidth = Math.max(1, R * 0.004);
    for (let ring = 1; ring <= 2; ring++) {
      ctx.beginPath();
      for (let v = 0; v <= 6; v++) {
        const va = (Math.PI / 3) * v;
        const vr = (size * ring) / 2;
        if (v) ctx.lineTo(Math.cos(va) * vr, Math.sin(va) * vr);
        else ctx.moveTo(vr, 0);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  // Rockets: climbing out from the centre with a glowing trail.
  const launch = (t * 0.18) % 1;
  const ra = wedge * 0.22;
  const rr = R * (0.05 + launch * 0.95);
  const tipX = Math.cos(ra) * rr;
  const tipY = Math.sin(ra) * rr;
  const grad = ctx.createLinearGradient(0, 0, tipX, tipY);
  grad.addColorStop(0, "hsl(30 100% 60% / 0)");
  grad.addColorStop(1, `hsl(${(hue + 30) % 360} 100% 65% / 0.9)`);
  ctx.strokeStyle = grad;
  ctx.lineWidth = Math.max(1.5, R * 0.006);
  ctx.beginPath();
  ctx.moveTo(tipX * 0.4, tipY * 0.4);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(tipX, tipY, Math.max(1.5, R * 0.006), 0, Math.PI * 2);
  ctx.fill();

  // Orbits: planets on rings, like a diagram in a science textbook.
  for (let k = 0; k < 3; k++) {
    const r = R * (0.35 + k * 0.22);
    const a = (t * (0.15 + k * 0.07) + k) % wedge;
    ctx.fillStyle = `hsl(${(hue + 90 + k * 70) % 360} 100% 70%)`;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r, Math.sin(a) * r, R * 0.012, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "hsl(0 0% 100% / 0.12)";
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
      ctx.fillStyle = "#06050d";
      ctx.fillRect(0, 0, w, h);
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

// ── 4. Starfall ─────────────────────────────────────────────────

const SPARK_COLORS = ["#ff2e7e", "#00a8ff", "#ff8a00", "#6bd100", "#8a4dff"];

const SPARKS = (() => {
  const r = seeded(23);
  return Array.from({ length: 190 }, (_, i) => ({
    x: r() * 100,
    y: r() * 100,
    size: 8 + Math.pow(r(), 2.2) * 38,
    color: SPARK_COLORS[i % SPARK_COLORS.length],
    delay: Math.round(r() * 4000),
    dur: 1800 + Math.round(r() * 2600),
  }));
})();

function Sparkle({ style }: { style?: CSSProperties }) {
  return (
    <svg
      className="sf-sparkle"
      viewBox="0 0 24 24"
      aria-hidden="true"
      style={style}
    >
      <path d="M12 0C12.9 7.6 16.4 11.1 24 12 16.4 12.9 12.9 16.4 12 24 11.1 16.4 7.6 12.9 0 12 7.6 11.1 11.1 7.6 12 0Z" />
    </svg>
  );
}

export function Starfall() {
  return (
    <div className="idv idv-sf">
      <div className="sf-top">
        <div className="sf-field" aria-hidden="true">
          {SPARKS.map((s, i) => (
            <Sparkle
              key={i}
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
        <Bar prefix="sf" />
        <section className="sf-hero">
          <h1 className="sf-title">Every product starts as a glimmer</h1>
          <p className="sf-lede">
            Dreamport is a free place to put your product ideas in order: write
            them down, sort them out, and follow a Path to something real.
          </p>
          <SignUp prefix="sf" cta="Start free" />
        </section>
      </div>
      <main className="sf-main">
        <Features prefix="sf" />
        <PathSection prefix="sf" lede={PATH_LEDE} />
      </main>
      <FooterLinks prefix="sf" />
    </div>
  );
}
