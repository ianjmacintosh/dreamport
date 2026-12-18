import { test, expect } from "@playwright/test";

import { TEST_EMAILS } from "../test/emails";
import { signIn } from "./sign-in";

test("landing: a signed-out visitor sees the hero and all seven milestones", async ({
  page,
}) => {
  await page.goto("/");

  await expect(page).toHaveURL(/localhost:\d+\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "It was all a dream.",
  );
  const milestones = page
    .getByRole("region", { name: "Dream Sequence, our free path" })
    .getByRole("listitem")
    .filter({ has: page.getByRole("heading", { level: 3 }) });
  await expect(milestones.getByRole("heading", { level: 3 })).toHaveText([
    "Rough One-Pager",
    "Real Talk",
    "Solution Matchmaking",
    "Make It Real",
    "Observe & Refine",
    "Open Enrollment",
    "Growth",
  ]);
});

for (const [form, index] of [
  ["hero", 0],
  ["closing", 1],
] as const) {
  test(`landing: the ${form} sign-up form carries the email to /login`, async ({
    page,
  }) => {
    await page.goto("/");
    const email = TEST_EMAILS.e2eLandingSignUp;

    await page.getByRole("textbox", { name: "Email" }).nth(index).fill(email);
    await page.getByRole("button", { name: "Start Free" }).nth(index).click();

    // In history state, not the URL, so the address stays out of logs.
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByLabel("Email address")).toHaveValue(email);
  });
}

test("landing: a signed-in visitor to / goes straight to /app (#254)", async ({
  page,
}) => {
  await signIn(page, TEST_EMAILS.e2eLandingSignedIn);

  await page.goto("/");

  await expect(page).toHaveURL(/\/app$/);
});
