import { McpServer, type CallToolResult } from "@modelcontextprotocol/server";
import { z } from "zod";

import type { WorkerEnv } from "./env";
import {
  createIdea,
  IDEA_NAME_MAX_LENGTH,
  listIdeas,
  parseIdeaName,
  renameIdea,
} from "./ideas";
import {
  advanceJourney,
  journeyState,
  listJourneys,
  loadJourney,
  returnJourney,
  saveAnswers,
  setTaskDone,
  startJourney,
  worksheetState,
} from "./journeys";
import { getVersion, getVersionContents, listAvailableVersions } from "./paths";
import {
  createProduct,
  getProduct,
  listProducts,
  type OwnedProduct,
  parseProductDescription,
  parseProductName,
  PRODUCT_DESCRIPTION_MAX_LENGTH,
  PRODUCT_NAME_MAX_LENGTH,
  updateProductDescription,
} from "./products";
import { listTags, listTagsByIdea, setIdeaTags, unknownTags } from "./tags";
import { mergeAnswers, WORKSHEET_ANSWER_MAX_LENGTH } from "./worksheets";

// The tools an agent gets on `/mcp` (docs/adr/0019). The tool list is the
// boundary: every tool acts as the one User the token was issued to, through
// the same owner-checked functions the app's own routes use, so another
// User's row reads the same as one that doesn't exist.

const READ_ONLY = { readOnlyHint: true, openWorldHint: false } as const;
const WRITE = {
  readOnlyHint: false,
  destructiveHint: false,
  openWorldHint: false,
} as const;
const IDEMPOTENT_WRITE = { ...WRITE, idempotentHint: true } as const;

