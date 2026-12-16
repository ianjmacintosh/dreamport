// PROTOTYPE — throwaway (#300). Round 14: frame 2 of Dream Sequence (Real
// Talk), not a cartoon. Hero is Light Scrim, footage Punchy, Dream
// Sequence Big Numerals Tilted, footer Wordmark Reel on Ink (all picked).
//   Blue Thread   a chat thread, blue sent bubbles on white (picked)
//   Green Thread  a chat thread, green sent bubbles on a warm ground
//   Linocut       black-and-white print: solid silhouettes, carved
//                 details, Rachel's words as a caption
// Round 13's Scene, Scene + Notes and Notebook are in commit 279da32.

import {
  useContext,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";

import { ReelLookContext } from "./reelLook";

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
// Names, outcomes and "done when" lines are the product's own copy, verbatim
// (migrations 0010, 0015, 0016).
const MILESTONES = [
  {
    name: "Rough One-Pager",
    outcome: "Make a one-page summary of your understanding",
    doneWhen:
      "Someone else can read it, say it in their own words, and you agree.",
  },
  {
    name: "Real Talk",
    outcome: "Learn from future customers by hearing their perspective",
    doneWhen:
      "The Product Summary matches the reality your audience consistently describes.",
  },
  {
    name: "Solution Matchmaking",
    outcome: "Show a prototype and find its value",
    doneWhen:
      "Your Product Summary focuses on the features that your audience wants and includes a price your audience is interested in paying.",
  },
  {
    name: "Make It Real",
    outcome: "Build the essential core of your product",
    doneWhen:
      "Your audience can pay for the solution your Product Summary shows they want.",
  },
  {
    name: "Observe & Refine",
    outcome: "Hone your product to meet real user needs",
    doneWhen:
      "Your customers can independently use your product to solve their problem and are happy to keep paying.",
  },
  {
    name: "Open Enrollment",
    outcome: "Watch real users and make your product essential",
    doneWhen:
      "Customers stick around and at least 40% indicate in surveys they'd be very disappointed if they could not use the product anymore.",
  },
  {
    name: "Growth",
    outcome: "Find your growth path",
    doneWhen:
      "You find a channel that is economically viable, bringing in new customers that can be retained long enough to be profitable.",
  },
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

// How the reel is lightened before it's cut to the word, so it reads
// against crimson. Each paints the finished frame onto `ctx` from `reel`,
// an offscreen canvas holding the raw reel frame.
type Treatment = (
  ctx: CanvasRenderingContext2D,
  reel: HTMLCanvasElement,
  w: number,
  h: number,
) => void;

const SKY = "#8fdcff";

const TREATMENTS: Record<string, Treatment> = {
  // Round 3's reel, untouched: the baseline to compare against.
  asIs: (ctx, reel, w, h) => ctx.drawImage(reel, 0, 0, w, h),
  // Screen over the sky blue: every dark goes sky, brights stay bright.
  screen: (ctx, reel, w, h) => {
    ctx.fillStyle = SKY;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = "screen";
    ctx.drawImage(reel, 0, 0, w, h);
  },
  // A 40% white wash over the reel: pastel, like a faded print.
  lifted: (ctx, reel, w, h) => {
    ctx.drawImage(reel, 0, 0, w, h);
    ctx.fillStyle = "rgb(255 255 255 / 40%)";
    ctx.fillRect(0, 0, w, h);
  },
  // Sky duotone: the reel's light and shade, all in sky blue.
  duotone: (ctx, reel, w, h) => {
    ctx.fillStyle = SKY;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = "luminosity";
    ctx.filter = "brightness(1.6) contrast(1.15)";
    ctx.drawImage(reel, 0, 0, w, h);
    ctx.filter = "none";
  },
  // The reel pushed brighter and more saturated, like an overexposed film.
  brightened: (ctx, reel, w, h) => {
    ctx.filter = "brightness(1.7) saturate(1.3) contrast(0.9)";
    ctx.drawImage(reel, 0, 0, w, h);
    ctx.filter = "none";
  },
};

// The footage: Ian's own clip (1280×720, 10 s, 6.2 MB), served from
// public/prototype-identity/reel.mp4 and kept out of git. One muted,
// looping video feeds every word on the page. Until it can play — or if
// the file isn't there — the drawn scenes above stand in.
const REEL_SRC = "/prototype-identity/reel.mp4";
// Ian's still from the same footage (1280×720, 97 KB): shown until the
// video can play, and all that plays under reduced motion.
const REEL_STILL = "/prototype-identity/reel_still.jpg";
let sharedVideo: HTMLVideoElement | null = null;
let sharedStill: HTMLImageElement | null = null;

function reelStill() {
  if (!sharedStill) {
    sharedStill = new Image();
    sharedStill.src = REEL_STILL;
  }
  return sharedStill;
}

function reelVideo() {
  if (!sharedVideo) {
    const v = document.createElement("video");
    v.src = REEL_SRC;
    v.muted = true;
    v.loop = true;
    v.playsInline = true;
    v.preload = "auto";
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      void v.play().catch(() => {});
    sharedVideo = v;
  }
  return sharedVideo;
}

// Fill w×h with the video, cropped from the centre (like object-fit: cover).
function drawCover(
  ctx: CanvasRenderingContext2D,
  v: HTMLVideoElement | HTMLImageElement,
  w: number,
  h: number,
) {
  const vw = v instanceof HTMLVideoElement ? v.videoWidth : v.naturalWidth;
  const vh = v instanceof HTMLVideoElement ? v.videoHeight : v.naturalHeight;
  const scale = Math.max(w / vw, h / vh);
  const sw = w / scale;
  const sh = h / scale;
  ctx.drawImage(v, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, w, h);
}

function DreamWord({
  word,
  treatment,
  hairline = false,
}: {
  word: string;
  treatment: keyof typeof TREATMENTS;
  /** A 1px white outline drawn around every letter, over the footage. */
  hairline?: boolean;
}) {
  const look = useContext(ReelLookContext);
  const spanRef = useRef<HTMLSpanElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const span = spanRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!span || !canvas || !ctx) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const reel = document.createElement("canvas");
    const rctx = reel.getContext("2d");
    if (!rctx) return;
    const paint = TREATMENTS[treatment];
    let raf = 0;
    const start = performance.now();
    function frame(now: number) {
      if (!span || !canvas || !ctx || !rctx) return;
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
      if (reel.width !== canvas.width) reel.width = canvas.width;
      if (reel.height !== canvas.height) reel.height = canvas.height;
      rctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      rctx.globalCompositeOperation = "source-over";
      rctx.clearRect(0, 0, w, h);
      const video = reelVideo();
      const stillImg = reelStill();
      const footage = video.readyState >= 2;
      const stillReady = stillImg.complete && stillImg.naturalWidth > 0;
      if (footage) drawCover(rctx, video, w, h);
      else if (stillReady) drawCover(rctx, stillImg, w, h);
      else drawReel(rctx, w, h, still ? 1.5 : Math.max(0, now - start) / 1000);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = "source-over";
      ctx.clearRect(0, 0, w, h);
      // Real footage takes the picked look; the drawn stand-in keeps the
      // treatment it was tuned with.
      if (footage || stillReady) {
        ctx.drawImage(reel, 0, 0, w, h);
        if (look.wash > 0) {
          ctx.fillStyle = `rgb(255 255 255 / ${look.wash * 100}%)`;
          ctx.fillRect(0, 0, w, h);
        }
      } else paint(ctx, reel, w, h);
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
      if (hairline) {
        // A 2px stroke is centred on the glyph edge. Drawn behind the
        // footage (destination-over), its inner half is covered, so exactly
        // 1px shows, all of it outside the letter.
        ctx.globalCompositeOperation = "destination-over";
        ctx.lineWidth = 2;
        ctx.strokeStyle = "#ffffff";
        ctx.strokeText(word, pad, baseline);
      }
      // Reduced motion: one still frame, but wait for the footage first.
      // (A video that errored, e.g. missing or undecodable, never comes.)
      const waiting =
        !stillReady && reelVideo().readyState < 2 && !reelVideo().error;
      if (!still || waiting) raf = requestAnimationFrame(frame);
    }
    let cancelled = false;
    void document.fonts.ready.then(() => {
      if (!cancelled) raf = requestAnimationFrame(frame);
    });
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, [word, treatment, look, hairline]);
  return (
    <span ref={spanRef} className="mk-dream">
      <span className="mk-dream-text">{word}</span>
      <canvas
        ref={canvasRef}
        className="mk-dream-reel"
        aria-hidden="true"
        style={{ filter: look.filter }}
      />
    </span>
  );
}

