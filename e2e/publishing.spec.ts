import { expect, test, type Page } from "@playwright/test";

import { TEST_EMAILS } from "../test/emails";
import { signIn } from "./sign-in";

/** The Save Bar's sentence on where the next version stands. */
function barStatus(page: Page) {
  return page.getByRole("region", { name: "Saving" }).getByRole("status");
}

function bar(page: Page) {
  return page.getByRole("region", { name: "Saving" });
}

/** Make a Path with one Milestone from Pathfinder, and Save Version 1. */
async function savedPath(page: Page, name: string) {
  await page.getByRole("link", { name: "Pathfinder", exact: true }).click();
  await page.getByRole("button", { name: "Make New Path" }).click();
  const make = page.getByRole("dialog", { name: "Make New Path" });
  await make.getByLabel("Path name").fill(name);
  await make.getByLabel("Description").fill("Two days to sign-ups.");
  await make.getByRole("button", { name: "Make New Path" }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  await expect(barStatus(page)).toHaveText("Nothing is saved yet.");
  await expect(page.getByText(/^Latest version:/)).toHaveCount(0);

  await page.getByRole("button", { name: "Manage Milestones" }).click();
  const manage = page.getByRole("dialog", { name: "Manage Milestones" });
  await manage.getByRole("button", { name: "Add Milestone" }).click();
  const add = page.getByRole("dialog", { name: "Add Milestone" });
  await add.getByLabel("Milestone name").fill("Launch");
  await add.getByLabel("Description").fill("Ship it.");
  await add.getByLabel("Done when").fill("It's live.");
  await add.getByRole("button", { name: "Add Milestone" }).click();
  await manage.getByRole("button", { name: "Update Milestones" }).click();
  await expect(manage).toBeHidden();

  await bar(page).getByRole("button", { name: "Save", exact: true }).click();
}

test("a Guide publishes from the Save Bar, then Saves & Publishes a second version, and Unpublishes and Publishes on Versions", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await signIn(page, TEST_EMAILS.guide);
  await savedPath(page, `Guided Launch ${Date.now()}`);
  const main = page.getByRole("main");
  const pathId = new URL(page.url()).pathname.split("/")[3];
  const shareableLine = main.getByText(/^Shareable URL:/);
  const shareable = shareableLine.getByRole("link");
  const unshared = "Shareable URL: none until you publish a version.";
  await expect(barStatus(page)).toHaveText(
    "Version 1 is saved but not published: no one new can get it yet.",
  );
  await expect(shareableLine).toHaveText(unshared);
  await expect(shareable).toHaveCount(0);
  await expect(main.getByText(/^Latest version:/)).toHaveText(
    "Latest version: 1 (see all versions)",
  );

  await bar(page).getByRole("button", { name: "Publish Version 1" }).click();
  await expect(barStatus(page)).toHaveText(
    "Version 1 is published: new Users can get it.",
  );
  await expect(shareable).toHaveText(
    new URL(`/app/paths/${pathId}`, page.url()).href,
  );
  await expect(shareable).toHaveAttribute("href", `/app/paths/${pathId}`);
  await expect(bar(page).getByRole("button")).toHaveCount(0);
  await expect(main.getByRole("button", { name: "Delete Path" })).toBeVisible();

  await page.getByRole("button", { name: "Edit Milestone" }).click();
  const edit = page.getByRole("dialog", { name: "Edit Milestone" });
  await edit.getByLabel("Outcome").fill("Live");
  await edit.getByRole("button", { name: "Update Milestone" }).click();
  await expect(barStatus(page)).toHaveText(
    "You have unsaved changes since Version 1.",
  );
  await bar(page).getByRole("button", { name: "Save & Publish" }).click();
  await expect(barStatus(page)).toHaveText(
    "Version 2 is published: new Users can get it.",
  );

  await expect(main.getByText(/^Latest version:/)).toHaveText(
    "Latest version: 2 (see all versions)",
  );
  await main.getByRole("link", { name: "see all versions" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Versions" }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("navigation", { name: "Breadcrumb" })
      .getByRole("link", { name: "Edit", exact: true }),
  ).toHaveAttribute("href", `/app/paths/${pathId}/edit`);
  const rows = main.getByRole("listitem");
  await expect(rows).toHaveCount(2);
  const one = rows.filter({ hasText: "Version 1" });
  await expect(rows.first()).toContainText("Version 2 · Published");
  await expect(one).toContainText("Version 1 · Published");
  await expect(one).toContainText("No one has it");

  await one.getByRole("button", { name: "Copy Link" }).click();
  await expect(one.getByRole("button", { name: "Copied Link" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    new URL(`/app/paths/${pathId}?version=1`, page.url()).href,
  );

  await one.getByRole("button", { name: "Unpublish" }).click();
  await expect(one).toContainText(
    "New Users can't get Version 1 once it's unpublished. Users who have it keep it.",
  );
  await expect(one).not.toContainText("closes this Path");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await one.getByRole("button", { name: "Cancel" }).click();
  await expect(one).not.toContainText("New Users can't get");
  await one.getByRole("button", { name: "Unpublish" }).click();
  await one.getByRole("button", { name: "Unpublish" }).click();
  await expect(one).toContainText("Version 1 · Not published");
  await expect(rows.first()).toContainText("Version 2 · Published");

  const two = rows.filter({ hasText: "Version 2" });
  await two.getByRole("button", { name: "Unpublish" }).click();
  await expect(two).toContainText(
    "New Users can't get Version 2 once it's unpublished. Users who have it keep it.",
  );
  await expect(two).not.toContainText("closes this Path");
  await two.getByRole("button", { name: "Unpublish" }).click();
  await expect(two).toContainText("Version 2 · Not published");
  await expect(main.getByText(/closed/)).toHaveCount(0);

  await page
    .getByRole("navigation", { name: "Breadcrumb" })
    .getByRole("link", { name: "Edit", exact: true })
    .click();
  await expect(shareableLine).toHaveText(unshared);
  await main.getByRole("link", { name: "see all versions" }).click();

  await one.getByRole("button", { name: "Publish" }).click();
  await expect(one).toContainText("Version 1 · Published");
  await expect(main.getByText(/closed/)).toHaveCount(0);

  await page.reload();
  await expect(one).toContainText("Version 1 · Published");
  await expect(two).toContainText("Version 2 · Not published");

  await two.getByRole("link", { name: "Version 2" }).click();
  await expect(page).toHaveURL(new RegExp(`/app/paths/${pathId}\\?version=2$`));
  await expect(main.getByText(/^Version 2 · Access:/)).toBeVisible();
});

test("a plain User's editor says where the version stands, and nothing about publishing", async ({
  page,
}) => {
  await signIn(page, TEST_EMAILS.e2ePlainPathMaker);
  await savedPath(page, `Plain Launch ${Date.now()}`);
  const main = page.getByRole("main");
  await expect(barStatus(page)).toHaveText("Version 1 is saved.");
  await expect(main.getByText(/publish/i)).toHaveCount(0);
  await expect(main.getByText(/^Latest version:/)).toHaveCount(0);

  await main.getByRole("link", { name: "Settings" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Settings" }),
  ).toBeVisible();
  await expect(page.getByRole("radiogroup", { name: "Access" })).toHaveCount(0);
});

test("Save & Publish with no Milestones only saves, Publish says to add one, and Versions lists it with no link", async ({
  page,
}) => {
  await signIn(page, TEST_EMAILS.guide);
  await page.getByRole("link", { name: "Pathfinder", exact: true }).click();
  await page.getByRole("button", { name: "Make New Path" }).click();
  const make = page.getByRole("dialog", { name: "Make New Path" });
  const name = `Empty Launch ${Date.now()}`;
  await make.getByLabel("Path name").fill(name);
  await make.getByLabel("Description").fill("Milestones to come.");
  await make.getByRole("button", { name: "Make New Path" }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  const refusal = bar(page).getByRole("alert");

  await bar(page).getByRole("button", { name: "Save & Publish" }).click();
  await expect(barStatus(page)).toHaveText(
    "Version 1 is saved but not published: no one new can get it yet.",
  );
  await expect(page.getByText(/^Shareable URL:/)).toHaveText(
    "Shareable URL: none until you publish a version.",
  );
  await bar(page).getByRole("button", { name: "Publish Version 1" }).click();
  await expect(refusal).toHaveText("Add a Milestone before publishing.");
  await expect(barStatus(page)).toHaveText(
    "Version 1 is saved but not published: no one new can get it yet.",
  );

  const main = page.getByRole("main");
  await main.getByRole("link", { name: "see all versions" }).click();
  const row = main.getByRole("listitem");
  await expect(row).toContainText("Version 1 · Not published");
  await expect(row.getByRole("link")).toHaveCount(0);
  await row.getByRole("button", { name: "Publish" }).click();
  await expect(main.getByRole("alert")).toHaveText(
    "Add a Milestone before publishing.",
  );
});