const JOURNEY_INPUT = { productId: z.string(), journeyId: z.string() };
const NO_SUCH_JOURNEY = "The User has no such Journey.";
const NO_SUCH_IDEA = "The User has no such Idea.";
const BAD_PRODUCT_NAME = `A Product's name can't be blank or longer than ${PRODUCT_NAME_MAX_LENGTH} characters.`;
const LONG_PRODUCT_DESCRIPTION = `A Product's description can't be longer than ${PRODUCT_DESCRIPTION_MAX_LENGTH} characters.`;
const BAD_IDEA_NAME = `An Idea's name can't be blank or longer than ${IDEA_NAME_MAX_LENGTH} characters.`;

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

  /** The User's Product and its Journey, or `null` for either missing. */
  async function journeyOf(productId: string, journeyId: string) {
    const product = await getProduct(db, userId, productId);
    const journey = product ? await loadJourney(db, product, journeyId) : null;
    return product && journey ? { product, journey } : null;
  }

  /** Why a submitted Tag set doesn't fit, or `null` if it does. */
  async function tagProblem(tags: string[] | undefined) {
    const unknown = tags ? await unknownTags(db, tags) : [];
    if (unknown.length === 0) return null;
    return `Dreamport has no Tag named ${unknown.join(", ")}. The Tags are: ${(await listTags(db)).join(", ")}.`;
  }

  async function ideaWithTags(product: OwnedProduct, ideaId: string) {
    const [ideas, tagsByIdea] = await Promise.all([
      listIdeas(db, product),
      listTagsByIdea(db, product),
    ]);
    const idea = ideas.find((i) => i.id === ideaId);
    return idea ? { ...idea, tags: tagsByIdea.get(idea.id) ?? [] } : null;
  }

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
    "create_product",
    {
      description:
        "Creates a Product for the User: something they might build or make, named in a short line, optionally with a free-text description. Answers with the new Product; its id is the productId that get_product, add_idea and the other Product tools take.",
      inputSchema: z.object({
        name: z.string(),
        description: z.string().optional(),
      }),
      annotations: WRITE,
    },
    async ({ name, description }) => {
      const productName = parseProductName(name);
      if (!productName) return refuse(BAD_PRODUCT_NAME);
      const productDescription = parseProductDescription(description ?? "");
      if (productDescription === null) {
        return refuse(LONG_PRODUCT_DESCRIPTION);
      }
      const created = await createProduct(db, userId, productName);
      const owned = productDescription
        ? await getProduct(db, userId, created.id)
        : null;
      const product = owned
        ? await updateProductDescription(db, userId, owned, productDescription)
        : created;
      return answer({ product });
    },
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
      inputSchema: z.object(JOURNEY_INPUT),
      annotations: READ_ONLY,
    },
    async ({ productId, journeyId }) => {
      const found = await journeyOf(productId, journeyId);
      if (!found) return refuse(NO_SUCH_JOURNEY);
      return answer({
        product: found.product,
        ...(await journeyState(db, found.journey)),
      });
    },
  );

  server.registerTool(
    "start_journey",
    {
      description:
        "Starts one of the User's Products on a Path version from list_paths (Dream Sequence's version id is `starter`), at its first Milestone. A Product has at most one Journey in progress per Path, so if one is already under way on that version it comes back unchanged with started: false. Answers with the journeyId and the Journey as get_journey reads it.",
      inputSchema: z.object({ productId: z.string(), versionId: z.string() }),
      annotations: IDEMPOTENT_WRITE,
    },
    async ({ productId, versionId }) => {
      const product = await getProduct(db, userId, productId);
      if (!product) return refuse("The User has no such Product.");
      const version = await getVersion(db, userId, versionId);
      if (!version) return refuse("The User has no such Path version.");
      const {
        journeyId,
        versionId: onVersion,
        started,
      } = await startJourney(db, product, version);
      if (onVersion !== version.id) {
        return refuse(
          `This Product already has a Journey in progress on another version of this Path: ${journeyId}.`,
        );
      }
      const journey = await loadJourney(db, product, journeyId);
      if (!journey) throw new Error("the Journey just started isn't there");
      return answer({
        journeyId,
        started,
        ...(await journeyState(db, journey)),
      });
    },
  );

  server.registerTool(
    "advance_journey",
    {
      description:
        "Advances one of the User's Journeys: its current Milestone moves forward by one, or, from the last Milestone, the Journey is completed. Does nothing to a completed or abandoned Journey. Only when the User says they're ready: Advance is never automatic. Answers with the Journey as get_journey reads it.",
      inputSchema: z.object(JOURNEY_INPUT),
      annotations: WRITE,
    },
    async ({ productId, journeyId }) => {
      const found = await journeyOf(productId, journeyId);
      if (!found) return refuse(NO_SUCH_JOURNEY);
      await advanceJourney(db, found.journey);
      return answer(await journeyState(db, found.journey));
    },
  );

  server.registerTool(
    "return_journey",
    {
      description:
        "Returns one of the User's Journeys: its current Milestone moves back by one, or a completed Journey goes back in progress on its last Milestone. Does nothing on Milestone 1 or to an abandoned Journey. Answers with the Journey as get_journey reads it.",
      inputSchema: z.object(JOURNEY_INPUT),
      annotations: WRITE,
    },
    async ({ productId, journeyId }) => {
      const found = await journeyOf(productId, journeyId);
      if (!found) return refuse(NO_SUCH_JOURNEY);
      await returnJourney(db, found.journey);
      return answer(await journeyState(db, found.journey));
    },
  );

  server.registerTool(
    "set_task_done",
    {
      description:
        "Checks off (done: true) or unchecks (done: false) one Task on a Journey, any Milestone's. It never Advances or Returns the Journey. Answers with the Journey as get_journey reads it.",
      inputSchema: z.object({
        ...JOURNEY_INPUT,
        taskId: z.string(),
        done: z.boolean(),
      }),
      annotations: IDEMPOTENT_WRITE,
    },
    async ({ productId, journeyId, taskId, done }) => {
      const found = await journeyOf(productId, journeyId);
      if (!found) return refuse(NO_SUCH_JOURNEY);
      if (!(await setTaskDone(db, found.journey, taskId, done))) {
        return refuse("The Journey has no such Task.");
      }
      return answer(await journeyState(db, found.journey));
    },
  );

  server.registerTool(
    "get_worksheet",
    {
      description:
        "Reads one Worksheet on a Journey: its fields in order, each with the question it asks, and the User's answers by field id. A blank field has no answer.",
      inputSchema: z.object({ ...JOURNEY_INPUT, worksheetId: z.string() }),
      annotations: READ_ONLY,
    },
    async ({ productId, journeyId, worksheetId }) => {
      const found = await journeyOf(productId, journeyId);
      if (!found) return refuse(NO_SUCH_JOURNEY);
      const state = await worksheetState(db, found.journey, worksheetId);
      if (!state) return refuse("The Journey has no such Worksheet.");
      return answer(state);
    },
  );

  server.registerTool(
    "fill_worksheet",
    {
      description: `Fills in fields of one Worksheet on a Journey. answers maps field ids (from get_worksheet) to text. Only the fields named change; every other field keeps its answer. "" clears a field. An unknown field id or an answer over ${WORKSHEET_ANSWER_MAX_LENGTH} characters refuses the whole call and saves nothing. Answers with the Worksheet and all its answers.`,
      inputSchema: z.object({
        ...JOURNEY_INPUT,
        worksheetId: z.string(),
        answers: z.record(z.string(), z.string()),
      }),
      annotations: IDEMPOTENT_WRITE,
    },
    async ({ productId, journeyId, worksheetId, answers }) => {
      const found = await journeyOf(productId, journeyId);
      if (!found) return refuse(NO_SUCH_JOURNEY);
      const state = await worksheetState(db, found.journey, worksheetId);
      if (!state) return refuse("The Journey has no such Worksheet.");
      const merged = mergeAnswers(state.worksheet, state.answers, answers);
      if (!merged) {
        return refuse(
          `Nothing was saved: every field must be one of this Worksheet's, and every answer ${WORKSHEET_ANSWER_MAX_LENGTH} characters or fewer.`,
        );
      }
      await saveAnswers(db, found.journey, worksheetId, merged);
      return answer({ worksheet: state.worksheet, answers: merged });
    },
  );

  server.registerTool(
    "add_idea",
    {
      description:
        "Adds an Idea to one of the User's Products, optionally with Tags from Dreamport's fixed set (an unknown Tag refuses the call and adds nothing). Answers with the new Idea and its Tags.",
      inputSchema: z.object({
        productId: z.string(),
        name: z.string(),
        tags: z.array(z.string()).optional(),
      }),
      annotations: WRITE,
    },
    async ({ productId, name, tags }) => {
      const product = await getProduct(db, userId, productId);
      if (!product) return refuse("The User has no such Product.");
      const ideaName = parseIdeaName(name);
      if (!ideaName) return refuse(BAD_IDEA_NAME);
      const problem = await tagProblem(tags);
      if (problem) return refuse(problem);
      const idea = await createIdea(db, product, ideaName);
      const stored = tags
        ? await setIdeaTags(db, product, idea.id, tags)
        : null;
      return answer({ idea: { ...idea, tags: stored ?? [] } });
    },
  );

  server.registerTool(
    "update_idea",
    {
      description:
        "Renames one of a Product's Ideas, replaces its whole set of Tags, or both. Give name, tags or both; tags: [] removes every Tag. An unknown Tag refuses the call and changes nothing. Answers with the Idea and its Tags.",
      inputSchema: z.object({
        productId: z.string(),
        ideaId: z.string(),
        name: z.string().optional(),
        tags: z.array(z.string()).optional(),
      }),
      annotations: IDEMPOTENT_WRITE,
    },
    async ({ productId, ideaId, name, tags }) => {
      if (name === undefined && tags === undefined) {
        return refuse("Give a new name, new tags, or both.");
      }
      const product = await getProduct(db, userId, productId);
      if (!product || !(await ideaWithTags(product, ideaId))) {
        return refuse(NO_SUCH_IDEA);
      }
      const ideaName = name === undefined ? undefined : parseIdeaName(name);
      if (ideaName === null) return refuse(BAD_IDEA_NAME);
      const problem = await tagProblem(tags);
      if (problem) return refuse(problem);
      if (ideaName) await renameIdea(db, product, ideaId, ideaName);
      if (tags) await setIdeaTags(db, product, ideaId, tags);
      const idea = await ideaWithTags(product, ideaId);
      return idea ? answer({ idea }) : refuse(NO_SUCH_IDEA);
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
