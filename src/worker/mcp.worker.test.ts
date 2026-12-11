import { env } from "cloudflare:workers";
import {
  Client,
  StreamableHTTPClientTransport,
} from "@modelcontextprotocol/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TEST_EMAILS } from "../../test/emails";
import { getMockSender } from "./email/sender";
import type { WorkerEnv } from "./env";
import { createIdea, listIdeas } from "./ideas";
import { createApp } from "./index";
import {
  type JourneySummary,
  journeyState,
  listJourneys,
  loadJourney,
  saveAnswers,
  startJourney,
  worksheetState,
} from "./journeys";
import { addVersion, getVersion } from "./paths";
import { createProduct, getProduct, type Product } from "./products";
import { listTags, listTagsByIdea, setIdeaTags } from "./tags";

/**
 * Agents connecting over OAuth and `/mcp` (#278, docs/adr/0019). Every case
 * drives the Worker the way Claude Code does: discovery, an authorization
 * with a Client ID Metadata Document, the User's email-code sign-in and
 * consent, the token exchange, then MCP calls with the official client.
 */

const ORIGIN = "https://dreamport.test";
const CLIENT_ID = "https://claude.ai/oauth/claude-code-client-metadata";
const REDIRECT_URI = "http://127.0.0.1:33418/callback";
const CLIENT_METADATA = {
  client_id: CLIENT_ID,
  client_name: "Claude Code",
  redirect_uris: [REDIRECT_URI],
  grant_types: ["authorization_code", "refresh_token"],
  response_types: ["code"],
  token_endpoint_auth_method: "none",
};

const app = createApp({ verifyTurnstile: async () => true });

let ipCounter = 0;

/** A request to the Worker as if made to `origin`, from a fresh client IP. */
async function call(
  path: string,
  init: RequestInit = {},
  origin = ORIGIN,
  workerEnv: WorkerEnv = env,
): Promise<Response> {
  ipCounter += 1;
  const headers = new Headers(init.headers);
  headers.set("host", new URL(origin).host);
  headers.set("cf-connecting-ip", `203.0.113.${(ipCounter % 250) + 1}`);
  return app.fetch(
    new Request(new URL(path, origin), { ...init, headers }),
    workerEnv,
  );
}

function postJson(path: string, body: unknown, origin = ORIGIN, cookie = "") {
  return call(
    path,
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-turnstile-token": "tok",
        // A browser sends its Origin with the session cookie.
        ...(cookie ? { cookie, origin } : {}),
      },
      body: JSON.stringify(body),
    },
    origin,
  );
}

/** Every URL the Worker asked `fetch` for: only CIMD fetches anything. */
let fetched: string[] = [];

beforeEach(async () => {
  for (const table of ["rateLimit", "otpSendThrottle", "otpSendDaily"]) {
    await env.DB.prepare(`DELETE FROM "${table}"`).run();
  }
  fetched = [];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const url = new Request(input, init).url;
    fetched.push(url);
    if (url === CLIENT_ID) return Response.json(CLIENT_METADATA);
    return new Response("Not Found", { status: 404 });
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

function base64url(bytes: ArrayBuffer): string {
  return btoa(String.fromCharCode(...new Uint8Array(bytes)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function authorizeQuery(
  resource: string,
  challenge: string,
  clientId = CLIENT_ID,
) {
  return new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    redirect_uri: REDIRECT_URI,
    scope: "dreamport offline_access",
    state: "state-1",
    code_challenge: challenge,
    code_challenge_method: "S256",
    resource,
  });
}

interface Connection {
  accessToken: string;
  refreshToken: string;
  /** The browser's session cookie from signing in, as `name=value`. */
  cookie: string;
  /** Everything secret the flow handed around, for the logging check. */
  secrets: string[];
}

/**
 * Connect an agent as `email` against `origin`'s `/mcp`, through the same
 * requests Claude Code and the browser make.
 */
async function connect(email: string, origin = ORIGIN): Promise<Connection> {
  const verifier = `${crypto.randomUUID()}-${crypto.randomUUID()}`;
  const challenge = base64url(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)),
  );
  const resource = `${origin}/mcp`;

  const authorize = await call(
    `/api/auth/oauth2/authorize?${authorizeQuery(resource, challenge)}`,
    { redirect: "manual" },
    origin,
  );
  expect(authorize.status).toBe(302);
  const login = new URL(authorize.headers.get("location")!, origin);
  expect(login.pathname).toBe("/login");
  const loginQuery = login.search.slice(1);

  await postJson(
    "/api/auth/email-otp/send-verification-otp",
    { email, type: "sign-in", oauth_query: loginQuery },
    origin,
  );
  const otp = getMockSender()
    .sent.filter((e) => e.to === email)
    .at(-1)!.otp;
  const verified = await postJson(
    "/api/auth/sign-in/email-otp",
    { email, otp, oauth_query: loginQuery },
    origin,
  );
  expect(verified.status).toBe(200);
  const cookie = verified.headers
    .getSetCookie()
    .find((c) => c.includes("session_token="))!
    .split(";")[0];
  const consentPage = new URL(
    ((await verified.json()) as { url: string }).url,
    origin,
  );
  expect(consentPage.pathname).toBe("/consent");
  const consentQuery = consentPage.search.slice(1);

  const accepted = await postJson(
    "/api/auth/oauth2/consent",
    { accept: true, oauth_query: consentQuery },
    origin,
    cookie,
  );
  expect(accepted.status).toBe(200);
  const callback = new URL(((await accepted.json()) as { url: string }).url);
  const code = callback.searchParams.get("code")!;
  expect(code).toBeTruthy();

  const token = await call(
    "/api/auth/oauth2/token",
    {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: REDIRECT_URI,
        client_id: CLIENT_ID,
        code_verifier: verifier,
        resource,
      }),
    },
    origin,
  );
  expect(token.status).toBe(200);
  const tokens = (await token.json()) as {
    access_token: string;
    refresh_token: string;
  };
  return {
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token,
    cookie,
    secrets: [
      otp,
      cookie.split("=")[1],
      code,
      verifier,
      new URLSearchParams(loginQuery).get("sig")!,
      new URLSearchParams(consentQuery).get("sig")!,
      tokens.access_token,
      tokens.refresh_token,
    ],
  };
}

