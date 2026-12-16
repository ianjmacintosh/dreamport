// PROTOTYPE — throwaway (#300). Round 13: frame 2 of Dream Sequence (Real
// Talk) as a drawing of the conversation. Hero is Light Scrim, footage
// Punchy, Dream Sequence Big Numerals Tilted, footer Wordmark Reel on Ink
// (all picked). Three forms of frame 2:
//   Scene          the drawing alone, Rachel's words in a speech bubble
//   Scene + Notes  the drawing over the Dreamport fields her words become
//   Notebook       the founder's notebook page, her words in handwriting,
//                  the drawing small in the corner
// Round 12's other heroes (Hairline, Night Scrim, Marker Blocks,
// Letterbox) are in commit 64cfe2e; the hero code still supports them.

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
export type Talk = "scene" | "scene-notes" | "notebook";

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
          "Regulars preorder the night before, so the bakery bakes exactly what sells.",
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
          "Today they guess how much to bake. With Loaf, regulars order the night before.",
      },
      {
        name: "Unfair Advantage",
        value: "Six years behind a bakery counter. The owners already know me.",
      },
      {
        name: "Costs",
        value: "A domain, card fees, and two hours a week of my time.",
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
      "Illustration: the founder takes notes in a notebook while Rachel Andersen of Fika Bakery, in a chef's hat and holding a mixing bowl, explains her problem",
  },
  worksheet: {
    title: "Loaf › Product Summary",
    label: "Example Product Summary in Dreamport",
  },
  app: {
    title: "loaf.app/fika",
    label:
      "Example first version of Loaf: a bakery's preorder page, $25 for two sourdough loaves and four cardamom buns",
  },
  analytics: {
    title: "Loaf · Analytics",
    label:
      "Example analytics for Loaf: 6 bakeries live, 91% of orders placed without help, weekly preorders rising from 41 to 112 over eight weeks",
  },
  survey: {
    title: "Loaf · Survey results",
    label:
      "Example survey results for Loaf: of 13 bakery owners, 46% would be very disappointed without it, 38% somewhat, 15% not",
  },
  revenue: {
    title: "Loaf · Revenue",
    label:
      "Example revenue summary for Loaf: $3,912 a month, its 10% of preorders at 41 bakeries, broken down by the channel that brought each bakery",
  },
};

// 8 weeks of orders, rising: Observe & Refine's small paying group.
const WEEKLY_ORDERS = [41, 48, 52, 61, 70, 84, 97, 112];

// 13 bakery owners: 6 / 5 / 2.
const SURVEY = [
  { answer: "Very disappointed", pct: 46 },
  { answer: "Somewhat disappointed", pct: 38 },
  { answer: "Not disappointed", pct: 15 },
];

// Loaf keeps 10% of every preorder: $3,912 a month is its cut of
// $39,120 in preorders across 41 bakeries.
const CHANNELS = [
  { channel: "Walk-ins", subs: 22, cost: "$40", kept: "95%" },
  { channel: "Bakery referrals", subs: 14, cost: "$0", kept: "100%" },
  { channel: "Instagram ads", subs: 5, cost: "$310", kept: "60%" },
];

const RACHEL_QUOTE =
  "“Every morning I'm baking all this bread and there's days where I have to throw most of it away when I close”";