// ── Round 5: the reel's treatment ───────────────────────────────
// Marker in Crimson & Sky, no sparks. The variants differ only in how the
// reel inside "dream" is lightened to stand out against crimson.

const FOOT_LINKS = [
  { label: "Log In", href: "#login" },
  { label: "About", href: "#about" },
  { label: "Contact", href: "#contact" },
  { label: "Privacy Policy", href: "#privacy" },
  { label: "Terms of Service", href: "#terms" },
  { label: "Copyright", href: "#copyright" },
];

// 1. Wordmark Reel: DREAMPORT edge to edge, cropped by the page's bottom
// edge, the dream reel playing inside its letters.
function WordmarkFooter() {
  return (
    <footer className="fw">
      <div className="fw-top">
        <p className="fw-statement">Keep dreaming, keep building.</p>
        <nav aria-label="Footer" className="fw-links">
          {FOOT_LINKS.map((l) => (
            <a key={l.label} href={l.href}>
              {l.label}
            </a>
          ))}
        </nav>
        <small className="fw-copy">© 2026 Dreamport</small>
      </div>
      <div className="fw-mark">
        {/* The fire's deep reds sink into Ink; the hero's white wash
            keeps every letter's edge. */}
        <DreamWord word="DREAMPORT" treatment="lifted" />
      </div>
    </footer>
  );
}

