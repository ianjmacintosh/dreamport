// PROTOTYPE — throwaway (#259). Variant 1, "Publish Bar".
// Axis: the workflow lives in one persistent bar. The page reads as today's
// editor, minus the status lines; a bar stuck to the bottom of the window
// always says what's live, what isn't yet, and offers Publish.
import { useState } from "react";

import Button from "../../../components/Button";
import Dialog from "../../../components/Dialog";
import Link from "../../../components/Link";
import {
  type Actions,
  type ProtoState,
  accessName,
  changes,
  ChangeAccessDialog,
  CopyLinkButton,
  EditPathDialog,
  formatDate,
  holders,
  live,
  MilestonesSection,
  NotesSection,
  pathPageUrl,
} from "./shared";

export function VariantBar({
  state,
  actions,
}: {
  state: ProtoState;
  actions: Actions;
}) {
  const [dialog, setDialog] = useState<"path" | "access" | "history" | null>(
    null,
  );
  const current = live(state);
  const pending = changes(state);
  const url = pathPageUrl();

  return (
    <>
      <div className="heading-row">
        <h1>{state.draft.name}</h1>
        <Button variant="secondary" onClick={() => setDialog("path")}>
          Edit Path
        </Button>
      </div>
      <p className="text-sm">
        Access: <b>{accessName(state.access)}</b>
        <span aria-hidden="true"> · </span>
        <QuietButton onClick={() => setDialog("access")}>
          Change Access
        </QuietButton>
      </p>
      <p className="text-sm">
        Path page:{" "}
        <Link href={url} external>
          {url.replace(/^https?:\/\//, "")}
        </Link>
        <span aria-hidden="true"> · </span>
        <QuietButton onClick={() => setDialog("history")}>
          Version History
        </QuietButton>
      </p>

      <h2 className="text-h4">About This Path</h2>
      <p>{state.draft.description}</p>

      {state.access === "request" && (
        <NotesSection notes={state.draft.notes} onSave={actions.setNotes} />
      )}

      <MilestonesSection state={state} actions={actions} />

      <div className="proto-bar" role="region" aria-label="Publishing">
        <div className="proto-bar-text">
          {state.justPublished ? (
            <p>
              <b>Version {state.justPublished} is live.</b> Users who have an
              earlier version keep it.
            </p>
          ) : pending.length === 0 ? (
            <p>
              <b>Version {current.number} is live.</b> Everything on this page
              is published.
            </p>
          ) : (
            <p>
              <b>
                {pending.length} change{pending.length > 1 ? "s" : ""} not
                published yet:
              </b>{" "}
              {pending.map((c) => c.label).join("; ")}.
            </p>
          )}
          {state.access === "closed" && pending.length > 0 && (
            <p className="text-sm">
              Access is Closed, so no one new gets it until you change Access.
            </p>
          )}
        </div>
        <div className="button-group">
          {pending.length === 0 ? (
            <CopyLinkButton url={url} />
          ) : (
            <>
              <Button variant="secondary" onClick={actions.discard}>
                Discard Changes
              </Button>
              <Button onClick={actions.publish}>
                Publish Version {current.number + 1}
              </Button>
            </>
          )}
        </div>
      </div>

      <EditPathDialog
        open={dialog === "path"}
        draft={state.draft}
        onClose={() => setDialog(null)}
        onSave={(n, d) => {
          actions.setNameDescription(n, d);
          setDialog(null);
        }}
      />
      <ChangeAccessDialog
        open={dialog === "access"}
        value={state.access}
        onClose={() => setDialog(null)}
        onSave={(a) => {
          actions.setAccess(a);
          setDialog(null);
        }}
      />
      <Dialog
        open={dialog === "history"}
        onOpenChange={(o) => !o && setDialog(null)}
        title="Version History"
      >
        <p>
          New Users get the live version. Users who have an earlier one keep it.
        </p>
        <ul className="list">
          {[...state.versions].reverse().map((v) => (
            <li key={v.number} className="list-row">
              <span className="list-row-name">
                <b>Version {v.number}</b>
                {v === current && " (live)"}
                <br />
                <span className="text-sm">
                  Published {formatDate(v.publishedAt)}
                  <span aria-hidden="true"> · </span>
                  {holders(v.holders)}
                </span>
              </span>
            </li>
          ))}
        </ul>
        <div className="button-group button-group--end">
          <Button onClick={() => setDialog(null)}>Done</Button>
        </div>
      </Dialog>
    </>
  );
}

/** A quiet link that opens a Dialog, so it's a button to assistive tech. */
export function QuietButton({
  onClick,
  children,
  dialog = true,
}: {
  onClick: () => void;
  children: React.ReactNode;
  /** False when it doesn't open a Dialog (switching a tab or mode). */
  dialog?: boolean;
}) {
  return (
    <a
      href="#"
      role="button"
      aria-haspopup={dialog ? "dialog" : undefined}
      className="link-quiet"
      onClick={(e) => {
        e.preventDefault();
        onClick();
      }}
    >
      {children}
    </a>
  );
}
