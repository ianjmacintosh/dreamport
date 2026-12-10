import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TEST_EMAILS } from "../../test/emails";
import { getMockSender } from "./email/sender";
import { createApp } from "./index";
import type { TurnstileVerifier } from "./turnstile";

/**
 * No one can find out whether an email is registered (#278).
 *
 * Every case drives one request for a registered email and one for an
 * unregistered one, and asserts the two answers match: status, body, and the
 * work done on the way (emails handed to the sender, rows written). Comparing
 * the work stands in for comparing time: a wall-clock assertion would be
 * flaky, but a path that sends an email or reads a row for one address and not
 * the other is the timing difference, and that is deterministic.
 *
 * Its own file, so its storage is isolated from `index.worker.test.ts`; the
 * `beforeEach` empties the auth and throttle tables so each case starts with
 * only the registered email in `user`.
 */

const ORIGIN = "https://dreamport.test";
const json = { "content-type": "application/json" };

const alwaysPass: TurnstileVerifier = async () => true;
const app = createApp({ verifyTurnstile: alwaysPass });

const KNOWN = TEST_EMAILS.probeKnown;
const UNKNOWN = TEST_EMAILS.probeUnknown;

let ipCounter = 0;

/** A fresh client IP, so Better Auth's per-IP limiter never decides a case. */
function freshIp(): string {
  ipCounter += 1;
  return `198.51.100.${ipCounter % 250}`;
}

async function post(
  path: string,
  body: unknown,
  ip: string = freshIp(),
): Promise<Response> {
  return app.fetch(
    new Request(`${ORIGIN}/api/auth${path}`, {
      method: "POST",
      headers: {
        ...json,
        host: new URL(ORIGIN).host,
        "cf-connecting-ip": ip,
        "x-turnstile-token": "tok",
      },
      body: JSON.stringify(body),
    }),
    env,
  );
}

function sendCode(email: string, type = "sign-in", ip?: string) {
  return post("/email-otp/send-verification-otp", { email, type }, ip);
}

function verifyCode(email: string, otp: string) {
  return post("/sign-in/email-otp", { email, otp });
}

/** The most recent code the mock sender was handed for `email`. */
function codeFor(email: string): string {
  const last = getMockSender()
    .sent.filter((e) => e.to === email)
    .at(-1);
  if (!last) throw new Error(`no OTP was sent to ${email}`);
  return last.otp;
}

/** How many emails of any kind the mock sender was handed for `email`. */
function emailsTo(email: string): number {
  const sender = getMockSender();
  return (
    sender.sent.filter((e) => e.to === email).length +
    sender.deleteLinksSent.filter((e) => e.to === email).length
  );
}

async function userRows(email: string): Promise<number> {
  const row = await env.DB.prepare(
    "SELECT COUNT(*) AS n FROM user WHERE email = ?",
  )
    .bind(email)
    .first<{ n: number }>();
  return row?.n ?? 0;
}

/** The attempts counter on `email`'s live sign-in code, or null with none. */
async function attemptsOn(email: string): Promise<string | null> {
  const row = await env.DB.prepare(
    "SELECT value FROM verification WHERE identifier = ?",
  )
    .bind(`sign-in-otp-${email}`)
    .first<{ value: string }>();
  return row ? row.value.slice(row.value.lastIndexOf(":") + 1) : null;
}

/** Status, body text and the sender's count for one request. */
async function observe(email: string, res: Response) {
  return {
    status: res.status,
    body: await res.text(),
    emails: emailsTo(email),
  };
}

const originalDailyCap = env.SEND_OTP_DAILY_CAP;

beforeEach(async () => {
  for (const table of [
    "session",
    "account",
    "verification",
    "user",
    "rateLimit",
    "otpSendThrottle",
    "otpSendDaily",
  ]) {
    await env.DB.prepare(`DELETE FROM "${table}"`).run();
  }

  // Register KNOWN through the real flow, then forget the traces it left.
  await sendCode(KNOWN);
  const res = await verifyCode(KNOWN, codeFor(KNOWN));
  expect(res.status).toBe(200);
  expect(await userRows(KNOWN)).toBe(1);
  getMockSender().clear();
  for (const table of ["rateLimit", "otpSendThrottle", "otpSendDaily"]) {
    await env.DB.prepare(`DELETE FROM "${table}"`).run();
  }
});

afterEach(() => {
  env.SEND_OTP_DAILY_CAP = originalDailyCap;
});