/** Call one of `/mcp`'s tools with the official MCP client. */
async function callTool(
  accessToken: string,
  name: string,
  args: Record<string, unknown> = {},
): Promise<{ text: string; isError: boolean }> {
  // Claude Code opens with 2026-07-28; `/mcp` refuses 2025-era clients.
  const client = new Client(
    { name: "dreamport-test", version: "0.0.0" },
    { versionNegotiation: { mode: { pin: "2026-07-28" } } },
  );
  const transport = new StreamableHTTPClientTransport(new URL("/mcp", ORIGIN), {
    fetch: async (input, init) => app.fetch(new Request(input, init), env),
    requestInit: { headers: { authorization: `Bearer ${accessToken}` } },
  });
  await client.connect(transport);
  try {
    const result = await client.callTool({ name, arguments: args });
    return {
      text: (result.content as { type: string; text: string }[])
        .map((c) => c.text)
        .join("\n"),
      isError: result.isError === true,
    };
  } finally {
    await client.close();
  }
}

async function whoami(accessToken: string): Promise<string> {
  return (await callTool(accessToken, "whoami")).text;
}

const mcpRequest = (authorization?: string) =>
  call("/mcp", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      ...(authorization ? { authorization } : {}),
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
  });

describe("/mcp", () => {
  it("answers 401 with a pointer to its metadata when there's no token", async () => {
    const res = await mcpRequest();

    expect(res.status).toBe(401);
    expect(res.headers.get("www-authenticate")).toContain(
      `resource_metadata="${ORIGIN}/.well-known/oauth-protected-resource/mcp"`,
    );
  });

  it("answers 401 to a token that isn't one", async () => {
    const res = await mcpRequest("Bearer not-a-token");

    expect(res.status).toBe(401);
  });

  it.each(["GET", "DELETE"])("answers 405 to %s", async (method) => {
    const res = await call("/mcp", { method });

    expect(res.status).toBe(405);
  });

  it("whoami answers with the User the token belongs to, and nobody else", async () => {
    const alice = await connect(TEST_EMAILS.agentAlice);
    const bob = await connect(TEST_EMAILS.agentBob);

    const asAlice = await whoami(alice.accessToken);
    const asBob = await whoami(bob.accessToken);

    expect(asAlice).toContain(TEST_EMAILS.agentAlice);
    expect(asAlice).not.toContain(TEST_EMAILS.agentBob);
    expect(asBob).toContain(TEST_EMAILS.agentBob);
    expect(asBob).not.toContain(TEST_EMAILS.agentAlice);
  });

  // Another deployment of the Worker (a staging preview, local dev) shares
  // nothing that makes its tokens good here: they name its own `/mcp`.
  it("refuses a token issued for another origin's /mcp", async () => {
    const elsewhere = await connect(
      TEST_EMAILS.agentAlice,
      "http://localhost:8787",
    );

    const res = await mcpRequest(`Bearer ${elsewhere.accessToken}`);

    expect(res.status).toBe(401);
  });

  it("logs none of the codes, cookies or tokens handed around", async () => {
    const logged: unknown[] = [];
    for (const level of ["log", "info", "warn", "error", "debug"] as const) {
      vi.spyOn(console, level).mockImplementation((...args) => {
        logged.push(...args);
      });
    }

    const { accessToken, secrets } = await connect(TEST_EMAILS.agentAlice);
    await whoami(accessToken);
    await mcpRequest(`Bearer ${accessToken}x`);

    const text = logged
      .map((x) =>
        x instanceof Error ? `${x.message} ${x.stack}` : JSON.stringify(x),
      )
      .join("\n");
    for (const secret of secrets) expect(text).not.toContain(secret);
  });
});

describe("discovery", () => {
  it.each([
    "/.well-known/oauth-protected-resource/mcp",
    "/.well-known/oauth-protected-resource",
  ])("%s names /mcp and its authorization server", async (path) => {
    const res = await call(path);

    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      resource: `${ORIGIN}/mcp`,
      authorization_servers: [`${ORIGIN}/api/auth`],
      scopes_supported: ["dreamport"],
    });
  });

  it("serves the authorization server's metadata at its RFC 8414 address", async () => {
    const res = await call("/.well-known/oauth-authorization-server/api/auth");

    expect(res.status).toBe(200);
    const metadata = (await res.json()) as Record<string, unknown>;
    expect(metadata).toMatchObject({
      issuer: `${ORIGIN}/api/auth`,
      authorization_endpoint: `${ORIGIN}/api/auth/oauth2/authorize`,
      token_endpoint: `${ORIGIN}/api/auth/oauth2/token`,
      client_id_metadata_document_supported: true,
    });
    expect(metadata).not.toHaveProperty("registration_endpoint");
  });

  it("names the host the request came in on", async () => {
    const res = await call(
      "/.well-known/oauth-protected-resource/mcp",
      {},
      "http://localhost:8787",
    );

    expect(await res.json()).toMatchObject({
      resource: "http://localhost:8787/mcp",
      authorization_servers: ["http://localhost:8787/api/auth"],
    });
  });
});

