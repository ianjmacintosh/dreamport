// PROTOTYPE — throwaway (#259). Variant 3, "Tabs".
// Axis: navigation. Three jobs, three tabs: Content (what the Path
// teaches), Access (who gets it, and the notes that only matter for By
// Request, kept beside that setting), and Publish & Share (a review of
// every change against the live version, then Publish, the link, history).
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
  NotesText,
  pathPageUrl,
} from "./shared";
import { QuietButton } from "./VariantBar";

type Tab = "content" | "access" | "publish";

const TABS: { key: Tab; label: string }[] = [
  { key: "content", label: "Content" },
  { key: "access", label: "Access" },
  { key: "publish", label: "Publish & Share" },
];

export function VariantTabs({
  state,
  actions,
}: {
  state: ProtoState;
  actions: Actions;
}) {
  const [tab, setTab] = useState<Tab>("content");
  const [editing, setEditing] = useState(false);
  const current = live(state);
  const pending = changes(state);
  const url = pathPageUrl();
  const notesChanged = current.snapshot.notes !== state.draft.notes;

  return (
    <>
      <div className="heading-row">
        <h1>{state.draft.name}</h1>
        <Button variant="secondary" onClick={() => setEditing(true)}>
          Edit Path
        </Button>
      </div>
      <p className="text-sm">
        Version {current.number} is live
        {pending.length > 0 && (
          <>
            <span aria-hidden="true"> · </span>
            <QuietButton dialog={false} onClick={() => setTab("publish")}>
              {pending.length} change{pending.length > 1 ? "s" : ""} not
              published
            </QuietButton>
          </>
        )}
      </p>

      <div className="proto-tabs" role="tablist" aria-label="Path editor">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            id={`tab-${t.key}`}
            aria-selected={tab === t.key}
            aria-controls={`panel-${t.key}`}
            className="proto-tab"
            onClick={() => setTab(t.key)}
          >
            {t.label}
            {t.key === "publish" && pending.length > 0 && (
              <span className="proto-tab-count">{pending.length}</span>
            )}
          </button>
        ))}
      </div>

      <div
        role="tabpanel"
        id={`panel-${tab}`}
        aria-labelledby={`tab-${tab}`}
        className="proto-tabpanel"
      >
        {tab === "content" && (
          <>
            <h2 className="text-h4">About This Path</h2>
            <p>{state.draft.description}</p>
            <MilestonesSection state={state} actions={actions} />
          </>
        )}

        {tab === "access" && (
          <>
            <h2 className="text-h4">Who Can Get This Path</h2>
            <p>Changes take effect at once. Users who have it keep it.</p>
            <AccessRadios
              value={state.access}
              onChange={actions.setAccess}
              name="access-tabs"
            />
            {state.access === "request" && (
              <NotesSection
                notes={state.draft.notes}
                onSave={actions.setNotes}
              />
            )}
            {state.access === "request" && notesChanged && (
              <p className="text-sm">
                Notes are part of the Path: Users see these once you publish
                them (Publish &amp; Share).
              </p>
            )}
          </>
        )}

        {tab === "publish" && (
          <>
            <h2 className="text-h4">
              {state.justPublished
                ? `Version ${state.justPublished} is live`
                : pending.length
                  ? `Changes Since Version ${current.number}`
                  : `Version ${current.number} is live`}
            </h2>
            {state.justPublished ? (
              <p>Users who have an earlier version keep it.</p>
            ) : pending.length === 0 ? (
              <p>Everything is published.</p>
            ) : (
              <>
                <ul className="proto-review">
                  {pending.map((c) => (
                    <li key={c.label}>
                      <b>{c.label}</b>
                      {c.area === "notes" && (
                        <div className="proto-review-diff">
                          <div>
                            <p className="text-sm">
                              <i>Version {current.number}</i>
                            </p>
                            <NotesText text={current.snapshot.notes} />
                          </div>
                          <div>
                            <p className="text-sm">
                              <i>Now</i>
                            </p>
                            <NotesText text={state.draft.notes} />
                          </div>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
                <div className="button-group button-group--end">
                  <Button variant="secondary" onClick={actions.discard}>
                    Discard Changes
                  </Button>
                  <Button onClick={actions.publish}>
                    Publish Version {current.number + 1}
                  </Button>
                </div>
              </>
            )}

            <h2 className="text-h4 proto-section">Share</h2>
            <div className="proto-share">
              <p className="proto-break">
                <Link href={url} external>
                  {url.replace(/^https?:\/\//, "")}
                </Link>
              </p>
              <CopyLinkButton url={url} />
            </div>

            <h2 className="text-h4 proto-section">Version History</h2>
            <ul className="list">
              {[...state.versions].reverse().map((v) => (
                <li key={v.number} className="list-row">
                  <span className="list-row-name">
                    <b>Version {v.number}</b>
                    {v === current && " (live)"}
                    <span aria-hidden="true"> · </span>
                    <span className="text-sm">
                      {formatDate(v.publishedAt)} · {holders(v.holders)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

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
