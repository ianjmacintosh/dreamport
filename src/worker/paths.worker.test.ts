import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

import { TEST_EMAILS } from "../../test/emails";
import {
  advanceJourney,
  journeyState,
  loadJourney,
  returnJourney,
  saveAnswers,
  setTaskDone,
  startJourney,
} from "./journeys";
import {
  ACCESS_NOTES_MAX_LENGTH,
  addTask,
  addVersion,
  createPath,
  deleteMilestone,
  deletePath,
  deleteTask,
  discardChanges,
  type FollowableVersion,
  getDraft,
  getTrailhead,
  getPath,
  getTrailheadVersion,
  getVersion,
  listAddedPaths,
  listPaths,
  MILESTONE_NAME_MAX_LENGTH,
  type MilestoneFields,
  MILESTONES_AND_TASKS_PER_PATH,
  type OwnedPath,
  type PathUpdate,
  parseAccess,
  parseAccessNotes,
  parseMilestoneFields,
  parsePathFields,
  parseTaskFields,
  PATHS_PER_USER,
  publishVersion,
  reorderTasks,
  requestVersion,
  listRequests,
  approveRequest,
  deleteRequest,
  saveVersion,
  setAccessNotes,
  setDraftAccess,
  TASK_TITLE_MAX_LENGTH,
  unpublishVersion,
  updateMilestone,
  updatePath,
  updateTask,
} from "./paths";
import { createProduct, getProduct } from "./products";

/**
 * The Paths module at its own interface (#166): called directly against
 * the real, migrated D1 test database, with no sign-in or HTTP.
 */

const FOLLOWER_ID = "paths-module-follower";
const OWNER_ID = "paths-module-owner";
const OWNERS_VERSION_ID = "owners-version";

async function seedUser(id: string, email: string) {
  const now = new Date().toISOString();
  await env.DB.prepare(
    'INSERT INTO "user" ("id", "name", "email", "emailVerified", "createdAt", "updatedAt") VALUES (?, ?, ?, 1, ?, ?) ON CONFLICT DO NOTHING',
  )
    .bind(id, "Paths", email, now, now)
    .run();
}

/**
 * A Path of the owner's own with one saved version. Raw SQL, since nothing
 * in the Worker makes one until a User can save a version (#169).
 */
async function seedOwnersPath() {
  await seedUser(OWNER_ID, TEST_EMAILS.pathsModuleOwner);
  const now = new Date().toISOString();
  await env.DB.batch([
    env.DB.prepare(
      'INSERT INTO "paths" ("id", "userId", "createdAt") VALUES (?, ?, ?) ON CONFLICT DO NOTHING',
    ).bind("owners-path", OWNER_ID, now),
    env.DB.prepare(
      'INSERT INTO "path_versions" ("id", "pathId", "number", "name", "description", "savedAt") VALUES (?, ?, 1, ?, ?, ?) ON CONFLICT DO NOTHING',
    ).bind(OWNERS_VERSION_ID, "owners-path", "Bakery Path", "For bakers", now),
    env.DB.prepare(
      'INSERT INTO "milestones" ("id", "versionId", "position", "name", "description", "doneWhen", "outcome") VALUES (?, ?, 1, ?, ?, ?, ?) ON CONFLICT DO NOTHING',
    ).bind(
      "owners-first",
      OWNERS_VERSION_ID,
      "Bake",
      "Bake a loaf.",
      "A loaf exists.",
      "Bread",
    ),
  ]);
}

/** Dream Sequence's latest version, as any User's Trailhead opens it. */
async function dreamSequence(): Promise<FollowableVersion> {
  const trailhead = await getTrailheadVersion(
    env.DB,
    FOLLOWER_ID,
    "dream-sequence",
    null,
  );
  if (!trailhead) throw new Error("Dream Sequence is not seeded");
  return trailhead.version;
}

describe("Dream Sequence", () => {
  it("is version 1 of Dreamport's Dream Sequence Path, with its seven Milestones in order", async () => {
    const version = await dreamSequence();

    expect(version).toMatchObject({
      id: "starter",
      pathId: "dream-sequence",
      number: 1,
      name: "Dream Sequence",
    });
    expect(version.milestones.map((m) => [m.id, m.name, m.outcome])).toEqual([
      [
        "rough-one-pager",
        "Rough One-Pager",
        "Make a one-page summary of your understanding",
      ],
      [
        "real-talk",
        "Real Talk",
        "Learn from future customers by hearing their perspective",
      ],
      [
        "solution-matchmaking",
        "Solution Matchmaking",
        "Show a prototype and find its value",
      ],
      [
        "make-it-real",
        "Make It Real",
        "Build the essential core of your product",
      ],
      [
        "observe-and-refine",
        "Observe & Refine",
        "Hone your product to meet real user needs",
      ],
      [
        "open-enrollment",
        "Open Enrollment",
        "Watch real users and make your product essential",
      ],
      ["growth", "Growth", "Find your growth path"],
    ]);
  });

  it("can be followed by any User", async () => {
    await seedUser(FOLLOWER_ID, TEST_EMAILS.pathsModuleFollower);
    await seedOwnersPath();
    const version = await dreamSequence();

    expect(await getVersion(env.DB, FOLLOWER_ID, "starter")).toEqual(version);
    expect(await getVersion(env.DB, OWNER_ID, "starter")).toEqual(version);
  });

  it("is the same after a Journey has been driven through every write", async () => {
    await seedUser(FOLLOWER_ID, TEST_EMAILS.pathsModuleFollower);
    const before = await dreamSequence();
    const { id } = await createProduct(env.DB, FOLLOWER_ID, "A bakery app");
    const product = await getProduct(env.DB, FOLLOWER_ID, id);
    if (!product) throw new Error("the Product just created isn't there");

    const start = await startJourney(env.DB, product, before);
    if (!start) throw new Error("the Journey didn't start");
    const journey = await loadJourney(env.DB, product, start.journeyId);
    if (!journey) throw new Error("the Journey just started isn't there");
    await saveAnswers(env.DB, journey, "product-summary", { problem: "Dough" });
    await setTaskDone(env.DB, journey, "talk-to-five-customers", true);
    for (let i = 0; i < before.milestones.length; i++) {
      await advanceJourney(env.DB, journey);
    }
    await returnJourney(env.DB, journey);

    expect(await dreamSequence()).toEqual(before);
  });
});

describe("a User's own Path version", () => {
  it("can be followed by its owner, with its Milestones", async () => {
    await seedOwnersPath();

    expect(await getVersion(env.DB, OWNER_ID, OWNERS_VERSION_ID)).toEqual({
      id: OWNERS_VERSION_ID,
      pathId: "owners-path",
      trailheadPathId: "owners-path",
      number: 1,
      name: "Bakery Path",
      description: "For bakers",
      savedAt: expect.any(String),
      milestones: [
        {
          id: "owners-first",
          name: "Bake",
          description: "Bake a loaf.",
          doneWhen: "A loaf exists.",
          outcome: "Bread",
        },
      ],
    });
  });

  it("is not found for another User", async () => {
    await seedUser(FOLLOWER_ID, TEST_EMAILS.pathsModuleFollower);
    await seedOwnersPath();

    expect(await getVersion(env.DB, FOLLOWER_ID, OWNERS_VERSION_ID)).toBeNull();
  });
});

it("finds no version for an unknown id", async () => {
  await seedUser(FOLLOWER_ID, TEST_EMAILS.pathsModuleFollower);

  expect(await getVersion(env.DB, FOLLOWER_ID, "not-a-version")).toBeNull();
});

const MAKER_ID = "paths-module-maker";
const STRANGER_ID = "paths-module-stranger";

const BAKE = {
  name: "Bake",
  description: "Bake a loaf.",
  doneWhen: "A loaf exists.",
  outcome: "Bread",
};
const SELL = {
  name: "Sell",
  description: "Sell the loaf.",
  doneWhen: "Someone paid.",
  outcome: "",
};
const SHIP = {
  name: "Ship",
  description: "Deliver the loaf.",
  doneWhen: "It arrived.",
  outcome: "",
};

/** A new Path of the maker's own, as `getPath` hands it back. */
async function makersPath(name = "Bakery Path") {
  await seedUser(MAKER_ID, TEST_EMAILS.pathsModuleMaker);
  const created = await createPath(env.DB, MAKER_ID, {
    name,
    description: "For bakers",
  });
  if (!created.ok) throw new Error("the maker is at the Path cap");
  const path = await getPath(env.DB, MAKER_ID, created.path.id);
  if (!path) throw new Error("the Path just created isn't there");
  return path;
}

/**
 * The Draft as it stands now. `getDraft` takes the name and description
 * from the `OwnedPath` it's given, so this loads that afresh.
 */
async function currentDraft(path: OwnedPath) {
  const fresh = await env.DB.prepare(
    'SELECT "id", "name", "description", "createdAt" FROM "paths" WHERE "id" = ?',
  )
    .bind(path.id)
    .first<OwnedPath>();
  if (!fresh) throw new Error("the Path is gone");
  return getDraft(env.DB, fresh);
}

/** An update that leaves the Draft as it stands, for a test to change. */
async function asItStands(path: OwnedPath): Promise<PathUpdate> {
  const { name, description, milestones } = await currentDraft(path);
  return {
    name,
    description,
    milestones: milestones.map(({ id }) => ({ id })),
  };
}

async function updated(path: OwnedPath, update: PathUpdate) {
  const result = await updatePath(env.DB, path, update);
  if (!result.ok) throw new Error(`not updated: ${result.reason}`);
  return result.draft;
}

async function rename(path: OwnedPath, name: string, description: string) {
  return updated(path, { ...(await asItStands(path)), name, description });
}

async function reorder(path: OwnedPath, ids: readonly string[]) {
  return updated(path, {
    ...(await asItStands(path)),
    milestones: ids.map((id) => ({ id })),
  });
}

/** Add a Milestone at the end of the Draft, the way Update Path does. */
async function milestoneOn(path: OwnedPath, fields: MilestoneFields) {
  const current = await asItStands(path);
  const { milestones } = await updated(path, {
    ...current,
    milestones: [...current.milestones, fields],
  });
  const added = milestones.at(-1);
  if (!added) throw new Error("no Milestone added");
  return added;
}

async function taskOn(path: OwnedPath, milestoneId: string, title: string) {
  const added = await addTask(env.DB, path, milestoneId, { title });
  if (!added.ok) throw new Error(`no Task added: ${added.reason}`);
  return added.task;
}

async function milestoneNames(path: OwnedPath) {
  return (await getDraft(env.DB, path)).milestones.map((m) => m.name);
}

async function taskTitles(path: OwnedPath) {
  return Object.fromEntries(
    (await getDraft(env.DB, path)).milestones.map((m) => [
      m.name,
      m.tasks.map((t) => t.title),
    ]),
  );
}

async function draftSize(path: OwnedPath) {
  const { milestones } = await getDraft(env.DB, path);
  return milestones.reduce((n, m) => n + 1 + m.tasks.length, 0);
}

async function fillDraft(path: OwnedPath, count: number) {
  const milestoneId = crypto.randomUUID();
  await env.DB.batch([
    env.DB.prepare(
      'INSERT INTO "draft_milestones" ("id", "pathId", "position", "name", "description", "doneWhen") VALUES (?, ?, 1, ?, ?, ?)',
    ).bind(milestoneId, path.id, "Full", "A full Milestone.", "It's full."),
    ...Array.from({ length: count - 1 }, (_, i) =>
      env.DB.prepare(
        'INSERT INTO "draft_tasks" ("id", "milestoneId", "position", "title") VALUES (?, ?, ?, ?)',
      ).bind(crypto.randomUUID(), milestoneId, i + 1, `Task ${i + 1}`),
    ),
  ]);
  return milestoneId;
}

