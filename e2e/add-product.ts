import { expect, type Page } from "@playwright/test";

/**
 * Add a Product named `name` through its own page (`/app/products/new`,
 * #301) and land on the new Product's page. From the home it follows the
 * Add New Product link, as a User would, rather than reloading the app.
 */
export async function addProduct(page: Page, name: string): Promise<void> {
  if (new URL(page.url()).pathname === "/app") {
    await page.getByRole("link", { name: "Add New Product" }).click();
  } else {
    await page.goto("/app/products/new");
  }
  await page.getByLabel("Product name").fill(name);
  await page.getByRole("button", { name: "Add Product" }).click();
  await expect(page).toHaveURL(/\/app\/products\/(?!new)[^/]+$/);
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
}
