import { betterAuth } from "better-auth";
import { emailOTP } from "better-auth/plugins";
import { Kysely } from "kysely";
import { D1Dialect } from "kysely-d1";

import { agentPlugins, agentsEnabled, requestOrigin } from "./agents";
import { createEmailSender, type EmailSender } from "./email/sender";
import type { WorkerEnv } from "./env";
import { isRateLimitExempt } from "./rate-limit-exemption";
import { ALLOWED_HOSTS, TRUSTED_ORIGINS } from "./trusted-origins";

/** Seconds in a minute / day, for the time configs below. */
const MINUTE = 60;
const DAY = 24 * 60 * MINUTE;

/**
 * Overrides for {@link createAuth}. `emailSender` lets a test drive the auth
 * object with a spy sender directly, without going through `RESEND_API_KEY` or
 * the shared mock (see `src/worker/index.worker.test.ts`, "uses an injected
 * email sender"). The Worker itself never passes this.
 */
export interface AuthDeps {
  emailSender?: EmailSender;
}

/**
 * Builds the `generateOTP` callback for the `emailOTP` plugin below: a fixed
 * test-login code (`"000000"`) for any `+e2e-test@` address, so Playwright
 * specs can sign in without a real inbox (issue #39, docs/adr/0009).
 *
 * The return type is deliberately a plain function, never
 * `((...) => ...) | undefined` — Better Auth's `email-otp` routes call
 * `opts.generateOTP(...)` unconditionally, with no `?.` guard, so
 * `generateOTP` itself must never be `undefined` or every OTP send (sign-in
 * included) throws instead of just skipping the fixed code. That's exactly
 * what shipped in #61: `generateOTP: import.meta.env.DEV ? fn : undefined`
 * made the whole property `undefined` in a real production build, and no
 * test caught it because `import.meta.env.DEV` is a build-time constant —
 * always `true` in the Vitest and Playwright pools, so the crashing branch
 * is structurally unreachable by any test that isn't itself an alternate
 * build. Extracting this as its own function (always returning a function,
 * enforced by the signature) and gating *inside* it with `TEST_LOGIN_ENABLED`
 * — a runtime var, not a build-time flag — makes the "off" behavior directly
 * testable with a plain unit test instead.
 *
 * `env.TEST_LOGIN_ENABLED` is `"true"` in `wrangler.jsonc`'s `local`, `dev`,
 * and `staging` envs (#70), absent (falsy) in `production`. It is the sole
 * condition now (#66, docs/adr/0010): `RESEND_API_KEY` presence is no longer
 * checked here at all. ADR-0010 accepts this for every env that sets
 * `TEST_LOGIN_ENABLED` — staging deliberately carries a real key alongside
 * it (once #70 provisions it), and `local`/`dev` are permanently keyless by
 * the same decision that keeps them off Resend entirely (see
 * `docs/deployment.md`) — so there is no env where this guard's removal
 * newly exposes the fixed code to a real send. Staging is `workers_dev:
 * true` (a public *.workers.dev URL, not gated by any secret), so this fixed
 * code is a public, permanent sign-in bypass there for any `+e2e-test@`
 * address — accepted the same way `docs/deployment.md`'s Turnstile section
 * accepts the always-pass test widget key on staging: real bot/credential
 * protection is a production-only property.
 *
 * Applies to all four OTP types — sign-in, email-verification,
 * forget-password, change-email — since callers never special-case on
 * `type`. Falls through to Better Auth's own random generator on a falsy
 * return; the returned code still goes through `storeOTP`/`verifyStoredOTP`
 * like any other, so attempts/expiry/single-use all still apply. Exported
 * for direct unit testing (`auth.test.ts`), independent of `createAuth`'s D1
 * and Better Auth wiring.
 */
export function buildTestLoginOTP(
  env: WorkerEnv,
): (data: { email: string }) => string | undefined {
  return ({ email }) => {
    if (env.TEST_LOGIN_ENABLED !== "true") return undefined;
    if (!email.toLowerCase().includes("+e2e-test@")) return undefined;
    return "000000";
  };
}

/**
 * Build the auth object (the bundle of functions `betterAuth()` returns) for
 * each request. It needs the request itself to know which origin it serves.
 *
 * We don't build it once at app startup and reach back into it later. To
 * build it we need the DB binding and the signing secret, and on Workers
 * those only arrive with a request, on `c.env`. No request, no `env` — so
 * we build the auth object fresh on every request instead.
 *
 * Better Auth is hand-wired to D1 through Kysely + the `kysely-d1` dialect
 * rather than the `better-auth-cloudflare` bundle, to keep the code we own
 * and audit small (see `docs/adr/0002-better-auth-over-homegrown.md`).
 *
 * Note: D1 has no transactions and Better Auth assumes them, so a
 * multi-statement write can partially apply. Accepted risk, same ADR.
 */