describe("code send", () => {
  it("answers the same, sends one code each, and signs nobody up", async () => {
    const known = await observe(KNOWN, await sendCode(KNOWN));
    const unknown = await observe(UNKNOWN, await sendCode(UNKNOWN));

    expect(known).toEqual(unknown);
    expect(known.status).toBe(200);
    expect(known.emails).toBe(1);
    expect(await userRows(UNKNOWN)).toBe(0);
  });

  // Better Auth emails a registered address and returns early for an
  // unregistered one on every type but sign-in. Dreamport only sends sign-in
  // codes, so the others are refused for everyone.
  it.each(["email-verification", "forget-password"])(
    "answers the same for type %s, and sends neither a code",
    async (type) => {
      const known = await observe(KNOWN, await sendCode(KNOWN, type));
      const unknown = await observe(UNKNOWN, await sendCode(UNKNOWN, type));

      expect(known).toEqual(unknown);
      expect(known.emails).toBe(0);
    },
  );
});

// Better Auth's password-reset endpoints email registered addresses only, and
// sit outside the send route's Turnstile and throttles. Dreamport has no
// passwords, so they must answer the same and send nothing.
describe.each([
  "/email-otp/request-password-reset",
  "/forget-password/email-otp",
])("%s", (path) => {
  it("answers the same and sends nothing", async () => {
    const known = await observe(KNOWN, await post(path, { email: KNOWN }));
    const unknown = await observe(
      UNKNOWN,
      await post(path, { email: UNKNOWN }),
    );

    expect(known).toEqual(unknown);
    expect(known.emails).toBe(0);
  });
});

describe("code verify with a wrong code", () => {
  /** A 6-digit string that is neither email's live code. */
  function wrongCode(): string {
    const live = getMockSender().sent.map((e) => e.otp);
    return live.includes("000000")
      ? live.includes("999999")
        ? "123456"
        : "999999"
      : "000000";
  }

  it("answers the same while both have a live code, and counts the attempt the same", async () => {
    await sendCode(KNOWN);
    await sendCode(UNKNOWN);
    const wrong = wrongCode();

    const known = await observe(KNOWN, await verifyCode(KNOWN, wrong));
    const unknown = await observe(UNKNOWN, await verifyCode(UNKNOWN, wrong));

    expect(known).toEqual(unknown);
    expect(known.status).toBe(400);
    expect(await attemptsOn(KNOWN)).toBe("1");
    expect(await attemptsOn(UNKNOWN)).toBe("1");
    expect(await userRows(UNKNOWN)).toBe(0);
  });

  it("answers the same when neither has asked for a code", async () => {
    const known = await observe(KNOWN, await verifyCode(KNOWN, "000000"));
    const unknown = await observe(UNKNOWN, await verifyCode(UNKNOWN, "000000"));

    expect(known).toEqual(unknown);
    expect(known.status).toBe(400);
    expect(await userRows(UNKNOWN)).toBe(0);
  });

  it("locks out the fourth try the same way", async () => {
    await sendCode(KNOWN);
    await sendCode(UNKNOWN);
    const wrong = wrongCode();
    for (let i = 0; i < 3; i++) {
      await verifyCode(KNOWN, wrong);
      await verifyCode(UNKNOWN, wrong);
    }

    const known = await observe(KNOWN, await verifyCode(KNOWN, wrong));
    const unknown = await observe(UNKNOWN, await verifyCode(UNKNOWN, wrong));

    expect(known).toEqual(unknown);
    expect(known.status).toBe(403);
  });

  it("answers the same on check-verification-otp", async () => {
    await sendCode(KNOWN);
    await sendCode(UNKNOWN);
    const wrong = wrongCode();
    const check = (email: string) =>
      post("/email-otp/check-verification-otp", {
        email,
        type: "sign-in",
        otp: wrong,
      });

    const known = await observe(KNOWN, await check(KNOWN));
    const unknown = await observe(UNKNOWN, await check(UNKNOWN));

    expect(known).toEqual(unknown);
  });
});

