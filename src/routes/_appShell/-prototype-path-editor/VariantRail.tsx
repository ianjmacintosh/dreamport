// PROTOTYPE — throwaway (#259). Variant 2, "Settings Rail".
// Axis: layout. What the Path says (description, notes, Milestones) and
// what happens to it (who can get it, its link, publishing, history) are
// split: content on the left, a rail of settings on the right, all of it
// always on screen. Access is set right there, no Dialog.
import { useState } from "react";

import Button from "../../../components/Button";
import Link from "../../../components/Link";
import {
  type Actions,
  type ProtoState,
  AccessRadios,
  changes,
  CopyLinkButton,
  EditPathDialog,
  formatDate,
  holders,
  live,
  MilestonesSection,
  NotesSection,
  pathPageUrl,
} from "./shared";

export function VariantRail({
  state,
  actions,
}: {
  state: ProtoState;
  actions: Actions;
}) {
  const [editing, setEditing] = useState(false);
  const current = live(state);
  const pending = changes(state);
  const url = pathPageUrl();

  return (
    <>
      <div className="heading-row">
        <h1>{state.draft.name}</h1>
        <Button variant="secondary" onClick={() => setEditing(true)}>
          Edit Path
        </Button>
      </div>

      <div className="proto-rail-layout">
        <div>
          <h2 className="text-h4">About This Path</h2>
          <p>{state.draft.description}</p>
          {state.access === "request" && (
            <NotesSection notes={state.draft.notes} onSave={actions.setNotes} />
          )}
        </div>

        <aside className="proto-rail" aria-label="Path settings">
          <section aria-labelledby="rail-publish">
            <h2 id="rail-publish" className="text-h4">
              Publishing
            </h2>
            {state.justPublished ? (
              <p>
                Version {state.justPublished} is live. Users who have an earlier
                version keep it.
              </p>
            ) : pending.length === 0 ? (
              <p>Version {current.number} is live. Nothing to publish.</p>
            ) : (
              <>
                <p>Version {current.number} is live. Not published yet:</p>
                <ul className="proto-rail-changes">
                  {pending.map((c) => (
                    <li key={c.label}>{c.label}</li>
                  ))}
                </ul>
                <div className="proto-rail-stack">
                  <Button onClick={actions.publish}>
                    Publish Version {current.number + 1}
                  </Button>
                  <Button variant="secondary" onClick={actions.discard}>
                    Discard Changes
                  </Button>
                </div>
              </>
            )}
          </section>

          <section aria-labelledby="rail-access">
            <h2 id="rail-access" className="text-h4">
              Who Can Get It
            </h2>
            <AccessRadios
              value={state.access}
              onChange={actions.setAccess}
              name="access-rail"
              compact
            />
            <p className="text-sm">
              {state.access === "closed"
                ? "No one new can get this Path."
                : state.access === "request"
                  ? "Users Request it and you decide."
                  : "Any User can Add it straight away."}{" "}
              Users who have it keep it.
            </p>
          </section>

          <section aria-labelledby="rail-share">
            <h2 id="rail-share" className="text-h4">
              Share
            </h2>
            <p className="text-sm proto-break">
              <Link href={url} external>
                {url.replace(/^https?:\/\//, "")}
              </Link>
            </p>
            <CopyLinkButton url={url} />
          </section>

          <section aria-labelledby="rail-history">
            <h2 id="rail-history" className="text-h4">
              History
            </h2>
            <ol className="proto-rail-history" reversed>
              {[...state.versions].reverse().map((v) => (
                <li key={v.number}>
                  <b>Version {v.number}</b>
                  {v === current && " (live)"}
                  <br />
                  <span className="text-sm">
                    {formatDate(v.publishedAt)} · {holders(v.holders)}
                  </span>
                </li>
              ))}
            </ol>
          </section>
        </aside>
      </div>

      <MilestonesSection state={state} actions={actions} />

      <EditPathDialog
        open={editing}
        draft={state.draft}
        onClose={() => setEditing(false)}
        onSave={(n, d) => {
          actions.setNameDescription(n, d);
          setEditing(false);
        }}
      />
    </>
  );
}
