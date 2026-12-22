import { test, expect, type Page } from "@playwright/test";

import { TEST_EMAILS } from "../test/emails";
import { exemptFromRateLimits } from "./rate-limit-exemption";
import { sendSignInCode, signIn } from "./sign-in";

// Every address in TEST_EMAILS used to sign in below carries the
// `+e2e-test@` marker (issue #39, docs/adr/0009): `generateOTP` in
// `auth.ts` returns the fixed code "000000" for it, gated off in
// production. `signInThroughUi` below and the API `signIn` both use that
// fixed code — no `/api/test/last-otp` hook needed (that hook is gone; see
// `index.ts`).

/** See `exemptFromRateLimits` for why rate-limited auth calls go out as one exempt IP. */
test.beforeEach(({ page }) => exemptFromRateLimits(page));

/**
 * The sign-in flow end to end, against the local Worker booted by
 * `playwright.config.ts`'s `webServer`. No `RESEND_API_KEY` is set locally,
 * so a `+e2e-test@` address always gets the fixed code "000000" (see the
 * file-header note above), typed straight in with no server round trip to
 * read it back.
 *
 * `VITE_TURNSTILE_SITE_KEY` is Cloudflare's always-pass test key (`.env` /
 * CI job env), so the Turnstile widget on the email step auto-solves; the
 * helper just waits for the hidden response field to fill before submitting.
 *
 * Rate limiting (issue #24): the `beforeEach` above sends every send-OTP
 * and account-deletion request as the e2e-exempt IP (#102), so neither the
 * send path's per-IP/per-email limits nor `/delete-user`'s per-IP one can
 * 429 a spec. The global daily cap isn't exempted, but
 * it's uncapped locally (no `RESEND_API_KEY`, see `resolveDailyCap`).
 */

/** Open `/login` the way a visitor does: from the homepage header link. */
async function gotoLoginFromHomepage(page: Page): Promise<void> {
  await page.goto("/");
  // Scoped to the header: the marketing footer has its own "Log In" (#121).
  await page.getByRole("banner").getByRole("link", { name: "Log In" }).click();
  await expect(page).toHaveURL(/\/login$/);
}

/**
 * Drive `/login` from the email step through to landing on `/app`. Only the
 * happy path uses this; tests that just need a signed-in User use the faster
 * API `signIn` from `./sign-in.ts` (#150).
 */
async function signInThroughUi(page: Page, email: string): Promise<void> {
  await gotoLoginFromHomepage(page);
  await page.getByLabel("Email address").fill(email);

  // Wait for Turnstile to auto-solve (always-pass test key) — the widget
  // writes the token into a hidden field the gate reads.
  await expect(page.locator('input[name="cf-turnstile-response"]')).toHaveValue(
    /.+/,
    { timeout: 15_000 },
  );

  await page.getByRole("button", { name: "Send Code" }).click();

  await expect(
    page.getByRole("textbox", { name: "Six-digit code" }),
  ).toBeVisible();
  // The sixth digit submits the form on its own (`autoSubmit`, #128).
  await page.getByRole("textbox", { name: "Six-digit code" }).fill("000000");

  await expect(page).toHaveURL(/\/app$/);
}

/** Open AppNav's account menu, a profile icon named "Account" (#119, #167). */
async function openAccountMenu(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Account", exact: true }).click();
  await expect(page.getByRole("menu")).toBeVisible();
}

test("happy path: email, then code, then /app shows the signed-in email", async ({
  page,
}) => {
  const email = TEST_EMAILS.e2eHappyPath;

  await signInThroughUi(page, email);

  // The signed-in email lives in AppNav's account menu (#90, #167), not on
  // the page itself.
  await openAccountMenu(page);
  await expect(page.getByRole("menu").getByText(email)).toBeVisible();
});

test("the sign-in email's link fills in the code and waits for a press", async ({
  page,
}) => {
  const email = TEST_EMAILS.e2eEmailLink;
  await sendSignInCode(page, email);

  await page.goto(`/login#${new URLSearchParams({ email, code: "000000" })}`);

  await expect(page.getByRole("main")).toContainText(
    `We sent a six-digit code to ${email}`,
  );
  await expect(
    page.getByRole("textbox", { name: "Six-digit code" }),
  ).toHaveValue("0");
  // The code leaves the address bar, and nothing signs in until the press.
  await expect(page).toHaveURL(/\/login$/);
  expect((await page.request.get("/api/me")).status()).toBe(401);

  await page.getByRole("button", { name: "Verify and Sign In" }).click();
  await expect(page).toHaveURL(/\/app$/);
});