describe("a User's Paths", () => {
  it(`accepts a ${PATHS_PER_USER}th Path and refuses the next, creating nothing, until one is deleted`, async () => {
    const userId = "paths-module-cap";
    await seedUser(userId, TEST_EMAILS.pathsModuleCap);
    for (let i = 1; i < PATHS_PER_USER; i++) {
      const created = await createPath(env.DB, userId, {
        name: `Path ${i}`,
        description: "",
      });
      expect(created.ok).toBe(true);
    }

    // Two at once, one under the cap: exactly one lands.
    const results = await Promise.all([
      createPath(env.DB, userId, { name: "Last A", description: "" }),
      createPath(env.DB, userId, { name: "Last B", description: "" }),
    ]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.filter((r) => !r.ok)).toEqual([
      { ok: false, reason: "cap" },
    ]);

    expect(
      await createPath(env.DB, userId, { name: "One more", description: "" }),
    ).toEqual({ ok: false, reason: "cap" });
    expect(await listPaths(env.DB, userId)).toHaveLength(PATHS_PER_USER);

    const [oldest] = await listPaths(env.DB, userId);
    const path = await getPath(env.DB, userId, oldest.id);
    if (!path) throw new Error("the listed Path isn't there");
    expect(await deletePath(env.DB, path)).toEqual({ ok: true });
    expect(
      (await createPath(env.DB, userId, { name: "Room", description: "" })).ok,
    ).toBe(true);
  });

  it("lists a User's own Paths, oldest first, and not another User's", async () => {
    await seedUser(STRANGER_ID, TEST_EMAILS.pathsModuleStranger);
    const first = await makersPath("First");
    const second = await makersPath("Second");

    const listed = await listPaths(env.DB, MAKER_ID);
    expect(listed.find((p) => p.id === first.id)).toEqual({
      id: first.id,
      name: "First",
      createdAt: first.createdAt,
    });
    expect(listed.findIndex((p) => p.id === first.id)).toBeLessThan(
      listed.findIndex((p) => p.id === second.id),
    );
    expect(await listPaths(env.DB, STRANGER_ID)).toEqual([]);
  });

  it("finds no Path for another User, nor Dreamport's own", async () => {
    await seedUser(STRANGER_ID, TEST_EMAILS.pathsModuleStranger);
    const path = await makersPath();

    expect(await getPath(env.DB, STRANGER_ID, path.id)).toBeNull();
    expect(await getPath(env.DB, MAKER_ID, "dream-sequence")).toBeNull();
    expect(await getPath(env.DB, MAKER_ID, "no-such-path")).toBeNull();
  });

  it("goes, with its Draft Milestones, when its User is deleted", async () => {
    const userId = "paths-module-deleted";
    await seedUser(userId, TEST_EMAILS.pathsModuleDeleted);
    const created = await createPath(env.DB, userId, {
      name: "Doomed",
      description: "",
    });
    if (!created.ok) throw new Error("at the Path cap");
    await milestoneOn(created.path, BAKE);

    await env.DB.prepare('DELETE FROM "user" WHERE "id" = ?')
      .bind(userId)
      .run();

    const remaining = await env.DB.prepare(
      'SELECT count(*) AS n FROM "draft_milestones" WHERE "pathId" = ?',
    )
      .bind(created.path.id)
      .first<{ n: number }>();
    expect(remaining?.n).toBe(0);
    expect(await getPath(env.DB, userId, created.path.id)).toBeNull();
  });
});

describe("a Path's Draft", () => {
  it("starts Open, with its name and description and no Milestones or versions", async () => {
    const path = await makersPath();

    expect(await getDraft(env.DB, path)).toEqual({
      id: path.id,
      name: "Bakery Path",
      description: "For bakers",
      createdAt: path.createdAt,
      milestones: [],
      updatedAt: path.createdAt,
      matchesLatest: false,
      access: "open",
      pendingRequests: 0,
      versions: [],
      accessNotes: "",
    });
  });

  it("takes a new name and description", async () => {
    const path = await makersPath();

    const draft = await rename(path, "Bread Path", "");

    expect(draft).toMatchObject({ name: "Bread Path", description: "" });
    expect(await getPath(env.DB, MAKER_ID, path.id)).toMatchObject({
      name: "Bread Path",
      description: "",
    });
  });

  it("adds, edits, deletes and reorders Milestones", async () => {
    const path = await makersPath();
    const bake = await milestoneOn(path, BAKE);
    const sell = await milestoneOn(path, SELL);
    const ship = await milestoneOn(path, SHIP);
    expect(await milestoneNames(path)).toEqual(["Bake", "Sell", "Ship"]);

    const edited = { ...SELL, name: "Sell It", outcome: "Money" };
    expect(await updateMilestone(env.DB, path, sell.id, edited)).toEqual({
      id: sell.id,
      ...edited,
    });

    expect(await deleteMilestone(env.DB, path, bake.id)).toBe(true);
    expect(await deleteMilestone(env.DB, path, bake.id)).toBe(false);

    await reorder(path, [ship.id, sell.id]);
    expect(await reorder(path, [ship.id, sell.id])).toMatchObject({
      milestones: [
        { id: ship.id, ...SHIP, tasks: [] },
        { id: sell.id, ...edited, tasks: [] },
      ],
    });
    expect((await getDraft(env.DB, path)).milestones).toEqual([
      { id: ship.id, ...SHIP, tasks: [] },
      { id: sell.id, ...edited, tasks: [] },
    ]);
  });

  it("takes a new name, description and Milestones at once, placing new Milestones among the existing ones", async () => {
    const path = await makersPath();
    const bake = await milestoneOn(path, BAKE);
    const ship = await milestoneOn(path, SHIP);
    await taskOn(path, bake.id, "Knead");

    const draft = await updated(path, {
      name: "Bread Path",
      description: "Loaves",
      milestones: [{ id: ship.id }, SELL, { id: bake.id }, BAKE],
    });

    const expected = [
      { id: ship.id, ...SHIP, tasks: [] },
      { id: expect.any(String), ...SELL, tasks: [] },
      {
        id: bake.id,
        ...BAKE,
        tasks: [{ id: expect.any(String), title: "Knead" }],
      },
      { id: expect.any(String), ...BAKE, tasks: [] },
    ];
    expect(draft).toMatchObject({
      name: "Bread Path",
      description: "Loaves",
      milestones: expected,
    });
    expect(await currentDraft(path)).toEqual(draft);
    const positions = await env.DB.prepare(
      'SELECT "position" FROM "draft_milestones" WHERE "pathId" = ? ORDER BY "position"',
    )
      .bind(path.id)
      .all<{ position: number }>();
    expect(positions.results.map((r) => r.position)).toEqual([1, 2, 3, 4]);
  });

  it("is not found once the Path is gone", async () => {
    const path = await makersPath();
    await env.DB.prepare('DELETE FROM "paths" WHERE "id" = ?')
      .bind(path.id)
      .run();

    expect(
      await updatePath(env.DB, path, {
        name: "Gone",
        description: "",
        milestones: [BAKE],
      }),
    ).toEqual({ ok: false, reason: "not-found" });
    const { n } = (await env.DB.prepare(
      'SELECT count(*) AS n FROM "draft_milestones" WHERE "pathId" = ?',
    )
      .bind(path.id)
      .first<{ n: number }>())!;
    expect(n).toBe(0);
  });

  it("refuses a list whose existing Milestones aren't exactly its own, changing nothing", async () => {
    const path = await makersPath();
    const other = await makersPath("Other");
    const bake = await milestoneOn(path, BAKE);
    const sell = await milestoneOn(path, SELL);
    const foreign = await milestoneOn(other, SHIP);

    for (const ids of [
      [sell.id],
      [sell.id, bake.id, "no-such-milestone"],
      [sell.id, sell.id],
      [sell.id, foreign.id],
      [sell.id, bake.id, foreign.id],
    ]) {
      expect(
        await updatePath(env.DB, path, {
          name: "Renamed",
          description: "New",
          milestones: [...ids.map((id) => ({ id })), SHIP],
        }),
      ).toEqual({ ok: false, reason: "stale" });
    }
    expect(await milestoneNames(path)).toEqual(["Bake", "Sell"]);
    expect(await getPath(env.DB, MAKER_ID, path.id)).toMatchObject({
      name: "Bakery Path",
      description: "For bakers",
    });
    expect(await milestoneNames(other)).toEqual(["Ship"]);
  });

  it("can't reach another Path's Milestone", async () => {
    const path = await makersPath();
    const other = await makersPath("Other");
    const foreign = await milestoneOn(other, SHIP);

    expect(
      await updateMilestone(env.DB, path, foreign.id, { ...SHIP, name: "X" }),
    ).toBeNull();
    expect(await deleteMilestone(env.DB, path, foreign.id)).toBe(false);
    expect((await getDraft(env.DB, other)).milestones).toEqual([
      { id: foreign.id, ...SHIP, tasks: [] },
    ]);
  });

  it("adds, edits, deletes and reorders a Milestone's Tasks, apart from another Milestone's", async () => {
    const path = await makersPath();
    const bake = await milestoneOn(path, BAKE);
    const sell = await milestoneOn(path, SELL);
    const flour = await taskOn(path, bake.id, "Buy flour");
    const knead = await taskOn(path, bake.id, "Knead");
    const proof = await taskOn(path, bake.id, "Proof");
    const price = await taskOn(path, sell.id, "Set a price");
    expect(await taskTitles(path)).toEqual({
      Bake: ["Buy flour", "Knead", "Proof"],
      Sell: ["Set a price"],
    });

    expect(
      await updateTask(env.DB, path, bake.id, knead.id, { title: "Knead it" }),
    ).toEqual({ id: knead.id, title: "Knead it" });
    expect(
      await updateTask(env.DB, path, sell.id, knead.id, { title: "X" }),
    ).toBeNull();

    expect(await deleteTask(env.DB, path, bake.id, flour.id)).toBe(true);
    expect(await deleteTask(env.DB, path, bake.id, flour.id)).toBe(false);

    expect(
      await reorderTasks(env.DB, path, bake.id, [proof.id, knead.id]),
    ).toBe(true);
    expect(
      await reorderTasks(env.DB, path, bake.id, [proof.id, knead.id]),
    ).toBe(true);
    await taskOn(path, bake.id, "Bake");
    expect((await getDraft(env.DB, path)).milestones).toEqual([
      {
        id: bake.id,
        ...BAKE,
        tasks: [
          { id: proof.id, title: "Proof" },
          { id: knead.id, title: "Knead it" },
          { id: expect.any(String), title: "Bake" },
        ],
      },
      { id: sell.id, ...SELL, tasks: [{ id: price.id, title: "Set a price" }] },
    ]);
  });

  it("refuses a Task reorder that isn't exactly that Milestone's Tasks, changing nothing", async () => {
    const path = await makersPath();
    const bake = await milestoneOn(path, BAKE);
    const sell = await milestoneOn(path, SELL);
    const flour = await taskOn(path, bake.id, "Buy flour");
    const knead = await taskOn(path, bake.id, "Knead");
    const price = await taskOn(path, sell.id, "Set a price");

    for (const ids of [
      [knead.id],
      [knead.id, flour.id, "no-such-task"],
      [knead.id, knead.id],
      [knead.id, price.id],
      [knead.id, flour.id, price.id],
    ]) {
      expect(await reorderTasks(env.DB, path, bake.id, ids)).toBe(false);
    }
    expect(await taskTitles(path)).toEqual({
      Bake: ["Buy flour", "Knead"],
      Sell: ["Set a price"],
    });
  });

  it("can't reach another Path's Milestone or Task", async () => {
    const path = await makersPath();
    const other = await makersPath("Other");
    const foreign = await milestoneOn(other, SHIP);
    const task = await taskOn(other, foreign.id, "Pack it");

    expect(
      await addTask(env.DB, path, foreign.id, { title: "Sneak in" }),
    ).toEqual({ ok: false, reason: "not-found" });
    expect(
      await addTask(env.DB, path, "no-such-milestone", { title: "Lost" }),
    ).toEqual({ ok: false, reason: "not-found" });
    expect(
      await updateTask(env.DB, path, foreign.id, task.id, { title: "X" }),
    ).toBeNull();
    expect(await deleteTask(env.DB, path, foreign.id, task.id)).toBe(false);
    expect(await reorderTasks(env.DB, path, foreign.id, [task.id])).toBe(false);
    expect(await taskTitles(other)).toEqual({ Ship: ["Pack it"] });
  });

  it("removes a Milestone's Tasks with it", async () => {
    const path = await makersPath();
    const bake = await milestoneOn(path, BAKE);
    await taskOn(path, bake.id, "Buy flour");
    await taskOn(path, bake.id, "Knead");

    expect(await deleteMilestone(env.DB, path, bake.id)).toBe(true);

    const remaining = await env.DB.prepare(
      'SELECT count(*) AS n FROM "draft_tasks" WHERE "milestoneId" = ?',
    )
      .bind(bake.id)
      .first<{ n: number }>();
    expect(remaining?.n).toBe(0);
  });

  it(`accepts new Milestones up to the ${MILESTONES_AND_TASKS_PER_PATH}th Milestone or Task and refuses one more, changing nothing`, async () => {
    const path = await makersPath();
    await fillDraft(path, MILESTONES_AND_TASKS_PER_PATH - 2);
    const current = await asItStands(path);

    const over = await updatePath(env.DB, path, {
      ...current,
      name: "Renamed",
      milestones: [...current.milestones, BAKE, SELL, SHIP],
    });
    expect(over).toEqual({ ok: false, reason: "cap" });
    expect(await draftSize(path)).toBe(MILESTONES_AND_TASKS_PER_PATH - 2);
    expect((await currentDraft(path)).name).toBe("Bakery Path");

    await updated(path, {
      ...current,
      milestones: [...current.milestones, BAKE, SELL],
    });
    expect(await draftSize(path)).toBe(MILESTONES_AND_TASKS_PER_PATH);

    const full = await asItStands(path);
    expect(
      await updatePath(env.DB, path, {
        ...full,
        milestones: [...full.milestones, BAKE],
      }),
    ).toEqual({ ok: false, reason: "cap" });
    // Reordering or renaming at the cap still works: it adds nothing.
    await rename(path, "Full Path", "");
    expect(await draftSize(path)).toBe(MILESTONES_AND_TASKS_PER_PATH);
  });

  it(`accepts a Task as the ${MILESTONES_AND_TASKS_PER_PATH}th Milestone or Task and refuses the next, adding nothing`, async () => {
    const path = await makersPath();
    const full = await fillDraft(path, MILESTONES_AND_TASKS_PER_PATH - 2);
    const bake = await milestoneOn(path, BAKE);

    const results = await Promise.all([
      addTask(env.DB, path, bake.id, { title: "Last A" }),
      addTask(env.DB, path, full, { title: "Last B" }),
    ]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.filter((r) => !r.ok)).toEqual([
      { ok: false, reason: "cap" },
    ]);
    expect(await draftSize(path)).toBe(MILESTONES_AND_TASKS_PER_PATH);

    expect(await addTask(env.DB, path, bake.id, { title: "More" })).toEqual({
      ok: false,
      reason: "cap",
    });
    expect(await draftSize(path)).toBe(MILESTONES_AND_TASKS_PER_PATH);
  });

  it("counts the cap per Path", async () => {
    const path = await makersPath();
    const other = await makersPath("Other");
    await fillDraft(path, MILESTONES_AND_TASKS_PER_PATH);

    const bake = await milestoneOn(other, BAKE);
    expect((await addTask(env.DB, other, bake.id, { title: "Knead" })).ok).toBe(
      true,
    );
  });

  it("leaves the saved Dream Sequence version as it was", async () => {
    const before = await dreamSequence();
    const path = await makersPath();
    const bake = await milestoneOn(path, BAKE);
    const sell = await milestoneOn(path, SELL);
    await rename(path, "Renamed", "New");
    await updateMilestone(env.DB, path, bake.id, SHIP);
    await reorder(path, [sell.id, bake.id]);
    await deleteMilestone(env.DB, path, sell.id);

    expect(await dreamSequence()).toEqual(before);
  });
});

