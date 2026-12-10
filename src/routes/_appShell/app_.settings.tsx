import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";

import Button from "../../components/Button";
import Dialog from "../../components/Dialog";
import Notice from "../../components/Notice";
import TextInput from "../../components/TextInput";
import { authClient } from "../../utils/auth-client";

// Filename note: `app_.settings.tsx`, not `app.settings.tsx` or
// `app/settings.tsx`. TanStack Router's file-based routing treats a plain
// `app.settings.tsx` (or an `app/` directory) as *nested* under `app.tsx`'s
// layout — since `app.tsx` renders no `<Outlet />`, this page would then
// never actually render, even though the URL updates correctly. The
// trailing underscore on `app_` is the documented escape hatch: same
// `/app/settings` path, but a sibling of `/app` rather than its child. See
// https://tanstack.com/router/latest/docs/framework/react/routing/file-naming-conventions#non-nested-routes
export const Route = createFileRoute("/_appShell/app_/settings")({
  component: Settings,
});

/** Which state the delete-account control is in. */
type DeleteStep = "resting" | "confirming" | "sent";

const DELETE_REQUEST_FAILED =
  "We couldn't start account deletion. Try again in a few minutes.";
const CONNECTION_FAILED =
  "Something went wrong. Check your connection and try again.";

/**
 * The User's account (#26): who's signed in, what can act as them (their
 * agents and browser sessions, #279), getting paid for a Guide (#230), and
 * deleting the account. Log out itself is on `AppNav` (#90).
 *
 * The delete control is a two-step reveal rather than a native `confirm()`
 * so a stray click can't start an irreversible flow; the emailed link is the
 * real confirmation. A failed deletion request surfaces a bare line of error
 * text, so a throttled (429) or backend-down request doesn't look like it
 * worked.
 *
 * Shows the signed-in email in full, too (#90): `AppNav`'s account
 * `Dropdown` trigger truncates a long address on a narrow screen (#119).
 */
function Settings() {
  const { email, guide } = Route.useRouteContext();
  const [deleteStep, setDeleteStep] = useState<DeleteStep>("resting");
  const [error, setError] = useState("");

  async function requestDeletion() {
    setError("");
    try {
      const { error } = await authClient.deleteUser({ callbackURL: "/" });
      if (error) {
        // Stay on the confirm step — nothing was sent.
        setError(DELETE_REQUEST_FAILED);
        return;
      }
      setDeleteStep("sent");
    } catch {
      setError(CONNECTION_FAILED);
    }
  }

  return (
    <>
      <h1>Settings</h1>
      <p>Signed in as {email}</p>

      <Agents />
      <Sessions />

      {guide && <GettingPaid />}

      <h2>Delete account</h2>
      {deleteStep === "resting" && (
        <Button
          variant="secondary"
          onClick={() => {
            setError("");
            setDeleteStep("confirming");
          }}
        >
          Delete Account
        </Button>
      )}
      {deleteStep === "confirming" && (
        <>
          <p>
            This permanently deletes your account and everything in it. We'll
            email you a link to confirm.
          </p>
          <Button variant="primary" onClick={() => void requestDeletion()}>
            Email Me a Deletion Link
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              setError("");
              setDeleteStep("resting");
            }}
          >
            Cancel
          </Button>
        </>
      )}
      {deleteStep === "sent" && (
        <p>
          Check your email for a link to finish deleting your account. The link
          expires in 24 hours.
        </p>
      )}

      {error && <p role="alert">{error}</p>}
    </>
  );
}

/**
 * "December 9, 2026 at 1:12 PM GMT-3": the browser's own locale and time
 * zone, named, since a session may have been used from somewhere else.
 * Spelled out field by field because `dateStyle` / `timeStyle` can't be
 * combined with `timeZoneName`.
 */
const DATE_TIME = new Intl.DateTimeFormat(undefined, {
  year: "numeric",
  month: "long",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZoneName: "short",
});

/** "December 9, 2026", for a time known only to within an hour or so. */
const DATE = new Intl.DateTimeFormat(undefined, { dateStyle: "long" });

function When({
  iso,
  format = DATE_TIME,
}: {
  iso: string;
  format?: Intl.DateTimeFormat;
}) {
  return <time dateTime={iso}>{format.format(new Date(iso))}</time>;
}

const LIST_FAILED = "We couldn't load this list. Try again in a few minutes.";
const END_FAILED = "That didn't work. Try again in a few minutes.";

/**
 * One list on Settings that the User can end rows of: their agents or their
 * sessions (#279). Loads from `GET {path}`, ends a row with `DELETE
 * {path}/{id}`, holding the row's pending label for the usual 400ms
 * (docs/adr/0013) before the row goes.
 */