describe("an http request to a host that isn't loopback", () => {
  it("still names an https resource and issuer", async () => {
    const res = await call(
      "/.well-known/oauth-protected-resource/mcp",
      {},
      "http://dreamport.test",
    );

    expect(await res.json()).toMatchObject({
      resource: `${ORIGIN}/mcp`,
      authorization_servers: [`${ORIGIN}/api/auth`],
    });
  });
});

describe("client registration", () => {
  it.each([
    "https://evil.example/client-metadata",
    "https://claude.ai.evil.example/oauth/claude-code-client-metadata",
    "https://claude.ai:8443/oauth/claude-code-client-metadata",
    "https://user@claude.ai/oauth/claude-code-client-metadata",
  ])(
    "refuses a client_id off the whitelist without fetching it: %s",
    async (clientId) => {
      const res = await call(
        `/api/auth/oauth2/authorize?${authorizeQuery(`${ORIGIN}/mcp`, "x".repeat(43), clientId)}`,
        { redirect: "manual" },
      );

      expect(
        new URL(res.headers.get("location") ?? "/", ORIGIN).pathname,
      ).not.toBe("/login");
      expect(fetched).toEqual([]);
    },
  );

  it("refuses a whitelisted client whose document redirects", async () => {
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      fetched.push(new Request(input, init).url);
      return Response.redirect("https://evil.example/client-metadata", 302);
    });

    const res = await call(
      `/api/auth/oauth2/authorize?${authorizeQuery(`${ORIGIN}/mcp`, "x".repeat(43), `${CLIENT_ID}-moved`)}`,
      { redirect: "manual" },
    );

    expect(
      new URL(res.headers.get("location") ?? "/", ORIGIN).pathname,
    ).not.toBe("/login");
    expect(fetched).toEqual([`${CLIENT_ID}-moved`]);
  });

  it.each(["/api/auth/oauth2/register", "/api/auth/oauth2/create-client"])(
    "%s is off",
    async (path) => {
      const res = await postJson(path, {
        redirect_uris: [REDIRECT_URI],
        token_endpoint_auth_method: "none",
      });

      expect(res.status).toBe(404);
    },
  );
});

describe("with agents off", () => {
  const off = { ...env, AGENTS_ENABLED: undefined };

  it.each([
    ["POST", "/mcp"],
    ["GET", "/.well-known/oauth-protected-resource/mcp"],
    ["GET", "/.well-known/oauth-authorization-server/api/auth"],
    ["GET", "/api/auth/oauth2/authorize"],
  ])("%s %s answers 404", async (method, path) => {
    const res = await call(path, { method }, ORIGIN, off);

    expect(res.status).toBe(404);
  });
});

/** A signed-in browser's request to `/api/agents…`. */
function agentsApi(cookie: string, path = "", method = "GET") {
  return call(`/api/agents${path}`, {
    method,
    headers: { cookie, origin: ORIGIN },
  });
}

/** Swap a refresh token for new tokens, as Claude Code does on expiry. */
function refresh(refreshToken: string) {
  return call("/api/auth/oauth2/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
      client_id: CLIENT_ID,
      resource: `${ORIGIN}/mcp`,
    }),
  });
}

interface ListedAgent {
  id: string;
  name: string;
  lastActiveAt: string;
}

/** An agent signing itself out: RFC 7009 revocation of its refresh token. */
function revokeOwnToken(refreshToken: string) {
  return call("/api/auth/oauth2/revoke", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      token: refreshToken,
      token_type_hint: "refresh_token",
      client_id: CLIENT_ID,
    }),
  });
}

async function consentsFor(email: string) {
  const row = await env.DB.prepare(
    'SELECT COUNT(*) AS n FROM "oauthConsent" JOIN "user" ON "user"."id" = "oauthConsent"."userId" WHERE "user"."email" = ?',
  )
    .bind(email)
    .first<{ n: number }>();
  return row!.n;
}

/** Consents outlive a test: a second connect would skip the consent page. */
async function forgetAgents() {
  for (const table of [
    "oauthAccessToken",
    "oauthRefreshToken",
    "oauthConsent",
  ]) {
    await env.DB.prepare(`DELETE FROM "${table}"`).run();
  }
}