async function productOf(userId: string) {
  const { id } = await createProduct(env.DB, userId, "A bakery app");
  const product = await getProduct(env.DB, userId, id);
  if (!product) throw new Error("the Product just created isn't there");
  return product;
}

async function saved(path: OwnedPath, userId = MAKER_ID) {
  const result = await saveVersion(env.DB, path);
  if (!result.ok) throw new Error(`not saved: ${JSON.stringify(result)}`);
  const version = await getVersion(env.DB, userId, result.version.id);
  if (!version) throw new Error("the version just saved isn't there");
  return version;
}

/** A Journey on `version`, on a fresh Product of `userId`'s. */
async function journeyOn(version: FollowableVersion, userId: string) {
  const product = await productOf(userId);
  const start = await startJourney(env.DB, product, version);
  if (!start) throw new Error("the Journey didn't start");
  const journey = await loadJourney(env.DB, product, start.journeyId);
  if (!journey) throw new Error("the Journey just started isn't there");
  return journey;
}

/** The Tasks on `version`'s Milestones, as a Journey on it reads them. */
async function tasksOn(version: FollowableVersion, userId: string) {
  return (await journeyState(env.DB, await journeyOn(version, userId))).tasks;
}

/** A saved version as a follower reads it: its Milestones in order, each with its Tasks. */
async function contentOf(versionId: string, userId = MAKER_ID) {
  const version = await getVersion(env.DB, userId, versionId);
  if (!version) throw new Error(`no version ${versionId}`);
  const tasks = await tasksOn(version, userId);
  return {
    number: version.number,
    name: version.name,
    description: version.description,
    milestones: version.milestones.map(({ id, ...fields }) => ({
      ...fields,
      tasks: tasks
        .filter((t) => t.milestoneIds.includes(id))
        .map((t) => t.title),
    })),
  };
}

async function dreamSequenceTasks() {
  const tasks = await tasksOn(await dreamSequence(), MAKER_ID);
  return tasks.map((t) => [t.title, t.milestoneIds]);
}

/** Every row a saved version or a Journey on one can leave behind. */
async function versionRowCounts() {
  const tables = [
    "path_versions",
    "milestones",
    "tasks",
    "milestone_tasks",
    "journeys",
    "task_completions",
    "worksheet_instances",
  ];
  const rows = await env.DB.batch<{ n: number }>(
    tables.map((table) =>
      env.DB.prepare(`SELECT count(*) AS n FROM "${table}"`),
    ),
  );
  return Object.fromEntries(
    tables.map((table, i) => [table, rows[i].results[0].n]),
  );
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 5));

describe("saving a Path's Draft as a version", () => {
  it("captures its name, description, and Milestones and Tasks in Draft order", async () => {
    const path = await makersPath();
    const bake = await milestoneOn(path, BAKE);
    const ship = await milestoneOn(path, SHIP);
    const sell = await milestoneOn(path, SELL);
    const flour = await taskOn(path, bake.id, "Buy flour");
    const knead = await taskOn(path, bake.id, "Knead");
    await taskOn(path, sell.id, "Set a price");
    await deleteMilestone(env.DB, path, ship.id);
    await reorder(path, [sell.id, bake.id]);
    await reorderTasks(env.DB, path, bake.id, [knead.id, flour.id]);

    const result = await saveVersion(env.DB, path);

    expect(result).toEqual({
      ok: true,
      version: {
        id: expect.any(String),
        number: 1,
        savedAt: expect.any(String),
        published: false,
        holders: 0,
        milestones: 2,
      },
    });
    if (!result.ok) return;
    expect(await contentOf(result.version.id)).toEqual({
      number: 1,
      name: "Bakery Path",
      description: "For bakers",
      milestones: [
        { ...SELL, tasks: ["Set a price"] },
        { ...BAKE, tasks: ["Knead", "Buy flour"] },
      ],
    });
  });

  it("is untouched by later edits to the Draft", async () => {
    const path = await makersPath();
    const bake = await milestoneOn(path, BAKE);
    const sell = await milestoneOn(path, SELL);
    const flour = await taskOn(path, bake.id, "Buy flour");
    const knead = await taskOn(path, bake.id, "Knead");
    const version = await saved(path);
    const before = await contentOf(version.id);

    await rename(path, "Renamed", "New");
    await updateMilestone(env.DB, path, bake.id, SHIP);
    await reorder(path, [sell.id, bake.id]);
    await updateTask(env.DB, path, bake.id, knead.id, { title: "Knead it" });
    await reorderTasks(env.DB, path, bake.id, [knead.id, flour.id]);
    await deleteTask(env.DB, path, bake.id, flour.id);
    await taskOn(path, sell.id, "Set a price");
    await deleteMilestone(env.DB, path, sell.id);

    expect(await contentOf(version.id)).toEqual(before);
  });

  it("is refused, naming what's missing and saving nothing, without a description", async () => {
    const path = await makersPath();
    await rename(path, path.name, "");

    expect(await saveVersion(env.DB, path)).toEqual({
      ok: false,
      reason: "incomplete",
      missing: ["description"],
    });
    expect((await getDraft(env.DB, path)).versions).toEqual([]);
  });

  it("saves a Draft with no Milestones as a version counting none, leaving its Trailhead nothing to show (#248)", async () => {
    const path = await makersPath();

    expect(await saveVersion(env.DB, path)).toMatchObject({
      ok: true,
      version: { number: 1, published: false, milestones: 0 },
    });
    expect((await getDraft(env.DB, path)).versions).toMatchObject([
      { number: 1, milestones: 0 },
    ]);
    expect(await getTrailhead(env.DB, MAKER_ID, path.id, null)).toEqual({
      status: "unsaved",
    });
  });

  it("numbers a second save 2, each version keeping its own content", async () => {
    const path = await makersPath();
    const bake = await milestoneOn(path, BAKE);
    const first = await saved(path);
    await updateMilestone(env.DB, path, bake.id, { ...BAKE, name: "Bake It" });
    await milestoneOn(path, SELL);

    const second = await saved(path);

    expect((await contentOf(first.id)).milestones).toEqual([
      { ...BAKE, tasks: [] },
    ]);
    expect(await contentOf(second.id)).toMatchObject({
      number: 2,
      milestones: [
        { ...BAKE, name: "Bake It", tasks: [] },
        { ...SELL, tasks: [] },
      ],
    });
    const draft = await getDraft(env.DB, path);
    expect(draft.versions).toEqual([
      {
        id: second.id,
        number: 2,
        savedAt: second.savedAt,
        published: false,
        holders: 0,
        milestones: 2,
      },
      {
        id: first.id,
        number: 1,
        savedAt: first.savedAt,
        published: false,
        holders: 0,
        milestones: 1,
      },
    ]);
  });

  it("leaves when the Draft was last edited alone, while every Draft edit moves it forward", async () => {
    const path = await makersPath();
    const updatedAt = async () => (await getDraft(env.DB, path)).updatedAt;
    let last = await updatedAt();
    expect(last).toBe(path.createdAt);
    const expectMovedForward = async () => {
      const now = await updatedAt();
      expect(now > last).toBe(true);
      last = now;
      await tick();
    };
    await tick();

    await rename(path, "Renamed", "New");
    await expectMovedForward();
    const bake = await milestoneOn(path, BAKE);
    await expectMovedForward();
    const sell = await milestoneOn(path, SELL);
    await expectMovedForward();
    await updateMilestone(env.DB, path, bake.id, SHIP);
    await expectMovedForward();
    await reorder(path, [sell.id, bake.id]);
    await expectMovedForward();
    const knead = await taskOn(path, bake.id, "Knead");
    await expectMovedForward();
    await updateTask(env.DB, path, bake.id, knead.id, { title: "Knead it" });
    await expectMovedForward();
    await reorderTasks(env.DB, path, bake.id, [knead.id]);
    await expectMovedForward();
    await deleteTask(env.DB, path, bake.id, knead.id);
    await expectMovedForward();
    await deleteMilestone(env.DB, path, sell.id);
    await expectMovedForward();

    await saved(path);
    expect(await updatedAt()).toBe(last);
  });

  it("goes, with a Journey on it, when its User is deleted, leaving Dream Sequence and other Users' versions", async () => {
    const othersPath = await makersPath();
    await milestoneOn(othersPath, BAKE);
    const othersVersion = await saved(othersPath);
    const othersBefore = await contentOf(othersVersion.id);
    const dreamBefore = await dreamSequence();
    const dreamTasksBefore = await dreamSequenceTasks();
    const rowsBefore = await versionRowCounts();

    const userId = "paths-module-saver-deleted";
    await seedUser(userId, TEST_EMAILS.pathsModuleSaverDeleted);
    const created = await createPath(env.DB, userId, {
      name: "Doomed",
      description: "Soon gone",
    });
    if (!created.ok) throw new Error("at the Path cap");
    const bake = await milestoneOn(created.path, BAKE);
    await taskOn(created.path, bake.id, "Knead");
    const version: FollowableVersion = await saved(created.path, userId);
    const journey = await journeyOn(version, userId);
    const { tasks } = await journeyState(env.DB, journey);
    await setTaskDone(env.DB, journey, tasks[0].id, true);
    expect(await versionRowCounts()).not.toEqual(rowsBefore);

    await env.DB.prepare('DELETE FROM "user" WHERE "id" = ?')
      .bind(userId)
      .run();

    expect(await getPath(env.DB, userId, created.path.id)).toBeNull();
    expect(await getVersion(env.DB, userId, version.id)).toBeNull();
    expect(await versionRowCounts()).toEqual(rowsBefore);
    expect(await contentOf(othersVersion.id)).toEqual(othersBefore);
    expect(await dreamSequence()).toEqual(dreamBefore);
    expect(await dreamSequenceTasks()).toEqual(dreamTasksBefore);
  });
});

const DISCARDER_ID = "paths-module-discarder";

