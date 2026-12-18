import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";

import type { BreadcrumbsProps } from "../../components/Breadcrumbs";
import Button from "../../components/Button";
import TextInput from "../../components/TextInput";

/**
 * Mirrors `PRODUCT_NAME_MAX_LENGTH` in `src/worker/products.ts`: the client
 * bundle doesn't import worker code, so this is a `maxLength` hint only.
 */
const PRODUCT_NAME_MAX_LENGTH = 200;

const ADD_PRODUCT_FAILED = "We couldn't add that. Try again in a moment.";
const CONNECTION_FAILED =
  "Something went wrong. Check your connection and try again.";

/** Aborts after `timeoutMs`, so a server that goes quiet can't hang the form. */
function fetchWithTimeout(
  input: string,
  init: RequestInit,
  timeoutMs = 5_000,
): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(input, { ...init, signal: controller.signal }).finally(() =>
    clearTimeout(timeout),
  );
}

/** Holds a pending button for at least `minMs` (docs/adr/0013). */
async function withMinimumDuration<T>(
  fn: () => Promise<T>,
  minMs = 400,
): Promise<T> {
  const startedAt = Date.now();
  try {
    return await fn();
  } finally {
    const remaining = minMs - (Date.now() - startedAt);
    if (remaining > 0) {
      await new Promise((resolve) => setTimeout(resolve, remaining));
    }
  }
}

// A static segment beside `app_.products.$productId.tsx`: TanStack ranks
// `new` above the param, and a Product id is never "new".
export const Route = createFileRoute("/_appShell/app_/products/new")({
  // `?name=` prefills the field: the home's search offers it when nothing
  // matches (#301).
  validateSearch: (search: Record<string, unknown>): { name?: string } =>
    typeof search.name === "string" && search.name ? { name: search.name } : {},
  beforeLoad: () => ({
    breadcrumbs: {
      trail: [{ label: "Products", href: "/app" }],
      current: "Add a new product",
    } satisfies BreadcrumbsProps,
  }),
  component: NewProduct,
});

/**
 * Adding a Product (#301): a page of its own with the name field, reached
 * from the home's Add New Product. A new Product opens on its own page,
 * where its summary and ideas go.
 */
function NewProduct() {
  const { name: prefill = "" } = Route.useSearch();
  const navigate = useNavigate();
  const [name, setName] = useState(prefill);
  const [isAdding, setIsAdding] = useState(false);
  const [error, setError] = useState("");

  async function addProduct() {
    setError("");
    setIsAdding(true);
    try {
      const id = await withMinimumDuration(async () => {
        const res = await fetchWithTimeout("/api/products", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ name }),
        });
        if (!res.ok) return null;
        return ((await res.json()) as { product: { id: string } }).product.id;
      });
      if (!id) {
        setError(ADD_PRODUCT_FAILED);
        setIsAdding(false);
        return;
      }
      await navigate({
        to: "/app/products/$productId",
        params: { productId: id },
      });
    } catch {
      setError(CONNECTION_FAILED);
      setIsAdding(false);
    }
  }

  return (
    <>
      <h1>Add a new product</h1>
      <p>
        Give it a name to start. You can write its summary and collect ideas
        once it's here.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void addProduct();
        }}
      >
        <div className="field-row">
          <TextInput
            id="product-name"
            label="Product name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={PRODUCT_NAME_MAX_LENGTH}
            disabled={isAdding}
            autoFocus
            required
          />
          <Button
            type="submit"
            disabled={isAdding}
            state={isAdding ? "pending" : "ready"}
          >
            <Button.State name="ready">Add Product</Button.State>
            <Button.State name="pending">Adding…</Button.State>
          </Button>
        </div>
      </form>
      {error && <p role="alert">{error}</p>}
    </>
  );
}