// The whole hero's background as the footage. Muted, looping, decorative;
// under reduced motion it holds its first frame.
function HeroVideo() {
  const look = useContext(ReelLookContext);
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      void v.play().catch(() => {});
  }, []);
  return (
    <>
      <video
        ref={ref}
        className="mk-hero-video"
        src={REEL_SRC}
        muted
        loop
        playsInline
        preload="auto"
        aria-hidden="true"
        style={{ filter: look.filter }}
      />
      {/* The look's white wash, same as inside the letters. */}
      <div
        className="mk-hero-wash"
        aria-hidden="true"
        style={{ opacity: look.wash }}
      />
    </>
  );
}

function MarkerPage({
  hero = "hairline",
  children,
}: {
  hero?: Hero;
  children: ReactNode;
}) {
  return (
    <>
      <MarkerBody treatment="lifted" hero={hero}>
        {children}
      </MarkerBody>
      <WordmarkFooter />
    </>
  );
}

// ── Round 9: Dream Sequence ─────────────────────────────────────
// Every Milestone's name and outcome visible at once, no clicking.
// Class names avoid the skeleton's suffix selectors (-path, -path-list…).

const SEQ_LEDE = "Seven Milestones from a rough idea to a business that grows.";

function SeqHead() {
  return (
    <>
      <h2 className="ds-heading">Dream Sequence, our free Path</h2>
      <p className="ds-lede">{SEQ_LEDE}</p>
    </>
  );
}

// Mini mockups, one per Milestone. 1-3 are Dreamport itself: the real
// Product Summary Worksheet (its real field names) and the real Tasks
// (migrations 0014, 0018). 4-7 aren't Dreamport screens: they show the
// founder's own product at that stage (its prototype, its analytics, its
// survey, its revenue), so they don't claim Dreamport features that don't
// exist. All of it is the example Product "Loaf"; its customer (Rachel
// Andersen, Fika Bakery) and her words are Ian's.
type Field = { name: string; value: string };
type Shot =
  | {
      kind: "worksheet";
      tasks?: { title: string; done?: boolean }[];
      fields: Field[];
    }
  | { kind: "talk" | "app" | "analytics" | "survey" | "revenue" };

/** Round 13: how frame 2 shows the Real Talk conversation. */
export type Talk = "green" | "blue" | "linocut";

const PROBLEM: Field = {
  name: "Problem",
  value: "Bakeries bake on a guess, and some days most of it gets thrown away.",
};

const SHOTS: Shot[] = [
  {
    kind: "worksheet",
    tasks: [{ title: "Complete the Product Summary" }],
    fields: [
      {
        name: "Problem",
        value:
          "Good bread sells out by 9am, and the bakery throws away what's left by 5.",
      },
      {
        name: "Solution",
        value:
          "Customers pre-order bread, get it delivered (on time) the next morning",
      },
    ],
  },
  { kind: "talk" },

  {
    kind: "worksheet",
    fields: [
      PROBLEM,
      {
        name: "Value Proposition",
        value:
          "Bakers pay me to handle pre-orders, payments, and delivery management.",
      },
      {
        name: "Unfair Advantage",
        value: "I'm friends with most of the major bakers in my area",
      },
      {
        name: "Costs",
        value: "Payment processor fees, delivery drivers",
      },
    ],
  },
  { kind: "app" },
  { kind: "analytics" },
  { kind: "survey" },
  { kind: "revenue" },
];