test("the account menu closes on Escape and hands focus back to its trigger", async ({
  page,
}) => {
  const email = TEST_EMAILS.e2eAccountDropdown;

  await signIn(page, email);

  const trigger = page.getByRole("button", { name: "Account", exact: true });
  await trigger.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menu")).toBeVisible();
  // Arrow keys move between items rather than tabbing out of the menu.
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("menuitem", { name: "Log out" })).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("the sign-in page presents a bot challenge on the email step", async ({
  page,
}) => {
  await gotoLoginFromHomepage(page);

  // The widget container is always in the markup; what proves the challenge
  // actually rendered is Cloudflare serving its challenge into a child frame.
  // With `siteKey` undefined (VITE_TURNSTILE_SITE_KEY dropped from the build)
  // the container mounts but no such frame ever appears.
  await expect(page.locator("#cf-turnstile")).toBeVisible();
  await expect
    .poll(
      () =>
        page
          .frames()
          .some((f) => f.url().includes("challenges.cloudflare.com")),
      {
        message: "no Cloudflare Turnstile challenge frame attached to the page",
        timeout: 15_000,
      },
    )
    .toBe(true);
});

test("the send-code button stays disabled, with a status label, until the challenge resolves", async ({
  page,
}) => {
  await gotoLoginFromHomepage(page);

  // Right after the page loads, Turnstile hasn't resolved yet — this window
  // exists even with the always-pass test key, since it still round-trips
  // through the widget's script.
  const button = page.getByRole("button", {
    name: "Verifying You're Human…",
  });
  await expect(button).toBeVisible();
  await expect(button).toBeDisabled();

  await expect(page.locator('input[name="cf-turnstile-response"]')).toHaveValue(
    /.+/,
    { timeout: 15_000 },
  );

  await expect(page.getByRole("button", { name: "Send Code" })).toBeEnabled();
});

test("logged out: visiting /app with no session redirects to /login", async ({
  page,
}) => {
  await page.goto("/app");

  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
});

test("persistent session: a return visit to /app stays signed in", async ({
  page,
}) => {
  const email = TEST_EMAILS.e2ePersistentSession;

  await signIn(page, email);

  // Navigate away, then back to /app in the same browser context.
  await page.goto("/about");
  await expect(
    page.getByRole("heading", { name: "About Dreamport" }),
  ).toBeVisible();

  await page.goto("/app");
  await expect(page).toHaveURL(/\/app$/);
  await openAccountMenu(page);
  await expect(page.getByRole("menu").getByText(email)).toBeVisible();
});

test("sign out from /app/settings returns to the homepage and forgets the session", async ({
  page,
}) => {
  await signIn(page, TEST_EMAILS.e2eSignOut);

  await openAccountMenu(page);
  await page.getByRole("menuitem", { name: "Settings" }).click();
  await expect(page).toHaveURL(/\/app\/settings$/);
  // Log out lives in AppNav's account menu (#90, #119) — present on every
  // signed-in page, including this one, rather than a page-local button.
  await openAccountMenu(page);
  await page.getByRole("menuitem", { name: "Log out" }).click();
  await expect(page).toHaveURL(/localhost:\d+\/$/);

  // A later /app visit has no session to fall back on.
  await page.goto("/app");
  await expect(page).toHaveURL(/\/login$/);
});

test("a session ended elsewhere sends the next click in the app to sign-in, once", async ({
  page,
}) => {
  await signIn(page, TEST_EMAILS.e2eRevokedSession);

  // Another tab signs out: the session row is gone, this page doesn't know.
  const signOut = await page.request.post("/api/auth/sign-out", {
    headers: { origin: new URL(page.url()).origin },
    data: {},
  });
  expect(signOut.status()).toBe(200);

  await page.getByRole("link", { name: "Pathfinder" }).first().click();

  await expect(page).toHaveURL(/\/login\?redirect=%2Fapp%2Fpaths$/);
});

test("signed in, /privacy shows AppNav and the in-app footer, not the signed-out chrome", async ({
  page,
}) => {
  const email = TEST_EMAILS.e2eSignedInInfoPage;
  await signIn(page, email);

  await page.goto("/privacy");
  await expect(
    page.getByRole("heading", { name: "Privacy Policy", level: 1 }),
  ).toBeVisible();
  // AppNav's account trigger is there (#119, #167).
  await expect(
    page.getByRole("button", { name: "Account", exact: true }),
  ).toBeVisible();
  // Neither the Header's nor the marketing footer's "Log In" is on the page.
  await expect(
    page.getByRole("link", { name: "Log In", exact: true }),
  ).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Learn More" })).toHaveCount(
    0,
  );
});