export function createAuth(
  env: WorkerEnv,
  request: Request,
  deps: AuthDeps = {},
) {
  // Fail loud, not quiet: without a secret Better Auth would fall back to a
  // shared default and sign real cookies with it. Locally that means copying
  // `.dev.vars.example` to `.dev.vars`; deployed it means the Cloudflare
  // secret is missing.
  if (!env.BETTER_AUTH_SECRET) {
    throw new Error(
      "BETTER_AUTH_SECRET is not set — copy .dev.vars.example to .dev.vars " +
        "for local dev, or set the Cloudflare secret (see docs/deployment.md).",
    );
  }

  const db = new Kysely({
    dialect: new D1Dialect({ database: env.DB }),
  });

  // An injected sender wins (see AuthDeps); otherwise `RESEND_API_KEY`
  // presence picks the implementation (see `createEmailSender`).
  const emailSender = deps.emailSender ?? createEmailSender(env);

  // The origin this request came in on, when its host is on ALLOWED_HOSTS.
  // The agent plugins need it up front: their token issuer and `/mcp`
  // resource are built from it.
  const origin = requestOrigin(request);

  return betterAuth({
    database: { db, type: "sqlite" },
    secret: env.BETTER_AUTH_SECRET,
    basePath: "/api/auth",
    // `stage` has no one fixed host (see ALLOWED_HOSTS) and `local`'s port
    // floats, so the base URL comes from the request, and only from a host
    // on ALLOWED_HOSTS. A fixed string, resolved above, when the host is on
    // it: `requireMcpAuth` reads the base URL outside any request and can't
    // resolve a dynamic one. Otherwise the dynamic config, which fails the
    // request rather than trusting its Host.
    baseURL: origin ?? { allowedHosts: ALLOWED_HOSTS },
    trustedOrigins: TRUSTED_ORIGINS,
    // The `emailOTP` endpoints Dreamport never calls. The two password-reset
    // requests email a registered address and return early for an
    // unregistered one, so the time taken and the inbox both say which
    // emails exist, and they sit outside the send route's Turnstile and
    // throttles (#278). The rest only make sense after those, or are unused.
    // Each answers 404 for every email.
    disabledPaths: [
      "/email-otp/request-password-reset",
      "/forget-password/email-otp",
      "/email-otp/reset-password",
      "/email-otp/verify-email",
      "/email-otp/check-verification-otp",
      // The `jwt` plugin's session-JWT endpoint. Agents get their tokens from
      // `/oauth2/token`, signed with the same key (#278).
      "/token",
      // Managing OAuth clients. An agent's client comes from its metadata
      // document (CIMD), so no one creates, changes or removes one by hand,
      // and Dynamic Client Registration stays off (ADR 0019).
      "/oauth2/register",
      "/oauth2/create-client",
      "/oauth2/get-client",
      "/oauth2/get-clients",
      "/oauth2/update-client",
      "/oauth2/delete-client",
      "/oauth2/client/rotate-secret",
      "/oauth2/client/rotate-keys",
    ],
    session: {
      // Rolling 30-day session, bumped at most once a day of activity.
      expiresIn: 30 * DAY,
      updateAge: 1 * DAY,
      // A signed copy of the session rides in a cookie for 5 minutes, so
      // most requests skip the two D1 reads behind every session check
      // (#255). A session revoked elsewhere still works here for up to
      // that long. docs/adr/0020-session-cookie-cache.md.
      cookieCache: { enabled: true, maxAge: 5 * MINUTE },
    },
    user: {
      // Account deletion (issue #26). `enabled` turns on `/delete-user` and
      // `/delete-user/callback`; supplying `sendDeleteAccountVerification`
      // makes the first call email a confirmation link instead of deleting
      // straight away. Better Auth 1.7.30 skips the session-freshness check on
      // that branch (it `return`s before it), so a weeks-old rolling session
      // still starts the flow; the callback then requires the same
      // still-signed-in browser and a token bound to this user's id.
      deleteUser: {
        enabled: true,
        sendDeleteAccountVerification: async ({ user, url }) => {
          await emailSender.sendDeleteAccountVerification({
            to: user.email,
            url,
          });
        },
        // No `beforeDelete` yet: the Private space is still empty. When
        // Products exist, cascade-delete them here.
      },
    },
    advanced: {
      // The session cookie is always `Secure` (spec #18). Without this,
      // Better Auth only marks it `Secure` when it can prove the request
      // origin is HTTPS, which it can't do reliably behind Cloudflare or in
      // the Workers test pool. No `crossSubDomainCookies`, so it stays
      // host-only (no `Domain`) — every preview origin gets its own login.
      // Local dev must be reached over `http://localhost` (a secure context,
      // so browsers still store the cookie), not a bare LAN IP.
      useSecureCookies: true,
      ipAddress: {
        // Rate limiting (below) keys on the client IP. Cloudflare sets
        // `cf-connecting-ip` to the real client address on every request;
        // Better Auth defaults to `x-forwarded-for`, which is not what the
        // edge populates here. When the header is absent (local dev, the
        // test pool) Better Auth falls back to a single shared bucket.
        ipAddressHeaders: ["cf-connecting-ip"],
      },
    },
    // Availability control on the send-OTP path (issue #24, ADR-0007). This
    // is the per-IP dimension; the per-email dimension is owned code in the
    // Hono send route (`otp-send-throttle.ts`), since this limiter never sees
    // the request body.
    rateLimit: {
      // `enabled` defaults to production-only via `NODE_ENV`, which Workers
      // does not set — so without this the limiter is off everywhere.
      enabled: true,
      // Persist counters in D1 (the `rateLimit` table, migration 0002) so the
      // limit holds across isolates and requests, not just within one.
      storage: "database",
      // The global default (10s / 100) stays generous — only the send path is
      // deliberately tightened. 3 / 60s matches Better Auth's own built-in
      // rule for this endpoint; pinning it here makes the intent explicit and
      // survives an upstream default change.
      customRules: {
        // `false` for the e2e-exempt IP (see `isRateLimitExempt`), which Better
        // Auth treats as "don't count this request at all".
        "/email-otp/send-verification-otp": (request) =>
          isRateLimitExempt(request.headers) ? false : { window: 60, max: 3 },
        // The account-deletion request path also sends an email (issue #26).
        // 3 / 60s per IP/session, matching the send-OTP rule; the global
        // daily Resend cap covers it too, in the Hono route in `index.ts`.
        // Same e2e-exempt IP carve-out as the send path.
        "/delete-user": (request) =>
          isRateLimitExempt(request.headers) ? false : { window: 60, max: 3 },
        // #24 is scoped to the send path. Turning the limiter on globally
        // would otherwise pull Better Auth's default 3 / 10s `/sign-in*` rule
        // onto the verify endpoint as a side effect; `false` opts that path
        // out so verify-path behaviour is unchanged (the verify-path
        // griefing mitigation is issue #46).
        "/sign-in/email-otp": false,
      },
    },
    plugins: [
      ...(agentsEnabled(env) && origin ? agentPlugins(origin) : []),
      // `better-auth` is pinned exactly in package.json: 1.7.30 verifies a
      // submitted code before looking the User up (PR #10605), so `verify`
      // can't be used to probe which emails exist. Any bump must keep that;
      // `email-probing.worker.test.ts` checks it (#278).
      // Full reasoning in docs/adr/0002-better-auth-over-homegrown.md.
      emailOTP({
        // 6-digit numeric code, 60-minute life, 3 guesses then it is dead.
        otpLength: 6,
        expiresIn: 60 * MINUTE,
        allowedAttempts: 3,
        // Sending to an unknown address does not reveal that it is unknown;
        // the address becomes a User when a code is verified, not before
        // (see docs/adr/0004-email-otp-no-pending-user.md).
        disableSignUp: false,
        // Hash the code at rest in `verification.value` rather than storing
        // it plain (issue #39, docs/adr/0009). No migration: that column is
        // already a generic `value text`, so this just changes what string
        // lands in it. No rollout handling either — an OTP mid-flight at
        // deploy time (sent plain, checked against the new hashed compare)
        // just fails to verify, bounded by the 60-minute TTL above, and
        // self-heals the moment the user requests a fresh code.
        storeOTP: "hashed",
        // See `buildTestLoginOTP` above for the fixed-test-code mechanism and
        // why it's built as its own function rather than inlined here.
        generateOTP: buildTestLoginOTP(env),
        async sendVerificationOTP({ email, otp, type }) {
          // A host off ALLOWED_HOSTS fails the request before any send.
          if (!origin)
            throw new Error("No allowed origin for the sign-in link");
          await emailSender.sendOtp({ to: email, otp, type, origin });
        },
      }),
    ],
  });
}

export type Auth = ReturnType<typeof createAuth>;

/** The slice of a Hono `Context` that `currentSession` reads and writes. */
type SessionContext = {
  env: WorkerEnv;
  req: { raw: Request };
  header: (name: string, value: string, options: { append: boolean }) => void;
};

/**
 * The caller's session for this request, or `null` with no valid session
 * cookie. Checked against the database, or against the signed session
 * cookie cache while that is fresh; never trusted from the client
 * unsigned. Shared by every route that gates on being signed in, so a
 * change to how that check works needs editing in one place.
 *
 * Better Auth answers with cookies of its own: a fresh cookie cache after
 * a database read, and the rolling session's renewed cookie once a day.
 * They go out on this route's response, or neither would ever reach the
 * browser.
 */
export async function currentSession(c: SessionContext) {
  const { headers, response } = await createAuth(
    c.env,
    c.req.raw,
  ).api.getSession({
    headers: c.req.raw.headers,
    returnHeaders: true,
  });
  for (const cookie of headers.getSetCookie()) {
    c.header("set-cookie", cookie, { append: true });
  }
  return response;
}
