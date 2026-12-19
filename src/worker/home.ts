import { IN_PROGRESS } from "./journeys";

/** A Milestone as the home's segment bar and caption need it. */
export interface HomeMilestone {
  readonly id: string;
  readonly name: string;
}

/** A Task as the home's Next Task link needs it. */
export interface HomeTask {
  readonly id: string;
  readonly title: string;
}

/** One in-progress Journey. */
export interface HomeJourney {
  readonly id: string;
  /** The name of the Path version the Journey is on. */
  readonly pathName: string;
  /** Every Milestone of the Journey's version, in position order. Never empty. */
  readonly milestones: readonly HomeMilestone[];
  /**
   * Index into `milestones` of the current one: those before it are done,
   * those after it ahead. An index, not per-Milestone state, so done,
   * current and ahead can't disagree.
   */
  readonly current: number;
  /**
   * The current Milestone's first unticked Task, or null when it has none
   * left. Worksheets never count.
   */
  readonly nextTask: HomeTask | null;
}

export interface HomeProduct {
  readonly id: string;
  readonly name: string;
  readonly description: string | null;
  readonly ideaCount: number;
  /** In-progress Journeys only, oldest started first. */
  readonly journeys: readonly HomeJourney[];
}

export interface Home {
  /** All the User's Products, oldest first. Display order is the client's. */
  readonly products: readonly HomeProduct[];
}

interface ProductRow {
  id: string;
  name: string;
  description: string | null;
  ideaCount: number;
}

interface JourneyRow {
  id: string;
  productId: string;
  versionId: string;
  pathName: string;
  currentMilestoneId: string;
}

interface MilestoneRow {
  versionId: string;
  id: string;
  name: string;
}

interface NextTaskRow {
  journeyId: string;
  id: string;
  title: string;
}

/**
 * Everything the signed-in home shows, in four statements and one round
 * trip whatever the number of Products or Journeys. Each statement scopes
 * itself through `products.userId`: a Journey only exists on a version its
 * Product's User may follow, so there's no Path ownership to re-check.
 */
export async function loadHome(db: D1Database, userId: string): Promise<Home> {
  const [products, journeys, milestones, nextTasks] = await db.batch([
    db
      .prepare(
        `SELECT "products"."id", "products"."name", "products"."description",
           (SELECT COUNT(*) FROM "ideas" WHERE "ideas"."productId" = "products"."id") AS "ideaCount"
         FROM "products"
         WHERE "products"."userId" = ?
         ORDER BY "products"."createdAt" ASC, "products"."rowid" ASC`,
      )
      .bind(userId),
    db
      .prepare(
        `SELECT "journeys"."id", "journeys"."productId", "journeys"."versionId",
           "path_versions"."name" AS "pathName", "journeys"."currentMilestoneId"
         FROM "journeys"
         JOIN "products" ON "products"."id" = "journeys"."productId"
         JOIN "path_versions" ON "path_versions"."id" = "journeys"."versionId"
         WHERE "products"."userId" = ? AND ${IN_PROGRESS}
         ORDER BY "journeys"."startedAt" ASC, "journeys"."rowid" ASC`,
      )
      .bind(userId),
    db
      .prepare(
        `SELECT "milestones"."versionId", "milestones"."id", "milestones"."name"
         FROM "milestones"
         WHERE "milestones"."versionId" IN (
           SELECT "journeys"."versionId" FROM "journeys"
           JOIN "products" ON "products"."id" = "journeys"."productId"
           WHERE "products"."userId" = ? AND ${IN_PROGRESS}
         )
         ORDER BY "milestones"."versionId", "milestones"."position"`,
      )
      .bind(userId),
    db
      .prepare(
        `SELECT "journeyId", "id", "title" FROM (
           SELECT "journeys"."id" AS "journeyId", "tasks"."id", "tasks"."title",
             ROW_NUMBER() OVER (
               PARTITION BY "journeys"."id" ORDER BY "milestone_tasks"."position"
             ) AS "n"
           FROM "journeys"
           JOIN "products" ON "products"."id" = "journeys"."productId"
           JOIN "milestone_tasks" ON "milestone_tasks"."milestoneId" = "journeys"."currentMilestoneId"
           JOIN "tasks" ON "tasks"."id" = "milestone_tasks"."taskId"
           WHERE "products"."userId" = ? AND ${IN_PROGRESS}
             AND NOT EXISTS (
               SELECT 1 FROM "task_completions"
               WHERE "task_completions"."journeyId" = "journeys"."id"
                 AND "task_completions"."taskId" = "tasks"."id"
             )
         )
         WHERE "n" = 1`,
      )
      .bind(userId),
  ]);
  return assembleHome(
    products.results as ProductRow[],
    journeys.results as JourneyRow[],
    milestones.results as MilestoneRow[],
    nextTasks.results as NextTaskRow[],
  );
}

function assembleHome(
  products: ProductRow[],
  journeys: JourneyRow[],
  milestones: MilestoneRow[],
  nextTasks: NextTaskRow[],
): Home {
  const milestonesByVersion = groupBy(milestones, (m) => m.versionId);
  const nextTaskByJourney = new Map(nextTasks.map((t) => [t.journeyId, t]));
  const journeysByProduct = groupBy(journeys, (j) => j.productId);

  const toJourney = (row: JourneyRow): HomeJourney => {
    const versionMilestones = milestonesByVersion.get(row.versionId) ?? [];
    const current = versionMilestones.findIndex(
      (m) => m.id === row.currentMilestoneId,
    );
    if (current === -1) {
      throw new Error(
        `Journey ${row.id}'s current Milestone is not on its version`,
      );
    }
    const next = nextTaskByJourney.get(row.id);
    return {
      id: row.id,
      pathName: row.pathName,
      milestones: versionMilestones.map(({ id, name }) => ({ id, name })),
      current,
      nextTask: next ? { id: next.id, title: next.title } : null,
    };
  };

  return {
    products: products.map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description,
      ideaCount: p.ideaCount,
      journeys: (journeysByProduct.get(p.id) ?? []).map(toJourney),
    })),
  };
}

function groupBy<T>(rows: T[], key: (row: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const group = groups.get(key(row));
    if (group) group.push(row);
    else groups.set(key(row), [row]);
  }
  return groups;
}
