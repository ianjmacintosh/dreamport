## Code Contribution

Every issue gets its own branch, and starting that branch is part of
picking up the issue — do it without being asked.

- **Cut from the current `origin/main`**, not local `main`. Local `main`
  lags (it isn't checked out or pulled during normal work), so branch with
  `git fetch origin && git checkout -b <branch> origin/main`.
- **Name it `<issue-number>-<short-kebab-slug>`** — e.g. issue #24
  "rate limiting on send-OTP" becomes `24-rate-limit-send-otp`. The slug is
  a few words describing the work, not the issue title verbatim. (Older
  `feat/` `fix/` `chore/` branches predate this rule; don't copy them.)
- **Don't leave the branch tracking `origin/main`.** `git checkout -b`
  from a remote ref sets that as upstream, which points a later `git push`
  at `main`. Run `git branch --unset-upstream` right after creating it so
  the first push creates the matching `origin/<branch>`.
- **Move the issue to In progress.** Picking up an issue also means setting
  its Status to **In progress** on the Dreamport board before the first commit.
  Work doesn't need an iteration to start, so don't wait for one. Find the
  item and option ids with `gh project item-list 12`, then change the Status
  field with `gh project item-edit`.
- **Call it the Dreamport board.** In anything written for Ian, the board is
  "the Dreamport board", never "Project 12". The number is only for
  `gh project` commands.

**Before every commit, run `npm run format`.** CI's Static Analysis workflow
runs `format:check`/`lint`/`build` (typecheck) as three separate jobs, and a
raw `prettier --check` failure there is easy to miss until the PR is
already open — `npm run format` (which writes fixes, not just checks) costs
nothing to run every time, so run it before each commit rather than
retroactively when CI complains. `npm run lint` and `npm run typecheck`
mirror the other two CI jobs and are worth the same habit.

## Dev Server Process Hygiene

A dev server is very likely already running on port 5173 outside your
session — check before starting another one (a plain request to that port
is enough). `npm run dev` has no `--strictPort`, so a redundant instance
can silently shift to a different port instead of erroring, making it easy
not to notice you've now got two.

If you do start a server yourself for the task at hand, capture the exact
PID at launch and stop only that PID when you're done. Never clean up with
a name-pattern kill (`pkill -f vite`, `pkill -f wrangler`, `killall node`,
etc.) — that kills every matching process on the machine, including one a
human started that has nothing to do with your task.

Builds, installs and dev servers use the same memory as test runs, and the
machine has about 8 GB. `npm run dev`, `build`, `typecheck`, the test
scripts and the verify skill's `up.sh` start through
`scripts/memory-guard.sh`, which stops orphaned `workerd` processes and
refuses to start with under 1.5 GB available. When it refuses, free memory;
don't skip the guard. It doesn't cover an install (`npm ci`) or a bare
`npx vite` / `tsc`, so check `free -m` before those. Run at most one dev
server and one build or install at a time per machine, and don't start e2e
while another agent is running a dev server or a build. Stop your own
processes when you finish.

## Testing

Tests must only send email to an address defined in `TEST_EMAILS`
(`test/emails.ts`). Never write a recipient address literal into a test —
add a named entry to that object and reference it. Every address there sits
on a domain that cannot reach a real inbox.

Run tests through `npm run test:unit -- run` and `npm run test:e2e`, never
bare `npx vitest` / `npx playwright test`. Both scripts queue behind one
shared lock, because two or three of these runs at once exhaust the
devcontainer's memory and freeze it (#150). Extra arguments pass through,
e.g. `npm run test:e2e -- e2e/login.spec.ts --repeat-each 5`.

## Design System Discipline

The design system has four tiers:

- **Primitive** — a design token (color, space, type) or the base styled
  element it produces (`.button`, `.input`, headings) in `global.css` /
  `tokens.css`.
- **Component** — built from primitives (`Button`, `Link`, `TextInput`).
  Lives in the component library.
- **Pattern** — a page (e.g. Homepage, Legal) composed _only_ by arranging
  existing components in plain document order. No page-specific CSS, no new
  visual identity — whatever spacing the cascade already gives is the
  spacing it gets.
- **Motif** — a deliberate, curated signature visual detail (e.g. a
  recurring shape or treatment that becomes part of the brand) added to the
  style guide. This is never something an agent infers from noticing
  repetition — it's a human design decision.

Rules for building or editing a page:

1. Compose pages from existing components only. Never add a new CSS file,
   new class, or inline style without asking first — not even a "small"
   layout tweak.
2. Never create a new component on your own, even one with zero new CSS.
   If you notice a composition of components repeating across pages, or a
   page seems to need a visual treatment that doesn't exist yet, flag it
   and prototype it per rule 3 instead of building it into the issue's
   branch. New components and motifs always require sign-off, since
   each one grows the app's surface area and maintenance cost.
3. When you believe a page genuinely needs visual elaboration beyond what
   existing components provide, state the problem and what a good answer
   looks like in words, then go straight to a throwaway prototype with the
   `prototype` skill: three to five structurally different variants on one
   route, switchable from a floating bar, on an
   `<issue-number>-prototype-<slug>` branch. The human picks (or mixes) from
   the running variants; write the pick into `docs/design-decisions.md` and
   build it on the issue's own branch. The prototype branch never merges.
   Always several variants, never one: a single built proposal is harder to
   say no to than a choice.

This applies everywhere in the app, not just the pattern library.

**Before applying rule 3** (prototyping for sign-off), check
`docs/design-decisions.md` — a repeatable shape may already have a binding
one-liner decision recorded there from an earlier sign-off, in which case
build it directly instead of re-opening the conversation.

## Layout

Structural page layout — page shells, full-bleed sections, sticky
footers, breakout grids — is managed with CSS Grid, not Flexbox.
Flexbox is still fine for small component-internal alignment (e.g. a
button centering its icon and label), which isn't structural layout.

## Logging

Never log a credential. Not in `console.*`, not in a thrown error's
message, not in a structured log field. That means:

- One-time sign-in codes (OTPs) and any token derived from one.
- Session tokens, session cookies, and raw `Cookie` / `Authorization`
  header values.
- `BETTER_AUTH_SECRET`, `TURNSTILE_SECRET_KEY`, `RESEND_API_KEY`, and any
  other API key or signing secret.
- Full email bodies (a sign-in email _is_ a credential in an envelope).

Log the identifier and the outcome instead — an email address or user id, a
verification identifier, a status code, "sent" / "rejected (bad token)" —
never the secret material itself. Worker logs fan out far wider and live far
longer than the auth database (dashboard readers, `wrangler tail`, Logpush,
SIEM, screenshots in tickets), so a credential in a log is a real exposure
even when the database is locked down. See issue #41.

## Explaining Issues

When the user flags a warning or unexpected output, lead the answer with the
concrete source — which function or file causes it, and why, in one line —
before anything else. If it's worth fixing, follow with a clear choice: fix
it now, or after the current task is verified.

Example: "That's coming from `createAuth()` in `src/worker/auth.ts` —
expected, since `baseURL` isn't set. Fix now, or after we verify the flow?"

## Agent skills

### Issue tracker

Issues and specs live as GitHub issues in `ianjmacintosh/dreamport` (via the
`gh` CLI). See `docs/agents/issue-tracker.md`.

### Triage labels

The five canonical triage roles, each label string equal to its name
(`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`,
`wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `CONTEXT.md` + `docs/adr/` at the repo root. See
`docs/agents/domain.md`.

### Scrum

The `scrumbag` skills (`/scrumbag:daily`, `/scrumbag:planning`, `/scrumbag:review`, `/scrumbag:retro`) run on
Dreamport's own rules, not the plugin defaults:

- **Rules page:** the wiki's
  [Process Specifics](https://github.com/ianjmacintosh/dreamport/wiki/Process-Specifics).
- **Board:** the Dreamport board (GitHub Project 12).
- **Flow table:** the wiki's
  [Flow-Metrics](https://github.com/ianjmacintosh/dreamport/wiki/Flow-Metrics).
- **Sprint pages:** one per sprint on the wiki, indexed on
  [Daily-Scrum-Notes](https://github.com/ianjmacintosh/dreamport/wiki/Daily-Scrum-Notes).
- **Daily Scrum prep command:**
  `~/scrumbag/scripts/daily-prep.py --wiki https://github.com/ianjmacintosh/dreamport.wiki.git --owner ianjmacintosh --project 12 --tz America/Sao_Paulo --rules Process-Specifics.md --sprint-pages 'PW*-Sprint-*.md'`
