// PROTOTYPE — throwaway (#300). Four visual identities for Dreamport, each
// drawn as the signed-out landing page. Same content in each, so only the
// palette, the motif and the layout that follows from them differ:
//   Night Sky    inky dark sky; motif: a constellation (stars joined by
//                lines, the way Milestones join into a Path)
//   Cloudland    dramatic dusk sky; motif: a bank of puffy clouds the page
//                rises out of
//   Twinkle      quiet paper page; motif: a four-point sparkle that twinkles
//   All a Dream  editorial, type-led; motif: a hand-drawn marker ring
import { useState, type FormEvent, type ReactNode } from "react";

import "./identity.css";

// ── Shared content ──────────────────────────────────────────────

const FEATURES = [
  {
    title: "Write every idea down",
    body: "Give each Product its own home. Jot Ideas as they come and Tag them by topic: pricing, style, staff, distribution.",
  },
  {
    title: "Follow a Path",
    body: "Dream Sequence, our free Path, walks you from first doubt to first customer in Milestones, with a Worksheet for each step.",
  },
  {
    title: "Bring your agent",
    body: "Connect the AI agent you already use. It can read your Ideas and fill in a Worksheet, and you can undo anything it does.",
  },
];

const MILESTONES = [
  "Real Talk",
  "Solution Matchmaking",
  "Make It Real",
  "Open Enrollment",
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

function Bar({ prefix, mark }: { prefix: string; mark?: ReactNode }) {
  return (
    <header className={`${prefix}-bar`}>
      <div className={`${prefix}-bar-inner`}>
        <a href="#top" className={`${prefix}-wordmark`}>
          Dreamport{mark}
        </a>
        <a href="#login" className={`${prefix}-bar-button`}>
          Log In
        </a>
      </div>
    </header>
  );
}

// ── 1. Night Sky ────────────────────────────────────────────────

const CONSTELLATION = [
  { x: 60, y: 210, label: MILESTONES[0], anchor: "start" as const },
  { x: 230, y: 120, label: MILESTONES[1], anchor: "middle" as const },
  { x: 400, y: 170, label: MILESTONES[2], anchor: "middle" as const },
  { x: 560, y: 60, label: MILESTONES[3], anchor: "end" as const },
];

export function NightSky() {
  const d = CONSTELLATION.map((p, i) => `${i ? "L" : "M"}${p.x} ${p.y}`).join(
    " ",
  );
  return (
    <div className="idv idv-sky">
      <div className="sky-field" aria-hidden="true" />
      <Bar prefix="sky" />
      <main className="sky-main">
        <section className="sky-hero">
          <p className="sky-eyebrow">For people with a product in mind</p>
          <h1 className="sky-title">Chart your way from idea to launch</h1>
          <p className="sky-lede">
            Dreamport is a free place to put your product ideas in order, then
            follow them, one Milestone at a time, to something real.
          </p>
          <SignUp prefix="sky" cta="Start free" />
        </section>

        <figure className="sky-constellation">
          <svg viewBox="0 0 620 260" role="img" aria-labelledby="sky-cap">
            <path d={d} className="sky-line" pathLength={1} />
            {CONSTELLATION.map((p, i) => (
              <g
                key={p.label}
                className="sky-star"
                style={{ animationDelay: `${300 + i * 220}ms` }}
              >
                <circle cx={p.x} cy={p.y} r={9} className="sky-star-glow" />
                <circle cx={p.x} cy={p.y} r={4} className="sky-star-core" />
                <text
                  x={p.x}
                  y={p.y + (i % 2 ? -20 : 28)}
                  textAnchor={p.anchor}
                  className="sky-star-label"
                >
                  {p.label}
                </text>
              </g>
            ))}
          </svg>
          <figcaption id="sky-cap">
            Dream Sequence, our free Path: four Milestones from first doubt to
            first customer.
          </figcaption>
        </figure>

        <section className="sky-features" aria-label="What you can do">
          {FEATURES.map((f) => (
            <article key={f.title} className="sky-card">
              <h2>{f.title}</h2>
              <p>{f.body}</p>
            </article>
          ))}
        </section>
      </main>
      <FooterLinks prefix="sky" />
    </div>
  );
}

// ── 2. Cloudland ────────────────────────────────────────────────

function Cloud({ className, base }: { className: string; base?: boolean }) {
  return (
    <svg
      className={className}
      viewBox="0 0 400 160"
      preserveAspectRatio={base ? "none" : undefined}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="cloud-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.6" stopColor="#fbf3f4" />
          <stop offset="1" stopColor="#e6d6ea" />
        </linearGradient>
      </defs>
      <g fill={base ? "#fbf6f2" : "url(#cloud-fill)"}>
        <circle cx="95" cy="105" r="55" />
        <circle cx="170" cy="70" r="70" />
        <circle cx="255" cy="85" r="60" />
        <circle cx="320" cy="115" r="45" />
        <rect x="40" y="105" width="325" height="55" rx="27" />
      </g>
    </svg>
  );
}

export function Cloudland() {
  return (
    <div className="idv idv-cloud">
      <div className="cloud-sky">
        <Bar prefix="cloud" />
        <section className="cloud-hero">
          <h1 className="cloud-title">Head in the clouds? Good.</h1>
          <p className="cloud-lede">
            Dreamport is a free place to put your product ideas in order. Dream
            as big as you like; we’ll help you find the ground.
          </p>
          <SignUp prefix="cloud" cta="Start free" />
        </section>
        <div className="cloud-bank" aria-hidden="true">
          <Cloud className="cloud c1" />
          <Cloud className="cloud c2" />
          <Cloud className="cloud c3" />
          <Cloud className="cloud c4" />
          <Cloud className="cloud c5" base />
        </div>
      </div>
      <main className="cloud-main">
        <section className="cloud-features" aria-label="What you can do">
          {FEATURES.map((f) => (
            <article key={f.title} className="cloud-card">
              <h2>{f.title}</h2>
              <p>{f.body}</p>
            </article>
          ))}
        </section>
        <section className="cloud-path">
          <h2>Dream Sequence, step by step</h2>
          <ol>
            {MILESTONES.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ol>
        </section>
      </main>
      <FooterLinks prefix="cloud" />
    </div>
  );
}

// ── 3. Twinkle ──────────────────────────────────────────────────

function Sparkle({
  className = "",
  delay = 0,
}: {
  className?: string;
  delay?: number;
}) {
  return (
    <svg
      className={`sparkle ${className}`}
      viewBox="0 0 24 24"
      aria-hidden="true"
      style={{ animationDelay: `${delay}ms` }}
    >
      <path d="M12 0C12.9 7.6 16.4 11.1 24 12 16.4 12.9 12.9 16.4 12 24 11.1 16.4 7.6 12.9 0 12 7.6 11.1 11.1 7.6 12 0Z" />
    </svg>
  );
}

export function Twinkle() {
  return (
    <div className="idv idv-twinkle">
      <Bar prefix="tw" mark={<Sparkle className="tw-mark" />} />
      <main className="tw-main">
        <section className="tw-hero">
          <Sparkle className="tw-s1" delay={0} />
          <Sparkle className="tw-s2" delay={900} />
          <Sparkle className="tw-s3" delay={1700} />
          <h1 className="tw-title">Every product starts as a glimmer</h1>
          <p className="tw-lede">
            Dreamport is a free place to put your product ideas in order: write
            them down, sort them out, and follow a Path to something real.
          </p>
          <SignUp prefix="tw" cta="Start free" />
        </section>
        <section className="tw-features" aria-label="What you can do">
          {FEATURES.map((f, i) => (
            <article key={f.title} className="tw-card">
              <Sparkle className="tw-bullet" delay={i * 600} />
              <h2>{f.title}</h2>
              <p>{f.body}</p>
            </article>
          ))}
        </section>
        <section className="tw-path">
          <h2>Dream Sequence</h2>
          <ol>
            {MILESTONES.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ol>
        </section>
      </main>
      <FooterLinks prefix="tw" />
    </div>
  );
}

// ── 4. All a Dream ──────────────────────────────────────────────

export function AllADream() {
  return (
    <div className="idv idv-dream">
      <Bar prefix="dr" />
      <main className="dr-main">
        <section className="dr-hero">
          <h1 className="dr-title">
            It was all a{" "}
            <span className="dr-ringed">
              dream
              <svg viewBox="0 0 300 120" aria-hidden="true">
                <path
                  pathLength={1}
                  d="M40 70C30 30 140 8 220 18 290 28 300 78 250 98 180 122 60 112 28 84 8 64 40 34 96 24"
                />
              </svg>
            </span>
            .
          </h1>
          <div className="dr-intro">
            <p className="dr-lede">
              Then you wrote it down, broke it into steps, and built it.
              Dreamport is a free place to put your product ideas in order. Your
              creativity is the only limit.
            </p>
            <SignUp prefix="dr" cta="Start free" />
          </div>
        </section>
        <section className="dr-features" aria-label="What you can do">
          {FEATURES.map((f, i) => (
            <article key={f.title} className="dr-row">
              <span className="dr-num">0{i + 1}</span>
              <h2>{f.title}</h2>
              <p>{f.body}</p>
            </article>
          ))}
        </section>
        <section className="dr-path">
          <p className="dr-kicker">The free Path</p>
          <h2>Dream Sequence</h2>
          <p className="dr-steps">
            {MILESTONES.map((m, i) => (
              <span key={m}>
                {m}
                {i < MILESTONES.length - 1 && (
                  <span className="dr-arrow" aria-hidden="true">
                    {" "}
                    →{" "}
                  </span>
                )}
              </span>
            ))}
          </p>
        </section>
      </main>
      <FooterLinks prefix="dr" />
    </div>
  );
}
