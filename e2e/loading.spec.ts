import { test, expect } from "@playwright/test";

import { TEST_EMAILS } from "../test/emails";
import { signIn } from "./sign-in";

// A page that takes a while to load (#255): <main> shows the next page's
// title from the link that was clicked, announces "Loading…", and the
// cursor says the page is busy, until the page itself lands.

test("a slow page shows its title and a busy cursor until it loads", async ({
  page,
}) => {
  await signIn(page, TEST_EMAILS.e2eSlowPages);

  let release!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/paths", async (route) => {
    await held;
    await route.continue();
  });

  await page.getByRole("link", { name: "Pathfinder" }).first().click();

  const main = page.getByRole("main");
  await expect(main.getByRole("status")).toHaveText("Loading…");
  await expect(
    main.getByRole("heading", { level: 1, name: "Pathfinder" }),
  ).toBeVisible();
  await expect(main).toHaveAttribute("aria-busy", "true");
  await expect(page.locator("body")).toHaveCSS("cursor", "progress");

  release();

  await expect(
    main.getByRole("heading", { level: 2, name: "Your Added Paths" }),
  ).toBeVisible();
  await expect(main.getByRole("status")).toHaveCount(0);
  await expect(main).not.toHaveAttribute("aria-busy");
  await expect(page.locator("body")).not.toHaveCSS("cursor", "progress");
});