const CHROME: Record<Shot["kind"], { title: string; label: string }> = {
  talk: {
    title: "Loaf › Product Summary",
    label:
      "A conversation between the founder and Rachel Andersen of Fika Bakery about her problem",
  },
  worksheet: {
    title: "Loaf › Product Summary",
    label: "Example Product Summary in Dreamport",
  },
  app: {
    title: "loaf.app/dashboard",
    label:
      "Example first version of Loaf: Fika Bakery's dashboard for tomorrow, 24 loaves at $30 delivered, $720 in sales, $360 to the bakery and $360 to Loaf and delivery",
  },
  analytics: {
    title: "Loaf · Analytics",
    label:
      "Example analytics for Loaf: 6 bakeries live, 91% of orders placed without help, weekly preorders rising from 41 to 112 over eight weeks; Fika is the largest, then Morning Rise, Sweet Crumb and three others",
  },
  survey: {
    title: "Loaf · Survey results",
    label:
      "Example survey results for Loaf: of 13 bakery owners, 46% would be very disappointed without it, 38% somewhat, 15% not",
  },
  revenue: {
    title: "Loaf · Revenue",
    label:
      "Example revenue summary for Loaf: in November, 2,000 loaves at $15 each is $30,000, minus $8,000 for 100 driver shifts and $2,340 in card fees, for $19,660 profit, up from $7,864 in September",
  },
};

// The model: a loaf is $30 delivered. Half goes to the baker (their store
// price), half to Loaf, which pays the driver ($80 a morning shift, about
// 20 doorsteps, so about $4 a loaf) and the card fees (2.9% + 30¢ = $1.17).
// Frame 4: Fika's loaves for tomorrow, 24 × $30 = $720, half each.
const BAKE_LIST = [
  { item: "Country sourdough", qty: 14, total: "$420" },
  { item: "Seeded rye", qty: 6, total: "$180" },
  { item: "Olive loaf", qty: 4, total: "$120" },
];

// Frame 5: 8 weeks of preorders, rising, split by bakery (bottom to top,
// fixed order). Colours pass the dataviz validator on white: crimson, blue,
// dark amber; the other three bakeries fold into a neutral grey.
const BAKERIES = [
  { name: "Fika", color: "#c8102e" },
  { name: "Morning Rise", color: "#2f7fd0" },
  { name: "Sweet Crumb", color: "#b06a00" },
  { name: "3 others", color: "#a89a9e" },
];
const WEEKLY_ORDERS = [
  [17, 10, 8, 6],
  [19, 12, 9, 8],
  [21, 13, 10, 8],
  [24, 15, 12, 10],
  [27, 17, 14, 12],
  [32, 21, 17, 14],
  [37, 24, 19, 17],
  [42, 28, 22, 20],
];
const WEEK_MAX = 112;

// 13 bakery owners: 6 / 5 / 2.
const SURVEY = [
  { answer: "Very disappointed", pct: 46 },
  { answer: "Somewhat disappointed", pct: 38 },
  { answer: "Not disappointed", pct: 15 },
];

// Frame 7: November, worked the same way. 2,000 loaves on 100 driver
// shifts. September (800 loaves, 40 shifts) made $7,864.
const NOVEMBER = [
  { line: "2,000 loaves × $15", amount: "$30,000" },
  { line: "Drivers: 100 shifts × $80", amount: "−$8,000" },
  { line: "Card fees: 2,000 × $1.17", amount: "−$2,340" },
];

const RACHEL_QUOTE =
  "“Baking a ton of bread at 5 AM knowing there's a good chance I'll have to throw a lot of it away”";
// A message thread: the founder asks, Rachel answers. Real Talk is about
// listening, so the founder only asks questions. The whole thread is
// Ian's words.
const THREAD: { from: "me" | "rachel"; text: string; time: string }[] = [
  {
    from: "me",
    text: "Thanks again for taking the time for an interview. I'll be quick. First, how do you handle bread orders? What's hard, what's easy?",
    time: "6:12",
  },
  {
    from: "rachel",
    text: "Baking a ton of bread at 5 AM knowing there's a good chance I'll have to throw a lot of it away",
    time: "6:20",
  },
  { from: "me", text: "How do you know how much to bake?", time: "6:21" },
  {
    from: "rachel",
    text: "I don't, I guess, but I'm getting better at guessing",
    time: "6:24",
  },
];

