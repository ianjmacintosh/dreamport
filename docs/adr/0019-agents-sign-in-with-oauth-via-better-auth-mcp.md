# An agent signs in with OAuth through Better Auth's MCP plugin, on the existing Worker

An agent acting on the User's behalf connects to Dreamport over MCP. The MCP
server is a stateless `/mcp` route on the Worker we already run, sharing its
D1 database and domain. The agent signs in with OAuth, and Dreamport is the
OAuth server, using Better Auth's `@better-auth/mcp` plugin (which is
Better Auth's OAuth provider plus MCP resource binding). The User signs in on
Dreamport's own sign-in page with the usual email code, so no OAuth endpoint
ever takes an email address. Claude Code is the client this has to work for.
claude.ai and Claude Desktop are nice-to-haves; they work against any
deployment reachable from the internet, like staging, but not against local
dev.

The agent is identified by a Client ID Metadata Document (CIMD, from
`@better-auth/cimd`). Dreamport fetches that document only from addresses on
a whitelist, starting with `claude.ai` alone
(`https://claude.ai/oauth/claude-code-client-metadata` for Claude Code).
Dynamic Client Registration stays off.

The agent acts as the signed-in User, and only through the tools Dreamport
gives it. There are no permission scopes beyond a single Dreamport scope; the
tool list is the boundary. Tools cover reading, plus anything the User can
reverse themselves in Dreamport: Advance and Return, Abandon and Resume,
checking Tasks, filling in Worksheets, adding Ideas and editing their text.
Nothing that deletes, no Restart, no Adding or Requesting a Path, nothing as a
Guide.

When the User disconnects an agent, Dreamport deletes the consent and revokes
its refresh tokens. Access tokens are JWTs, which Better Auth can't revoke, so
every `/mcp` request also checks D1 that the User still has an active grant
for that agent. That cuts a disconnected agent off at once.

## Considered Options

- **A token the User copies from their settings page** into
  `claude mcp add --header "Authorization: Bearer …"`. Simpler to build, but
  claude.ai connectors can't use it, and it puts a long-lived secret in a
  config file. Rejected.
- **A separate Worker, or Cloudflare's Agents SDK (`McpAgent`, on Durable
  Objects).** More infrastructure for per-session state the tools don't need.
  Rejected.
- **Open Dynamic Client Registration** instead of, or as well as, CIMD. Any
  agent could connect, but anyone on the internet could create client rows.
  The MCP spec now deprecates it. Rejected.
- **CIMD without a whitelist.** A safe fetch of an address the client picks
  needs DNS pinning to stop SSRF and DNS rebinding, and a Worker can't pin
  DNS. The whitelist removes the risk. Rejected.
- **Short-lived access tokens instead of a per-request grant check.** Even at
  5 minutes, a rogue agent keeps working after the User disconnects it.
  Rejected for now; see Consequences.

## Consequences

- `@better-auth/mcp` needs `better-auth ^1.7.30`; we pin 1.7.2. The upgrade
  comes first, behind tests that nobody can find out whether an email is
  registered, and ADR 0004 and `buildTestLoginOTP` need re-checking against
  it.
- The plugin needs the `jwt` plugin (with `/token` disabled and
  `disableSettingJwtHeader`), seven new tables, `/.well-known/…` routes outside
  `/api/auth`, a login handoff and a consent page. The consent page is new UI
  and goes through the prototype rule. CIMD clients can't be marked
  `skip_consent` through the API, so the User sees it every time they connect
  an agent.
- The docs say authorization resumes when the sign-in request carries the
  signed `oauth_query` and creates a session, but don't mention email OTP.
  This has to be proven before the rest is built on it.
- Other agents (Cursor, ChatGPT, …) can't connect until their metadata host
  joins the whitelist.
- Every `/mcp` request costs one extra D1 query for the grant check. Kept
  as is in #279: it works, and nobody has asked for it to be cheaper, so
  comparing it with other ways to cut off an unexpired token was dropped.
- The refresh token reuse window is 0, not `mcp()`'s 30-second default, which
  lets a stolen refresh token be swapped for a new one within the window.
- Older MCP clients are rejected (`legacy: "reject"`). The MCP server uses the
  official TypeScript SDK v2 (`@modelcontextprotocol/server`).
