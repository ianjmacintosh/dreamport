import { useState } from "react";
import { createFileRoute, redirect } from "@tanstack/react-router";

import type { BreadcrumbsProps } from "../../components/Breadcrumbs";
import Button from "../../components/Button";
import Notice from "../../components/Notice";
import {
  CONNECTION_FAILED,
  loadDraft,
  PUBLISH_FAILED,
  send,
  withMinimumDuration,
  withVersion,
  type PublishedVersion,
} from "./-path-editor";

const COPY_FAILED = "We couldn't copy that link. Try again in a moment.";
/** How long Copy Link reads "Copied Link" before turning back. */
const COPIED_HOLD_MS = 1500;
const LONG_DATE = new Intl.DateTimeFormat(undefined, { dateStyle: "long" });

// `paths_` and `$pathId_`, as the Edit screen: a sibling of the Trailhead,
// which renders no `<Outlet />`, not its child.
export const Route = createFileRoute(
  "/_appShell/app_/paths_/$pathId_/versions",
)({
  // As the Edit screen: its state starts from the loader's, so never a
  // cached copy.
  gcTime: 0,
  loader: async ({ params, context }) => {
    // Only a Guide publishes, so only a Guide has this screen.
    if (!context.guide) {
      throw redirect({
        to: "/app/paths/$pathId/edit",
        params: { pathId: params.pathId },
      });
    }
    const draft = await loadDraft(params.pathId);
    return {
      draft,
      breadcrumbs: {
        trail: [
          { label: "Pathfinder", href: "/app/paths" },
          { label: draft.name, href: `/app/paths/${draft.id}` },
        ],
        current: "Versions",
      } satisfies BreadcrumbsProps,
    };
  },
  component: Versions,
});

const holderCount = (n: number) =>
  n === 0 ? "No one has it" : n === 1 ? "1 User has it" : `${n} Users have it`;
const requestCount = (n: number) => (n === 1 ? "1 Request" : `${n} Requests`);
const were = (n: number) => (n === 1 ? "was" : "were");

/** What a row has in flight. */
type RowPending = {
  number: number;
  action: "publishing" | "unpublishing";
} | null;

/**
 * A Guide's saved versions, newest first (#259, #260): each one's status,
 * when it was saved and how many Users have it. Publish acts at once;
 * Unpublish asks in place first. Several can be published at once.
 */
function Versions() {
  const { draft } = Route.useLoaderData();
  const [versions, setVersions] = useState(draft.versions);
  const [open, setOpen] = useState(draft.open);
  const [pending, setPending] = useState<RowPending>(null);
  const [confirming, setConfirming] = useState<number | null>(null);
  const [copied, setCopied] = useState<number | null>(null);
  const [notice, setNotice] = useState<readonly string[] | null>(null);
  const [error, setError] = useState("");
  const pathUrl = `/api/paths/${draft.id}`;
  const published = versions.filter((v) => v.published);
  const closes = (number: number) =>
    open && published.length === 1 && published[0].number === number;

  function reset() {
    setConfirming(null);
    setCopied(null);
    setError("");
  }

  async function setPublished(number: number, next: boolean) {
    reset();
    setPending({ number, action: next ? "publishing" : "unpublishing" });
    try {
      const sent = await withMinimumDuration(() =>
        send<{ version: PublishedVersion; closed?: boolean; denied?: number }>(
          `${pathUrl}/versions/${number}/published`,
          next ? "PUT" : "DELETE",
        ),
      );
      if (!sent.ok) {
        setError(PUBLISH_FAILED);
        return;
      }
      setVersions((prev) => withVersion(prev, sent.body.version));
      if (next) {
        setNotice(
          open
            ? null
            : [
                `Version ${number} is published.`,
                "This Path is still closed: Open This Path when you're ready.",
              ],
        );
        return;
      }
      const closed = sent.body.closed === true;
      const denied = sent.body.denied ?? 0;
      if (closed) setOpen(false);
      const sentences = [
        ...(closed
          ? [
              `Version ${number} was the only published version, so this Path is now closed.`,
            ]
          : []),
        ...(denied > 0
          ? [
              closed
                ? `${requestCount(denied)} ${were(denied)} Denied.`
                : `${requestCount(denied)} for it ${were(denied)} Denied.`,
            ]
          : []),
      ];
      setNotice(sentences.length > 0 ? sentences : null);
    } catch {
      setError(CONNECTION_FAILED);
    } finally {
      setPending(null);
    }
  }

  async function copy(number: number) {
    reset();
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/app/paths/${draft.id}?version=${number}`,
      );
    } catch {
      setError(COPY_FAILED);
      return;
    }
    setCopied(number);
    await new Promise((resolve) => setTimeout(resolve, COPIED_HOLD_MS));
    setCopied((current) => (current === number ? null : current));
  }

  return (
    <>
      <h1>Versions</h1>
      {notice && (
        <Notice>
          {notice.map((sentence) => (
            <p key={sentence}>{sentence}</p>
          ))}
        </Notice>
      )}
      {versions.length === 0 ? (
        <p>No saved versions yet.</p>
      ) : (
        <ul className="list">
          {versions.map((version) => {
            const { number } = version;
            const isConfirming = confirming === number;
            const isBusy = pending !== null;
            return (
              <li key={version.id} className="list-row">
                <span className="list-row-name">
                  <b>Version {number}</b>
                  <span aria-hidden="true"> · </span>
                  {version.published ? "Published" : "Not published"}
                  <br />
                  <span className="text-sm">
                    Saved {LONG_DATE.format(new Date(version.savedAt))}
                    <span aria-hidden="true"> · </span>
                    {holderCount(version.holders)}
                  </span>
                  {isConfirming && (
                    <>
                      <br />
                      <span className="text-sm">
                        <i>
                          New Users can&apos;t get Version {number} once
                          it&apos;s unpublished. Users who have it keep it.
                          {closes(number) &&
                            " It's the only published version, so unpublishing it closes this Path."}
                        </i>
                      </span>
                    </>
                  )}
                </span>
                <div className="list-row-action button-group">
                  {version.published ? (
                    <>
                      {/* Cancel takes Copy Link's place and Unpublish
                          stays put, so focus stays on Unpublish as it
                          turns into the confirming one. */}
                      {isConfirming ? (
                        <Button
                          variant="secondary"
                          disabled={isBusy}
                          onClick={() => setConfirming(null)}
                        >
                          Cancel
                        </Button>
                      ) : (
                        <Button
                          variant="secondary"
                          disabled={isBusy}
                          state={copied === number ? "copied" : "ready"}
                          onClick={() => void copy(number)}
                        >
                          <Button.State name="ready">Copy Link</Button.State>
                          <Button.State name="copied">Copied Link</Button.State>
                        </Button>
                      )}
                      <Button
                        variant={isConfirming ? "primary" : "secondary"}
                        disabled={isBusy}
                        state={pending?.number === number ? "pending" : "ready"}
                        onClick={() => {
                          if (isConfirming) {
                            void setPublished(number, false);
                          } else {
                            reset();
                            setConfirming(number);
                          }
                        }}
                      >
                        <Button.State name="ready">Unpublish</Button.State>
                        <Button.State name="pending">
                          Unpublishing…
                        </Button.State>
                      </Button>
                    </>
                  ) : (
                    <Button
                      variant="secondary"
                      disabled={isBusy}
                      state={pending?.number === number ? "pending" : "ready"}
                      onClick={() => void setPublished(number, true)}
                    >
                      <Button.State name="ready">Publish</Button.State>
                      <Button.State name="pending">Publishing…</Button.State>
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {error && <p role="alert">{error}</p>}
    </>
  );
}
