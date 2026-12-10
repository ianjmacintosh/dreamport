# Migrations

Numbered SQL migration files applied to each Cloudflare D1 database with
`wrangler d1 migrations apply`.

`0001_better_auth_core_schema.sql` is Better Auth's core schema (`user`,
`session`, `account`, `verification`), produced once by Better Auth's own
schema generator for `better-auth@1.7.2` and committed. It is frozen: don't
hand-edit it, and don't regenerate it in place. When a `better-auth` upgrade
or an auth-config change alters the schema, add a new numbered migration with
the delta (get the new shape from `npx @better-auth/cli generate` once that
CLI supports the pinned version, or from the upstream changelog).

The `emailOTP` plugin (send & verify sign-in codes) needs no migration of its
own: it stores codes in the existing `verification` table.

Account deletion (`user.deleteUser`, issue #26) needs no migration either: the
confirmation token is a row in the same `verification` table (identifier
`delete-account-<token>`), and completing the deletion only removes rows from
`user` / `session` / `account` — all already in `0001`.

`0002_send_otp_rate_limiting.sql` adds the send-OTP rate limiting (issue #24,
[ADR-0007](../docs/adr/0007-send-otp-rate-limiting.md)): Better Auth's own
`rateLimit` table (the shape its generator emits for `rateLimit.storage:
"database"` — treat it as frozen like `0001`), plus two small dreamport-owned
tables — `otpSendThrottle` (per-email limit) and `otpSendDaily` (global
per-UTC-day send cap) — for the dimensions Better Auth's limiter can't see.

`0003_products.sql` adds the `products` table (issue #88, Products v1 slice
1): a flat list of Products per User, `userId` cascading on delete the same
way `session`/`account` do.

`0004_ideas.sql` adds the `ideas` table (issue #99, Ideas v1 slice 1): a flat
list of Ideas per Product, `productId` cascading on delete the same way
`products.userId` does.

`0005_product_description.sql` adds a nullable `description` column to
`products` (issue #112). Existing rows get `NULL`, the "no description yet"
state.

`0006_idea_tags.sql` adds the Tag catalog (issue #113): a `tags` table keyed
by the Tag's own name, seeded with the six starter Tags, plus an `idea_tags`
join table cascading off `ideas` on delete.

`0007_journeys.sql` adds Journeys (issue #137): the `paths` and
`milestones` catalog, seeded with the one starter Path and its seven
Milestones, plus a `journeys` table (one row per Product per Path, holding
its current Milestone) cascading off `products` on delete.

`0008_dream_sequence.sql` renames that Path from "Starter Path" to "Dream
Sequence" (issue #137).

`0009_milestone_outcome.sql` adds each Milestone's `outcome` column (issue
#137), and `0010_milestone_outcome_seed.sql` seeds it for the seven Dream
Sequence Milestones — split so the seed half is re-runnable on its own.

`0011_drop_path_methodology.sql` drops `paths.methodology` (issue #137):
nothing reads it now the Journey page doesn't show it.

`0012_journey_finished_at.sql` adds `journeys.finishedAt` (issue #138), set
when a Journey advances past its last Milestone.

`0013_worksheets.sql` adds Worksheets (issue #139): the `worksheets`,
`worksheet_fields` and `milestone_worksheets` catalog, plus
`worksheet_instances` (one filled-in copy per Product per Path, at most one
for a singleton Worksheet) and `worksheet_answers`, cascading off
`products` on delete. `0014_product_summary_seed.sql` seeds the Product
Summary on Milestones 1-4 — split so the seed half is re-runnable.

`0015_milestone_done_when_copy.sql` edits the Milestones' "done when"
lines (issue #139): the Rough One-Pager's is reworded, and every line ends
with a full stop. `0016_milestone_copy_edits.sql` swaps "one-pager" for
"Product Summary" in the three "done when" lines that named it, and fixes
grammar and punctuation in the descriptions.

`0017_tasks.sql` adds Tasks (issue #140): the `tasks` and
`milestone_tasks` catalog, plus `task_completions` (one row per Task a
Product has checked off on a Path), cascading off `products` on delete.
`0018_standalone_tasks_seed.sql` seeds the first three standalone Tasks,
one `EVENT:`-prefixed — split so the seed half is re-runnable.

`0019_path_versions.sql` makes Paths and their saved versions data (issue
#166): the `paths` table becomes `path_versions`, and the `pathId` columns
on `milestones`, `journeys`, `worksheet_instances` and `task_completions`
become `versionId`. A new `paths` table holds each Path and its owner
(`userId`, null for Dreamport). Dream Sequence is the Path `dream-sequence`,
and its version 1 keeps the id `starter`, so existing Journeys carry over
unchanged. Renamed rather than rebuilt, and not re-runnable.

`0020_path_drafts.sql` adds a Path's Draft (issue #167): `name` and
`description` columns on `paths`, and a `draft_milestones` table of the
Draft's ordered Milestones, cascading off `paths`. Saved versions keep
using `milestones`. Not re-runnable.

`0021_draft_tasks.sql` adds a Draft Milestone's Tasks (issue #168): a
`draft_tasks` table of each Draft Milestone's ordered Tasks, cascading off
`draft_milestones`. Not re-runnable.

`0022_save_path_versions.sql` prepares saving a Path's Draft as a new
version (issue #169). It adds `paths."updatedAt"`, which triggers keep
current on every write to the Draft, and a `before delete` trigger on
`path_versions` that removes a version's Milestones, Tasks, Journeys,
Worksheet instances and checked Tasks first, so deleting a User who saved
a version no longer fails on foreign keys. Not re-runnable.

`0034_account_drop_issuer.sql` drops `account.issuer` and its unique index
(issue #278). `0001` was generated for `better-auth@1.7.2`, which required
them; 1.7.3 went back to matching an account on `providerId` and
`accountId`, and the upgrade to 1.7.30 needs the database to match.

`0035_oauth_provider.sql` adds the tables agents need to connect over OAuth
(issue #278, docs/adr/0019): `jwks` for the `jwt` plugin, and `oauthClient`,
`oauthResource`, `oauthClientResource`, `oauthRefreshToken`,
`oauthAccessToken`, `oauthConsent` and `oauthClientAssertion` for the MCP
plugin. Generated by Better Auth 1.7.30's migration generator. Every
`userId` cascades on delete, so deleting an account removes its consents and
tokens. Not re-runnable.

## Conventions

- Files are named `NNNN_short_description.sql`, zero-padded, applied in order
  (`0001_...`, `0002_...`).
- Migrations are committed and reviewed like any other schema change. Every
  environment's database converges to the same shape by replaying the same
  files.
- Write a trigger's `BEGIN` and `END` in capitals. D1's remote API only
  sees the trigger body as one statement that way. Lowercase works locally
  and in tests, then fails remotely with "incomplete input" (#169).
- D1 has no transactions (see `docs/adr/0002-better-auth-over-homegrown.md`).
  A migration that does multi-statement data changes can partially apply —
  keep each migration small and, where possible, individually re-runnable.

## Applying them

See [`docs/deployment.md`](../docs/deployment.md) for the per-environment
procedure and its ordering relative to a deploy. In short: `npm run
migrate:staging`, verify, then `npm run migrate:production`.
