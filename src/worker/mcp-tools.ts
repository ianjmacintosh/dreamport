import { McpServer, type CallToolResult } from "@modelcontextprotocol/server";
import { z } from "zod";

import type { WorkerEnv } from "./env";
import { listIdeas } from "./ideas";
import { journeyState, listJourneys, loadJourney } from "./journeys";
import { getVersionContents, listAvailableVersions } from "./paths";
import { getProduct, listProducts } from "./products";
import { listTagsByIdea } from "./tags";

// The tools an agent gets on `/mcp` (docs/adr/0019). The tool list is the
// boundary: every tool acts as the one User the token was issued to, through
// the same owner-checked functions the app's own routes use, so another
// User's row reads the same as one that doesn't exist.

const READ_ONLY = { readOnlyHint: true, openWorldHint: false } as const;

function answer(value: unknown): CallToolResult {
  return { content: [{ type: "text", text: JSON.stringify(value) }] };
}

function refuse(text: string): CallToolResult {
  return { isError: true, content: [{ type: "text", text }] };
}

/** A fresh server per request, acting as the User the token was issued to. */
export function mcpServer(env: WorkerEnv, userId: string): McpServer {
  const db = env.DB;
  const server = new McpServer({ name: "Dreamport", version: "1.0.0" });

  server.registerTool(
    "whoami",
    {
      description: "Says which Dreamport account you're signed in as.",
      annotations: READ_ONLY,
    },
    async () => {
      const user = await db
        .prepare("SELECT email FROM user WHERE id = ?")
        .bind(userId)
        .first<{ email: string }>();
      if (!user) return refuse("This account no longer exists.");
      return {
        content: [
          {
            type: "text",
            text: `You're signed in to Dreamport as ${user.email}.`,
          },
        ],
      };
    },
  );

  server.registerTool(
    "list_products",
    {
      description:
        "Lists the User's Products: the things they might build or make, oldest first. Use get_product for one Product's Ideas and Journeys.",
      annotations: READ_ONLY,
    },
    async () => answer({ products: await listProducts(db, userId) }),
  );

  server.registerTool(
    "get_product",
    {
      description:
        "Reads one of the User's Products with its Ideas (each with its Tags) and its Journeys: each Path it's following, the Milestone it's on, and whether it's in progress, completed or abandoned.",
      inputSchema: z.object({ productId: z.string() }),
      annotations: READ_ONLY,
    },
    async ({ productId }) => {
      const product = await getProduct(db, userId, productId);
      if (!product) return refuse("The User has no such Product.");
      const [ideas, tagsByIdea, journeys] = await Promise.all([
        listIdeas(db, product),
        listTagsByIdea(db, product),
        listJourneys(db, product),
      ]);
      return answer({
        product,
        ideas: ideas.map((idea) => ({
          ...idea,
          tags: tagsByIdea.get(idea.id) ?? [],
        })),
        journeys,
      });
    },
  );

  server.registerTool(
    "get_journey",
    {
      description:
        "Reads one of a Product's Journeys: the Path version's Milestones in order, the current one, the Tasks on each with whether they're checked off, and how much of each Worksheet is filled in. Use get_path_version with path.id for what each Milestone asks.",
      inputSchema: z.object({ productId: z.string(), journeyId: z.string() }),
      annotations: READ_ONLY,
    },
    async ({ productId, journeyId }) => {
      const product = await getProduct(db, userId, productId);
      const journey = product
        ? await loadJourney(db, product, journeyId)
        : null;
      if (!product || !journey) return refuse("The User has no such Journey.");
      return answer({ product, ...(await journeyState(db, journey)) });
    },
  );

  server.registerTool(
    "list_paths",
    {
      description:
        "Lists every Path version the User can start a Journey on: Dream Sequence (owner dreamport), the Paths they made and saved (owner user), and the copies they've Added from other Users (owner added).",
      annotations: READ_ONLY,
    },
    async () => answer({ versions: await listAvailableVersions(db, userId) }),
  );

  server.registerTool(
    "get_path_version",
    {
      description:
        "Reads one Path version the User can follow: each Milestone in order with what it asks, when it's done, its outcome, its Tasks and the Worksheets on it, plus every Worksheet's fields.",
      inputSchema: z.object({ versionId: z.string() }),
      annotations: READ_ONLY,
    },
    async ({ versionId }) => {
      const contents = await getVersionContents(db, userId, versionId);
      if (!contents) return refuse("The User has no such Path version.");
      return answer(contents);
    },
  );

  return server;
}