/** The Draft in the same shape `contentOf` gives a saved version. */
async function draftContent(path: OwnedPath) {
  const { name, description, milestones } = await currentDraft(path);
  return {
    name,
    description,
    milestones: milestones.map(
      ({ name, description, doneWhen, outcome, tasks }) => ({
        name,
        description,
        doneWhen,
        outcome,
        tasks: tasks.map((t) => t.title),
      }),
    ),
  };
}

/** A version of the discarder's in `draftContent`'s shape: `contentOf` without its number. */
async function savedContent(versionId: string) {
  const { name, description, milestones } = await contentOf(
    versionId,
    DISCARDER_ID,
  );
  return { name, description, milestones };
}

async function discarded(path: OwnedPath) {
  const result = await discardChanges(env.DB, path);
  if (!result.ok) throw new Error(`not discarded: ${result.reason}`);
  return result.draft;
}

/** A new Path of the discarder's, apart from the maker's, who nears the Path cap. */
async function discardersPath() {
  await seedUser(DISCARDER_ID, TEST_EMAILS.pathsModuleDiscarder);
  const created = await createPath(env.DB, DISCARDER_ID, {
    name: "Bakery Path",
    description: "For bakers",
  });
  if (!created.ok) throw new Error("the discarder is at the Path cap");
  return created.path;
}

/** A Path saved once with two Milestones and Tasks, then edited all over. */
async function editedSinceSaving() {
  const path = await discardersPath();
  const bake = await milestoneOn(path, BAKE);
  const sell = await milestoneOn(path, SELL);
  const flour = await taskOn(path, bake.id, "Buy flour");
  const knead = await taskOn(path, bake.id, "Knead");
  await taskOn(path, sell.id, "Set a price");
  const version = await saved(path, DISCARDER_ID);

  await rename(path, "Renamed", "New");
  await updateMilestone(env.DB, path, bake.id, { ...BAKE, name: "Bake It" });
  const ship = await milestoneOn(path, SHIP);
  await deleteMilestone(env.DB, path, sell.id);
  await reorder(path, [ship.id, bake.id]);
  await taskOn(path, bake.id, "Proof");
  await updateTask(env.DB, path, bake.id, knead.id, { title: "Knead it" });
  await reorderTasks(env.DB, path, bake.id, [knead.id, flour.id]);
  await deleteTask(env.DB, path, bake.id, flour.id);
  await taskOn(path, ship.id, "Find a van");
  return { path, version };
}

describe("discarding a Draft's changes (#179)", () => {
  it("puts the Draft back exactly as the latest version saved it", async () => {
    const { path, version } = await editedSinceSaving();
    const asSaved = await savedContent(version.id);
    expect(asSaved).toEqual({
      name: "Bakery Path",
      description: "For bakers",
      milestones: [
        { ...BAKE, tasks: ["Buy flour", "Knead"] },
        { ...SELL, tasks: ["Set a price"] },
      ],
    });
    expect(await draftContent(path)).not.toEqual(asSaved);

    const draft = await discarded(path);

    expect(await draftContent(path)).toEqual(asSaved);
    expect(draft).toEqual(await currentDraft(path));
    expect(draft.versions[0]).toEqual({
      id: version.id,
      number: 1,
      savedAt: version.savedAt,
      published: false,
      holders: 0,
      milestones: 2,
    });
    const orphans = await env.DB.prepare(
      `SELECT count(*) AS n FROM "draft_tasks"
       WHERE "milestoneId" NOT IN (SELECT "id" FROM "draft_milestones")`,
    ).first<{ n: number }>();
    expect(orphans?.n).toBe(0);
  });

  it("leaves a Draft that saves again as an identical version and edits as before", async () => {
    const { path, version } = await editedSinceSaving();
    await discarded(path);

    const again = await saved(path, DISCARDER_ID);

    const firstContent = await savedContent(version.id);
    expect(again.number).toBe(2);
    expect(await savedContent(again.id)).toEqual(firstContent);

    const [bake] = (await currentDraft(path)).milestones;
    await taskOn(path, bake.id, "Proof");
    await updateMilestone(env.DB, path, bake.id, SHIP);
    expect(await taskTitles(path)).toEqual({
      Ship: ["Buy flour", "Knead", "Proof"],
      Sell: ["Set a price"],
    });
  });

  it("leaves saved versions and the Journeys on them alone", async () => {
    const path = await discardersPath();
    const bake = await milestoneOn(path, BAKE);
    await taskOn(path, bake.id, "Knead");
    const first = await saved(path, DISCARDER_ID);
    await milestoneOn(path, SELL);
    const second = await saved(path, DISCARDER_ID);
    const journey = await journeyOn(first, DISCARDER_ID);
    const { tasks } = await journeyState(env.DB, journey);
    await setTaskDone(env.DB, journey, tasks[0].id, true);
    await rename(path, "Renamed", "New");
    await deleteMilestone(env.DB, path, bake.id);
    const firstBefore = await contentOf(first.id, DISCARDER_ID);
    const secondBefore = await contentOf(second.id, DISCARDER_ID);
    const journeyBefore = await journeyState(env.DB, journey);
    const rowsBefore = await versionRowCounts();

    await discarded(path);

    expect(await versionRowCounts()).toEqual(rowsBefore);
    expect(await journeyState(env.DB, journey)).toEqual(journeyBefore);
    expect(await contentOf(first.id, DISCARDER_ID)).toEqual(firstBefore);
    expect(await contentOf(second.id, DISCARDER_ID)).toEqual(secondBefore);
  });

  it("is refused, changing nothing, on a Path with no saved version", async () => {
    const path = await discardersPath();
    const bake = await milestoneOn(path, BAKE);
    await taskOn(path, bake.id, "Knead");
    await rename(path, "Renamed", "New");
    const before = await currentDraft(path);
    await tick();

    expect(await discardChanges(env.DB, path)).toEqual({
      ok: false,
      reason: "no-version",
    });
    expect(await currentDraft(path)).toEqual(before);
  });

  it("goes back to the latest of several versions", async () => {
    const path = await discardersPath();
    const bake = await milestoneOn(path, BAKE);
    await taskOn(path, bake.id, "Knead");
    await saved(path, DISCARDER_ID);
    await rename(path, "Second", "Saved twice");
    await milestoneOn(path, SELL);
    await taskOn(path, bake.id, "Proof");
    const second = await saved(path, DISCARDER_ID);
    await rename(path, "Third", "Never saved");
    await deleteMilestone(env.DB, path, bake.id);

    await discarded(path);

    const secondContent = await savedContent(second.id);
    expect(secondContent).toEqual({
      name: "Second",
      description: "Saved twice",
      milestones: [
        { ...BAKE, tasks: ["Knead", "Proof"] },
        { ...SELL, tasks: [] },
      ],
    });
    expect(await draftContent(path)).toEqual(secondContent);
  });
});

describe("whether a Draft matches its latest version (#191)", () => {
  const matches = async (path: OwnedPath) =>
    (await currentDraft(path)).matchesLatest;

  it("doesn't for a Path with nothing saved", async () => {
    const path = await discardersPath();
    await milestoneOn(path, BAKE);

    expect(await matches(path)).toBe(false);
  });

  it("does once saved, until any edit to the name, a Milestone or a Task, and again after Discard Changes", async () => {
    const path = await discardersPath();
    const bake = await milestoneOn(path, BAKE);
    const knead = await taskOn(path, bake.id, "Knead");
    const edits = [
      () => rename(path, "Renamed", "New"),
      () => updateMilestone(env.DB, path, bake.id, SHIP),
      () => updateTask(env.DB, path, bake.id, knead.id, { title: "Knead it" }),
      () => taskOn(path, bake.id, "Proof"),
    ];

    await tick();
    await saved(path, DISCARDER_ID);
    expect(await matches(path)).toBe(true);

    for (const edit of edits) {
      await tick();
      await edit();
      expect(await matches(path)).toBe(false);
      await tick();
      await discarded(path);
      expect(await matches(path)).toBe(true);
    }
  });

  it("does after saving an edited Draft as a new version", async () => {
    const path = await discardersPath();
    await milestoneOn(path, BAKE);
    await saved(path, DISCARDER_ID);
    await tick();
    await rename(path, "Renamed", "New");
    await tick();

    await saved(path, DISCARDER_ID);

    expect(await matches(path)).toBe(true);
  });
});

describe("deleting a Path (#171)", () => {
  it("takes its Draft, every version and every Journey on them, leaving other Paths and Journeys alone", async () => {
    const othersPath = await makersPath();
    await milestoneOn(othersPath, BAKE);
    const othersVersion = await saved(othersPath);
    const othersBefore = await contentOf(othersVersion.id);

    await seedUser(STRANGER_ID, TEST_EMAILS.pathsModuleStranger);
    const created = await createPath(env.DB, STRANGER_ID, {
      name: "Stranger's",
      description: "Not the maker's",
    });
    if (!created.ok) throw new Error("the stranger is at the Path cap");
    await milestoneOn(created.path, SELL);
    const strangersJourney = await journeyOn(
      await saved(created.path, STRANGER_ID),
      STRANGER_ID,
    );

    const product = await productOf(MAKER_ID);
    const dreamStart = await startJourney(
      env.DB,
      product,
      await dreamSequence(),
    );
    if (!dreamStart) throw new Error("the Dream Sequence Journey didn't start");

    const rowsBefore = await versionRowCounts();

    const doomed = await makersPath("Doomed");
    const bake = await milestoneOn(doomed, BAKE);
    await taskOn(doomed, bake.id, "Knead");
    const first = await saved(doomed);
    const second = await saved(doomed);
    const start = await startJourney(env.DB, product, first);
    const journey =
      start && (await loadJourney(env.DB, product, start.journeyId));
    if (!journey) throw new Error("the Journey didn't start");
    const { tasks } = await journeyState(env.DB, journey);
    await setTaskDone(env.DB, journey, tasks[0].id, true);
    await journeyOn(second, MAKER_ID);

    expect(await deletePath(env.DB, doomed)).toEqual({ ok: true });

    expect(await getPath(env.DB, MAKER_ID, doomed.id)).toBeNull();
    expect(await getVersion(env.DB, MAKER_ID, first.id)).toBeNull();
    expect(await getVersion(env.DB, MAKER_ID, second.id)).toBeNull();
    expect(
      await getTrailheadVersion(env.DB, MAKER_ID, doomed.id, null),
    ).toBeNull();
    expect(await loadJourney(env.DB, product, journey.id)).toBeNull();
    const draftRows = await env.DB.prepare(
      'SELECT count(*) AS n FROM "draft_milestones" WHERE "pathId" = ?',
    )
      .bind(doomed.id)
      .first<{ n: number }>();
    expect(draftRows?.n).toBe(0);

    expect(await versionRowCounts()).toEqual(rowsBefore);
    expect(
      await loadJourney(env.DB, product, dreamStart.journeyId),
    ).not.toBeNull();
    expect(await contentOf(othersVersion.id)).toEqual(othersBefore);
    expect(
      await loadJourney(env.DB, strangersJourney.product, strangersJourney.id),
    ).not.toBeNull();
  });
});

describe("parsing a Milestone's fields", () => {
  it("trims each field and reads a left-out Outcome as empty", () => {
    expect(
      parseMilestoneFields({
        name: "  Bake ",
        description: "Bake a loaf.\n",
        doneWhen: " A loaf exists.",
      }),
    ).toEqual({
      ok: true,
      value: {
        name: "Bake",
        description: "Bake a loaf.",
        doneWhen: "A loaf exists.",
        outcome: "",
      },
    });
  });

  it.each([
    ["a blank name", { ...BAKE, name: "  " }, "name is required"],
    ["no Done when", { ...BAKE, doneWhen: undefined }, "doneWhen is required"],
    ["a non-text Outcome", { ...BAKE, outcome: 3 }, "outcome must be text"],
    [
      "a name over the cap",
      { ...BAKE, name: "x".repeat(MILESTONE_NAME_MAX_LENGTH + 1) },
      `name must be ${MILESTONE_NAME_MAX_LENGTH} characters or fewer`,
    ],
  ])("refuses %s", (_, body, error) => {
    expect(parseMilestoneFields(body)).toEqual({ ok: false, error });
  });
});

describe("parsing a Task's fields", () => {
  it("trims the title, and refuses one blank or over the cap", () => {
    expect(parseTaskFields({ title: " Knead " })).toEqual({
      ok: true,
      value: { title: "Knead" },
    });
    expect(parseTaskFields({ title: " " })).toEqual({
      ok: false,
      error: "title is required",
    });
    expect(
      parseTaskFields({ title: "x".repeat(TASK_TITLE_MAX_LENGTH + 1) }),
    ).toEqual({
      ok: false,
      error: `title must be ${TASK_TITLE_MAX_LENGTH} characters or fewer`,
    });
  });
});

