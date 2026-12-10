/**
 * What can act as a User (#279): the agents they've authorized over OAuth
 * (docs/adr/0019) and the browsers they're signed in on. Settings lists both
 * and ends either one.
 */

/** Better Auth stores a date as text or as epoch milliseconds. */
const toIso = (value: string | number) => new Date(value).toISOString();

export interface ConnectedAgent {
  /** The consent's id: one per agent the User has allowed. */
  id: string;
  name: string;
  /** When it last got fresh tokens: about hourly while it's in use. */
  lastActiveAt: string;
}

/** How long an access token lasts: Better Auth's default, `accessTokenExpiresIn`. */
const ACCESS_TOKEN_LIFETIME_MS = 60 * 60 * 1000;

/**
 * The agents that still have access to the User's account (#279). An agent
 * has access while it holds a refresh token that's neither revoked nor
 * expired (or, for one that never asked for a refresh token, for its first
 * access token's hour). An agent that signed itself out, or went unused until
 * its refresh token expired, has given up its access: its consent is deleted
 * here, so it has to ask the User again, the way Google drops an app that
 * revokes its own token.
 */
export async function listAgents(
  db: D1Database,
  userId: string,
  now = new Date(),
): Promise<ConnectedAgent[]> {
  const [consents, tokens] = await Promise.all([
    db
      .prepare(
        `SELECT "oauthConsent"."id", "oauthConsent"."clientId", "oauthClient"."name", "oauthConsent"."updatedAt"
         FROM "oauthConsent"
         JOIN "oauthClient" ON "oauthClient"."clientId" = "oauthConsent"."clientId"
         WHERE "oauthConsent"."userId" = ?
         ORDER BY "oauthConsent"."createdAt" ASC`,
      )
      .bind(userId)
      .all<{
        id: string;
        clientId: string;
        name: string | null;
        updatedAt: string | number;
      }>(),
    db
      .prepare(
        'SELECT "clientId", "createdAt", "expiresAt", "revoked" FROM "oauthRefreshToken" WHERE "userId" = ?',
      )
      .bind(userId)
      .all<{
        clientId: string;
        createdAt: string | number;
        expiresAt: string | number;
        revoked: string | number | null;
      }>(),
  ]);

  const agents: ConnectedAgent[] = [];
  for (const consent of consents.results) {
    const own = tokens.results.filter((t) => t.clientId === consent.clientId);
    const live = own.filter(
      (t) => t.revoked === null && new Date(t.expiresAt) > now,
    );
    const consentedAt = new Date(consent.updatedAt);
    const stillInFirstHour =
      own.length === 0 &&
      now.getTime() - consentedAt.getTime() < ACCESS_TOKEN_LIFETIME_MS;
    if (live.length === 0 && !stillInFirstHour) {
      await revokeAgent(db, userId, consent.id);
      continue;
    }
    const lastActive = Math.max(
      consentedAt.getTime(),
      ...own.map((t) => new Date(t.createdAt).getTime()),
    );
    agents.push({
      id: consent.id,
      name: consent.name ?? "An agent",
      lastActiveAt: new Date(lastActive).toISOString(),
    });
  }
  return agents;
}

/**
 * Takes back the User's consent for one agent and every token it holds, so
 * it has to sign in again. `false` when the User has no such consent.
 */
export async function revokeAgent(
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