function ChatThread({ look }: { look: "green" | "blue" }) {
  return (
    <div className="dm-chat" data-look={look}>
      <div className="dm-chat-head">
        <span className="dm-chat-avatar" aria-hidden="true">
          R
        </span>
        <span>
          <strong>Rachel Andersen</strong>
          <small>Fika Bakery</small>
        </span>
      </div>
      <ol className="dm-chat-list">
        {THREAD.map((m, i) => (
          <li key={i} data-from={m.from}>
            <span className="dm-chat-text">{m.text}</span>
            <small>{m.time}</small>
          </li>
        ))}
      </ol>
    </div>
  );
}

// Black and white, like a linocut print: solid black figures with details
// carved out in white, hatching on the counter. The founder (left, notebook
// open) listens; Rachel (right, toque, mixing bowl) talks.
function Linocut() {
  const head =
    "M70 98 C68 72 92 60 112 68 C124 74 127 86 125 96 L134 108 L125 112 C125 122 119 131 108 133 L107 148 L72 152 C66 132 64 116 70 98 Z";
  return (
    <svg
      className="dm-scene"
      viewBox="0 0 360 250"
      role="img"
      aria-label="Black and white print: the founder writes in a notebook while Rachel, a baker in a chef's hat holding a mixing bowl, talks across her counter"
    >
      <defs>
        <pattern
          id="dm-hatch"
          width="7"
          height="7"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect width="7" height="7" fill="#ffffff" />
          <rect width="3" height="7" fill="#000000" />
        </pattern>
      </defs>
      <rect width="360" height="250" fill="#ffffff" />
      {/* Shelf and loaves, carved scores. */}
      <rect x="196" y="72" width="164" height="5" fill="#000000" />
      {[214, 344].map((x) => (
        <g key={x}>
          <ellipse cx={x} cy="62" rx="15" ry="10" fill="#000000" />
          <path
            d={`M${x - 8} 60 l5 -4 M${x - 1} 62 l5 -4 M${x + 6} 64 l5 -4`}
            stroke="#ffffff"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </g>
      ))}

      {/* The founder: silhouette, white notebook. */}
      <path
        d="M36 250 C36 190 52 162 92 150 C128 154 150 176 154 204 L156 250 Z"
        fill="#000000"
      />
      <path d={head} fill="#000000" />
      <path
        d="M74 100 C78 82 96 76 110 80"
        stroke="#ffffff"
        strokeWidth="2.5"
        fill="none"
        strokeLinecap="round"
      />
      <g transform="rotate(-14 150 196)">
        <rect
          x="122"
          y="174"
          width="54"
          height="40"
          fill="#ffffff"
          stroke="#000000"
          strokeWidth="3"
        />
        <line
          x1="149"
          y1="174"
          x2="149"
          y2="214"
          stroke="#000000"
          strokeWidth="2"
        />
        {[184, 192, 200].map((y) => (
          <line
            key={y}
            x1="154"
            y1={y}
            x2="170"
            y2={y}
            stroke="#000000"
            strokeWidth="1.5"
          />
        ))}
        <line
          x1="166"
          y1="206"
          x2="186"
          y2="184"
          stroke="#000000"
          strokeWidth="4"
          strokeLinecap="round"
        />
      </g>

      {/* Rachel: the founder's profile, mirrored; a white toque and apron. */}
      <path
        d="M216 250 C216 186 236 162 270 150 C304 160 324 186 324 250 Z"
        fill="#000000"
      />
      <path d={head} fill="#000000" transform="translate(360 0) scale(-1 1)" />
      <g stroke="#000000" strokeWidth="3" fill="#ffffff">
        <circle cx="252" cy="58" r="13" />
        <circle cx="266" cy="50" r="15" />
        <circle cx="281" cy="58" r="13" />
        <rect x="246" y="62" width="40" height="16" />
      </g>
      <path d="M252 168 L290 168 L294 250 L248 250 Z" fill="#ffffff" />

      {/* Counter, hatched; the bowl on it, carved white. */}
      <rect x="196" y="204" width="164" height="46" fill="url(#dm-hatch)" />
      <rect x="196" y="200" width="164" height="6" fill="#000000" />
      <path
        d="M230 200 A42 24 0 0 0 314 200 Z"
        fill="#ffffff"
        stroke="#000000"
        strokeWidth="3"
      />
      <path
        d="M240 206 Q272 220 304 206"
        stroke="#000000"
        strokeWidth="2"
        fill="none"
      />
      <line
        x1="296"
        y1="198"
        x2="318"
        y2="166"
        stroke="#000000"
        strokeWidth="4"
        strokeLinecap="round"
      />
    </svg>
  );
}

