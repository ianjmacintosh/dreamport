import { requireMcpAuth } from "@better-auth/mcp";
import { createMcpHandler, McpServer } from "@modelcontextprotocol/server";
import type { Context } from "hono";

import { AGENT_SCOPE, agentsEnabled, MCP_PATH, requestOrigin } from "./agents";
import { createAuth } from "./auth";
import type { WorkerEnv } from "./env";

/**
 * The MCP server agents call (#278, docs/adr/0019), and the documents they
 * discover it and its authorization server from. Mounted outside `/api/*`, so
 * the Origin check there doesn't apply: agents send no `Origin`. Each request
 * proves itself with an access token instead.
 */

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
    (request, claims) =>
      createMcpHandler(() => mcpServer(c.env, String(claims.sub)), {
        legacy: "reject",
      }).fetch(request),
    { resource: `${origin}${MCP_PATH}`, requiredScopes: [AGENT_SCOPE] },
  );
  return protectedHandler(c.req.raw);
}

/** The server is stateless, so there's no stream to open or session to end. */
export function mcpMethodNotAllowed(c: AgentContext) {
  if (!agentOrigin(c)) return notFound(c);
  return c.body(null, 405, { Allow: "POST" });
}

/** A fresh server per request, acting as the User the token was issued to. */
function mcpServer(env: WorkerEnv, userId: string): McpServer {
  const server = new McpServer({ name: "Dreamport", version: "1.0.0" });
  server.registerTool(
    "whoami",
    { description: "Says which Dreamport account you're signed in as." },
    async () => {
      const user = await env.DB.prepare("SELECT email FROM user WHERE id = ?")
        .bind(userId)
        .first<{ email: string }>();
      if (!user) {
        return {
          isError: true,
          content: [{ type: "text", text: "This account no longer exists." }],
        };
      }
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
  return server;
}
