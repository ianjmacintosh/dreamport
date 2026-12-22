import { useEffect, useRef, useState } from "react";
import {
  createFileRoute,
  redirect,
  useLocation,
  useNavigate,
} from "@tanstack/react-router";
import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";
import { OTPField } from "@base-ui/react/otp-field";

import Button from "../../components/Button";
import Link from "../../components/Link";
import TextInput from "../../components/TextInput";
import { authClient } from "../../utils/auth-client";
import { parseReturnTo } from "../../utils/return-to";

import "./login.css";

export const Route = createFileRoute("/_withFooter/login")({
  // Always sets the key: the router spreads this over the raw search, so
  // leaving a refused `redirect` out would keep it.
  validateSearch: (search: Record<string, unknown>): { redirect?: string } => ({
    redirect: parseReturnTo(search.redirect),
  }),
  // Already signed in (the `_withFooter` layout's own `/api/me` check found
  // a session): there's nothing to sign into, so go straight to the app
  // (#121), or the page the User was sent here from.
  beforeLoad: ({ context, search }) => {
    if (context.email) {
      throw redirect({ href: search.redirect ?? "/app" });
    }
  },
  loader: async () => ({ agentSignIn: await agentSignIn() }),
  component: Login,
});

/** An ordinary sign-in (null), or one that is connecting an agent (#278). */
type AgentSignIn = null | { agent: string } | "expired";

/**
 * An agent's authorization sends the User here with a signed query
 * (`client_id`, …, `sig`) that lasts ten minutes, and the server names the
 * client only while that signature holds. Read from `window.location`
 * because the auth client reads it from there too, to carry the query on
 * through sign-in.
 */
async function agentSignIn(): Promise<AgentSignIn> {
  const query = window.location.search.slice(1);
  const params = new URLSearchParams(query);
  const clientId = params.get("client_id");
  if (!clientId || !params.has("sig")) return null;
  const { data } = await authClient.oauth2.publicClientPrelogin({
    client_id: clientId,
    oauth_query: query,
  });
  return data?.client_name ? { agent: data.client_name } : "expired";
}

/** Which of the two steps the form is on. */
type Step = "email" | "code";

/**
 * The sign-in email's button opens `/login#email=…&code=…` (#134). Only a
 * well-formed pair counts; anything else starts on the email step as usual.
 */
function parseSignInLink(hash: string): { email: string; code: string } | null {
  const params = new URLSearchParams(hash);
  const email = params.get("email");
  const code = params.get("code");
  if (!email || !code || !/^\d{6}$/.test(code)) return null;
  return { email, code };
}

/**
 * Cloudflare Turnstile site key — public, baked into the client bundle at
 * build time, per environment (see docs/deployment.md). If it is missing the
 * widget below cannot render and sign-in is impossible, so leave a breadcrumb
 * for whoever is looking at a broken deploy.
 */
const TURNSTILE_SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY;
if (!TURNSTILE_SITE_KEY) {
  console.error(
    "VITE_TURNSTILE_SITE_KEY is not set — the sign-in challenge cannot " +
      "render. Set it as a build variable for this environment (see " +
      "docs/deployment.md).",
  );
}

const TURNSTILE_INCOMPLETE = "Complete the challenge, then try again.";
const TURNSTILE_UNAVAILABLE =
  "The challenge didn't load. Reload the page and try again.";
const SIGNIN_UNAVAILABLE =
  "Sign-in is temporarily unavailable. Try again in a few minutes.";
const SEND_FAILED = "We couldn't send a code. Check the address and try again.";
const VERIFY_FAILED =
  "The code you entered is incorrect. Try again or request a new code.";
const CONNECTION_FAILED =
  "Something went wrong. Check your connection and try again.";
const agentExpired = (agent: string) =>
  `This sign-in has expired. Go back to ${agent} and connect it again.`;

/** Whether a failed call was refused because the agent's signed query expired. */
const isExpiredAgentQuery = (error: object) =>
  "error" in error && error.error === "invalid_signature";

/** How many digits the emailed sign-in code has — one box per digit. */
const CODE_LENGTH = 6;

