/**
 * PROTOTYPE — THROWAWAY (#134).
 *
 * Five structurally different, email-client-safe HTML variants of Dreamport's
 * OTP email, switchable via `?variant=A..E` and the floating bottom bar on
 * `/prototype/otp-email`.
 *
 * Sub-shape B: emails have no existing page in the app to live inside, so this
 * route hosts the templates inside an isolated `<iframe srcDoc>` email preview
 * harness. Delete this route and `otp-email.prototype.ts` once a variant wins
 * and is folded into `src/worker/email/sender.ts`.
 */
import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";

import PrototypeSwitcher from "../components/PrototypeSwitcher";
import {
  getOtpEmailVariant,
  OTP_EMAIL_VARIANTS,
  prototypeSubjectFor,
  prototypeTextFor,
  type PrototypeVariantKey,
} from "../worker/email/otp-email.prototype";
import type { OtpEmailType } from "../worker/email/sender";

import "./prototype.otp-email.css";

const DEFAULT_OTP = "482917";
const DEFAULT_TO = "founder@example.com";

type Viewport = "desktop" | "mobile";
type ViewMode = "preview" | "html" | "text";
type InboxChrome = "light" | "dark";

function parseVariant(raw: unknown): PrototypeVariantKey {
  const str = typeof raw === "string" ? raw.toUpperCase() : "";
  const match = OTP_EMAIL_VARIANTS.find((v) => v.key === str);
  return match ? match.key : "A";
}

function randomSixDigitCode(): string {
  const n = Math.floor(100000 + Math.random() * 900000);
  return String(n);
}

export const Route = createFileRoute("/prototype/otp-email")({
  validateSearch: (
    search: Record<string, unknown>,
  ): { variant: PrototypeVariantKey } => ({
    variant: parseVariant(search.variant),
  }),
  component: OtpEmailPrototypePage,
});