test("signed in, visiting /login goes straight to /app", async ({ page }) => {
  await signIn(page, TEST_EMAILS.e2eSignedInLoginRedirect);

  await page.goto("/login");
  await expect(page).toHaveURL(/\/app$/);
});

test("log out from /terms: the page falls back to the signed-out Header", async ({
  page,
}) => {
  const email = TEST_EMAILS.e2eSignOutFromInfoPage;
  await signIn(page, email);

  await page.goto("/terms");
  await openAccountMenu(page);
  await page.getByRole("menuitem", { name: "Log out" }).click();

  await expect(page).toHaveURL(/localhost:\d+\/$/);
  await expect(
    page.getByRole("banner").getByRole("link", { name: "Log In" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Account", exact: true }),
  ).toHaveCount(0);
});

test("the sign-in page loads with the email field focused", async ({
  page,
}) => {
  await gotoLoginFromHomepage(page);

  await expect(page.getByLabel("Email address")).toBeFocused();
});

test("advancing to the code step moves focus to the code field", async ({
  page,
}) => {
  await gotoLoginFromHomepage(page);
  await page.getByLabel("Email address").fill(TEST_EMAILS.e2eFocusStepChange);

  await expect(page.locator('input[name="cf-turnstile-response"]')).toHaveValue(
    /.+/,
    { timeout: 15_000 },
  );
  await page.getByRole("button", { name: "Send Code" }).click();

  await expect(
    page.getByRole("textbox", { name: "Six-digit code" }),
  ).toBeFocused();
});

test("a failed verification shows the error and moves focus to the first code box", async ({
  page,
}) => {
  await gotoLoginFromHomepage(page);
  await page.getByLabel("Email address").fill(TEST_EMAILS.e2eFocusOnError);

  await expect(page.locator('input[name="cf-turnstile-response"]')).toHaveValue(
    /.+/,
    { timeout: 15_000 },
  );
  await page.getByRole("button", { name: "Send Code" }).click();

  await expect(
    page.getByRole("textbox", { name: "Six-digit code" }),
  ).toBeVisible();
  // The fixed test code is "000000" — anything else is wrong.
  // The sixth digit submits the form on its own (`autoSubmit`, #128).
  await page.getByRole("textbox", { name: "Six-digit code" }).fill("111111");

  await expect(page.getByRole("alert")).toBeVisible();
  // The boxes are cleared, so the retry starts typing straight into the
  // first one (#128); the alert role still announces the error.
  await expect(
    page.getByRole("textbox", { name: "Six-digit code" }),
  ).toBeFocused();
});

test("a wrong code shows the error above the code field and clears the boxes", async ({
  page,
}) => {
  await gotoLoginFromHomepage(page);
  await page.getByLabel("Email address").fill(TEST_EMAILS.e2eWrongCodeClears);
  await expect(page.locator('input[name="cf-turnstile-response"]')).toHaveValue(
    /.+/,
    { timeout: 15_000 },
  );
  await page.getByRole("button", { name: "Send Code" }).click();

  // The fixed test code is "000000" — anything else is wrong.
  await page.getByRole("textbox", { name: "Six-digit code" }).fill("111111");

  const alert = page.getByRole("alert");
  await expect(alert).toBeVisible();

  // Between the "We sent a six-digit code to …" line and the field's label.
  const sentLine = await page
    .getByText(/We sent a six-digit code to/)
    .boundingBox();
  const alertBox = await alert.boundingBox();
  const label = await page
    .getByText("Six-digit code", { exact: true })
    .boundingBox();
  expect(alertBox!.y).toBeGreaterThan(sentLine!.y);
  expect(alertBox!.y).toBeLessThan(label!.y);

  const boxes = page
    .getByRole("group", { name: "Six-digit code" })
    .getByRole("textbox");
  await expect(boxes).toHaveCount(6);
  for (const box of await boxes.all()) {
    await expect(box).toHaveValue("");
  }
});

test('"Request a new code" links back to a blank email step', async ({
  page,
}) => {
  await gotoLoginFromHomepage(page);
  await page.getByLabel("Email address").fill(TEST_EMAILS.e2eRequestNewCode);
  await expect(page.locator('input[name="cf-turnstile-response"]')).toHaveValue(
    /.+/,
    { timeout: 15_000 },
  );
  await page.getByRole("button", { name: "Send Code" }).click();

  const requestNewCode = page.getByRole("link", { name: "Request a new code" });
  await expect(requestNewCode).toHaveAttribute("href", "/login");
  await requestNewCode.click();

  // Back on the email step with the address to type again, so a typo in it
  // gets a second look.
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByLabel("Email address")).toHaveValue("");
  await expect(
    page.getByRole("textbox", { name: "Six-digit code" }),
  ).toHaveCount(0);
});

test("the send-code button disables and relabels while the request is in flight", async ({
  page,
}) => {
  await gotoLoginFromHomepage(page);
  await page.getByLabel("Email address").fill(TEST_EMAILS.e2eNoDoubleSubmit);

  await expect(page.locator('input[name="cf-turnstile-response"]')).toHaveValue(
    /.+/,
    { timeout: 15_000 },
  );

  // Slow the send down so the pending state has a real window to observe —
  // the local mock sender otherwise resolves before assertions can run.
  // `route.fallback()` hands off to the `beforeEach` handler above so the
  // per-test IP header still gets applied.
  await page.route(
    "**/api/auth/email-otp/send-verification-otp",
    async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 500));
      await route.fallback();
    },
  );

  const sendButton = page.getByRole("button", { name: "Send Code" });
  await sendButton.click();

  await expect(page.getByRole("button", { name: "Sending…" })).toBeDisabled();
  await expect(
    page.getByRole("textbox", { name: "Six-digit code" }),
  ).toBeVisible({
    timeout: 10_000,
  });
});