function useEndableList<T extends { id: string }>(path: string, key: string) {
  const [rows, setRows] = useState<T[] | null>(null);
  const [pending, setPending] = useState<string[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let current = true;
    fetch(path)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error())))
      .then((body: Record<string, T[]>) => {
        if (current) setRows(body[key]);
      })
      .catch(() => {
        if (current) setError(LIST_FAILED);
      });
    return () => {
      current = false;
    };
  }, [path, key]);

  async function end(id: string) {
    setError("");
    setPending((p) => [...p, id]);
    try {
      const res = await withMinimumDuration(() =>
        fetch(`${path}/${encodeURIComponent(id)}`, { method: "DELETE" }),
      );
      // Already gone (404) is what the User asked for.
      if (res.ok || res.status === 404) {
        setRows((r) => r?.filter((row) => row.id !== id) ?? r);
      } else {
        setError(END_FAILED);
      }
    } catch {
      setError(CONNECTION_FAILED);
    } finally {
      setPending((p) => p.filter((x) => x !== id));
    }
  }

  return { rows, pending, error, end };
}

function EndButton({
  label,
  pendingLabel,
  pending,
  onClick,
}: {
  label: string;
  pendingLabel: string;
  pending: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      variant="secondary"
      disabled={pending}
      state={pending ? "pending" : "ready"}
      onClick={onClick}
    >
      <Button.State name="ready">{label}</Button.State>
      <Button.State name="pending">{pendingLabel}</Button.State>
    </Button>
  );
}

interface ConnectedAgent {
  id: string;
  name: string;
  lastActiveAt: string;
}

/**
 * The agents with access to the User's account (#279), with Revoke Now on
 * each, and the steps to connect Claude Code in a `Dialog` from beside the
 * heading. Comes before Sessions, so the button isn't read as one more row
 * action of the list above it (picked on branch `279-prototype-agents`).
 * An agent unused for 30 days loses its access on its own: that's Better
 * Auth's default refresh-token lifetime, `refreshTokenExpiresIn`.
 */
function Agents() {
  const { rows, pending, error, end } = useEndableList<ConnectedAgent>(
    "/api/agents",
    "agents",
  );
  const [open, setOpen] = useState(false);

  return (
    <>
      <div className="heading-row">
        <h2>Authorized Agents</h2>
        <Button variant="secondary" onClick={() => setOpen(true)}>
          Connect Claude Code
        </Button>
      </div>
      <p>Agents that can read and change your Dreamport data for you.</p>
      {rows?.length === 0 && <p>No authorized agents.</p>}
      {rows && rows.length > 0 && (
        <ul className="list">
          {rows.map((agent) => (
            <li key={agent.id} className="list-row">
              <span className="list-row-name">
                <strong>{agent.name}</strong>
                <br />
                <span className="text-sm">
                  {/* Only as exact as the agent's last token refresh, about
                      hourly, so the date without a time (GitHub and others
                      say "Last used" too). */}
                  Last used <When iso={agent.lastActiveAt} format={DATE} />
                </span>
                <br />
                <span className="text-sm">
                  Auto-expires after 30 days of inactivity
                </span>
              </span>
              <span className="list-row-action">
                <EndButton
                  label="Revoke Now"
                  pendingLabel="Revoking…"
                  pending={pending.includes(agent.id)}
                  onClick={() => void end(agent.id)}
                />
              </span>
            </li>
          ))}
        </ul>
      )}
      {error && <p role="alert">{error}</p>}

      <Dialog open={open} onOpenChange={setOpen} title="Connect Claude Code">
        <ConnectSteps />
        <div className="button-group button-group--end">
          <Button variant="primary" onClick={() => setOpen(false)}>
            Done
          </Button>
        </div>
      </Dialog>
    </>
  );
}

/** The command that adds this environment's MCP server to Claude Code. */
function connectCommand() {
  return `claude mcp add --transport http dreamport ${window.location.origin}/mcp`;
}

function ConnectSteps() {
  return (
    <ol>
      <li>
        In a terminal, add Dreamport to Claude Code:
        <CommandField />
      </li>
      <li>
        In Claude Code, run <code>/mcp</code>, choose dreamport, then choose
        Authenticate
      </li>
      <li>Sign in to Dreamport in the browser that opens, then choose Allow</li>
    </ol>
  );
}

/** The command in a read-only field with Copy beside it (`.field-row`). */
function CommandField() {
  const [copied, setCopied] = useState(false);
  const command = connectCommand();
  return (
    <div className="field-row">
      <TextInput
        id="connect-command"
        label="Command"
        readOnly
        value={command}
        onFocus={(e) => e.currentTarget.select()}
      />
      <Button
        variant="secondary"
        state={copied ? "copied" : "copy"}
        onClick={() => {
          void navigator.clipboard.writeText(command).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          });
        }}
      >
        <Button.State name="copy">Copy</Button.State>
        <Button.State name="copied">Copied</Button.State>
      </Button>
    </div>
  );
}

