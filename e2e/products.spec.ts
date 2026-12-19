import { test, expect } from "@playwright/test";

import { TEST_EMAILS } from "../test/emails";
import { addProduct } from "./add-product";
import { signIn } from "./sign-in";

// Products: add one on its own page (#88, #301) and find it on the home,
// delete one from its own page behind a Delete/Cancel reveal (#89, #90,
// #301), and the home's focus band and search (#301). Signs in through the
// API with `signIn` (see `./sign-in.ts`).

test("sign in, add a Product, and see it on the home", async ({ page }) => {
  const email = TEST_EMAILS.e2eAddProduct;
  // The fixed `+e2e-test@` address is reused across runs against a
  // persistent local dev database, so a prior run's Product can still be
  // there: a unique name per run is what makes this run's own addition
  // identifiable, rather than asserting the list starts empty.
  const productName = `A phone-scale app ${Date.now()}`;

  await signIn(page, email);
  await page.getByRole("link", { name: "Add New Product" }).click();
  await expect(page).toHaveURL(/\/app\/products\/new$/);

  await page.getByLabel("Product name").fill(productName);
  await page.getByRole("button", { name: "Add Product" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: productName }),
  ).toBeVisible();

  await page
    .getByRole("navigation", { name: "Breadcrumb" })
    .getByRole("link", { name: "Products" })
    .click();
  await expect(page).toHaveURL(/\/app$/);
  await expect(
    page.getByRole("table", { name: "All products" }).getByText(productName),
  ).toBeVisible();
});

test("the Add Product button disables and relabels while the request is in flight", async ({
  page,
}) => {
  const email = TEST_EMAILS.e2eAddProductPending;
  const productName = `A slow-to-add Product ${Date.now()}`;

  await signIn(page, email);

  // Slow the create down so the pending state has a real window to observe
  // — same reasoning as login.spec.ts's send-code delay.
  await page.route("**/api/products", async (route) => {
    if (route.request().method() === "POST") {
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    await route.fallback();
  });

  await page.goto("/app/products/new");
  await page.getByLabel("Product name").fill(productName);
  await page.getByRole("button", { name: "Add Product" }).click();

  await expect(page.getByRole("button", { name: "Adding…" })).toBeDisabled();
  await expect(
    page.getByRole("heading", { level: 1, name: productName }),
  ).toBeVisible({ timeout: 10_000 });
});

test("sign in, add a Product, delete it from its page, and confirm it's gone", async ({
  page,
}) => {
  const email = TEST_EMAILS.e2eDeleteProduct;
  const productName = `A short-lived Product ${Date.now()}`;

  await signIn(page, email);
  await addProduct(page, productName);

  await page.getByRole("button", { name: "Delete Product" }).click();
  await page.getByRole("button", { name: "Delete Product" }).click();

  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByText(productName)).not.toBeVisible();
});

test("clicking Delete Product reveals a confirming Delete Product/Cancel without deleting, and Cancel backs out", async ({
  page,
}) => {
  const email = TEST_EMAILS.e2eDeleteProductReveal;
  const productName = `A not-actually-deleted Product ${Date.now()}`;

  await signIn(page, email);
  await addProduct(page, productName);

  await page.getByRole("button", { name: "Delete Product" }).click();

  // The confirming button keeps the verb (#101), so the reveal shows up as
  // Cancel appearing beside one Delete Product: the resting one swapped
  // out, not a second one added.
  await expect(page.getByRole("button", { name: "Cancel" })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Delete Product" }),
  ).toHaveCount(1);

  await page.getByRole("button", { name: "Cancel" }).click();

  await expect(page.getByRole("button", { name: "Cancel" })).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Delete Product" }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { level: 1, name: productName }),
  ).toBeVisible();
});

