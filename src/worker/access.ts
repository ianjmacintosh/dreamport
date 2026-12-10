/**
 * What can act as a User (#279): the agents they've connected over OAuth
 * (docs/adr/0019) and the browsers they're signed in on. Settings lists both
 * and ends either one.
 */

/** Better Auth stores a date as text or as epoch milliseconds. */
const toIso = (value: string | number) => new Date(value).toISOString();

export interface ConnectedAgent {
  /** The consent's id: one per agent the User has allowed. */
  id: string;
  name: string;
  connectedAt: string;
}

export async function listAgents(
  db: D1Database,
  userId: string,
): Promise<ConnectedAgent[]> {
  const { results } = await db
    .prepare(
      `SELECT "oauthConsent"."id", "oauthClient"."name", "oauthConsent"."createdAt"
       FROM "oauthConsent"
       JOIN "oauthClient" ON "oauthClient"."clientId" = "oauthConsent"."clientId"
       WHERE "oauthConsent"."userId" = ?
       ORDER BY "oauthConsent"."createdAt" ASC`,
    )
    .bind(userId)
    .all<{ id: string; name: string | null; createdAt: string | number }>();
  return results.map((r) => ({
    id: r.id,
    name: r.name ?? "An agent",
    connectedAt: toIso(r.createdAt),
  }));
}

/**
 * Takes back the User's consent for one agent and every token it holds, so
 * it has to sign in again. `false` when the User has no such consent.
 */
export async function disconnectAgent(
  db: D1Database,
  userId: string,
  consentId: string,
): Promise<boolean> {
  const consent = await db
    .prepare(
      'SELECT "clientId" FROM "oauthConsent" WHERE "id" = ? AND "userId" = ?',
    )
    .bind(consentId, userId)
    .first<{ clientId: string }>();
  if (!consent) return false;
  const forAgent = '"userId" = ? AND "clientId" = ?';
  await db.batch(
    [
      db.prepare(`DELETE FROM "oauthAccessToken" WHERE ${forAgent}`),
      db.prepare(`DELETE FROM "oauthRefreshToken" WHERE ${forAgent}`),
      db.prepare(`DELETE FROM "oauthConsent" WHERE ${forAgent}`),
    ].map((statement) => statement.bind(userId, consent.clientId)),
  );
  return true;
}

/**
 * Whether the User still allows this agent. `/mcp` asks on every request,
 * because an access token is a JWT that stays valid until it expires, and a
 * disconnected agent has to stop at once (ADR 0019).
 */
export async function agentStillAllowed(
  db: D1Database,
  userId: string,
  clientId: string,
): Promise<boolean> {
  const row = await db
    .prepare(
      'SELECT 1 FROM "oauthConsent" WHERE "userId" = ? AND "clientId" = ? LIMIT 1',
    )
    .bind(userId, clientId)
    .first();
  return row !== null;
}

export interface BrowserSession {
  id: string;
  /** "Chrome on macOS", from the browser's User-Agent. */
  device: string;
  current: boolean;
  signedInAt: string;
  lastActiveAt: string;
}

/** The User's unexpired sessions, most recently active first. */
export async function listSessions(
  db: D1Database,
  userId: string,
  currentSessionId: string,
  now = new Date(),
): Promise<BrowserSession[]> {
  const { results } = await db
    .prepare(
      'SELECT "id", "userAgent", "createdAt", "updatedAt", "expiresAt" FROM "session" WHERE "userId" = ?',
    )
    .bind(userId)
    .all<{
      id: string;
      userAgent: string | null;
      createdAt: string | number;
      updatedAt: string | number;
      expiresAt: string | number;
    }>();
  return results
    .filter((r) => new Date(r.expiresAt) > now)
    .map((r) => ({
      id: r.id,
      device: describeUserAgent(r.userAgent),
      current: r.id === currentSessionId,
      signedInAt: toIso(r.createdAt),
      lastActiveAt: toIso(r.updatedAt),
    }))
    .sort((a, b) => b.lastActiveAt.localeCompare(a.lastActiveAt));
}

/** Signs one of the User's sessions out. `false` when they have no such session. */
export async function endSession(
  db: D1Database,
  userId: string,
  sessionId: string,
): Promise<boolean> {
  const { meta } = await db
    .prepare('DELETE FROM "session" WHERE "id" = ? AND "userId" = ?')
    .bind(sessionId, userId)
    .run();
  return meta.changes > 0;
}

const BROWSERS: [RegExp, string][] = [
  [/Edg\//, "Edge"],
  [/Firefox\/|FxiOS\//, "Firefox"],
  [/Chrome\/|CriOS\//, "Chrome"],
  [/Safari\//, "Safari"],
];

const SYSTEMS: [RegExp, string][] = [
  [/iPhone/, "iPhone"],
  [/iPad/, "iPad"],
  [/Android/, "Android"],
  [/Mac OS X|Macintosh/, "macOS"],
  [/Windows/, "Windows"],
  [/CrOS/, "ChromeOS"],
  [/Linux/, "Linux"],
];

/** "Chrome on macOS" from a User-Agent; "Unknown browser" when it names neither. */
export function describeUserAgent(userAgent: string | null): string {
  const ua = userAgent ?? "";
  const browser = BROWSERS.find(([pattern]) => pattern.test(ua))?.[1];
  const system = SYSTEMS.find(([pattern]) => pattern.test(ua))?.[1];
  if (browser && system) return `${browser} on ${system}`;
  return browser ?? system ?? "Unknown browser";
}