interface BrowserSession {
  id: string;
  device: string;
  current: boolean;
  signedInAt: string;
  lastActiveAt: string;
}

/**
 * Every browser the User is signed in on (#279), with Log Out on each but
 * this one, which logs out from the account menu.
 */
function Sessions() {
  const { rows, pending, error, end } = useEndableList<BrowserSession>(
    "/api/sessions",
    "sessions",
  );

  return (
    <>
      <h2>Sessions</h2>
      <p>Browsers where you're signed in to Dreamport.</p>
      {rows && (
        <ul className="list">
          {rows.map((session) => (
            <li key={session.id} className="list-row">
              <span className="list-row-name">
                <strong>{session.device}</strong>
                {session.current && " (this browser)"}
                <br />
                <span className="text-sm">
                  {session.current ? (
                    <>
                      Signed in <When iso={session.signedInAt} />
                    </>
                  ) : (
                    <>
                      Last active <When iso={session.lastActiveAt} />
                    </>
                  )}
                </span>
              </span>
              {!session.current && (
                <span className="list-row-action">
                  <EndButton
                    label="Log Out"
                    pendingLabel="Logging Out…"
                    pending={pending.includes(session.id)}
                    onClick={() => void end(session.id)}
                  />
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {error && <p role="alert">{error}</p>}
    </>
  );
}

/** Where the Guide's Stripe account stands, as `GET /api/stripe/connect` says (#230). */
type ConnectStatus =
  | "unavailable"
  | "not-started"
  | "incomplete"
  | "ready"
  | "gone";

const CONNECT_FAILED = "We couldn't reach Stripe. Try again in a few minutes.";

/**
 * A Guide's Stripe account (#230): connect one, finish onboarding, or
 * replace one Stripe closed. Hidden where selling isn't available. Stripe's
 * onboarding sends the Guide back here, so the status is read fresh each
 * time the page loads.
 */
function GettingPaid() {
  const [status, setStatus] = useState<ConnectStatus | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let current = true;
    fetch("/api/stripe/connect")
      .then((res) => (res.ok ? res.json() : null))
      .then((body: { status: ConnectStatus } | null) => {
        if (current) setStatus(body?.status ?? "unavailable");
      })
      .catch(() => {
        if (current) setStatus("unavailable");
      });
    return () => {
      current = false;
    };
  }, []);

  async function connect() {
    setError("");
    setConnecting(true);
    try {
      const res = await withMinimumDuration(() =>
        fetch("/api/stripe/connect", { method: "POST" }),
      );
      if (!res.ok) {
        setError(CONNECT_FAILED);
        setConnecting(false);
        return;
      }
      const { url } = (await res.json()) as { url: string };
      // Stays "Connecting…" while the browser leaves for Stripe.
      window.location.assign(url);
    } catch {
      setError(CONNECTION_FAILED);
      setConnecting(false);
    }
  }

  if (status === null || status === "unavailable") return null;

  const label = {
    "not-started": "Connect Stripe",
    incomplete: "Continue on Stripe",
    gone: "Connect a New Stripe Account",
    ready: "",
  }[status];

  return (
    <>
      <h2>Getting paid</h2>
      {status === "not-started" && (
        <p>
          Connect a Stripe account to be paid for your Paths. Stripe asks for
          your details and a bank account.
        </p>
      )}
      {status === "incomplete" && (
        <Notice>
          <p>Stripe needs more details before it can pay you.</p>
          <p>Pick up where you left off.</p>
        </Notice>
      )}
      {status === "gone" && (
        <Notice>
          <p>Your Stripe account is no longer active.</p>
          <p>Connect a new one to be paid for your Paths.</p>
        </Notice>
      )}
      {status === "ready" && (
        <p>Your Stripe account is connected and ready to be paid.</p>
      )}
      {label && (
        <div className="button-group button-group--end">
          <Button
            variant="primary"
            disabled={connecting}
            onClick={() => void connect()}
          >
            {connecting ? "Connecting…" : label}
          </Button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
    </>
  );
}

/**
 * Runs `fn`, then waits out the rest of `minMs`, so a pending button state
 * is perceivable rather than a flicker (docs/adr/0013). Same helper `/app`
 * and the Product pages each keep a copy of.
 */
async function withMinimumDuration<T>(
  fn: () => Promise<T>,
  minMs = 400,
): Promise<T> {
  const startedAt = Date.now();
  try {
    return await fn();
  } finally {
    const remaining = minMs - (Date.now() - startedAt);
    if (remaining > 0) {
      await new Promise((resolve) => setTimeout(resolve, remaining));
    }
  }
}