describe("connected agents (#279)", () => {
  beforeEach(forgetAgents);

  it("lists the User's agent by name, with when it was last active", async () => {
    const carol = await connect(TEST_EMAILS.agentCarol);

    const res = await agentsApi(carol.cookie);

    expect(res.status).toBe(200);
    const { agents } = (await res.json()) as { agents: ListedAgent[] };
    expect(agents).toHaveLength(1);
    expect(agents[0].name).toBe("Claude Code");
    expect(Number.isNaN(Date.parse(agents[0].lastActiveAt))).toBe(false);
  });

  it("drops an agent that signed itself out, and asks the User again next time", async () => {
    const carol = await connect(TEST_EMAILS.agentCarol);
    expect((await revokeOwnToken(carol.refreshToken)).ok).toBe(true);

    const { agents } = (await (await agentsApi(carol.cookie)).json()) as {
      agents: ListedAgent[];
    };

    expect(agents).toEqual([]);
    expect(await consentsFor(TEST_EMAILS.agentCarol)).toBe(0);
    // connect() expects the consent page, which an existing consent skips.
    await connect(TEST_EMAILS.agentCarol);
  });

  it("drops an agent left unused until its access lapsed", async () => {
    const carol = await connect(TEST_EMAILS.agentCarol);
    const longAgo = new Date(
      Date.now() - 31 * 24 * 60 * 60 * 1000,
    ).toISOString();
    await env.DB.prepare('UPDATE "oauthRefreshToken" SET "expiresAt" = ?')
      .bind(longAgo)
      .run();
    await env.DB.prepare(
      'UPDATE "oauthConsent" SET "createdAt" = ?, "updatedAt" = ?',
    )
      .bind(longAgo, longAgo)
      .run();

    const { agents } = (await (await agentsApi(carol.cookie)).json()) as {
      agents: ListedAgent[];
    };

    expect(agents).toEqual([]);
    expect(await consentsFor(TEST_EMAILS.agentCarol)).toBe(0);
  });

  it("cuts a disconnected agent off at once, though its token hasn't expired", async () => {
    const carol = await connect(TEST_EMAILS.agentCarol);
    expect(await whoami(carol.accessToken)).toContain(TEST_EMAILS.agentCarol);
    const { agents } = (await (await agentsApi(carol.cookie)).json()) as {
      agents: ListedAgent[];
    };

    const res = await agentsApi(carol.cookie, `/${agents[0].id}`, "DELETE");

    expect(res.status).toBe(204);
    const after = await mcpRequest(`Bearer ${carol.accessToken}`);
    expect(after.status).toBe(401);
    expect(after.headers.get("www-authenticate")).toContain(
      `resource_metadata="${ORIGIN}/.well-known/oauth-protected-resource/mcp"`,
    );
    expect((await refresh(carol.refreshToken)).ok).toBe(false);
    const listed = (await (await agentsApi(carol.cookie)).json()) as {
      agents: ListedAgent[];
    };
    expect(listed.agents).toEqual([]);
  });

  it("never shows or disconnects another User's agent", async () => {
    const carol = await connect(TEST_EMAILS.agentCarol);
    const dave = await connect(TEST_EMAILS.agentDave);
    const { agents } = (await (await agentsApi(carol.cookie)).json()) as {
      agents: ListedAgent[];
    };
    const carolsAgent = agents[0].id;

    const daves = (await (await agentsApi(dave.cookie)).json()) as {
      agents: ListedAgent[];
    };
    const res = await agentsApi(dave.cookie, `/${carolsAgent}`, "DELETE");

    expect(daves.agents.map((a) => a.id)).not.toContain(carolsAgent);
    expect(res.status).toBe(404);
    expect(await whoami(carol.accessToken)).toContain(TEST_EMAILS.agentCarol);
  });

  it("needs a signed-in browser", async () => {
    const res = await call("/api/agents");

    expect(res.status).toBe(401);
  });
});

async function userIdOf(email: string): Promise<string> {
  const row = await env.DB.prepare('SELECT "id" FROM "user" WHERE "email" = ?')
    .bind(email)
    .first<{ id: string }>();
  if (!row) throw new Error(`no User ${email}`);
  return row.id;
}

async function productOf(userId: string, name: string) {
  const { id } = await createProduct(env.DB, userId, name);
  const product = await getProduct(env.DB, userId, id);
  if (!product) throw new Error("the Product just made isn't there");
  return product;
}

/**
 * A Path of `userId`'s own with one published, Open version holding one
 * Milestone and one Task. Raw SQL, like `paths.worker.test.ts`.
 */
async function pathOf(userId: string, name: string) {
  const id = crypto.randomUUID();
  const versionId = crypto.randomUUID();
  const milestoneId = crypto.randomUUID();
  const taskId = crypto.randomUUID();
  const now = new Date().toISOString();
  await env.DB.batch([
    env.DB.prepare(
      'INSERT INTO "paths" ("id", "userId", "createdAt") VALUES (?, ?, ?)',
    ).bind(id, userId, now),
    env.DB.prepare(
      'INSERT INTO "path_versions" ("id", "pathId", "number", "name", "description", "savedAt", "published") VALUES (?, ?, 1, ?, ?, ?, 1)',
    ).bind(versionId, id, name, `About ${name}`, now),
    env.DB.prepare(
      'INSERT INTO "milestones" ("id", "versionId", "position", "name", "description", "doneWhen", "outcome") VALUES (?, ?, 1, ?, ?, ?, ?)',
    ).bind(
      milestoneId,
      versionId,
      `${name} Milestone`,
      "Do the thing.",
      "The thing is done.",
      "A done thing",
    ),
    env.DB.prepare('INSERT INTO "tasks" ("id", "title") VALUES (?, ?)').bind(
      taskId,
      `${name} Task`,
    ),
    env.DB.prepare(
      'INSERT INTO "milestone_tasks" ("milestoneId", "taskId", "position") VALUES (?, ?, 1)',
    ).bind(milestoneId, taskId),
  ]);
  const version = await getVersion(env.DB, userId, versionId);
  if (!version) throw new Error("the version just made isn't there");
  return { id, version, taskId };
}