function TalkShot({ talk }: { talk: Talk }) {
  const label = CHROME.talk.label;
  if (talk === "linocut") {
    return (
      <figure className="dm dm-lino" aria-label={label}>
        <Linocut />
        <figcaption className="dm-lino-cap">
          <p>{RACHEL_QUOTE}</p>
          <small>Rachel Andersen, Fika Bakery</small>
        </figcaption>
      </figure>
    );
  }
  return (
    <figure className="dm dm-phone" aria-label={label}>
      <ChatThread look={talk} />
    </figure>
  );
}

function ShotBody({ shot }: { shot: Shot }) {
  switch (shot.kind) {
    case "worksheet":
      return (
        <>
          {shot.tasks && (
            <ul className="dm-tasks">
              {shot.tasks.map((t) => (
                <li key={t.title} data-done={t.done || undefined}>
                  <span className="dm-check" aria-hidden="true">
                    {t.done ? "✓" : ""}
                  </span>
                  {t.title}
                </li>
              ))}
            </ul>
          )}
          {shot.fields.map((f) => (
            <div key={f.name} className="dm-field">
              <span className="dm-key">{f.name}</span>
              <p className="dm-val">{f.value}</p>
            </div>
          ))}
        </>
      );
    case "talk":
      return null;
    case "app":
      // Deliberately plain, Bootstrap-ish: the first version, the baker's
      // own view of tomorrow.
      return (
        <div className="dm-app" aria-hidden="true">
          <div className="dm-app-nav">
            <strong>Loaf</strong>
            <span>Fika Bakery · Tomorrow</span>
          </div>
          <div className="dm-app-stats">
            <div>
              <span>Loaves</span>
              <strong>24</strong>
            </div>
            <div>
              <span>You earn</span>
              <strong>$360</strong>
            </div>
            <div>
              <span>Loaf + delivery</span>
              <strong>$360</strong>
            </div>
          </div>
          <div className="dm-app-card">
            <p className="dm-app-h">Bake list</p>
            {BAKE_LIST.map((b) => (
              <div key={b.item} className="dm-app-row">
                <span>
                  {b.item} × {b.qty}
                </span>
                <span className="dm-app-qty">{b.total}</span>
              </div>
            ))}
            <div className="dm-app-row dm-app-sum">
              <span>Sales at $30 delivered</span>
              <span>$720</span>
            </div>
            <span className="dm-app-btn">Print bake list</span>
          </div>
        </div>
      );
    case "analytics":
      return (
        <div className="dm-an" aria-hidden="true">
          <div className="dm-tiles">
            <div>
              <span className="dm-big">6</span>
              <span>bakeries live</span>
            </div>
            <div>
              <span className="dm-big">91%</span>
              <span>orders placed without help</span>
            </div>
          </div>
          <p className="dm-chart-title">Preorders per week, by bakery</p>
          <ul className="dm-legend">
            {BAKERIES.map((k) => (
              <li key={k.name}>
                <span style={{ background: k.color }} />
                {k.name}
              </li>
            ))}
          </ul>
          <div className="dm-bars">
            {WEEKLY_ORDERS.map((week, i) => {
              const total = week.reduce((a, b) => a + b, 0);
              const last = i === WEEKLY_ORDERS.length - 1;
              return (
                <span
                  key={i}
                  className="dm-stack"
                  style={{ height: `${(total / WEEK_MAX) * 100}%` }}
                >
                  {last && <em>{total}</em>}
                  {week.map((n, j) => (
                    <span
                      key={j}
                      style={{ flexGrow: n, background: BAKERIES[j].color }}
                    />
                  ))}
                </span>
              );
            })}
          </div>
          <div className="dm-axis">
            <span>8 weeks ago</span>
            <span>This week</span>
          </div>
        </div>
      );
    case "survey":
      return (
        <div className="dm-sv" aria-hidden="true">
          <p className="dm-chart-title">
            How would you feel if you could no longer use Loaf?
          </p>
          {SURVEY.map((r) => (
            <div key={r.answer} className="dm-sv-row">
              <span>{r.answer}</span>
              <span className="dm-sv-track">
                <span style={{ width: `${r.pct}%` }} />
              </span>
              <strong>{r.pct}%</strong>
            </div>
          ))}
          <p className="dm-note">13 bakery owners</p>
        </div>
      );
    case "revenue":
      return (
        <div className="dm-rev" aria-hidden="true">
          <div>
            <span className="dm-big">$19,660</span>
            <span>profit in November · up from $7,864 in September</span>
          </div>
          <table>
            <tbody>
              {NOVEMBER.map((r) => (
                <tr key={r.line}>
                  <td>{r.line}</td>
                  <td>{r.amount}</td>
                </tr>
              ))}
              <tr>
                <td>
                  <strong>Profit</strong>
                </td>
                <td>
                  <strong>$19,660</strong>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      );
  }
}