describe("parsing a Path's fields", () => {
  it("needs a name but not a description", () => {
    expect(parsePathFields({ name: " Bread " })).toEqual({
      ok: true,
      value: { name: "Bread", description: "" },
    });
    expect(parsePathFields({ description: "x" })).toEqual({
      ok: false,
      error: "name is required",
    });
    expect(parsePathFields(null)).toEqual({
      ok: false,
      error: "body must be a JSON object",
    });
  });
});

const TRAILHEAD_ID = "paths-module-trailhead";

/** A new Path of `userId`'s, its Draft holding `milestones`. */
async function pathOf(
  userId: string,
  name: string,
  milestones: readonly MilestoneFields[] = [],
) {
  const created = await createPath(env.DB, userId, {
    name,
    description: "For bakers",
  });
  if (!created.ok) throw new Error(`${userId} is at the Path cap`);
  for (const fields of milestones) {
    await milestoneOn(created.path, fields);
  }
  return created.path;
}

describe("a Trailhead (#170)", () => {
  it("opens on a Path's latest version, or an earlier one by number, with every version newest first", async () => {
    await seedUser(TRAILHEAD_ID, TEST_EMAILS.pathsModuleTrailhead);
    const path = await pathOf(TRAILHEAD_ID, "Bakery Path", [BAKE]);
    const one = await saved(path, TRAILHEAD_ID);
    await milestoneOn(path, SELL);
    const two = await saved(path, TRAILHEAD_ID);
    const versions = [two, one].map(({ id, number, savedAt }) => ({
      id,
      number,
      savedAt,
      published: false,
    }));

    expect(
      await getTrailheadVersion(env.DB, TRAILHEAD_ID, path.id, null),
    ).toEqual({ owner: "user", version: two, versions });
    expect(await getTrailheadVersion(env.DB, TRAILHEAD_ID, path.id, 1)).toEqual(
      { owner: "user", version: one, versions },
    );
    expect(
      await getTrailheadVersion(env.DB, TRAILHEAD_ID, path.id, 3),
    ).toBeNull();
  });

  it("opens on Dream Sequence for any User, as Dreamport's", async () => {
    await seedUser(TRAILHEAD_ID, TEST_EMAILS.pathsModuleTrailhead);

    expect(
      await getTrailheadVersion(env.DB, TRAILHEAD_ID, "dream-sequence", null),
    ).toMatchObject({
      owner: "dreamport",
      version: { id: "starter", number: 1, name: "Dream Sequence" },
      versions: [{ id: "starter", number: 1, published: true }],
    });
  });

  it("doesn't open for another User's Path, an unknown one, or one with only a Draft", async () => {
    await seedUser(TRAILHEAD_ID, TEST_EMAILS.pathsModuleTrailhead);
    await seedUser(STRANGER_ID, TEST_EMAILS.pathsModuleStranger);
    const path = await pathOf(TRAILHEAD_ID, "Bakery Path", [BAKE]);
    await saved(path, TRAILHEAD_ID);
    const draftOnly = await pathOf(TRAILHEAD_ID, "Draft Only", [BAKE]);

    expect(
      await getTrailheadVersion(env.DB, STRANGER_ID, path.id, null),
    ).toBeNull();
    expect(
      await getTrailheadVersion(env.DB, STRANGER_ID, path.id, 1),
    ).toBeNull();
    expect(
      await getTrailheadVersion(env.DB, TRAILHEAD_ID, "no-such-path", null),
    ).toBeNull();
    expect(
      await getTrailheadVersion(env.DB, TRAILHEAD_ID, draftOnly.id, null),
    ).toBeNull();
  });
});

const PUBLISHER_ID = "paths-module-publisher";
const ADDER_ID = "paths-module-adder";
const ADDER_CAP_ID = "paths-module-adder-cap";

/** A Path of the publisher's own with `count` saved versions, none published. */
async function publishersPath(count: number) {
  await seedUser(PUBLISHER_ID, TEST_EMAILS.pathsModulePublisher);
  const path = await pathOf(PUBLISHER_ID, "Bakery Path", [BAKE]);
  const versions: FollowableVersion[] = [];
  for (let i = 0; i < count; i++) {
    versions.push(await saved(path, PUBLISHER_ID));
  }
  return { path, versions };
}

async function publishedNumbers(path: OwnedPath) {
  return (await getDraft(env.DB, path)).versions
    .filter((v) => v.published)
    .map((v) => v.number);
}

/** The version number the Path's root shows its owner. */
async function offered(pathId: string) {
  const trailhead = await getTrailhead(env.DB, PUBLISHER_ID, pathId, null);
  return trailhead?.status === "followable"
    ? trailhead.version.number
    : undefined;
}

describe("publishing a Path's versions (#191)", () => {
  it("publishes and unpublishes a saved version, each twice changing nothing more", async () => {
    const { path, versions } = await publishersPath(2);

    for (let i = 0; i < 2; i++) {
      expect(await publishVersion(env.DB, path, 1)).toEqual({
        ok: true,
        version: {
          id: versions[0].id,
          number: 1,
          savedAt: versions[0].savedAt,
          published: true,
        },
      });
      expect(await publishedNumbers(path)).toEqual([1]);
    }

    for (let i = 0; i < 2; i++) {
      expect(await unpublishVersion(env.DB, path, 1)).toMatchObject({
        ok: true,
        version: { number: 1, published: false },
      });
      expect(await publishedNumbers(path)).toEqual([]);
    }
  });

  it("refuses a number the Path has no version for, changing nothing", async () => {
    const { path } = await publishersPath(1);

    expect(await publishVersion(env.DB, path, 2)).toEqual({
      ok: false,
      reason: "not-found",
    });
    expect(await unpublishVersion(env.DB, path, 2)).toEqual({
      ok: false,
      reason: "not-found",
    });
    expect(await publishedNumbers(path)).toEqual([]);
  });

  it("saves a version already published with Save & Publish (#260)", async () => {
    const { path } = await publishersPath(1);

    const result = await saveVersion(env.DB, path, { publish: true });

    expect(result).toMatchObject({
      ok: true,
      version: { number: 2, published: true },
    });
    expect(await publishedNumbers(path)).toEqual([2]);
    expect((await getDraft(env.DB, path)).matchesLatest).toBe(true);
  });

  it("saves a version unpublished when Save & Publish has a Draft with no Milestones (#248)", async () => {
    await seedUser(PUBLISHER_ID, TEST_EMAILS.pathsModulePublisher);
    const path = await pathOf(PUBLISHER_ID, "Bakery Path", []);

    expect(await saveVersion(env.DB, path, { publish: true })).toMatchObject({
      ok: true,
      version: { number: 1, published: false },
    });
    expect(await publishedNumbers(path)).toEqual([]);
    expect((await getDraft(env.DB, path)).versions).toMatchObject([
      { number: 1, published: false },
    ]);
  });

  it("refuses to publish a version saved with no Milestones, and never shows it on a Trailhead (#248)", async () => {
    await seedUser(STRANGER_ID, TEST_EMAILS.pathsModuleStranger);
    const path = await makersPath();
    const bake = await milestoneOn(path, BAKE);
    const one = await saved(path);
    await deleteMilestone(env.DB, path, bake.id);
    const empty = await saveVersion(env.DB, path);
    if (!empty.ok) throw new Error(`not saved: ${JSON.stringify(empty)}`);

    expect(await publishVersion(env.DB, path, 2)).toEqual({
      ok: false,
      reason: "no-milestone",
    });
    expect(await publishedNumbers(path)).toEqual([]);
    expect(
      (await getDraft(env.DB, path)).versions.map((v) => [
        v.number,
        v.milestones,
      ]),
    ).toEqual([
      [2, 0],
      [1, 1],
    ]);
    expect(await getVersion(env.DB, MAKER_ID, empty.version.id)).toBeNull();
    expect(await getTrailhead(env.DB, MAKER_ID, path.id, null)).toMatchObject({
      version: { number: 1 },
      versions: [{ number: 1 }],
    });
    expect(await getTrailhead(env.DB, MAKER_ID, path.id, 2)).toBeNull();

    await publishVersion(env.DB, path, 1);
    expect(
      await getTrailhead(env.DB, STRANGER_ID, path.id, null),
    ).toMatchObject({ version: { id: one.id }, versions: [{ number: 1 }] });
  });

  it("shows the highest-numbered published version at the root, falling back when it's unpublished, or the newest saved with none published", async () => {
    const { path } = await publishersPath(3);
    expect(await offered(path.id)).toBe(3);

    await publishVersion(env.DB, path, 2);
    expect(await offered(path.id)).toBe(2);
    await publishVersion(env.DB, path, 1);
    expect(await offered(path.id)).toBe(2);

    await unpublishVersion(env.DB, path, 2);
    expect(await offered(path.id)).toBe(1);
  });
});

describe("a Path's Trailhead, for any viewer (#205)", () => {
  /** `versions` as a Trailhead lists them, newest first. */
  const summaries = (
    versions: readonly FollowableVersion[],
    published: boolean,
  ) =>
    [...versions].reverse().map(({ id, number, savedAt }) => ({
      id,
      number,
      savedAt,
      published,
      access: "open",
      held: false,
    }));

  it("shows its owner every saved version while none is published, the newest at the root", async () => {
    const { path, versions } = await publishersPath(2);
    const [one, two] = versions;
    const all = summaries(versions, false);

    expect(await getTrailhead(env.DB, PUBLISHER_ID, path.id, null)).toEqual({
      status: "followable",
      access: "open",
      owner: "user",
      version: two,
      versions: all,
      accessNotes: "",
    });
    expect(await getTrailhead(env.DB, PUBLISHER_ID, path.id, 1)).toEqual({
      status: "followable",
      access: "open",
      owner: "user",
      version: one,
      versions: all,
      accessNotes: "",
    });
    expect(await getTrailhead(env.DB, PUBLISHER_ID, path.id, 3)).toBeNull();
  });

  it("offers its owner only the published versions once one is, and opens an unpublished one by number (#260)", async () => {
    const { path, versions } = await publishersPath(2);
    await publishVersion(env.DB, path, 1);
    const [one, two] = versions;
    const published = summaries([one], true);

    expect(await getTrailhead(env.DB, PUBLISHER_ID, path.id, null)).toEqual({
      status: "followable",
      access: "open",
      owner: "user",
      version: one,
      versions: published,
      accessNotes: "",
    });
    expect(await getTrailhead(env.DB, PUBLISHER_ID, path.id, 2)).toEqual({
      status: "followable",
      access: "open",
      owner: "user",
      version: two,
      versions: published,
      accessNotes: "",
    });
    expect(await getTrailhead(env.DB, PUBLISHER_ID, path.id, 3)).toBeNull();
  });

  it("offers another User a Path's published versions as soon as one is published, and nothing about its owner", async () => {
    await seedUser(STRANGER_ID, TEST_EMAILS.pathsModuleStranger);
    const { path, versions } = await publishersPath(3);
    await publishVersion(env.DB, path, 1);
    await publishVersion(env.DB, path, 2);
    const [one, two] = versions.map(
      ({
        id,
        pathId,
        trailheadPathId,
        number,
        name,
        description,
        savedAt,
        milestones,
      }) => ({
        id,
        pathId,
        trailheadPathId,
        number,
        name,
        description,
        savedAt,
        milestones,
      }),
    );
    const published = summaries(versions.slice(0, 2), true);

    const root = await getTrailhead(env.DB, STRANGER_ID, path.id, null);
    expect(root).toEqual({
      status: "offered",
      access: "open",
      version: two,
      versions: published,
      requested: false,
      accessNotes: "",
    });
    expect(await getTrailhead(env.DB, STRANGER_ID, path.id, 1)).toEqual({
      status: "offered",
      access: "open",
      version: one,
      versions: published,
      requested: false,
      accessNotes: "",
    });
    expect(JSON.stringify(root)).not.toContain(PUBLISHER_ID);
    expect(JSON.stringify(root)).not.toContain(
      TEST_EMAILS.pathsModulePublisher,
    );
  });

  it("tells another User a version that isn't published is unavailable, by its newest published name", async () => {
    await seedUser(STRANGER_ID, TEST_EMAILS.pathsModuleStranger);
    const { path } = await publishersPath(1);
    const unavailable = { status: "unavailable", name: "Bakery Path" };

    await publishVersion(env.DB, path, 1);
    await rename(path, "Renamed Path", "For bakers");
    await saved(path, PUBLISHER_ID);

    expect(await getTrailhead(env.DB, STRANGER_ID, path.id, 2)).toEqual(
      unavailable,
    );
    expect(await getTrailhead(env.DB, STRANGER_ID, path.id, 3)).toEqual(
      unavailable,
    );
  });

  it("has nothing to show another User for a Path with nothing published, saying nothing of its name", async () => {
    await seedUser(STRANGER_ID, TEST_EMAILS.pathsModuleStranger);
    const { path } = await publishersPath(2);

    for (const number of [null, 1, 2]) {
      expect(
        await getTrailhead(env.DB, STRANGER_ID, path.id, number),
      ).toBeNull();
    }
  });

  it("offers Dream Sequence's version 1 to any User to follow", async () => {
    await seedUser(STRANGER_ID, TEST_EMAILS.pathsModuleStranger);
    for (const number of [null, 1]) {
      expect(
        await getTrailhead(env.DB, STRANGER_ID, "dream-sequence", number),
      ).toMatchObject({
        status: "followable",
        owner: "dreamport",
        version: { id: "starter", number: 1, name: "Dream Sequence" },
        versions: [{ id: "starter", number: 1, published: true }],
      });
    }
    expect(
      await getTrailhead(env.DB, STRANGER_ID, "dream-sequence", 2),
    ).toBeNull();
  });

  it("has nothing to show for a Path with only a Draft, its owner told so, and nothing at all for an unknown Path", async () => {
    await seedUser(PUBLISHER_ID, TEST_EMAILS.pathsModulePublisher);
    await seedUser(STRANGER_ID, TEST_EMAILS.pathsModuleStranger);
    const draftOnly = await pathOf(PUBLISHER_ID, "Draft Only", [BAKE]);

    expect(
      await getTrailhead(env.DB, PUBLISHER_ID, draftOnly.id, null),
    ).toEqual({ status: "unsaved" });
    expect(
      await getTrailhead(env.DB, STRANGER_ID, draftOnly.id, null),
    ).toBeNull();
    expect(
      await getTrailhead(env.DB, PUBLISHER_ID, "no-such-path", null),
    ).toBeNull();
  });
});