function OtpEmailPrototypePage() {
  const { variant: variantKey } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });

  const [otp, setOtp] = useState(DEFAULT_OTP);
  const [emailType, setEmailType] = useState<OtpEmailType>("sign-in");
  const [viewport, setViewport] = useState<Viewport>("desktop");
  const [viewMode, setViewMode] = useState<ViewMode>("preview");
  const [inboxChrome, setInboxChrome] = useState<InboxChrome>("light");
  const [copied, setCopied] = useState(false);

  const variant = getOtpEmailVariant(variantKey);
  const cleanOtp = otp.trim() || DEFAULT_OTP;
  const html = variant.renderHtml({
    otp: cleanOtp,
    to: DEFAULT_TO,
    type: emailType,
  });
  const subject = prototypeSubjectFor(emailType);
  const textBody = prototypeTextFor(cleanOtp);
  const byteSize = new Blob([html]).size;

  const selectVariant = (next: PrototypeVariantKey) => {
    void navigate({
      search: { variant: next },
      replace: true,
    });
  };

  const copyHtml = async () => {
    try {
      await navigator.clipboard.writeText(html);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="otp-proto-shell" data-chrome={inboxChrome}>
      <header className="otp-proto-topbar">
        <div className="otp-proto-title-group">
          <span className="otp-proto-pill">PROTOTYPE · #134</span>
          <h1 className="otp-proto-heading">OTP Email Templates</h1>
        </div>

        <div className="otp-proto-controls">
          <div className="otp-proto-segment" role="group" aria-label="Viewport">
            <button
              type="button"
              className="otp-proto-seg-btn"
              aria-pressed={viewport === "desktop"}
              onClick={() => setViewport("desktop")}
            >
              Desktop
            </button>
            <button
              type="button"
              className="otp-proto-seg-btn"
              aria-pressed={viewport === "mobile"}
              onClick={() => setViewport("mobile")}
            >
              Mobile 375px
            </button>
          </div>

          <div
            className="otp-proto-segment"
            role="group"
            aria-label="Inbox theme"
          >
            <button
              type="button"
              className="otp-proto-seg-btn"
              aria-pressed={inboxChrome === "light"}
              onClick={() => setInboxChrome("light")}
            >
              Light Inbox
            </button>
            <button
              type="button"
              className="otp-proto-seg-btn"
              aria-pressed={inboxChrome === "dark"}
              onClick={() => setInboxChrome("dark")}
            >
              Dark Inbox
            </button>
          </div>

          <div
            className="otp-proto-segment"
            role="group"
            aria-label="View mode"
          >
            <button
              type="button"
              className="otp-proto-seg-btn"
              aria-pressed={viewMode === "preview"}
              onClick={() => setViewMode("preview")}
            >
              Rendered
            </button>
            <button
              type="button"
              className="otp-proto-seg-btn"
              aria-pressed={viewMode === "html"}
              onClick={() => setViewMode("html")}
            >
              HTML Source
            </button>
            <button
              type="button"
              className="otp-proto-seg-btn"
              aria-pressed={viewMode === "text"}
              onClick={() => setViewMode("text")}
            >
              Plain Text
            </button>
          </div>
        </div>
      </header>

      <main className="otp-proto-main">
        <section className="otp-proto-meta" aria-label="Variant notes">
          <div className="otp-proto-meta-head">
            <div>
              <h2 className="otp-proto-variant-title">
                <span className="otp-proto-variant-key">{variant.key}</span>{" "}
                {variant.name}
              </h2>
              <p className="otp-proto-variant-tagline">{variant.tagline}</p>
            </div>
            <div className="otp-proto-sample-inputs">
              <label className="otp-proto-inline-field">
                <span>Code</span>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  className="otp-proto-code-input"
                />
              </label>
              <button
                type="button"
                className="otp-proto-small-btn"
                onClick={() => setOtp(randomSixDigitCode())}
              >
                Randomize
              </button>
              <select
                aria-label="Email kind"
                value={emailType}
                onChange={(e) => setEmailType(e.target.value as OtpEmailType)}
                className="otp-proto-select"
              >
                <option value="sign-in">Sign-in</option>
                <option value="email-verification">Email verification</option>
              </select>
              <button
                type="button"
                className="otp-proto-small-btn"
                onClick={copyHtml}
              >
                {copied ? "Copied HTML" : "Copy HTML"}
              </button>
            </div>
          </div>

          <dl className="otp-proto-facts">
            <div>
              <dt>Homepage cue</dt>
              <dd>{variant.homepageCue}</dd>
            </div>
            <div>
              <dt>Email-client craft</dt>
              <dd>{variant.emailQuirks}</dd>
            </div>
            <div>
              <dt>HTML payload</dt>
              <dd>{(byteSize / 1024).toFixed(1)} KB (zero external images)</dd>
            </div>
          </dl>
        </section>

        <section
          className="otp-proto-stage"
          data-viewport={viewport}
          aria-label="Email client preview"
        >
          <div className="otp-proto-client-window">
            <div className="otp-proto-envelope">
              <div className="otp-proto-envelope-row">
                <span className="otp-proto-envelope-label">Subject</span>
                <strong className="otp-proto-envelope-subject">
                  {subject}
                </strong>
              </div>
              <div className="otp-proto-envelope-row">
                <span className="otp-proto-envelope-label">From</span>
                <span>
                  Dreamport &lt;noreply@dreamport.ianjmacintosh.com&gt;
                </span>
              </div>
              <div className="otp-proto-envelope-row">
                <span className="otp-proto-envelope-label">To</span>
                <span>{DEFAULT_TO}</span>
              </div>
              <div className="otp-proto-envelope-row">
                <span className="otp-proto-envelope-label">Inbox snippet</span>
                <span className="otp-proto-preheader">
                  Your Dreamport code is {cleanOtp}. It expires in 60 minutes.
                </span>
              </div>
            </div>

            {viewMode === "preview" && (
              <iframe
                key={`${variant.key}-${cleanOtp}-${emailType}`}
                title={`OTP email preview — Variant ${variant.key}: ${variant.name}`}
                srcDoc={html}
                sandbox="allow-same-origin"
                className="otp-proto-iframe"
              />
            )}

            {viewMode === "html" && (
              <pre className="otp-proto-source">
                <code>{html}</code>
              </pre>
            )}

            {viewMode === "text" && (
              <pre className="otp-proto-source otp-proto-source--text">
                <code>{textBody}</code>
              </pre>
            )}
          </div>
        </section>
      </main>

      <PrototypeSwitcher
        variants={OTP_EMAIL_VARIANTS}
        current={variant.key}
        onSelect={selectVariant}
      />
    </div>
  );
}