function MiniShot({ shot, talk }: { shot: Shot; talk: Talk }) {
  if (shot.kind === "talk") return <TalkShot talk={talk} />;
  const chrome = CHROME[shot.kind];
  return (
    <figure className="dm" data-kind={shot.kind} aria-label={chrome.label}>
      <div className="dm-chrome" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <div className="dm-body">
        <p className="dm-crumb">{chrome.title}</p>
        <ShotBody shot={shot} />
      </div>
    </figure>
  );
}

// Big Numerals (picked in round 9): one Milestone per row, a huge crimson
// numeral, the name in display type, its "done when" line, and a mini
// mockup where there's real product to show. `look` is this round's
// variable: how the mockup sits in the row.
function BigNumerals({
  look,
  talk = "blue",
}: {
  look: "card" | "tilt" | "bleed";
  talk?: Talk;
}) {
  return (
    <section className="ds ds-big" data-look={look}>
      <SeqHead />
      <ol className="ds-big-list">
        {MILESTONES.map((m, i) => (
          <li key={m.name} data-shot={SHOTS[i] ? "" : undefined}>
            <span className="ds-big-num" aria-hidden="true">
              {i + 1}
            </span>
            <div className="ds-big-text">
              <h3>{m.name}</h3>
              <p>{m.doneWhen}</p>
            </div>
            {SHOTS[i] && <MiniShot shot={SHOTS[i]} talk={talk} />}
          </li>
        ))}
      </ol>
    </section>
  );
}

type Hero = "hairline" | "scrim" | "light" | "blocks" | "letterbox";

function MarkerBody({
  treatment,
  hero,
  children,
}: {
  treatment: keyof typeof TREATMENTS;
  hero: Hero;
  children: ReactNode;
}) {
  const fullBleed = hero === "scrim" || hero === "light" || hero === "blocks";
  return (
    <div className="idv idv-mk" data-palette="1">
      <div className="mk-top" data-hero={hero}>
        {fullBleed && <HeroVideo />}
        <Bar prefix="mk" />
        {hero === "letterbox" && (
          <div className="mk-band">
            <HeroVideo />
          </div>
        )}
        <section className="mk-hero">
          <h1 className="mk-title">
            {hero === "hairline" ? (
              <>
                It was all a{" "}
                <DreamWord word="dream" treatment={treatment} hairline />.
              </>
            ) : (
              // Marker Blocks puts each line on its own crimson block; the
              // span lets the block follow the words, line by line.
              <span className="mk-title-run">It was all a dream.</span>
            )}
          </h1>
          <div className="mk-intro">
            <p className="mk-lede">
              <span className="mk-lede-run">
                Then you wrote it down, broke it into steps, and built it.
                Dreamport is a free place to put your product ideas in order.
                Your creativity is the only limit.
              </span>
            </p>
            <SignUp prefix="mk" cta="Start free" />
          </div>
        </section>
      </div>
      <main className="mk-main">
        <Features prefix="mk" />
        {children}
      </main>
    </div>
  );
}

export const GreenThread = () => (
  <MarkerPage hero="light">
    <BigNumerals look="tilt" talk="green" />
  </MarkerPage>
);
export const BlueThread = () => (
  <MarkerPage hero="light">
    <BigNumerals look="tilt" talk="blue" />
  </MarkerPage>
);
export const LinocutV = () => (
  <MarkerPage hero="light">
    <BigNumerals look="tilt" talk="linocut" />
  </MarkerPage>
);