describe("throttles", () => {
  it("trip the per-email limit after the same number of sends", async () => {
    for (let i = 0; i < 5; i++) {
      expect((await sendCode(KNOWN)).status).toBe(200);
      expect((await sendCode(UNKNOWN)).status).toBe(200);
    }
    getMockSender().clear();

    const knownRes = await sendCode(KNOWN);
    const unknownRes = await sendCode(UNKNOWN);

    expect(knownRes.headers.has("retry-after")).toBe(true);
    expect(unknownRes.headers.has("retry-after")).toBe(true);
    const known = await observe(KNOWN, knownRes);
    const unknown = await observe(UNKNOWN, unknownRes);
    expect(known).toEqual(unknown);
    expect(known.status).toBe(429);
    expect(known.emails).toBe(0);
  });

  it("trip the daily cap the same way", async () => {
    env.SEND_OTP_DAILY_CAP = "1";
    expect((await sendCode(TEST_EMAILS.probeFiller)).status).toBe(200);

    const knownRes = await sendCode(KNOWN);
    const unknownRes = await sendCode(UNKNOWN);

    expect(knownRes.headers.has("retry-after")).toBe(true);
    expect(unknownRes.headers.has("retry-after")).toBe(true);
    const known = await observe(KNOWN, knownRes);
    const unknown = await observe(UNKNOWN, unknownRes);
    expect(known).toEqual(unknown);
    expect(known.status).toBe(429);
    expect(known.emails).toBe(0);
  });
});

// The OAuth endpoints agents use (#278). None takes an email: the User signs
// in on Dreamport's own page. A request that names one anyway, in any field,
// must get the same answer for a registered and an unregistered address.
describe("OAuth endpoints", () => {
  const CLIENT_ID = "https://claude.ai/oauth/claude-code-client-metadata";
  const REDIRECT_URI = "http://127.0.0.1:33418/callback";

  beforeEach(() => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
      Response.json({
        client_id: CLIENT_ID,
        client_name: "Claude Code",
        redirect_uris: [REDIRECT_URI],
        token_endpoint_auth_method: "none",
      }),
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  async function send(path: string, init: RequestInit = {}) {
    return app.fetch(
      new Request(`${ORIGIN}${path}`, {
        ...init,
        redirect: "manual",
        headers: {
          ...init.headers,
          host: new URL(ORIGIN).host,
          "cf-connecting-ip": freshIp(),
        },
      }),
      env,
    );
  }

  const form = (fields: Record<string, string>): RequestInit => ({
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(fields),
  });

  /**
   * Status, body and redirect target, with the email itself and the
   * signature over it taken out: a redirect may carry the request's own
   * query, email included, back to the login page.
   */
  async function answer(email: string, res: Response) {
    const location = res.headers.get("location");
    const target = location ? new URL(location, ORIGIN) : null;
    return {
      status: res.status,
      body: (await res.text()).replaceAll(email, "<email>"),
      target: target && {
        path: target.pathname,
        params: [...target.searchParams.keys()].sort(),
      },
      emails: emailsTo(email),
    };
  }

  const requests: [string, (email: string) => Promise<Response>][] = [
    [
      "authorize",
      (email) =>
        send(
          `/api/auth/oauth2/authorize?${new URLSearchParams({
            response_type: "code",
            client_id: CLIENT_ID,
            redirect_uri: REDIRECT_URI,
            scope: "dreamport",
            state: "s",
            code_challenge: "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
            code_challenge_method: "S256",
            login_hint: email,
          })}`,
        ),
    ],
    [
      "token",
      (email) =>
        send(
          "/api/auth/oauth2/token",
          form({
            grant_type: "password",
            username: email,
            password: "x",
            client_id: CLIENT_ID,
          }),
        ),
    ],
    [
      "revoke",
      (email) =>
        send(
          "/api/auth/oauth2/revoke",
          form({ token: email, client_id: CLIENT_ID }),
        ),
    ],
    [
      "introspect",
      (email) =>
        send(
          "/api/auth/oauth2/introspect",
          form({ token: email, client_id: CLIENT_ID }),
        ),
    ],
    [
      "userinfo",
      (email) =>
        send(`/api/auth/oauth2/userinfo?email=${encodeURIComponent(email)}`),
    ],
    [
      "protected resource metadata",
      (email) =>
        send(
          `/.well-known/oauth-protected-resource/mcp?email=${encodeURIComponent(email)}`,
        ),
    ],
    [
      "authorization server metadata",
      (email) =>
        send(
          `/.well-known/oauth-authorization-server/api/auth?email=${encodeURIComponent(email)}`,
        ),
    ],
  ];

  it.each(requests)("%s answers the same", async (_name, request) => {
    const known = await answer(KNOWN, await request(KNOWN));
    const unknown = await answer(UNKNOWN, await request(UNKNOWN));

    expect(known).toEqual(unknown);
    expect(known.emails).toBe(0);
    expect(await userRows(UNKNOWN)).toBe(0);
  });
});