/** id of the shared inline error text, referenced by whichever field it
 * currently describes via `aria-describedby`. */
const ERROR_ID = "login-error";

/**
 * Passwordless sign-in: collect an email, send a one-time code to it, collect
 * the code, and on success let the browser follow the freshly-set session
 * cookie to `/app`.
 *
 * Both calls go through the Better Auth browser client (`authClient`), which
 * returns a uniform `{ data, error }` result. The send-OTP call is gated by a
 * Cloudflare Turnstile challenge (`@marsidev/react-turnstile`): the widget
 * token rides in the `x-turnstile-token` header and the Worker verifies it
 * server-side before any code is issued (#23).
 * Turnstile tokens are single-use, so the widget lives only on the email step
 * and is re-armed after a send that actually consumed the token (a 503 from
 * the gate hasn't — it rejects before verifying); "Request a new code"
 * returns to a blank email step for a fresh challenge.
 *
 * Composed from `TextInput` / `Button` / a heading, laid out in the
 * `.form-shell` narrow-column primitive, plus the Turnstile widget in a
 * `.turnstile-container` that reserves its footprint up front. The inline
 * error text is tied to the active field via `aria-describedby` and takes
 * focus on failure; the code field takes focus when the form advances to it
 * (#28).
 *
 * The code step is Base UI's `OTPField` — one `.input.otp-field-input` box per
 * digit, with paste-splitting and arrow/backspace movement between boxes —
 * stacked above "Verify and Sign In" (#128). `autoSubmit` submits the form
 * the moment the last digit lands, so typing or pasting the code is enough;
 * a wrong code clears the boxes for another try, with the error shown
 * above them. "Request a new code" is a quiet link (`.link-quiet`) to
 * `/login` below the button, so it doesn't compete with it.
 * On a successful verify the form stays in its submitting state until the
 * route changes, rather than re-enabling the button while `/app` loads.
 *
 * The email step's submit button sits beside the email field (`.field-row`)
 * rather than below the widget, and stays disabled — with a label explaining
 * why — until Turnstile actually resolves: "Verifying You're Human…" while
 * the challenge is still loading, "Send Code" once a token exists. That's a
 * native `disabled`, the same mechanism already used for the in-flight
 * pending state, not `aria-disabled` — the label itself carries the reason,
 * so there's nothing an `aria-describedby` would add, and it avoids a second
 * disabling convention on top of the one this page already has (see
 * docs/adr/0012). Both submit buttons' labels swap through `Button`'s
 * `state`/`Button.State` composition (#90) rather than a plain ternary, so
 * the button's own width never jumps between its resting/pending/(email
 * step only) pre-Turnstile states; their field disables alongside the
 * button so a submitted value can't change out from under the in-flight
 * request.
 * `.field-row` itself stacks to a single column below 640px (#90) — the
 * button's widest label used to squeeze the input to near-nothing on a
 * narrow viewport.
 */