// Flat drawing in the page's palette: the founder (left, notebook and pen)
// listens to Rachel (right, toque, mixing bowl, behind her counter).
function TalkScene({ bubble }: { bubble?: string }) {
  const ink = "#2a0610";
  return (
    <svg
      className="dm-scene"
      viewBox="0 0 360 260"
      role="img"
      aria-label="The founder takes notes while Rachel, a baker in a chef's hat holding a mixing bowl, talks"
    >
      <rect width="360" height="260" fill="#fff0f2" />
      {/* Shelf of loaves behind the counter. */}
      <line x1="196" y1="92" x2="360" y2="92" stroke={ink} strokeWidth="3" />
      {[214, 246, 310, 342].map((x) => (
        <ellipse
          key={x}
          cx={x}
          cy="82"
          rx="14"
          ry="9"
          fill="#d9a066"
          stroke={ink}
          strokeWidth="2"
        />
      ))}

      {/* Rachel. */}
      <g stroke={ink} strokeWidth="2.5" strokeLinejoin="round">
        <path
          d="M238 214 L246 150 Q276 136 306 150 L314 214 Z"
          fill="#ffffff"
        />
        <rect x="262" y="160" width="28" height="54" fill="#c8102e" />
        <circle cx="276" cy="122" r="21" fill="#c98b6b" />
        <circle cx="263" cy="86" r="12" fill="#ffffff" />
        <circle cx="276" cy="79" r="14" fill="#ffffff" />
        <circle cx="289" cy="86" r="12" fill="#ffffff" />
        <rect x="257" y="90" width="38" height="13" fill="#ffffff" />
      </g>
      <circle cx="268" cy="121" r="2" fill={ink} />
      <circle cx="281" cy="121" r="2" fill={ink} />
      <path
        d="M268 131 Q274 136 281 131"
        fill="none"
        stroke={ink}
        strokeWidth="2"
        strokeLinecap="round"
      />

      {/* Counter. */}
      <rect x="196" y="206" width="164" height="54" fill="#7a0a1c" />
      <line x1="196" y1="206" x2="360" y2="206" stroke={ink} strokeWidth="3" />

      {/* Mixing bowl and whisk on the counter, her arms around it. */}
      <g stroke={ink} strokeLinecap="round">
        <line x1="250" y1="160" x2="246" y2="192" strokeWidth="12" />
        <line
          x1="250"
          y1="160"
          x2="246"
          y2="192"
          stroke="#ffffff"
          strokeWidth="7"
        />
        <line x1="302" y1="160" x2="304" y2="190" strokeWidth="12" />
        <line
          x1="302"
          y1="160"
          x2="304"
          y2="190"
          stroke="#ffffff"
          strokeWidth="7"
        />
        <line x1="290" y1="198" x2="312" y2="168" strokeWidth="3" />
      </g>
      <path
        d="M236 192 A40 22 0 0 0 316 192 Z"
        fill="#8fdcff"
        stroke={ink}
        strokeWidth="2.5"
        strokeLinejoin="round"
      />

      {/* The founder. */}
      <g stroke={ink} strokeWidth="2.5" strokeLinejoin="round">
        <path d="M44 260 L54 168 Q92 150 130 168 L140 260 Z" fill="#8fdcff" />
        <circle cx="92" cy="128" r="22" fill="#8a5a44" />
        <path
          d="M70 124 Q70 100 94 102 Q116 104 114 124 Q104 112 86 114 Q76 116 70 124 Z"
          fill={ink}
        />
      </g>
      <circle cx="99" cy="128" r="2" fill={ink} />
      <circle cx="110" cy="128" r="2" fill={ink} />
      <g stroke={ink} strokeLinecap="round">
        <line x1="118" y1="176" x2="128" y2="204" strokeWidth="12" />
        <line
          x1="118"
          y1="176"
          x2="128"
          y2="204"
          stroke="#8fdcff"
          strokeWidth="7"
        />
      </g>

      {/* Notebook, open, pen at work. */}
      <g transform="rotate(-12 140 200)">
        <rect
          x="112"
          y="176"
          width="58"
          height="44"
          fill="#ffffff"
          stroke={ink}
          strokeWidth="2.5"
        />
        <line
          x1="141"
          y1="176"
          x2="141"
          y2="220"
          stroke={ink}
          strokeWidth="1.5"
        />
        {[186, 194, 202, 210].map((y) => (
          <line
            key={y}
            x1="146"
            y1={y}
            x2="164"
            y2={y}
            stroke="#c8102e"
            strokeWidth="1.5"
          />
        ))}
        <line
          x1="160"
          y1="206"
          x2="178"
          y2="186"
          stroke={ink}
          strokeWidth="3"
          strokeLinecap="round"
        />
      </g>

      {bubble && (
        <g>
          <rect
            x="24"
            y="10"
            width="196"
            height="70"
            rx="10"
            fill="#ffffff"
            stroke={ink}
            strokeWidth="2.5"
          />
          <path
            d="M196 78 L250 118 L180 78"
            fill="#ffffff"
            stroke={ink}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <rect x="178" y="72" width="22" height="7" fill="#ffffff" />
          <foreignObject x="32" y="14" width="180" height="62">
            <p className="dm-bubble">{bubble}</p>
          </foreignObject>
        </g>
      )}
    </svg>
  );
}

