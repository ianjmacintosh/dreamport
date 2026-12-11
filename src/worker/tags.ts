/**
 * Issue #113: Idea Tags from a fixed catalog.
 *
 * Plain data-access functions over the `tags` catalog and the `idea_tags`
 * join table (`migrations/0006_*.sql`). The HTTP boundary lives in
 * `product-routes.ts`, the same split `ideas.ts` has. Each takes an
 * `OwnedProduct`, so ownership is already settled by the time one runs.
 *
 * Tags come back alphabetical everywhere — the catalog has no ordering of
 * its own beyond the name that keys it.
 */

import type { OwnedProduct } from "./products";

/** Every Tag name in the catalog, alphabetical. */
export async function listTags(db: D1Database): Promise<string[]> {
  const { results } = await db
    .prepare('SELECT "name" FROM "tags" ORDER BY "name" ASC')
    .all<{ name: string }>();
  return results.map((row) => row.name);
}

/** The names in `names` the catalog doesn't have, in the order given. */
export async function unknownTags(
  db: D1Database,
  names: readonly string[],
): Promise<string[]> {
  const catalog = new Set(await listTags(db));
  return names.filter((name) => !catalog.has(name));
}

/**
 * Every Idea under `product` that has at least one Tag, mapped to its own
 * Tag names (alphabetical) — one query for the whole Product, not one per
 * Idea. An Idea with no Tags has no entry; callers default it to `[]`.
 */
export async function listTagsByIdea(
  db: D1Database,
  product: OwnedProduct,
): Promise<Map<string, string[]>> {
  const { results } = await db
    .prepare(
      'SELECT "idea_tags"."ideaId", "idea_tags"."tagName" FROM "idea_tags" JOIN "ideas" ON "ideas"."id" = "idea_tags"."ideaId" WHERE "ideas"."productId" = ? ORDER BY "idea_tags"."tagName" ASC',
    )
    .bind(product.id)
    .all<{ ideaId: string; tagName: string }>();
  const byIdea = new Map<string, string[]>();
  for (const { ideaId, tagName } of results) {
    byIdea.set(ideaId, [...(byIdea.get(ideaId) ?? []), tagName]);
  }
  return byIdea;
}

/**
 * Replace an Idea's whole Tag set with `tagNames`, returning the stored set
 * (deduplicated, alphabetical), or `null` if no Idea `id` exists under
 * `product` — same "a different Product's Idea is indistinguishable from
 * a nonexistent one" scoping `renameIdea` uses. Caller has already
 * checked every name with `unknownTags`.
 *
 * The delete and the inserts go in one `batch`, which D1 applies
 * atomically (a failing statement rolls the whole batch back) — so a
 * failure partway leaves the old set intact rather than an Idea with half
 * its new Tags. That's not the interactive `BEGIN`/`COMMIT` transaction
 * `migrations/README.md` says D1 lacks; a batch is the one atomic unit D1
 * does offer.
 */
export async function setIdeaTags(
  db: D1Database,
  product: OwnedProduct,
  id: string,
  tagNames: readonly string[],
): Promise<string[] | null> {
  const idea = await db
    .prepare('SELECT "id" FROM "ideas" WHERE "id" = ? AND "productId" = ?')
    .bind(id, product.id)
    .first();
  if (!idea) {
    return null;
  }

  const tags = [...new Set(tagNames)].sort();
  await db.batch([
    db.prepare('DELETE FROM "idea_tags" WHERE "ideaId" = ?').bind(id),
    ...tags.map((tagName) =>
      db
        .prepare('INSERT INTO "idea_tags" ("ideaId", "tagName") VALUES (?, ?)')
        .bind(id, tagName),
    ),
  ]);
  return tags;
}
