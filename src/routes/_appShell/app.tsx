import { useState } from "react";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import {
  ArrowRightIcon,
  MagnifyingGlassIcon,
  PlusIcon,
} from "@phosphor-icons/react";

import Button from "../../components/Button";
import Link from "../../components/Link";
import { StarChart } from "../../components/StarChartFooter/StarChart";

import "./app.css";

/** `GET /api/home`'s shapes (`src/worker/home.ts`). */
interface HomeJourney {
  id: string;
  pathName: string;
  milestones: { id: string; name: string }[];
  /** Index into `milestones`: before it done, after it ahead. */
  current: number;
  nextTask: { id: string; title: string } | null;
}

interface HomeProduct {
  id: string;
  name: string;
  description: string | null;
  ideaCount: number;
  journeys: HomeJourney[];
}

/** Mirrors `IDEA_NAME_MAX_LENGTH` in `src/worker/ideas.ts` (a hint only). */
const IDEA_NAME_MAX_LENGTH = 200;

export const Route = createFileRoute("/_appShell/app")({
  beforeLoad: async ({ context }) => {
    // The fetch was started by `_appShell`, concurrent with `/api/me`. A
    // failure starts the page with no Products rather than bouncing to
    // `/login`: the parent already proved the session.
    const res = await context.homePromise;
    const products =
      res && res.ok
        ? ((await res.json()) as { products: HomeProduct[] }).products
        : [];
    return { products };
  },
  component: Home,
});

const ADD_IDEA_FAILED = "We couldn't add that. Try again in a moment.";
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

/** The Paths column: where the Product stands, in one plain line. Blank
 * when it's on no path. */
function pathStatus(p: HomeProduct): string {
  const [first, ...rest] = p.journeys;
  if (!first) return "";
  const more = rest.length ? ` +${rest.length} more` : "";
  return `${first.milestones[first.current].name} on ${first.pathName}${more}`;
}

type SortKey = "name" | "summary" | "path";
type SortDir = "asc" | "desc";
type Sort = { key: SortKey; dir: SortDir };

const SORT_LABELS: Record<SortKey, string> = {
  name: "Product",
  summary: "Summary",
  path: "Paths",
};

/** Each column's text. A blank cell sorts last whichever way the column
 * is sorted. */
const CELL: Record<SortKey, (p: HomeProduct) => string> = {
  name: (p) => p.name,
  summary: (p) => p.description ?? "",
  path: pathStatus,
};

function sortProducts(products: HomeProduct[], { key, dir }: Sort) {
  const sign = dir === "asc" ? 1 : -1;
  return [...products].sort((a, b) => {
    const [x, y] = [CELL[key](a), CELL[key](b)];
    if (!x !== !y) return x ? -1 : 1;
    return sign * x.localeCompare(y);
  });
}

function matches(p: HomeProduct, query: string) {
  const q = query.trim().toLowerCase();
  return (
    !q ||
    p.name.toLowerCase().includes(q) ||
    (p.description ?? "").toLowerCase().includes(q)
  );
}

function scrollToBand() {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
}