function TalkShot({ talk }: { talk: Talk }) {
  const label = CHROME.talk.label;
  if (talk === "notebook") {
    // The founder's own notebook page: Rachel's words in handwriting, the
    // conversation drawn small in the corner.
    return (
      <figure className="dm dm-notebook" aria-label={label}>
        <div className="dm-page">
          <p className="dm-hand dm-hand-h">Rachel Andersen — Fika Bakery</p>
          <p className="dm-hand">{RACHEL_QUOTE}</p>
          <p className="dm-hand dm-hand-mark">→ guessing, every single day</p>
          <div className="dm-page-art">
            <TalkScene />
          </div>
        </div>
      </figure>
    );
  }
  return (
    <figure className="dm dm-talk" aria-label={label}>
      <TalkScene bubble="“…there's days where I have to throw most of it away when I close”" />
      {talk === "scene-notes" && (
        <div className="dm-body">
          <p className="dm-crumb">{CHROME.talk.title}</p>
          <div className="dm-field">
            <span className="dm-key">Customer</span>
            <p className="dm-val">Rachel Andersen, Fika Bakery</p>
          </div>
          <div className="dm-field">
            <span className="dm-key">Problem</span>
            <p className="dm-val">{RACHEL_QUOTE}</p>
          </div>
        </div>
      )}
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
      // Deliberately plain, Bootstrap-ish: the smallest thing that takes
      // a real payment.
      return (
        <div className="dm-app" aria-hidden="true">
          <div className="dm-app-nav">
            <strong>Loaf</strong>
            <span>Fika Bakery</span>
          </div>
          <div className="dm-app-card">
            <p className="dm-app-h">Order for tomorrow</p>
            <div className="dm-app-row">
              <span>Country sourdough × 2</span>
              <span className="dm-app-qty">$11.00</span>
            </div>
            <div className="dm-app-row">
              <span>Cardamom bun × 4</span>
              <span className="dm-app-qty">$14.00</span>
            </div>
            <div className="dm-app-row">
              <span>Pickup</span>
              <span className="dm-app-qty">7–9am</span>
            </div>
            <span className="dm-app-btn">Preorder · $25.00</span>
          </div>
          <p className="dm-app-foot">Powered by Loaf</p>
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
          <p className="dm-chart-title">Preorders per week</p>
          <div className="dm-bars">
            {WEEKLY_ORDERS.map((n, i) => (
              <span
                key={i}
                style={{ height: `${(n / 112) * 100}%` }}
                data-last={i === WEEKLY_ORDERS.length - 1 || undefined}
              >
                {i === WEEKLY_ORDERS.length - 1 && <em>{n}</em>}
              </span>
            ))}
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
            <span className="dm-big">$3,912</span>
            <span>a month · Loaf's 10% of preorders at 41 bakeries</span>
          </div>
          <table>
            <thead>
              <tr>
                <th>Channel</th>
                <th>Bakeries</th>
                <th>Cost each</th>
                <th>Kept 3 mo</th>
              </tr>
            </thead>
            <tbody>
              {CHANNELS.map((c) => (
                <tr key={c.channel}>
                  <td>{c.channel}</td>
                  <td>{c.subs}</td>
                  <td>{c.cost}</td>
                  <td>{c.kept}</td>
                </tr>
              ))}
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
  talk = "scene",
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

export const Scene = () => (
  <MarkerPage hero="light">
    <BigNumerals look="tilt" talk="scene" />
  </MarkerPage>
);
export const SceneNotes = () => (
  <MarkerPage hero="light">
    <BigNumerals look="tilt" talk="scene-notes" />
  </MarkerPage>
);
export const Notebook = () => (
  <MarkerPage hero="light">
    <BigNumerals look="tilt" talk="notebook" />
  </MarkerPage>
);
