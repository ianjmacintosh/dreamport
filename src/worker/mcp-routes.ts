import { requireMcpAuth } from "@better-auth/mcp";
import { createMcpHandler } from "@modelcontextprotocol/server";
import type { Context } from "hono";

import { agentStillAllowed } from "./access";
import { AGENT_SCOPE, agentsEnabled, MCP_PATH, requestOrigin } from "./agents";
import { createAuth } from "./auth";
import type { WorkerEnv } from "./env";
import { mcpServer } from "./mcp-tools";

// The MCP server agents call (#278, docs/adr/0019), and the documents they
// discover it and its authorization server from. Mounted outside `/api/*`, so
// the Origin check there doesn't apply: agents send no `Origin`.

type AgentContext = Context<{ Bindings: WorkerEnv }>;

/** The OAuth discovery documents, which Better Auth's plugins serve. */
export const WELL_KNOWN_PATHS = [
  "/.well-known/oauth-protected-resource",
  `/.well-known/oauth-protected-resource${MCP_PATH}`,
  "/.well-known/oauth-authorization-server/api/auth",
] as const;

function agentOrigin(c: AgentContext): string | null {
  return agentsEnabled(c.env) ? requestOrigin(c.req.raw) : null;
}

const notFound = (c: AgentContext) => c.json({ error: "Not found" }, 404);

export function wellKnown(c: AgentContext) {
  if (!agentOrigin(c)) return notFound(c);
  return createAuth(c.env, c.req.raw).handler(c.req.raw);
}

/**
 * `POST /mcp`. An unauthenticated request gets a 401 whose `WWW-Authenticate`
 * points at the protected resource metadata, which is how a client finds out
 * where to sign in.
 */
export function mcpPost(c: AgentContext) {
  const origin = agentOrigin(c);
  if (!origin) return notFound(c);
  const protectedHandler = requireMcpAuth(
    createAuth(c.env, c.req.raw),
    async (request, claims) => {
      const userId = String(claims.sub);
      const clientId = String(claims.client_id ?? claims.azp);
      // The token checked out, but it's a JWT that outlives a disconnect:
      // ask D1 whether the User still allows this agent (#279, ADR 0019).
      if (!(await agentStillAllowed(c.env.DB, userId, clientId))) {
        return disconnected(origin);
      }
      return createMcpHandler(() => mcpServer(c.env, userId), {
        legacy: "reject",
      }).fetch(request);
    },
    { resource: `${origin}${MCP_PATH}`, requiredScopes: [AGENT_SCOPE] },
  );
  return protectedHandler(c.req.raw);
}

/**
 * The answer to a disconnected agent: the same 401 an expired token gets,
 * so the client goes back through sign-in and consent.
 */
function disconnected(origin: string): Response {
  return Response.json(
    {
      jsonrpc: "2.0",
      error: { code: -32001, message: "This agent was disconnected" },
      id: null,
    },
    {
      status: 401,
      headers: {
        "WWW-Authenticate": `Bearer error="invalid_token", error_description="This agent was disconnected", resource_metadata="${origin}/.well-known/oauth-protected-resource${MCP_PATH}"`,
      },
    },
  );
}

/** The server is stateless, so there's no stream to open or session to end. */
export function mcpMethodNotAllowed(c: AgentContext) {
  if (!agentOrigin(c)) return notFound(c);
  return c.body(null, 405, { Allow: "POST" });
}