describe("Requesting a version (#215)", () => {
  const REQUESTER_ID = "paths-module-requester";
  const REQUESTER_TWO_ID = "paths-module-requester-two";
  const GUIDE_ID = "paths-module-requests-guide";

  /** A Path of its own Guide's with `count` By Request versions, all published. */
  async function byRequestPath(count: number) {
    await seedUser(REQUESTER_ID, TEST_EMAILS.pathsModuleRequester);
    await seedUser(REQUESTER_TWO_ID, TEST_EMAILS.pathsModuleRequesterTwo);
    await seedUser(GUIDE_ID, TEST_EMAILS.pathsModuleRequestsGuide);
    const path = await pathOf(GUIDE_ID, "Bakery Path", [BAKE]);
    await setDraftAccess(env.DB, path, "request");
    for (let i = 0; i < count; i++) {
      await saved(path, GUIDE_ID);
      await publishVersion(env.DB, path, i + 1);
    }
    return { path };
  }

  const pending = async (pathId: string) => {
    const { results } = await env.DB.prepare(
      'SELECT "userId", "number" FROM "path_requests" WHERE "pathId" = ? ORDER BY "userId", "number"',
    )
      .bind(pathId)
      .all<{ userId: string; number: number }>();
    return results;
  };

  it("makes one pending Request per User and version, however many times it's asked", async () => {
    const { path } = await byRequestPath(2);

    expect(await requestVersion(env.DB, REQUESTER_ID, path.id, 1)).toEqual({
      ok: true,
      requested: true,
    });
    expect(await requestVersion(env.DB, REQUESTER_ID, path.id, 1)).toEqual({
      ok: true,
      requested: false,
    });
    await Promise.all([
      requestVersion(env.DB, REQUESTER_ID, path.id, 2),
      requestVersion(env.DB, REQUESTER_ID, path.id, 2),
      requestVersion(env.DB, REQUESTER_TWO_ID, path.id, 2),
    ]);

    expect(await pending(path.id)).toEqual([
      { userId: REQUESTER_ID, number: 1 },
      { userId: REQUESTER_ID, number: 2 },
      { userId: REQUESTER_TWO_ID, number: 2 },
    ]);
    expect((await getDraft(env.DB, path)).pendingRequests).toBe(3);
  });

  it("says on the Trailhead which version the viewer has Requested", async () => {
    const { path } = await byRequestPath(2);
    await requestVersion(env.DB, REQUESTER_ID, path.id, 1);
    const requested = async (userId: string, number: number | null) => {
      const trailhead = await getTrailhead(env.DB, userId, path.id, number);
      if (trailhead?.status !== "offered") throw new Error("not offered");
      return trailhead.requested;
    };

    expect(await requested(REQUESTER_ID, 1)).toBe(true);
    expect(await requested(REQUESTER_ID, 2)).toBe(false);
    expect(await requested(REQUESTER_ID, null)).toBe(false);
    expect(await requested(REQUESTER_TWO_ID, 1)).toBe(false);
  });

  it("refuses an Open version, an unpublished version, a held version, and the Guide's own Path and Dream Sequence", async () => {
    const { path } = await byRequestPath(2);
    await unpublishVersion(env.DB, path, 2);

    expect(await requestVersion(env.DB, REQUESTER_ID, path.id, 2)).toEqual({
      ok: false,
      reason: "unavailable",
    });
    expect(await requestVersion(env.DB, REQUESTER_ID, path.id, 3)).toEqual({
      ok: false,
      reason: "not-found",
    });
    expect(await requestVersion(env.DB, GUIDE_ID, path.id, 1)).toEqual({
      ok: false,
      reason: "not-found",
    });
    expect(
      await requestVersion(env.DB, REQUESTER_ID, "dream-sequence", 1),
    ).toEqual({ ok: false, reason: "not-found" });

    await setDraftAccess(env.DB, path, "open");
    await saved(path, GUIDE_ID);
    await publishVersion(env.DB, path, 3);
    expect(await requestVersion(env.DB, REQUESTER_ID, path.id, 3)).toEqual({
      ok: false,
      reason: "open",
    });
    await addVersion(env.DB, REQUESTER_ID, path.id, 1, { approving: true });
    expect(await requestVersion(env.DB, REQUESTER_ID, path.id, 1)).toEqual({
      ok: false,
      reason: "held",
    });
    expect(await pending(path.id)).toEqual([]);
  });

  it("Denies only an Unpublished version's Requests, even when it was the last published", async () => {
    const { path } = await byRequestPath(2);
    await requestVersion(env.DB, REQUESTER_ID, path.id, 1);
    await requestVersion(env.DB, REQUESTER_ID, path.id, 2);
    await requestVersion(env.DB, REQUESTER_TWO_ID, path.id, 2);

    expect(await unpublishVersion(env.DB, path, 2)).toMatchObject({
      ok: true,
      denied: 2,
    });
    expect(await pending(path.id)).toEqual([
      { userId: REQUESTER_ID, number: 1 },
    ]);

    expect(await unpublishVersion(env.DB, path, 1)).toMatchObject({
      ok: true,
      denied: 1,
    });
    expect(await pending(path.id)).toEqual([]);
  });

  it("takes a Request with the requester's account or the Path", async () => {
    const { path } = await byRequestPath(1);
    await requestVersion(env.DB, REQUESTER_ID, path.id, 1);
    await requestVersion(env.DB, REQUESTER_TWO_ID, path.id, 1);

    await env.DB.prepare('DELETE FROM "user" WHERE "id" = ?')
      .bind(REQUESTER_ID)
      .run();
    expect(await pending(path.id)).toEqual([
      { userId: REQUESTER_TWO_ID, number: 1 },
    ]);

    await env.DB.prepare('DELETE FROM "paths" WHERE "id" = ?')
      .bind(path.id)
      .run();
    expect(await pending(path.id)).toEqual([]);
  });

  it("lists the pending Requests oldest first, with the requester's email address and the version, and no user id", async () => {
    const { path } = await byRequestPath(2);
    expect(await listRequests(env.DB, path)).toEqual([]);

    await requestVersion(env.DB, REQUESTER_TWO_ID, path.id, 2);
    await new Promise((resolve) => setTimeout(resolve, 5));
    await requestVersion(env.DB, REQUESTER_ID, path.id, 1);

    const listed = await listRequests(env.DB, path);
    expect(listed.map(({ email, number }) => ({ email, number }))).toEqual([
      { email: TEST_EMAILS.pathsModuleRequesterTwo, number: 2 },
      { email: TEST_EMAILS.pathsModuleRequester, number: 1 },
    ]);
    expect(Object.keys(listed[0]).sort()).toEqual(["email", "id", "number"]);
  });

  it("Approves one Request: Adds that version for its User and nothing else, and the Request is gone", async () => {
    const { path } = await byRequestPath(2);
    await requestVersion(env.DB, REQUESTER_ID, path.id, 1);
    await requestVersion(env.DB, REQUESTER_ID, path.id, 2);
    const [first] = await listRequests(env.DB, path);

    expect(await approveRequest(env.DB, path, first.id)).toEqual({ ok: true });

    const status = async (userId: string, n: number) =>
      (await getTrailhead(env.DB, userId, path.id, n))?.status;
    expect(await status(REQUESTER_ID, first.number)).toBe("followable");
    const other = first.number === 1 ? 2 : 1;
    expect(await status(REQUESTER_ID, other)).toBe("offered");
    expect((await listRequests(env.DB, path)).map((r) => r.number)).toEqual([
      other,
    ]);
    expect(await approveRequest(env.DB, path, first.id)).toEqual({
      ok: false,
      reason: "gone",
    });
  });

  it("Denies one Request and leaves no trace: the User can Request again", async () => {
    const { path } = await byRequestPath(1);
    await requestVersion(env.DB, REQUESTER_ID, path.id, 1);
    await requestVersion(env.DB, REQUESTER_TWO_ID, path.id, 1);
    const listed = await listRequests(env.DB, path);
    const theirs = listed.find(
      (r) => r.email === TEST_EMAILS.pathsModuleRequester,
    )!;

    expect(await deleteRequest(env.DB, path, theirs.id)).toBe(true);
    expect(await deleteRequest(env.DB, path, theirs.id)).toBe(false);
    expect(await pending(path.id)).toEqual([
      { userId: REQUESTER_TWO_ID, number: 1 },
    ]);
    expect((await getTrailhead(env.DB, REQUESTER_ID, path.id, 1))?.status).toBe(
      "offered",
    );
    expect(await requestVersion(env.DB, REQUESTER_ID, path.id, 1)).toEqual({
      ok: true,
      requested: true,
    });
  });

  it("decides only Requests on the Guide's own Path", async () => {
    const { path } = await byRequestPath(1);
    const elsewhere = await pathOf(REQUESTER_TWO_ID, "Other Path", [BAKE]);
    await requestVersion(env.DB, REQUESTER_ID, path.id, 1);
    const [request] = await listRequests(env.DB, path);

    expect(await deleteRequest(env.DB, elsewhere, request.id)).toBe(false);
    expect(await approveRequest(env.DB, elsewhere, request.id)).toEqual({
      ok: false,
      reason: "gone",
    });
    expect(await pending(path.id)).toHaveLength(1);
  });

  it("refuses to Approve what Add would refuse, leaving the Request", async () => {
    const { path } = await byRequestPath(1);
    await requestVersion(env.DB, REQUESTER_ID, path.id, 1);
    const [request] = await listRequests(env.DB, path);
    // Bypass Unpublish, which would Deny the Request first.
    await env.DB.prepare(
      'UPDATE "path_versions" SET "published" = 0 WHERE "pathId" = ?',
    )
      .bind(path.id)
      .run();

    expect(await approveRequest(env.DB, path, request.id)).toEqual({
      ok: false,
      reason: "unavailable",
    });
    expect(await pending(path.id)).toHaveLength(1);
  });
});

