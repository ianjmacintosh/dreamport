import { expect, type Page } from "@playwright/test";

/**
 * Add a Product named `name` through its own page (`/app/products/new`,
 * #301), the way the home's Add New Product link does, and land on the new
 * Product's page.
 */
export async function addProduct(page: Page, name: string): Promise<void> {
  await page.goto("/app/products/new");
  await page.getByLabel("Product name").fill(name);
  await page.getByRole("button", { name: "Add Product" }).click();
  await expect(page).toHaveURL(/\/app\/products\/(?!new)[^/]+$/);
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
}