test("the Delete Product button disables and relabels while the request is in flight", async ({
  page,
}) => {
  const email = TEST_EMAILS.e2eDeleteProductPending;
  const productName = `A slow-to-delete Product ${Date.now()}`;

  await signIn(page, email);
  await addProduct(page, productName);

  // Slow the delete down so the pending state has a real window to observe.
  await page.route("**/api/products/*", async (route) => {
    if (route.request().method() === "DELETE") {
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    await route.fallback();
  });

  await page.getByRole("button", { name: "Delete Product" }).click();
  await page.getByRole("button", { name: "Delete Product" }).click();

  await expect(page.getByRole("button", { name: "Deleting…" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Cancel" })).toBeDisabled();
  await expect(page).toHaveURL(/\/app$/, { timeout: 10_000 });
});

test("even a near-instant delete holds the pending button for a minimum duration", async ({
  page,
}) => {
  const email = TEST_EMAILS.e2eDeleteProductMinDuration;
  const productName = `An instant-delete Product ${Date.now()}`;

  await signIn(page, email);
  await addProduct(page, productName);

  // No artificial delay: local D1 answers in a few milliseconds, and the
  // page must still hold "Deleting…" for its minimum-duration floor.
  await page.getByRole("button", { name: "Delete Product" }).click();
  await page.getByRole("button", { name: "Delete Product" }).click();

  await page.waitForTimeout(200);
  await expect(page.getByRole("button", { name: "Deleting…" })).toBeVisible();

  await expect(page).toHaveURL(/\/app$/, { timeout: 2_000 });
});

// #301: the band starts on the table's first row and follows a picked row;
// a search with no match offers to add that name on the add page.
test("the home's band follows a picked row, and an unmatched search offers to add the name", async ({
  page,
}) => {
  const email = TEST_EMAILS.e2eHomeFocusAndSearch;
  const stamp = Date.now();
  // "A…" sorts ahead of "Z…" for this run, whatever earlier runs left.
  const first = `A first Product ${stamp}`;
  const second = `ZZ last Product ${stamp}`;
  const missing = `Nothing like this ${stamp}`;

  await signIn(page, email);
  await addProduct(page, first);
  await addProduct(page, second);
  await page.goto("/app");

  const table = page.getByRole("table", { name: "All products" });
  const band = page.getByRole("region", { name: second });

  await table.getByRole("button", { name: second }).click();
  await expect(band.getByRole("heading", { level: 2 })).toHaveText(second);
  await expect(
    band.getByRole("link", { name: `Go to ${second}` }),
  ).toBeVisible();

  await page.getByLabel("Find a product").fill(missing);
  await expect(table.getByRole("row")).toHaveCount(1);
  await page
    .getByRole("link", { name: `Add “${missing}” as a new product` })
    .click();
  await expect(page).toHaveURL(/\/app\/products\/new\?name=/);
  await expect(page.getByLabel("Product name")).toHaveValue(missing);
});

// Issue #112: a Product's description is shown and edited on its own page,
// persists across a reload, and clears back to "none" with an empty save.
test("set a Product's description, see it persist across a reload, then clear it", async ({
  page,
}) => {
  const email = TEST_EMAILS.e2eProductDescription;
  const productName = `A described Product ${Date.now()}`;
  const description = `Turns a phone into a digital scale ${Date.now()}`;

  await signIn(page, email);
  await addProduct(page, productName);

  await expect(page.getByText("No description yet.")).toBeVisible();

  await page.getByRole("button", { name: "Edit Description" }).click();
  await expect(page.getByLabel("Description")).toHaveValue("");
  await page.getByLabel("Description").fill(description);
  await page.getByRole("button", { name: "Save" }).click();

  await expect(page.getByText(description)).toBeVisible();
  await expect(page.getByLabel("Description")).not.toBeVisible();

  await page.reload();
  await expect(page.getByText(description)).toBeVisible();

  // Editing starts from the stored description; saving it empty clears it.
  await page.getByRole("button", { name: "Edit Description" }).click();
  await expect(page.getByLabel("Description")).toHaveValue(description);
  await page.getByLabel("Description").fill("");
  await page.getByRole("button", { name: "Save" }).click();

  await expect(page.getByText("No description yet.")).toBeVisible();

  await page.reload();
  await expect(page.getByText("No description yet.")).toBeVisible();
  await expect(page.getByText(description)).not.toBeVisible();
});

test("the Product home still opens when its Journey can't be fetched", async ({
  page,
}) => {
  const email = TEST_EMAILS.e2eProductHomeJourneyDown;
  const productName = `A Product without its Journey ${Date.now()}`;

  await signIn(page, email);

  // A missing Path or unmigrated Journey tables make this endpoint 500; the
  // Product's Ideas and description don't depend on it (#133 review).
  await page.route("**/api/products/*/journeys", (route) =>
    route.fulfill({ status: 500, json: { error: "Internal error" } }),
  );
  await addProduct(page, productName);

  await expect(page.getByText("No description yet.")).toBeVisible();
  await expect(page.getByRole("link", { name: "Choose a Path" })).toBeVisible();
});