test("delete account from /app/settings: confirm, follow the emailed link, session is gone", async ({
  page,
  request,
}) => {
  const email = TEST_EMAILS.e2eDeleteAccount;

  await signIn(page, email);

  await openAccountMenu(page);
  await page.getByRole("menuitem", { name: "Settings" }).click();
  await expect(page).toHaveURL(/\/app\/settings$/);
  await page.getByRole("button", { name: "Delete Account" }).click();
  await page.getByRole("button", { name: "Email Me a Deletion Link" }).click();
  await expect(page.getByText(/Check your email/)).toBeVisible();

  // Read the confirmation link the mock sender was handed, the same way the
  // code is read on the sign-in path.
  const res = await request.get(
    `/api/test/last-delete-link?email=${encodeURIComponent(email)}`,
  );
  expect(res.ok()).toBeTruthy();
  const { url } = (await res.json()) as { url: string };

  // The link must be opened in this same still-signed-in context.
  await page.goto(url);
  await expect(page).toHaveURL(/localhost:\d+\/$/);

  // The account is gone: /app has nothing to authenticate.
  await page.goto("/app");
  await expect(page).toHaveURL(/\/login$/);
});

test("after a successful verify, the verify button stays disabled until /app loads", async ({
  page,
}) => {
  await gotoLoginFromHomepage(page);
  await page
    .getByLabel("Email address")
    .fill(TEST_EMAILS.e2eVerifyStaysDisabled);
  await expect(page.locator('input[name="cf-turnstile-response"]')).toHaveValue(
    /.+/,
    { timeout: 15_000 },
  );
  await page.getByRole("button", { name: "Send Code" }).click();
  await expect(
    page.getByRole("textbox", { name: "Six-digit code" }),
  ).toBeVisible();

  // Record every time the code step's submit button goes from disabled back
  // to enabled. The bug (#128) re-enabled it for a render between a
  // successful verify and the route change — too brief to catch with a
  // polling assertion, so watch the attribute itself.
  await page.evaluate(() => {
    const w = window as unknown as { reEnabled: number };
    w.reEnabled = 0;
    new MutationObserver((records) => {
      for (const r of records) {
        const el = r.target as HTMLButtonElement;
        if (el.type === "submit" && r.oldValue !== null && !el.disabled) {
          w.reEnabled++;
        }
      }
    }).observe(document.body, {
      subtree: true,
      attributes: true,
      attributeFilter: ["disabled"],
      attributeOldValue: true,
    });
  });

  // The sixth digit submits the form on its own (`autoSubmit`, #128).
  await page.getByRole("textbox", { name: "Six-digit code" }).fill("000000");
  await expect(page).toHaveURL(/\/app$/);

  expect(
    await page.evaluate(
      () => (window as unknown as { reEnabled: number }).reEnabled,
    ),
  ).toBe(0);
});