- Agents stay off in production until the User can see and disconnect them
  (#279).

## As built (#278)

- `createAuth` takes the request and gives Better Auth a fixed base URL
  built from its origin, for hosts on `ALLOWED_HOSTS` only. `requireMcpAuth`
  can't resolve a dynamic base URL, and this way the issuer
  (`<origin>/api/auth`) and the resource (`<origin>/mcp`) always agree, on
  every environment and staging preview.
- The scopes are `dreamport` and `offline_access`. `offline_access` is how a
  client asks for a refresh token and grants nothing in Dreamport.
- The authorization server's metadata is at
  `/.well-known/oauth-authorization-server/api/auth`, where RFC 8414 puts it
  for an issuer with a path, not at the bare `/.well-known/…` address.
- `legacy: "reject"` holds up: Claude Code 2.1.337 opens with the
  2026-07-28 `server/discover`.
- Agents are off in production through `AGENTS_ENABLED`, which only
  `local`, `dev` and `staging` set.

## As built (#279)

- Settings lists the agents with access: a consent plus a refresh token
  that's neither revoked nor expired. A consent left without one (the agent
  signed itself out, or went 30 days unused) is deleted as the list loads,
  so that agent has to ask the User again. Revoke Now
  (`DELETE /api/agents/:id`) deletes the consent and the agent's access and
  refresh tokens.
- `/mcp` checks the consent after `requireMcpAuth` verifies the token, keyed
  on the token's `sub` and `client_id` (or `azp`). A revoked agent gets the
  401 an expired token gets, so it goes back through sign-in.
- Agents are on in production too.

## As built (#274)

- The agent reads through six tools: `whoami`, `list_products`,
  `get_product` (its Ideas with their Tags, and its Journeys),
  `get_journey`, `list_paths` and `get_path_version` (each Milestone's
  Tasks and Worksheets). They live in `src/worker/mcp-tools.ts`.
- Each tool calls the functions the app's own routes call, such as
  `getProduct`, `loadJourney` and `getVersion`. So the owner check stays
  where it already was, and another User's row reads as missing.
- `list_paths` lists versions, not Paths. A version is what a Journey
  follows, and an Added copy holds one `paths` row per User, so listing by
  Path would hide which versions the User holds.
- Answers are JSON in a text block, without an output schema.

## As built (#275)

- The agent changes the User's data through nine more tools:
  `create_product`, `start_journey`, `advance_journey`, `return_journey`,
  `set_task_done`, `get_worksheet`, `fill_worksheet`, `add_idea` and
  `update_idea`. Each
  answers with what the matching page reads, so the dashboard shows the
  change.
- Every Journey tool finds its Product and Journey through one helper,
  which `get_journey` uses too, so the owner check is in one place. Another
  User's Product, Journey, Idea, Task or Worksheet is refused like a
  missing one, and nothing changes.
- `fill_worksheet` merges: only the fields it names change, and `""`
  clears one. An agent filling in one field shouldn't wipe the others,
  which the page's own save does since it sends every field. An unknown
  field or an over-long answer refuses the whole call.
- `create_product` takes a name and an optional description and checks
  both before it writes, so a refused call creates no Product. Each call
  makes a new Product, so it isn't marked idempotent.
- `start_journey` takes a Product and a Path version, as the app's own
  start does. A repeat start on the same version gives back the Journey
  in progress with `started: false`, so it's marked idempotent. One in
  progress on another version of the Path refuses the call and names
  that Journey's id.
- `update_idea` renames, replaces the whole Tag set, or both. An unknown
  Tag refuses the call before anything is written.
- The content rules live with the data, shared by the routes and the
  tools: `parseProductName` and `parseProductDescription` in
  `products.ts`, `parseIdeaName` in `ideas.ts`, `unknownTags` in `tags.ts`,
  and `parseAnswers` and `mergeAnswers` in `worksheets.ts`.
- The agent Advances a Journey only when the User says to. Advance is the
  User's call, so `advance_journey`'s description says so.
- The agent gets no tool that's destructive or hard to undo: none to
  delete an Idea, abandon, resume, restart or delete a Journey, or rename
  or redescribe a Product. That's a decision, not a gap (Ian, #275).