describe("Adding a published version as a read-only copy (#192)", () => {
  /** The publisher's Path with `count` Open versions, `published` of them published. */
  async function offeredPath(count: number, published: readonly number[]) {
    await seedUser(ADDER_ID, TEST_EMAILS.pathsModuleAdder);
    const { path, versions } = await publishersPath(0);
    const [bake] = (await getDraft(env.DB, path)).milestones;
    await taskOn(path, bake.id, "Buy flour");
    for (let i = 0; i < count; i++) {
      versions.push(await saved(path, PUBLISHER_ID));
    }
    for (const number of published) {
      await publishVersion(env.DB, path, number);
    }
    return { path, versions };
  }

  /**
   * The adder's Pathfinder entries for `pathId`. Every test here Adds as the
   * same User, so their list holds other tests' Paths too.
   */
  async function addedEntries(pathId: string) {
    return (await listAddedPaths(env.DB, ADDER_ID)).filter(
      (entry) => entry.id === pathId,
    );
  }

  /** What the adder's Trailhead shows at `number`, when it's their copy. */
  async function copyAt(pathId: string, number: number | null) {
    const trailhead = await getTrailhead(env.DB, ADDER_ID, pathId, number);
    if (trailhead?.status !== "followable") {
      throw new Error(`no copy at ${number}: ${JSON.stringify(trailhead)}`);
    }
    return trailhead;
  }

  /** A version's content, without the ids that differ between a copy and its source. */
  async function copiedContent(versionId: string, userId: string) {
    const version = await getVersion(env.DB, userId, versionId);
    if (!version) throw new Error(`${userId} can't read ${versionId}`);
    const { name, description, number, savedAt, milestones } = version;
    const { results: tasks } = await env.DB.prepare(
      `SELECT "tasks"."title" FROM "milestone_tasks"
       JOIN "milestones" ON "milestones"."id" = "milestone_tasks"."milestoneId"
       JOIN "tasks" ON "tasks"."id" = "milestone_tasks"."taskId"
       WHERE "milestones"."versionId" = ? ORDER BY "milestone_tasks"."position"`,
    )
      .bind(versionId)
      .all<{ title: string }>();
    return {
      name,
      description,
      number,
      savedAt,
      milestones: milestones.map(
        ({ name, description, doneWhen, outcome }) => ({
          name,
          description,
          doneWhen,
          outcome,
        }),
      ),
      tasks: tasks.map((t) => t.title),
    };
  }

  it("gives the User their own copy of the version, which their Trailhead shows them to follow", async () => {
    const { path, versions } = await offeredPath(1, [1]);

    expect(await addVersion(env.DB, ADDER_ID, path.id, 1)).toEqual({
      ok: true,
      added: true,
    });

    const { owner, version } = await copyAt(path.id, null);
    expect(owner).toBe("added");
    expect(version.id).not.toBe(versions[0].id);
    expect(version.pathId).not.toBe(path.id);
    expect(version.trailheadPathId).toBe(path.id);
    expect(await copiedContent(version.id, ADDER_ID)).toEqual(
      await copiedContent(versions[0].id, PUBLISHER_ID),
    );
    expect(await copyAt(path.id, 1)).toMatchObject({ version });
  });

  it("changes nothing when the User Adds a version they already hold", async () => {
    const { path } = await offeredPath(1, [1]);
    await addVersion(env.DB, ADDER_ID, path.id, 1);
    const first = await copyAt(path.id, 1);

    expect(await addVersion(env.DB, ADDER_ID, path.id, 1)).toEqual({
      ok: true,
      added: false,
    });
    expect(await copyAt(path.id, 1)).toEqual(first);
  });

  it("lets the User hold copies of two versions, from their own addresses, both on one copy of the Path", async () => {
    const { path } = await offeredPath(2, [1, 2]);

    await addVersion(env.DB, ADDER_ID, path.id, 1);
    expect(await getTrailhead(env.DB, ADDER_ID, path.id, null)).toMatchObject({
      status: "offered",
      version: { number: 2 },
      versions: [{ number: 2 }, { number: 1 }],
    });
    await addVersion(env.DB, ADDER_ID, path.id, 2);

    const one = await copyAt(path.id, 1);
    const two = await copyAt(path.id, null);
    expect(two.version.number).toBe(2);
    expect(one.version.number).toBe(1);
    expect(one.version.pathId).toBe(two.version.pathId);
    expect(two.versions.map((v) => v.number)).toEqual([2, 1]);
  });

  it("lists each version's own Access, and on another User's Path which ones the viewer holds (#248)", async () => {
    const { path } = await offeredPath(1, [1]);
    await setDraftAccess(env.DB, path, "request");
    await saved(path, PUBLISHER_ID);
    await publishVersion(env.DB, path, 2);
    await addVersion(env.DB, ADDER_ID, path.id, 1);
    const listed = async (userId: string) => {
      const trailhead = await getTrailhead(env.DB, userId, path.id, null);
      if (!trailhead || !("versions" in trailhead)) {
        throw new Error(`no versions: ${JSON.stringify(trailhead)}`);
      }
      return trailhead.versions.map(({ number, access, held }) => ({
        number,
        access,
        held,
      }));
    };

    expect(await listed(ADDER_ID)).toEqual([
      { number: 2, access: "request", held: false },
      { number: 1, access: "open", held: true },
    ]);
    expect(await listed(PUBLISHER_ID)).toEqual([
      { number: 2, access: "request", held: false },
      { number: 1, access: "open", held: false },
    ]);
  });

  it("counts each version's holders on its Guide's Draft (#260): Users, not Adds, and only that version's", async () => {
    const { path } = await offeredPath(2, [1, 2]);
    const holders = async () =>
      (await getDraft(env.DB, path)).versions.map((v) => [v.number, v.holders]);
    expect(await holders()).toEqual([
      [2, 0],
      [1, 0],
    ]);

    await addVersion(env.DB, ADDER_ID, path.id, 1);
    await addVersion(env.DB, ADDER_ID, path.id, 1);
    expect(await holders()).toEqual([
      [2, 0],
      [1, 1],
    ]);

    await addVersion(env.DB, ADDER_ID, path.id, 2);
    await seedUser(ADDER_CAP_ID, TEST_EMAILS.pathsModuleAdderCap);
    await addVersion(env.DB, ADDER_CAP_ID, path.id, 1);
    await unpublishVersion(env.DB, path, 1);
    expect(await holders()).toEqual([
      [2, 1],
      [1, 2],
    ]);
  });

  it("keeps the copy and the Journey on it as they were when the Guide saves, publishes or unpublishes", async () => {
    const { path, versions } = await offeredPath(1, [1]);
    await addVersion(env.DB, ADDER_ID, path.id, 1);
    const { version } = await copyAt(path.id, 1);
    const before = await copiedContent(version.id, ADDER_ID);
    const product = await getProduct(
      env.DB,
      ADDER_ID,
      (await createProduct(env.DB, ADDER_ID, "Loaves")).id,
    );
    if (!product) throw new Error("no Product");
    const { journeyId } = await startJourney(env.DB, product, version);

    await rename(path, "Renamed Path", "For bakers");
    await saved(path, PUBLISHER_ID);
    await publishVersion(env.DB, path, 2);
    await unpublishVersion(env.DB, path, 1);
    await unpublishVersion(env.DB, path, 2);

    expect(await copiedContent(version.id, ADDER_ID)).toEqual(before);
    expect(await copyAt(path.id, null)).toMatchObject({ version });
    expect(await copyAt(path.id, 1)).toMatchObject({ version });
    const journey = await loadJourney(env.DB, product, journeyId);
    if (!journey) throw new Error("the Journey is gone");
    expect((await journeyState(env.DB, journey)).path).toMatchObject({
      id: version.id,
      pathId: path.id,
      name: "Bakery Path",
    });
    expect(versions[0].name).toBe("Bakery Path");
  });

  it("shows the User their newest copy at the root when it's newer than any version still offered", async () => {
    const { path } = await offeredPath(2, [1, 2]);
    await addVersion(env.DB, ADDER_ID, path.id, 2);

    await unpublishVersion(env.DB, path, 2);

    expect(await copyAt(path.id, null)).toMatchObject({
      version: { number: 2 },
      versions: [{ number: 2 }, { number: 1 }],
    });
    expect(await getTrailhead(env.DB, ADDER_ID, path.id, 1)).toMatchObject({
      status: "offered",
      version: { number: 1 },
    });
  });

  it("answers Add of a version the User holds as already held, even once it's unpublished", async () => {
    const { path } = await offeredPath(1, [1]);
    await addVersion(env.DB, ADDER_ID, path.id, 1);
    await unpublishVersion(env.DB, path, 1);

    expect(await addVersion(env.DB, ADDER_ID, path.id, 1)).toEqual({
      ok: true,
      added: false,
    });
  });

  it("refuses an unpublished version, copying nothing", async () => {
    const { path } = await offeredPath(2, [1]);

    expect(await addVersion(env.DB, ADDER_ID, path.id, 2)).toEqual({
      ok: false,
      reason: "unavailable",
    });
    await unpublishVersion(env.DB, path, 1);
    expect(await addVersion(env.DB, ADDER_ID, path.id, 1)).toEqual({
      ok: false,
      reason: "unavailable",
    });
    expect(await getTrailhead(env.DB, ADDER_ID, path.id, null)).toBeNull();
    expect(await addedEntries(path.id)).toEqual([]);
  });

  it("finds nothing to Add on the User's own Path, Dream Sequence, an unknown Path or version", async () => {
    const { path } = await offeredPath(1, [1]);

    for (const [userId, pathId, number] of [
      [PUBLISHER_ID, path.id, 1],
      [ADDER_ID, "dream-sequence", 1],
      [ADDER_ID, "no-such-path", 1],
      [ADDER_ID, path.id, 2],
    ] as const) {
      expect(await addVersion(env.DB, userId, pathId, number)).toEqual({
        ok: false,
        reason: "not-found",
      });
    }
  });

  it("makes a copy nobody can edit, outside the User's own Paths and their cap, with no address of its own", async () => {
    const { path } = await offeredPath(1, [1]);
    await seedUser(ADDER_CAP_ID, TEST_EMAILS.pathsModuleAdderCap);
    await addVersion(env.DB, ADDER_CAP_ID, path.id, 1);
    const shown = await getTrailhead(env.DB, ADDER_CAP_ID, path.id, 1);
    if (shown?.status !== "followable") throw new Error("no copy");
    const copyPathId = shown.version.pathId;

    expect(await getPath(env.DB, ADDER_CAP_ID, copyPathId)).toBeNull();
    expect(await listPaths(env.DB, ADDER_CAP_ID)).toEqual([]);
    expect(
      await getTrailhead(env.DB, ADDER_CAP_ID, copyPathId, null),
    ).toBeNull();
    for (let i = 0; i < PATHS_PER_USER; i++) {
      const created = await createPath(env.DB, ADDER_CAP_ID, {
        name: `Path ${i}`,
        description: "",
      });
      expect(created.ok).toBe(true);
    }
  });

  it("lets nobody but the User who Added it read the copy, and them not the Guide's original", async () => {
    const { path, versions } = await offeredPath(1, [1]);
    await seedUser(STRANGER_ID, TEST_EMAILS.pathsModuleStranger);
    await addVersion(env.DB, ADDER_ID, path.id, 1);
    const { version } = await copyAt(path.id, 1);

    expect(await getVersion(env.DB, STRANGER_ID, version.id)).toBeNull();
    expect(await getVersion(env.DB, PUBLISHER_ID, version.id)).toBeNull();
    expect(await getVersion(env.DB, ADDER_ID, versions[0].id)).toBeNull();
  });

  it("shows the User who Added it nothing about its Guide", async () => {
    const { path } = await offeredPath(1, [1]);
    await addVersion(env.DB, ADDER_ID, path.id, 1);

    for (const shown of [
      await getTrailhead(env.DB, ADDER_ID, path.id, null),
      await listAddedPaths(env.DB, ADDER_ID),
    ]) {
      expect(JSON.stringify(shown)).not.toContain(PUBLISHER_ID);
      expect(JSON.stringify(shown)).not.toContain(
        TEST_EMAILS.pathsModulePublisher,
      );
    }
  });

  it("refuses to delete a Path anyone has Added, even with nothing published, deleting nothing", async () => {
    const { path, versions } = await offeredPath(1, [1]);
    await addVersion(env.DB, ADDER_ID, path.id, 1);
    await unpublishVersion(env.DB, path, 1);

    expect(await deletePath(env.DB, path)).toEqual({
      ok: false,
      reason: "added",
    });
    expect(await getVersion(env.DB, PUBLISHER_ID, versions[0].id)).toEqual(
      versions[0],
    );
  });

  it("lists Dream Sequence, then one entry per Path the User Added by its newest copy's name, under the Path's own id", async () => {
    const { path } = await offeredPath(1, [1]);
    await addVersion(env.DB, ADDER_ID, path.id, 1);
    await rename(path, "Renamed Path", "For bakers");
    await saved(path, PUBLISHER_ID);
    await publishVersion(env.DB, path, 2);
    await addVersion(env.DB, ADDER_ID, path.id, 2);
    const mine = await pathOf(ADDER_ID, "Mine", [BAKE]);
    await saved(mine, ADDER_ID);

    const listed = await listAddedPaths(env.DB, ADDER_ID);
    expect(listed[0]).toEqual({ id: "dream-sequence", name: "Dream Sequence" });
    expect(await addedEntries(path.id)).toEqual([
      { id: path.id, name: "Renamed Path" },
    ]);
    expect(await addedEntries(mine.id)).toEqual([]);
  });
});

