import { cimd } from "@better-auth/cimd";
import { mcp } from "@better-auth/mcp";
import type { ClientMetadataResourceFetch } from "@better-auth/oauth-provider";
import { jwt } from "better-auth/plugins";

import type { WorkerEnv } from "./env";
import { ALLOWED_HOSTS, hostnameInList } from "./trusted-origins";

// Agents connecting to Dreamport over OAuth and MCP (#278,
// docs/adr/0019-agents-sign-in-with-oauth-via-better-auth-mcp.md).

export const MCP_PATH = "/mcp";

/** The one permission scope. The tool list is the boundary (ADR 0019). */
export const AGENT_SCOPE = "dreamport";

/**
 * Hosts Dreamport fetches a Client ID Metadata Document from. A Worker can't
 * pin DNS, so fetching an address the client picks would be open to SSRF and
 * DNS rebinding; a whitelist of known hosts removes that (ADR 0019).
 */
const CLIENT_METADATA_HOSTS: readonly string[] = ["claude.ai"];

export function agentsEnabled(env: WorkerEnv): boolean {
  return env.AGENTS_ENABLED === "true";
}

/**
 * The origin `request` was made to, or null when its host isn't one Dreamport
 * serves. Resolved the way Better Auth resolves `baseURL.allowedHosts`: the
 * `Host` header, else the URL's host. Always HTTPS except on loopback, where
 * local dev runs over plain HTTP.
 */
export function requestOrigin(request: Request): string | null {
  const url = new URL(request.url);
  const host = request.headers.get("host") ?? url.host;
  if (!/^[a-z0-9.-]+(:\d+)?$/i.test(host)) return null;
  if (!hostnameInList(host, ALLOWED_HOSTS)) return null;
  const hostname = host.replace(/:\d+$/, "");
  const loopback = ["localhost", "127.0.0.1"].includes(hostname);
  return `${loopback ? url.protocol : "https:"}//${host}`;
}

export function isClientMetadataUrlAllowed(clientIdUrl: string): boolean {
  let url: URL;
  try {
    url = new URL(clientIdUrl);
  } catch {
    return false;
  }
  return (
    url.protocol === "https:" &&
    url.port === "" &&
    url.username === "" &&
    url.password === "" &&
    CLIENT_METADATA_HOSTS.includes(url.hostname)
  );
}

/**
 * CIMD's transport. It checks the whitelist again rather than trusting the
 * pre-fetch gate, because it also fetches a client's `jwks_uri`, which the
 * gate never sees.
 */
export const fetchClientMetadata: ClientMetadataResourceFetch = async (
  input,
  init,
) => {
  const request = new Request(input, init);
  if (!isClientMetadataUrlAllowed(request.url)) {
    throw new Error(
      `Refused to fetch client metadata from ${new URL(request.url).host}: not on the whitelist`,
    );
  }
  const response = await fetch(request, { redirect: "manual" });
  if (response.status >= 300 && response.status < 400) {
    throw new Error("Refused a redirect while fetching client metadata");
  }
  return response;
};

/**
 * The Better Auth plugins that make Dreamport an OAuth server for agents, for
 * a request made to `origin`. The issuer is Better Auth's `baseURL`
 * (`<origin>/api/auth`) and the resource is `<origin>/mcp`, so the two always
 * agree on the host the request came in on.
 */
export function agentPlugins(origin: string) {
  return [
    // `disableSettingJwtHeader`, plus `/token` in `disabledPaths`, keeps the
    // access-token signing key from also minting session JWTs.
    jwt({ disableSettingJwtHeader: true }),
    mcp({
      resource: `${origin}${MCP_PATH}`,
      loginPage: "/login",
      consentPage: "/consent",
      // `offline_access` is how a client asks for a refresh token; it grants
      // nothing in Dreamport.
      scopes: [AGENT_SCOPE, "offline_access"],
      // `mcp()` defaults to 30 seconds, in which a stolen refresh token can be
      // swapped for a new one (ADR 0019).
      refreshTokenReuseInterval: 0,
      // Lets the login page name the agent before the User signs in. It needs
      // the signed `oauth_query`, so it only answers mid-authorization.
      allowPublicClientPrelogin: true,
    }),
    cimd({
      fetchClientMetadataResource: fetchClientMetadata,
      isMetadataDocumentUrlAllowed: isClientMetadataUrlAllowed,
      metadataProfile: "mcp-2026-07-28",
    }),
  ];
}