/** A second published version, with one Milestone, of `pathOf`'s Path `pathId`. */
async function secondVersionOf(userId: string, pathId: string) {
  const versionId = crypto.randomUUID();
  await env.DB.batch([
    env.DB.prepare(
      'INSERT INTO "path_versions" ("id", "pathId", "number", "name", "description", "savedAt", "published") VALUES (?, ?, 2, ?, ?, ?, 1)',
    ).bind(
      versionId,
      pathId,
      "Version 2",
      "About version 2",
      new Date().toISOString(),
    ),
    env.DB.prepare(
      'INSERT INTO "milestones" ("id", "versionId", "position", "name", "description", "doneWhen", "outcome") VALUES (?, ?, 1, ?, ?, ?, ?)',
    ).bind(
      crypto.randomUUID(),
      versionId,
      "Version 2 Milestone",
      "Do the thing again.",
      "The thing is done again.",
      "A twice-done thing",
    ),
  ]);
  const version = await getVersion(env.DB, userId, versionId);
  if (!version) throw new Error("the version just made isn't there");
  return version;
}

async function json<T>(
  accessToken: string,
  name: string,
  args: Record<string, unknown> = {},
): Promise<T> {
  const { text, isError } = await callTool(accessToken, name, args);
  expect(isError, text).toBe(false);
  return JSON.parse(text) as T;
}

/** Alice and Bob, each connected, with a Product, an Idea, a Path of their own and a Journey. */
async function aliceAndBob() {
  const suffix = crypto.randomUUID().slice(0, 8);
  const alice = await connect(TEST_EMAILS.agentAlice);
  const bob = await connect(TEST_EMAILS.agentBob);
  const aliceId = await userIdOf(TEST_EMAILS.agentAlice);
  const bobId = await userIdOf(TEST_EMAILS.agentBob);

  const [tag] = await listTags(env.DB);
  const aliceProduct = await productOf(aliceId, `Alice's bakery ${suffix}`);
  const aliceIdea = await createIdea(env.DB, aliceProduct, "Sourdough club");
  await setIdeaTags(env.DB, aliceProduct, aliceIdea.id, [tag]);
  const dreamSequence = await getVersion(env.DB, aliceId, "starter");
  if (!dreamSequence) throw new Error("Dream Sequence is not seeded");
  const aliceJourney = await startJourney(env.DB, aliceProduct, dreamSequence);
  const alicePath = await pathOf(aliceId, `Alice's Path ${suffix}`);

  const bobProduct = await productOf(bobId, `Bob's secret ${suffix}`);
  const bobIdea = await createIdea(env.DB, bobProduct, `Bob's idea ${suffix}`);
  const bobPath = await pathOf(bobId, `Bob's Path ${suffix}`);
  const bobJourney = await startJourney(env.DB, bobProduct, bobPath.version);
  const bobUnadded = await pathOf(bobId, `Bob's other Path ${suffix}`);

  return {
    alice: { ...alice, product: aliceProduct, idea: aliceIdea, tag },
    aliceJourney,
    alicePath,
    bob: { ...bob, product: bobProduct, idea: bobIdea },
    aliceId,
    bobPath,
    bobJourney,
    bobUnadded,
  };
}