describe("a Path's Notes About Getting Access (#246, #247)", () => {
  const NOTES_GUIDE_ID = "paths-module-notes-guide";
  const NOTES_READER_ID = "paths-module-notes-reader";
  const PAY =
    "Send $40 by PayPal.\nWrite your email in the note.\n\nThen Request.";

  /** A Path of the notes Guide's with one Milestone and nothing saved. */
  async function notesPath() {
    await seedUser(NOTES_GUIDE_ID, TEST_EMAILS.pathsModuleNotesGuide);
    await seedUser(NOTES_READER_ID, TEST_EMAILS.pathsModuleNotesReader);
    return pathOf(NOTES_GUIDE_ID, "Pop-Up Shop", [BAKE]);
  }

  /** What the Trailhead shows `userId` as version `number`'s notes, or why it shows none. */
  async function notesShown(
    userId: string,
    path: OwnedPath,
    number: number | null,
  ) {
    const trailhead = await getTrailhead(env.DB, userId, path.id, number);
    return trailhead?.status === "offered" || trailhead?.status === "followable"
      ? trailhead.accessNotes
      : (trailhead?.status ?? null);
  }

  it("belong to the Draft until a save copies them, and a saved version's never change", async () => {
    const path = await notesPath();
    await setDraftAccess(env.DB, path, "request");
    await tick();
    await saved(path, NOTES_GUIDE_ID);
    await tick();

    const written = await setAccessNotes(env.DB, path, PAY);

    expect(written).toMatchObject({
      accessNotes: PAY,
      matchesLatest: false,
    });
    expect(await notesShown(NOTES_GUIDE_ID, path, 1)).toBe("");

    await saved(path, NOTES_GUIDE_ID);

    expect(await currentDraft(path)).toMatchObject({
      accessNotes: PAY,
      matchesLatest: true,
    });
    expect(await notesShown(NOTES_GUIDE_ID, path, 2)).toBe(PAY);
    expect(await notesShown(NOTES_GUIDE_ID, path, 1)).toBe("");

    await tick();
    await setAccessNotes(env.DB, path, "Message me first.");

    expect(await notesShown(NOTES_GUIDE_ID, path, 2)).toBe(PAY);
    expect(await currentDraft(path)).toMatchObject({
      accessNotes: "Message me first.",
      matchesLatest: false,
    });
  });

  it("go back to the latest version's with Discard Changes", async () => {
    const path = await notesPath();
    await setAccessNotes(env.DB, path, PAY);
    await saved(path, NOTES_GUIDE_ID);
    await tick();
    await setAccessNotes(env.DB, path, "");
    expect((await currentDraft(path)).accessNotes).toBe("");

    await tick();
    await discarded(path);

    expect(await currentDraft(path)).toMatchObject({
      accessNotes: PAY,
      matchesLatest: true,
    });
  });

  it("show another User only a published By Request version's", async () => {
    const path = await notesPath();
    await setAccessNotes(env.DB, path, PAY);
    await saved(path, NOTES_GUIDE_ID);
    await setDraftAccess(env.DB, path, "request");
    await saved(path, NOTES_GUIDE_ID);
    await setAccessNotes(env.DB, path, "Unpublished notes.");
    await saved(path, NOTES_GUIDE_ID);
    await publishVersion(env.DB, path, 1);
    await publishVersion(env.DB, path, 2);

    // An Open version is Added straight away, so there's nothing to read first.
    expect(await notesShown(NOTES_READER_ID, path, 1)).toBe("");
    expect(await notesShown(NOTES_READER_ID, path, null)).toBe(PAY);
    expect(await notesShown(NOTES_READER_ID, path, 2)).toBe(PAY);
    expect(await notesShown(NOTES_READER_ID, path, 3)).toBe("unavailable");
    expect(
      JSON.stringify(await getTrailhead(env.DB, NOTES_READER_ID, path.id, 3)),
    ).not.toContain("Unpublished notes.");

    await unpublishVersion(env.DB, path, 2);
    expect(await notesShown(NOTES_READER_ID, path, 2)).toBe("unavailable");
  });

  it("are the Guide's own to see on their Trailhead, but not on a User's copy", async () => {
    const path = await notesPath();
    await setAccessNotes(env.DB, path, PAY);
    await setDraftAccess(env.DB, path, "request");
    await saved(path, NOTES_GUIDE_ID);
    await publishVersion(env.DB, path, 1);

    expect(await notesShown(NOTES_GUIDE_ID, path, null)).toBe(PAY);

    await addVersion(env.DB, NOTES_READER_ID, path.id, 1, { approving: true });
    expect(
      await getTrailhead(env.DB, NOTES_READER_ID, path.id, 1),
    ).toMatchObject({ status: "followable", owner: "added", accessNotes: "" });
  });

  it("parse from a request body trimmed, empty for none, and refused when too long or not text", () => {
    expect(parseAccessNotes({ accessNotes: "  Pay first.\n\n  " })).toEqual({
      ok: true,
      value: "Pay first.",
    });
    expect(parseAccessNotes({ accessNotes: "" })).toEqual({
      ok: true,
      value: "",
    });
    expect(
      parseAccessNotes({ accessNotes: "x".repeat(ACCESS_NOTES_MAX_LENGTH) }),
    ).toMatchObject({ ok: true });
    expect(
      parseAccessNotes({
        accessNotes: "x".repeat(ACCESS_NOTES_MAX_LENGTH + 1),
      }),
    ).toMatchObject({ ok: false });
    expect(parseAccessNotes({ accessNotes: 4 })).toMatchObject({ ok: false });
    expect(parseAccessNotes(null)).toMatchObject({ ok: false });
  });
});

describe("a version's Access (#248)", () => {
  /** Version `number`'s Access, as its Guide's own Trailhead shows it. */
  async function accessOf(path: OwnedPath, number: number) {
    const trailhead = await getTrailhead(env.DB, PUBLISHER_ID, path.id, number);
    if (trailhead?.status !== "followable") throw new Error("not saved");
    return trailhead.access;
  }

  it("is Open for a new Path's first version, and each next Draft starts with the previous version's", async () => {
    const { path } = await publishersPath(1);
    expect(await accessOf(path, 1)).toBe("open");

    await setDraftAccess(env.DB, path, "request");
    await saved(path, PUBLISHER_ID);

    expect(await accessOf(path, 2)).toBe("request");
    expect(await accessOf(path, 1)).toBe("open");
    expect(await currentDraft(path)).toMatchObject({
      access: "request",
      matchesLatest: true,
    });
  });

  it("makes another User Request a By Request version, while an Open version of the same Path is Added straight away", async () => {
    await seedUser(STRANGER_ID, TEST_EMAILS.pathsModuleStranger);
    const { path } = await publishersPath(1);
    await setDraftAccess(env.DB, path, "request");
    await saved(path, PUBLISHER_ID);
    await publishVersion(env.DB, path, 1);
    await publishVersion(env.DB, path, 2);

    expect(await addVersion(env.DB, STRANGER_ID, path.id, 2)).toEqual({
      ok: false,
      reason: "request",
    });
    expect(await requestVersion(env.DB, STRANGER_ID, path.id, 1)).toEqual({
      ok: false,
      reason: "open",
    });
    expect(await requestVersion(env.DB, STRANGER_ID, path.id, 2)).toEqual({
      ok: true,
      requested: true,
    });
    expect(await addVersion(env.DB, STRANGER_ID, path.id, 1)).toEqual({
      ok: true,
      added: true,
    });
    expect(await getTrailhead(env.DB, STRANGER_ID, path.id, 1)).toMatchObject({
      status: "followable",
      owner: "added",
      access: "open",
    });
    expect(await getTrailhead(env.DB, STRANGER_ID, path.id, 2)).toMatchObject({
      status: "offered",
      access: "request",
      requested: true,
    });
  });

  it("is the Draft's to change, and Discard Changes puts back the latest version's", async () => {
    const { path } = await publishersPath(0);
    await setDraftAccess(env.DB, path, "request");
    await saved(path, PUBLISHER_ID);
    await tick();

    const changed = await setDraftAccess(env.DB, path, "open");

    expect(changed).toMatchObject({ access: "open", matchesLatest: false });
    expect(await accessOf(path, 1)).toBe("request");

    await tick();
    expect(await discarded(path)).toMatchObject({
      access: "request",
      matchesLatest: true,
    });
  });

  it("parses only Open or By Request from a request body", () => {
    expect(parseAccess({ access: "open" })).toBe("open");
    expect(parseAccess({ access: "request" })).toBe("request");
    for (const body of [{ access: "paid" }, { access: 1 }, {}, null]) {
      expect(parseAccess(body)).toBeNull();
    }
  });
});

describe("deleting a Path (#248)", () => {
  it("deletes a published Path nobody has Added, its versions with it", async () => {
    const { path, versions } = await publishersPath(1);
    await publishVersion(env.DB, path, 1);

    expect(await deletePath(env.DB, path)).toEqual({ ok: true });
    expect(await getPath(env.DB, PUBLISHER_ID, path.id)).toBeNull();
    expect(await getVersion(env.DB, PUBLISHER_ID, versions[0].id)).toBeNull();
    expect(await deletePath(env.DB, path)).toEqual({
      ok: false,
      reason: "not-found",
    });
  });
});

describe("migration 0033's data (#248)", () => {
  /** 0033's data statements, run again on rows seeded as they stood before it. */
  async function migrateData() {
    const migration = env.TEST_MIGRATIONS.find((m) =>
      m.name.startsWith("0033_"),
    );
    if (!migration) throw new Error("no migration 0033");
    for (const query of migration.queries) {
      if (/^\s*update\b/i.test(query)) await env.DB.prepare(query).run();
    }
  }

  async function seedPath(id: string, open: number, access: string) {
    const now = new Date().toISOString();
    await env.DB.batch([
      env.DB.prepare(
        'INSERT INTO "paths" ("id", "userId", "createdAt", "open", "access") VALUES (?, ?, ?, ?, ?)',
      ).bind(id, PUBLISHER_ID, now, open, access),
      env.DB.prepare(
        `INSERT INTO "path_versions" ("id", "pathId", "number", "name", "description", "savedAt", "published")
         VALUES (?, ?, 1, 'Path', 'For bakers', ?, 1)`,
      ).bind(`${id}-v1`, id, now),
    ]);
  }

  const row = (versionId: string) =>
    env.DB.prepare(
      `SELECT "path_versions"."access", "path_versions"."published", "paths"."draftAccess"
       FROM "path_versions" JOIN "paths" ON "paths"."id" = "path_versions"."pathId"
       WHERE "path_versions"."id" = ?`,
    )
      .bind(versionId)
      .first();

  it("gives each version and Draft its Path's Access, and unpublishes a closed Path's versions", async () => {
    await seedUser(PUBLISHER_ID, TEST_EMAILS.pathsModulePublisher);
    await seedUser(STRANGER_ID, TEST_EMAILS.pathsModuleStranger);
    await seedPath("migrated-everyone", 1, "everyone");
    await seedPath("migrated-request", 1, "request");
    await seedPath("migrated-closed", 0, "request");
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO "paths" ("id", "userId", "addedFrom", "createdAt") VALUES ('migrated-copy', ?, 'migrated-request', '')`,
      ).bind(STRANGER_ID),
      env.DB.prepare(
        `INSERT INTO "path_versions" ("id", "pathId", "number", "name", "description", "savedAt", "copiedFrom")
         VALUES ('migrated-copy-v1', 'migrated-copy', 1, 'Path', 'For bakers', '', 'migrated-request-v1')`,
      ),
    ]);

    await migrateData();

    expect(await row("migrated-everyone-v1")).toEqual({
      access: "open",
      published: 1,
      draftAccess: "open",
    });
    expect(await row("migrated-request-v1")).toEqual({
      access: "request",
      published: 1,
      draftAccess: "request",
    });
    expect(await row("migrated-closed-v1")).toEqual({
      access: "request",
      published: 0,
      draftAccess: "request",
    });
    expect(await row("migrated-copy-v1")).toMatchObject({ access: "request" });
    expect(await row("starter")).toMatchObject({
      access: "open",
      published: 1,
    });
  });
});