const ideaCount = (n: number) =>
  n === 0 ? "No ideas yet" : n === 1 ? "1 idea" : `${n} ideas`;

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * The signed-in home (#301, docs/design-decisions.md): a Midnight focus
 * band showing one Product over the "All products" table. The band starts
 * on the table's first row and follows whichever row the User picks. The
 * home only reads, apart from adding an idea; a Product is added on its own
 * page and deleted from its own page.
 */
function Home() {
  const { products } = Route.useRouteContext();
  const router = useRouter();
  const [focusId, setFocusId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>({ key: "name", dir: "asc" });
  const [idea, setIdea] = useState("");
  const [isAddingIdea, setIsAddingIdea] = useState(false);
  const [ideaError, setIdeaError] = useState("");

  const sorted = sortProducts(products, sort);
  const rows = sorted.filter((p) => matches(p, query));
  const focus = products.find((p) => p.id === focusId) ?? sorted[0];

  function pick(id: string) {
    if (id !== focus?.id) {
      setIdea("");
      setIdeaError("");
    }
    setFocusId(id);
    scrollToBand();
  }

  async function addIdea(productId: string) {
    setIdeaError("");
    setIsAddingIdea(true);
    try {
      const ok = await withMinimumDuration(async () => {
        const res = await fetchWithTimeout(`/api/products/${productId}/ideas`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ name: idea }),
        });
        if (res.ok) await router.invalidate();
        return res.ok;
      });
      if (!ok) {
        setIdeaError(ADD_IDEA_FAILED);
        return;
      }
      setIdea("");
    } catch {
      setIdeaError(CONNECTION_FAILED);
    } finally {
      setIsAddingIdea(false);
    }
  }

  const th = (key: SortKey) => {
    const active = sort.key === key;
    return (
      <th
        scope="col"
        aria-sort={
          active ? (sort.dir === "asc" ? "ascending" : "descending") : undefined
        }
      >
        <button
          type="button"
          className="home-sort"
          data-dir={active ? sort.dir : undefined}
          onClick={() =>
            setSort({
              key,
              dir: active && sort.dir === "asc" ? "desc" : "asc",
            })
          }
        >
          {SORT_LABELS[key]}
        </button>
      </th>
    );
  };

  const trimmedQuery = query.trim();

  return (
    <>
      <h1 className="home-visually-hidden">Your products</h1>
      {focus && (
        <section className="home-band" aria-labelledby="home-focus-name">
          <StarChart />
          <div className="home-focus" key={focus.id}>
            <div className="home-focus-left">
              <div className="home-focus-about">
                <h2 id="home-focus-name" className="home-focus-name">
                  {focus.name}
                </h2>
                <p className="home-focus-summary">
                  {focus.description ?? "No summary yet."}
                </p>
                <Link
                  href={`/app/products/${focus.id}`}
                  className="button button--sky home-focus-cta"
                >
                  Go to {focus.name}
                  <ArrowRightIcon weight="bold" aria-hidden="true" />
                </Link>
              </div>
              <form
                className="home-ideas"
                onSubmit={(e) => {
                  e.preventDefault();
                  void addIdea(focus.id);
                }}
              >
                <p className="home-ideas-lead">
                  <strong>{ideaCount(focus.ideaCount)}</strong>
                  {focus.ideaCount > 0 ? " so far. Got another?" : ". Got one?"}
                </p>
                <div className="home-add-idea">
                  <label htmlFor="home-idea" className="home-visually-hidden">
                    New idea for {focus.name}
                  </label>
                  <input
                    id="home-idea"
                    className="input"
                    value={idea}
                    onChange={(e) => setIdea(e.target.value)}
                    placeholder={`An idea for ${focus.name}…`}
                    maxLength={IDEA_NAME_MAX_LENGTH}
                    disabled={isAddingIdea}
                    required
                  />
                  <Button
                    type="submit"
                    variant="secondary"
                    disabled={isAddingIdea}
                    state={isAddingIdea ? "pending" : "ready"}
                  >
                    <Button.State name="ready">Add Idea</Button.State>
                    <Button.State name="pending">Adding…</Button.State>
                  </Button>
                </div>
                {ideaError && <p role="alert">{ideaError}</p>}
              </form>
            </div>
            <div className="home-paths">
              {focus.journeys.length ? (
                focus.journeys.map((journey) => {
                  const href = `/app/products/${focus.id}/journeys/${journey.id}`;
                  const milestone = journey.milestones[journey.current];
                  return (
                    <section className="home-path" key={journey.id}>
                      <h3>{journey.pathName}</h3>
                      <div className="home-progress">
                        <ol
                          className="home-bar"
                          aria-label={`${journey.pathName} milestones`}
                        >
                          {journey.milestones.map((m, i) => {
                            const state =
                              i < journey.current
                                ? "done"
                                : i === journey.current
                                  ? "current"
                                  : "ahead";
                            return (
                              <li key={m.id} data-state={state}>
                                <Link
                                  href={href}
                                  hash={`milestone-${m.id}`}
                                  data-label={m.name}
                                  aria-label={`${m.name} (${state})`}
                                />
                              </li>
                            );
                          })}
                        </ol>
                        <p className="home-progress-caption">
                          Milestone {journey.current + 1} of{" "}
                          {journey.milestones.length}:{" "}
                          <Link
                            href={href}
                            hash={`milestone-${milestone.id}`}
                            className="home-progress-milestone"
                          >
                            {milestone.name}
                          </Link>
                        </p>
                      </div>
                      <div className="home-next-step">
                        <span className="home-next-step-label">Next Task</span>
                        {journey.nextTask ? (
                          <Link
                            href={href}
                            hash={`task-${journey.nextTask.id}`}
                            className="home-next-step-link"
                          >
                            {/* An `EVENT: ` Task shows without its prefix,
                                as on the Journey page (#136). */}
                            {journey.nextTask.title.replace(/^EVENT: /, "")}
                            <ArrowRightIcon weight="bold" aria-hidden="true" />
                          </Link>
                        ) : (
                          <span>Every task on this milestone is ticked.</span>
                        )}
                      </div>
                    </section>
                  );
                })
              ) : (
                <p className="home-nopath">
                  {focus.name} isn't on a path yet. That's fine while it
                  collects ideas. <Link href="/app/paths">Find a path</Link>{" "}
                  when you're ready to build.
                </p>
              )}
            </div>
          </div>
        </section>
      )}
      <section className="home-products" aria-labelledby="all-products">
        <div className="heading-row">
          <h2 id="all-products">All products</h2>
          <Link
            href="/app/products/new"
            className="button button--primary home-add-new"
          >
            <PlusIcon aria-hidden="true" />
            Add New Product
          </Link>
        </div>
        {products.length === 0 ? (
          <p>No products yet. Add one to start collecting ideas for it.</p>
        ) : (
          <>
            <div className="home-search">
              <label htmlFor="home-search" className="input-label">
                Find a product
              </label>
              <div className="home-search-field">
                <MagnifyingGlassIcon aria-hidden="true" />
                <input
                  id="home-search"
                  type="search"
                  className="input"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={`Search ${plural(products.length, "product")} by name or summary`}
                />
              </div>
            </div>
            <div className="home-phone-sort">
              <label htmlFor="home-sort" className="input-label">
                Sort by
              </label>
              <select
                id="home-sort"
                className="input"
                value={`${sort.key}:${sort.dir}`}
                onChange={(e) => {
                  const [key, dir] = e.target.value.split(":") as [
                    SortKey,
                    SortDir,
                  ];
                  setSort({ key, dir });
                }}
              >
                {(Object.keys(SORT_LABELS) as SortKey[]).flatMap((key) =>
                  (["asc", "desc"] as const).map((dir) => (
                    <option key={`${key}:${dir}`} value={`${key}:${dir}`}>
                      {SORT_LABELS[key]}, {dir === "asc" ? "A to Z" : "Z to A"}
                    </option>
                  )),
                )}
              </select>
            </div>
            <div className="home-table-scroll">
              <table className="home-table" aria-labelledby="all-products">
                <thead>
                  <tr>
                    {th("name")}
                    {th("summary")}
                    {th("path")}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((p) => {
                    const current = p.id === focus?.id;
                    return (
                      <tr
                        key={p.id}
                        data-current={current || undefined}
                        onClick={() => pick(p.id)}
                      >
                        <td className="home-cell-name">
                          <button
                            type="button"
                            className="home-name"
                            aria-current={current || undefined}
                            onClick={(e) => {
                              e.stopPropagation();
                              pick(p.id);
                            }}
                          >
                            {p.name}
                          </button>
                        </td>
                        <td className="home-cell-summary">
                          <span className="home-cell-text">
                            {p.description ?? <em>No summary yet</em>}
                          </span>
                        </td>
                        <td className="home-cell-path">
                          <span className="home-cell-text">
                            {pathStatus(p)}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {rows.length === 0 && (
                <div className="home-no-match">
                  <p>No products match “{trimmedQuery}”.</p>
                  <p>
                    <Link
                      href={`/app/products/new?name=${encodeURIComponent(trimmedQuery)}`}
                    >
                      Add “{trimmedQuery}” as a new product
                    </Link>
                  </p>
                </div>
              )}
            </div>
          </>
        )}
      </section>
    </>
  );
}