describe("reading the User's data (#274)", () => {
  beforeEach(forgetAgents);

  it("lists the User's Products and nobody else's", async () => {
    const { alice, bob } = await aliceAndBob();

    const { products } = await json<{
      products: { id: string; name: string }[];
    }>(alice.accessToken, "list_products");

    const names = products.map((p) => p.name);
    expect(names).toContain(alice.product.name);
    expect(names).not.toContain(bob.product.name);
  });

  it("reads one of the User's Products with its Ideas, their Tags, and its Journeys", async () => {
    const { alice } = await aliceAndBob();

    const result = await json<{
      product: { name: string };
      ideas: { name: string; tags: string[] }[];
      journeys: { pathName: string; currentMilestoneName: string }[];
    }>(alice.accessToken, "get_product", { productId: alice.product.id });

    expect(result.product.name).toBe(alice.product.name);
    expect(result.ideas).toEqual([
      expect.objectContaining({ name: "Sourdough club", tags: [alice.tag] }),
    ]);
    expect(result.journeys).toEqual([
      expect.objectContaining({
        pathName: "Dream Sequence",
        currentMilestoneName: "Rough One-Pager",
        status: "in-progress",
      }),
    ]);
  });

  it("reads one of the User's Journeys: its Milestones, where it stands, and its Tasks", async () => {
    const { alice, aliceJourney } = await aliceAndBob();

    const result = await json<{
      journey: { currentMilestoneId: string };
      path: { id: string; milestones: { id: string }[] };
      tasks: { title: string; done: boolean }[];
      worksheets: { name: string }[];
    }>(alice.accessToken, "get_journey", {
      productId: alice.product.id,
      journeyId: aliceJourney.journeyId,
    });

    expect(result.path.id).toBe("starter");
    expect(result.journey.currentMilestoneId).toBe("rough-one-pager");
    expect(result.tasks.length).toBeGreaterThan(0);
    expect(result.tasks.every((t) => !t.done)).toBe(true);
    expect(result.worksheets.map((w) => w.name)).toContain("Product Summary");
  });

  it("lists every Path version the User holds: Dream Sequence, their own, and their copies", async () => {
    const { alice, aliceId, alicePath, bobPath, bobUnadded } =
      await aliceAndBob();
    expect(await addVersion(env.DB, aliceId, bobPath.id, 1)).toEqual({
      ok: true,
      added: true,
    });

    const { versions } = await json<{
      versions: { id: string; name: string; owner: string }[];
    }>(alice.accessToken, "list_paths");

    const byName = new Map(versions.map((v) => [v.name, v]));
    expect(byName.get("Dream Sequence")).toMatchObject({
      id: "starter",
      owner: "dreamport",
    });
    expect(byName.get(alicePath.version.name)).toMatchObject({
      id: alicePath.version.id,
      owner: "user",
    });
    // The copy is Alice's own row, not Bob's version.
    expect(byName.get(bobPath.version.name)).toMatchObject({ owner: "added" });
    expect(byName.get(bobPath.version.name)?.id).not.toBe(bobPath.version.id);
    expect(byName.has(bobUnadded.version.name)).toBe(false);
  });

  it("reads a Path version the User holds, with each Milestone's Tasks and Worksheets", async () => {
    const { alice } = await aliceAndBob();

    const version = await json<{
      name: string;
      milestones: {
        id: string;
        name: string;
        doneWhen: string;
        tasks: { title: string }[];
        worksheetIds: string[];
      }[];
      worksheets: {
        id: string;
        name: string;
        fields: { name: string; prompt: string }[];
      }[];
    }>(alice.accessToken, "get_path_version", { versionId: "starter" });

    expect(version.name).toBe("Dream Sequence");
    const [first] = version.milestones;
    expect(first).toMatchObject({ id: "rough-one-pager" });
    expect(first.doneWhen).not.toBe("");
    expect(first.tasks.length).toBeGreaterThan(0);
    const summary = version.worksheets.find(
      (w) => w.name === "Product Summary",
    );
    expect(summary?.fields.length).toBeGreaterThan(0);
    expect(first.worksheetIds).toContain(summary?.id);
  });

  it("can't read another User's Product, Journey or Path version", async () => {
    const { alice, bob, bobPath, bobJourney } = await aliceAndBob();

    const product = await callTool(alice.accessToken, "get_product", {
      productId: bob.product.id,
    });
    const journey = await callTool(alice.accessToken, "get_journey", {
      productId: bob.product.id,
      journeyId: bobJourney.journeyId,
    });
    const version = await callTool(alice.accessToken, "get_path_version", {
      versionId: bobPath.version.id,
    });

    for (const result of [product, journey, version]) {
      expect(result.isError).toBe(true);
      expect(result.text).not.toContain(bob.product.name);
      expect(result.text).not.toContain(bobPath.version.name);
    }
  });
});

/** What the app's own pages read: a signed-in browser's GET under a Product. */
async function dashboard<T>(
  cookie: string,
  productId: string,
  path: string,
): Promise<T> {
  const res = await call(`/api/products/${productId}${path}`, {
    headers: { cookie },
  });
  expect(res.status).toBe(200);
  return (await res.json()) as T;
}

/** What the dashboard's Products list reads. */
async function productsPage(cookie: string) {
  const res = await call("/api/products", { headers: { cookie } });
  expect(res.status).toBe(200);
  return ((await res.json()) as { products: Product[] }).products;
}

type JourneysPage = { journeys: JourneySummary[] };
type StartedJourney = {
  journeyId: string;
  started: boolean;
  journey: { currentMilestoneId: string };
  path: { milestones: { id: string; name: string }[] };
  tasks: { id: string; done: boolean }[];
};
type JourneyPage = {
  journey: { currentMilestoneId: string };
  path: { milestones: { id: string }[] };
  tasks: { id: string; done: boolean }[];
};
type IdeasPage = { ideas: { id: string; name: string; tags: string[] }[] };
type WorksheetPage = { answers: Record<string, string> };