function Login() {
  const navigate = useNavigate();
  const { redirect: returnTo } = Route.useSearch();
  const { agentSignIn } = Route.useLoaderData();
  const agent =
    agentSignIn && agentSignIn !== "expired" ? agentSignIn.agent : null;
  // Read once: the link fills the form, and pressing the button still signs
  // in, so a mail scanner that follows the link can't spend the code.
  const [fromLink] = useState(() =>
    parseSignInLink(window.location.hash.slice(1)),
  );
  const [step, setStep] = useState<Step>(fromLink ? "code" : "email");
  // Carried over from the landing page's sign-up form (#300) in history
  // state, not the URL, so the address stays out of history and logs.
  const emailFromLanding = useLocation({ select: (l) => l.state.email });
  const [email, setEmail] = useState(fromLink?.email ?? emailFromLanding ?? "");
  const [code, setCode] = useState(fromLink?.code ?? "");
  const [error, setError] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const turnstileRef = useRef<TurnstileInstance | undefined>(undefined);
  // Guards both submit handlers against a double submit (Enter + click):
  // sendCode's token is single-use (a second request would fail siteverify),
  // and verifyCode's otp is single-use server-side too. `isSubmitting` drives
  // the visual disabled state — this ref guards reentry synchronously, before
  // that state update has committed.
  const submittingRef = useRef(false);
  const emailInputRef = useRef<HTMLInputElement>(null);
  const codeInputRef = useRef<HTMLInputElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);

  // Take the code out of the address bar and the history entry.
  useEffect(() => {
    if (fromLink) {
      window.history.replaceState(
        window.history.state,
        "",
        window.location.pathname + window.location.search,
      );
    }
  }, [fromLink]);

  // Focus each step's field as soon as it shows: the email field when the
  // page loads (or "Request a new code" starts over), the first code box
  // when the form advances to it.
  useEffect(() => {
    (step === "email" ? emailInputRef : codeInputRef).current?.focus();
  }, [step]);

  // Whenever a submission fails, move focus: on the email step to the error
  // text, on the code step back to the (cleared) first box so the retry can
  // be typed straight in — `role="alert"` and the boxes' `aria-describedby`
  // still announce the error there (#128). `error` is always cleared to ""
  // before a new attempt (see sendCode/verifyCode), so this fires even when
  // two attempts fail with the same message.
  useEffect(() => {
    if (error) {
      (step === "email" ? errorRef : codeInputRef).current?.focus();
    }
    // Every step change clears `error` first, so `step` here never moves
    // focus on its own.
  }, [error, step]);

  /** Drop the current token and make the widget fetch a fresh one. */
  function rearmTurnstile() {
    setTurnstileToken("");
    turnstileRef.current?.reset();
  }

  async function sendCode() {
    if (submittingRef.current) return;
    setError("");
    if (!turnstileToken) {
      setError(TURNSTILE_INCOMPLETE);
      return;
    }
    submittingRef.current = true;
    setIsSubmitting(true);
    try {
      const { error } = await authClient.emailOtp.sendVerificationOtp(
        { email, type: "sign-in" },
        { headers: { "x-turnstile-token": turnstileToken } },
      );

      if (!error) {
        setCode("");
        setStep("code"); // the widget unmounts with the email step
        return;
      }
      if (error.status === 503) {
        // The gate rejected before verifying, so the token is still good —
        // keep it and let the user retry once the backend is back.
        setError(SIGNIN_UNAVAILABLE);
        return;
      }
      // Verification ran, or the token was rejected outright: it is spent.
      rearmTurnstile();
      setError(
        agent && isExpiredAgentQuery(error) ? agentExpired(agent) : SEND_FAILED,
      );
    } catch {
      // The client throws only when the request never reached the server, so
      // the token wasn't spent — but re-arm anyway for a clean fresh attempt,
      // and blame the connection rather than the address.
      rearmTurnstile();
      setError(CONNECTION_FAILED);
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  async function verifyCode() {
    if (submittingRef.current) return;
    setError("");
    submittingRef.current = true;
    setIsSubmitting(true);
    try {
      const { data, error } = await authClient.signIn.emailOtp({
        email,
        otp: code,
      });
      if (!error) {
        // Stay submitting: `navigate()` doesn't unmount this form
        // synchronously, so clearing the state here would re-enable the
        // button for the frames before `/app` takes over (#128).
        // Signing in to connect an agent, the server answers with where the
        // authorization goes next, and the auth client is already taking the
        // browser there.
        if (!("redirect" in data)) navigate({ href: returnTo ?? "/app" });
        return;
      }
      // A wrong code is spent: clear the boxes so the retry starts from the
      // first one rather than editing digits that already failed.
      setCode("");
      setError(
        agent && isExpiredAgentQuery(error)
          ? agentExpired(agent)
          : VERIFY_FAILED,
      );
    } catch {
      // Thrown only when the request never reached the server — the code may
      // still be good, so point at the connection, not the code.
      setError(CONNECTION_FAILED);
    }
    submittingRef.current = false;
    setIsSubmitting(false);
  }

  // The shared error text: below the email step's form, but on the code
  // step between "We sent a six-digit code to …" and the code field, where
  // it's read before the (now cleared) boxes (#128).
  const errorText = error && (
    <p role="alert" id={ERROR_ID} tabIndex={-1} ref={errorRef}>
      {error}
    </p>
  );

  if (agentSignIn === "expired") {
    return (
      <>
        <h1>This Page Has Expired</h1>
        <p>
          To protect your account, sign-in links for connecting an agent only
          work for 10 minutes.
        </p>
        <p>
          To get a new one, start connecting again from your agent, then use the
          new link right away.
        </p>
        <h2>Claude Code</h2>
        <ol>
          <li>
            Run <code>/mcp</code>
          </li>
          <li>Choose Dreamport</li>
          <li>Choose Authenticate</li>
        </ol>
        <h2>claude.ai</h2>
        <ol>
          <li>Go to Settings</li>
          <li>Open Connectors</li>
          <li>Choose Connect next to Dreamport</li>
        </ol>
      </>
    );
  }

  return (
    <div className="form-shell">
      <h1>{agent ? `Sign In to Connect ${agent}` : "Sign in"}</h1>

      {step === "email" ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendCode();
          }}
        >
          <div className="field-row">
            <TextInput
              ref={emailInputRef}
              id="email"
              label="Email address"
              type="email"
              name="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-describedby={error ? ERROR_ID : undefined}
              disabled={isSubmitting}
              required
            />
            <Button
              type="submit"
              disabled={isSubmitting || !turnstileToken}
              state={
                !turnstileToken
                  ? "verifying"
                  : isSubmitting
                    ? "pending"
                    : "ready"
              }
            >
              <Button.State name="verifying">
                Verifying You're Human…
              </Button.State>
              <Button.State name="ready">Send Code</Button.State>
              <Button.State name="pending">Sending…</Button.State>
            </Button>
          </div>
          <div className="turnstile-container">
            <Turnstile
              ref={turnstileRef}
              siteKey={TURNSTILE_SITE_KEY}
              // Server checks this matches (`TURNSTILE_ACTION` in the Worker),
              // so a token minted elsewhere on the site can't be replayed here.
              options={{ action: "send-otp" }}
              onSuccess={(token) => setTurnstileToken(token)}
              onExpire={() => setTurnstileToken("")}
              onError={() => {
                setTurnstileToken("");
                setError(TURNSTILE_UNAVAILABLE);
              }}
            />
          </div>
        </form>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void verifyCode();
          }}
        >
          <p>
            We sent a six-digit code to <strong>{email}</strong>
          </p>
          {errorText}
          <label className="input-label" htmlFor="code">
            Six-digit code
          </label>
          <OTPField.Root
            id="code"
            className="otp-field"
            length={CODE_LENGTH}
            value={code}
            onValueChange={setCode}
            autoSubmit
            disabled={isSubmitting}
            required
          >
            {Array.from({ length: CODE_LENGTH }, (_, i) => (
              <OTPField.Input
                key={i}
                ref={i === 0 ? codeInputRef : undefined}
                className="input otp-field-input"
                // On every box rather than the Root's group, so the error is
                // read as the description of whichever box has focus.
                aria-describedby={error ? ERROR_ID : undefined}
                // The first box takes the `<label>` above; Base UI ignores
                // `aria-label` on it.
                aria-label={
                  i === 0 ? undefined : `Digit ${i + 1} of ${CODE_LENGTH}`
                }
              />
            ))}
          </OTPField.Root>
          <Button
            type="submit"
            disabled={isSubmitting}
            state={isSubmitting ? "pending" : "ready"}
          >
            <Button.State name="ready">Verify and Sign In</Button.State>
            <Button.State name="pending">Verifying…</Button.State>
          </Button>
          <p className="login-resend">
            Email never arrived?{" "}
            <Link
              href="/login"
              className="link-quiet"
              // A way to start over, not a "you are here" marker.
              current={false}
              onClick={(e) => {
                // Inert while a code is being checked, like the form's other
                // controls, but with no disabled look of its own.
                if (submittingRef.current) {
                  e.preventDefault();
                  return;
                }
                // Already on /login, so the router won't remount this page:
                // start it over by hand, email included, so the address gets
                // typed (and checked) again.
                setError("");
                setCode("");
                setEmail("");
                setStep("email");
              }}
            >
              Request a new code
            </Link>
          </p>
        </form>
      )}

      {step === "email" && errorText}
    </div>
  );
}