describe("changing the User's data (#275)", () => {
  beforeEach(forgetAgents);

  it("creates a Product, with or without a description, and only its User's Products page lists it", async () => {
    const { alice, bob } = await aliceAndBob();

    const { product: plain } = await json<{ product: { id: string } }>(
      alice.accessToken,
      "create_product",
      { name: "  Rye delivery  " },
    );
    const { product: described } = await json<{ product: { id: string } }>(
      alice.accessToken,
      "create_product",
      { name: "Bread by bike", description: "  Loaves by cargo bike.  " },
    );

    const alices = await productsPage(alice.cookie);
    expect(alices.find((p) => p.id === plain.id)).toEqual({
      ...plain,
      name: "Rye delivery",
      description: null,
    });
    expect(alices.find((p) => p.id === described.id)).toEqual({
      ...described,
      name: "Bread by bike",
      description: "Loaves by cargo bike.",
    });
    const bobs = (await productsPage(bob.cookie)).map((p) => p.id);
    expect(bobs).not.toContain(plain.id);
    expect(bobs).not.toContain(described.id);
  });

  it("refuses a blank or over-long name, or an over-long description, creating nothing", async () => {
    const { alice } = await aliceAndBob();
    const before = await productsPage(alice.cookie);

    const refusals = await Promise.all(
      [
        { name: "   " },
        { name: "x".repeat(201) },
        { name: "Too much to say", description: "x".repeat(2001) },
      ].map((args) => callTool(alice.accessToken, "create_product", args)),
    );

    expect(refusals).toEqual([
      {
        isError: true,
        text: "A Product's name can't be blank or longer than 200 characters.",
      },
      {
        isError: true,
        text: "A Product's name can't be blank or longer than 200 characters.",
      },
      {
        isError: true,
        text: "A Product's description can't be longer than 2000 characters.",
      },
    ]);
    expect(await productsPage(alice.cookie)).toHaveLength(before.length);
  });

  it("starts Dream Sequence on a new Product at Milestone 1, and a repeat start gives back the same Journey", async () => {
    const { alice } = await aliceAndBob();
    const { product } = await json<{ product: { id: string } }>(
      alice.accessToken,
      "create_product",
      { name: "Bread by bike" },
    );
    const start = { productId: product.id, versionId: "starter" };

    const first = await json<StartedJourney>(
      alice.accessToken,
      "start_journey",
      start,
    );
    const [milestone1] = first.path.milestones;
    expect(first.started).toBe(true);
    expect(first.journey.currentMilestoneId).toBe(milestone1.id);
    expect(first.tasks.length).toBeGreaterThan(0);
    const page = await dashboard<JourneysPage>(
      alice.cookie,
      product.id,
      "/journeys",
    );
    expect(page.journeys).toEqual([
      expect.objectContaining({
        id: first.journeyId,
        currentMilestoneName: milestone1.name,
        status: "in-progress",
      }),
    ]);

    const again = await json<StartedJourney>(
      alice.accessToken,
      "start_journey",
      start,
    );
    expect(again.journeyId).toBe(first.journeyId);
    expect(again.started).toBe(false);
    expect(
      (await dashboard<JourneysPage>(alice.cookie, product.id, "/journeys"))
        .journeys,
    ).toHaveLength(1);
  });

  it("refuses to start another version of a Path the Product already has a Journey in progress on, naming that Journey", async () => {
    const { alice, aliceId, alicePath } = await aliceAndBob();
    const { journeyId } = await json<StartedJourney>(
      alice.accessToken,
      "start_journey",
      { productId: alice.product.id, versionId: alicePath.version.id },
    );
    const version2 = await secondVersionOf(aliceId, alicePath.id);
    const before = await listJourneys(env.DB, alice.product);

    expect(
      await callTool(alice.accessToken, "start_journey", {
        productId: alice.product.id,
        versionId: version2.id,
      }),
    ).toEqual({
      isError: true,
      text: `This Product already has a Journey in progress on another version of this Path: ${journeyId}.`,
    });
    expect(await listJourneys(env.DB, alice.product)).toEqual(before);
  });

  it("Advances and Returns a Journey, and the Journey page shows where it stands", async () => {
    const { alice, aliceJourney } = await aliceAndBob();
    const journey = {
      productId: alice.product.id,
      journeyId: aliceJourney.journeyId,
    };
    const page = () =>
      dashboard<JourneyPage>(
        alice.cookie,
        alice.product.id,
        `/journeys/${aliceJourney.journeyId}`,
      );
    const [first, second] = (await page()).path.milestones;

    await json(alice.accessToken, "advance_journey", journey);
    expect((await page()).journey.currentMilestoneId).toBe(second.id);

    await json(alice.accessToken, "return_journey", journey);
    expect((await page()).journey.currentMilestoneId).toBe(first.id);
  });

  it("checks a Task off and unchecks it", async () => {
    const { alice, aliceJourney } = await aliceAndBob();
    const page = () =>
      dashboard<JourneyPage>(
        alice.cookie,
        alice.product.id,
        `/journeys/${aliceJourney.journeyId}`,
      );
    const [task] = (await page()).tasks;
    const setDone = (done: boolean) =>
      json(alice.accessToken, "set_task_done", {
        productId: alice.product.id,
        journeyId: aliceJourney.journeyId,
        taskId: task.id,
        done,
      });

    await setDone(true);
    expect((await page()).tasks.find((t) => t.id === task.id)?.done).toBe(true);

    await setDone(false);
    expect((await page()).tasks.find((t) => t.id === task.id)?.done).toBe(
      false,
    );
  });

  it("fills in only the Worksheet fields named, clears one given as blank, and saves nothing for an unknown field", async () => {
    const { alice, aliceJourney } = await aliceAndBob();
    const where = {
      productId: alice.product.id,
      journeyId: aliceJourney.journeyId,
      worksheetId: "product-summary",
    };
    const saved = async () =>
      (
        await dashboard<WorksheetPage>(
          alice.cookie,
          alice.product.id,
          `/journeys/${aliceJourney.journeyId}/worksheets/product-summary`,
        )
      ).answers;

    await json(alice.accessToken, "fill_worksheet", {
      ...where,
      answers: { problem: "Stale bread", customer: "Home bakers" },
    });
    await json(alice.accessToken, "fill_worksheet", {
      ...where,
      answers: { customer: "  Busy parents  " },
    });
    expect(await saved()).toEqual({
      problem: "Stale bread",
      customer: "Busy parents",
    });

    await json(alice.accessToken, "fill_worksheet", {
      ...where,
      answers: { problem: "" },
    });
    expect(await saved()).toEqual({ customer: "Busy parents" });

    const unknown = await callTool(alice.accessToken, "fill_worksheet", {
      ...where,
      answers: { problem: "Mould", favouriteColour: "Blue" },
    });
    expect(unknown.isError).toBe(true);
    expect(await saved()).toEqual({ customer: "Busy parents" });
  });

  it("adds an Idea with Tags", async () => {
    const { alice } = await aliceAndBob();
    const [first, second] = await listTags(env.DB);

    const { idea } = await json<{ idea: { id: string } }>(
      alice.accessToken,
      "add_idea",
      {
        productId: alice.product.id,
        name: "  Rye week  ",
        tags: [second, first],
      },
    );

    const { ideas } = await dashboard<IdeasPage>(
      alice.cookie,
      alice.product.id,
      "/ideas",
    );
    expect(ideas.find((i) => i.id === idea.id)).toMatchObject({
      name: "Rye week",
      tags: [first, second].sort(),
    });
  });

  it("renames an Idea and replaces its Tags", async () => {
    const { alice } = await aliceAndBob();
    const replacement = (await listTags(env.DB)).find((t) => t !== alice.tag)!;
    const page = async () =>
      (await dashboard<IdeasPage>(alice.cookie, alice.product.id, "/ideas"))
        .ideas;
    const update = (args: Record<string, unknown>) =>
      json(alice.accessToken, "update_idea", {
        productId: alice.product.id,
        ideaId: alice.idea.id,
        ...args,
      });

    await update({ name: "Sourdough subscription" });
    expect(await page()).toEqual([
      expect.objectContaining({
        name: "Sourdough subscription",
        tags: [alice.tag],
      }),
    ]);

    await update({ tags: [replacement] });
    expect(await page()).toEqual([
      expect.objectContaining({
        name: "Sourdough subscription",
        tags: [replacement],
      }),
    ]);
  });

  it("refuses a Tag that isn't in Dreamport's set, changing nothing", async () => {
    const { alice } = await aliceAndBob();
    const before = await dashboard<IdeasPage>(
      alice.cookie,
      alice.product.id,
      "/ideas",
    );

    const add = await callTool(alice.accessToken, "add_idea", {
      productId: alice.product.id,
      name: "Croissant pop-up",
      tags: ["Hardware"],
    });
    const update = await callTool(alice.accessToken, "update_idea", {
      productId: alice.product.id,
      ideaId: alice.idea.id,
      name: "Renamed anyway",
      tags: ["Hardware"],
    });

    for (const result of [add, update]) {
      expect(result.isError).toBe(true);
      expect(result.text).toContain("Hardware");
    }
    expect(
      await dashboard<IdeasPage>(alice.cookie, alice.product.id, "/ideas"),
    ).toEqual(before);
  });

  it("can't change another User's Product, Journey or Idea, nor start a Journey on another User's Product or Path version", async () => {
    const { alice, aliceJourney, bob, bobPath, bobJourney, bobUnadded } =
      await aliceAndBob();
    const bobId = await userIdOf(TEST_EMAILS.agentBob);
    const bobStarted = await loadJourney(
      env.DB,
      bob.product,
      bobJourney.journeyId,
    );
    if (!bobStarted) throw new Error("Bob's Journey isn't there");
    await saveAnswers(env.DB, bobStarted, "product-summary", {
      problem: `Bob's problem`,
    });
    const bobsData = async () => ({
      ideas: await listIdeas(env.DB, bob.product),
      tags: [...(await listTagsByIdea(env.DB, bob.product))],
      journey: await journeyState(env.DB, bobStarted),
      worksheet: await worksheetState(env.DB, bobStarted, "product-summary"),
      product: await getProduct(env.DB, bobId, bob.product.id),
      journeys: await listJourneys(env.DB, bob.product),
      alicesJourneys: await listJourneys(env.DB, alice.product),
    });
    const before = await bobsData();

    // Bob's own ids, and Bob's ids under Alice's own Product and Journey.
    const journeys = [
      { productId: bob.product.id, journeyId: bobJourney.journeyId },
      { productId: alice.product.id, journeyId: bobJourney.journeyId },
    ];
    const calls: [string, Record<string, unknown>][] = [
      ...journeys.flatMap((journey): [string, Record<string, unknown>][] => [
        ["advance_journey", journey],
        ["return_journey", journey],
        ["set_task_done", { ...journey, taskId: bobPath.taskId, done: true }],
        ["get_worksheet", { ...journey, worksheetId: "product-summary" }],
        [
          "fill_worksheet",
          {
            ...journey,
            worksheetId: "product-summary",
            answers: { problem: "Alice was here" },
          },
        ],
      ]),
      [
        "set_task_done",
        {
          productId: alice.product.id,
          journeyId: aliceJourney.journeyId,
          taskId: bobPath.taskId,
          done: true,
        },
      ],
      ["start_journey", { productId: bob.product.id, versionId: "starter" }],
      [
        "start_journey",
        { productId: alice.product.id, versionId: bobUnadded.version.id },
      ],
      ["add_idea", { productId: bob.product.id, name: "Alice was here" }],
      ...[bob.product.id, alice.product.id].map(
        (productId): [string, Record<string, unknown>] => [
          "update_idea",
          {
            productId,
            ideaId: bob.idea.id,
            name: "Alice was here",
            tags: [alice.tag],
          },
        ],
      ),
    ];

    for (const [name, args] of calls) {
      const result = await callTool(alice.accessToken, name, args);
      expect(result.isError, `${name} ${JSON.stringify(args)}`).toBe(true);
      for (const secret of [
        bob.product.name,
        bob.idea.name,
        bobPath.version.name,
        "Bob's problem",
      ]) {
        expect(result.text).not.toContain(secret);
      }
    }
    expect(await bobsData()).toEqual(before);
  });
});
