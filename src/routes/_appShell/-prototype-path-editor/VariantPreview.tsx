// PROTOTYPE — throwaway (#259). Variant 4, "Preview First".
// Axis: interaction model. The page opens on what Users see (the live
// version, exactly as the Path's page shows it), so sharing is just this
// page's link. Editing is a mode you enter; in it, every section that
// differs from the live version is marked where it sits, with the live
// text a click away, and the page ends with Publish.
import { useState } from "react";

import Button from "../../../components/Button";
import Notice from "../../../components/Notice";
import {
  type Actions,
  type ProtoState,
  accessName,
  changes,
  ChangeAccessDialog,
  CopyLinkButton,
  EditPathDialog,
  live,
  LiveView,
  MilestonesSection,
  NotesSection,
  NotesText,
  pathPageUrl,
} from "./shared";
import { QuietButton } from "./VariantBar";

export function VariantPreview({
  state,
  actions,
}: {
  state: ProtoState;
  actions: Actions;
}) {
  const [mode, setMode] = useState<"live" | "edit">("live");
  const [dialog, setDialog] = useState<"path" | "access" | null>(null);
  const current = live(state);
  const pending = changes(state);
  const changed = new Set(pending.map((c) => c.area));

  return (
    <>
      <div className="heading-row">
        <h1>{mode === "live" ? current.snapshot.name : state.draft.name}</h1>
        <div className="button-group">
          {mode === "live" ? (
            <>
              <CopyLinkButton url={pathPageUrl()} />
              <Button onClick={() => setMode("edit")}>Edit Path</Button>
            </>
          ) : (
            <Button variant="secondary" onClick={() => setMode("live")}>
              View as Users See It
            </Button>
          )}
        </div>
      </div>

      {mode === "live" ? (
        <>
          <p className="text-sm">
            Version {current.number}
            <span aria-hidden="true"> · </span>
            Access: {accessName(state.access)}
            <span aria-hidden="true"> · </span>
            <QuietButton onClick={() => setDialog("access")}>
              Change Access
            </QuietButton>
          </p>
          {state.justPublished ? (
            <Notice>
              <p>Version {state.justPublished} is live: this is it.</p>
              <p>Users who have an earlier version keep it.</p>
            </Notice>
          ) : (
            pending.length > 0 && (
              <Notice>
                <p>
                  You have {pending.length} change
                  {pending.length > 1 ? "s" : ""} that Users don&apos;t see yet.
                </p>
                <p>
                  <QuietButton dialog={false} onClick={() => setMode("edit")}>
                    Review and publish them
                  </QuietButton>
                </p>
              </Notice>
            )
          )}
          <LiveView state={state} showRequest={false} />
        </>
      ) : (
        <>
          <p className="text-sm">
            Editing. Users see Version {current.number} until you publish.
            {pending.length > 0 && <> Marked sections have changed.</>}
          </p>

          <Marked
            on={changed.has("description") || changed.has("name")}
            live={
              <>
                <p>
                  <b>{current.snapshot.name}</b>
                </p>
                <p>{current.snapshot.description}</p>
              </>
            }
            version={current.number}
          >
            <div className="heading-row">
              <h2 className="text-h4">
                About This Path
                <ChangedTag
                  on={changed.has("description") || changed.has("name")}
                />
              </h2>
              <Button variant="secondary" onClick={() => setDialog("path")}>
                Edit Path Details
              </Button>
            </div>
            <p>{state.draft.description}</p>
          </Marked>

          {state.access === "request" && (
            <Marked
              on={changed.has("notes")}
              live={<NotesText text={current.snapshot.notes} />}
              version={current.number}
            >
              <NotesSection
                notes={state.draft.notes}
                onSave={actions.setNotes}
                marker={<ChangedTag on={changed.has("notes")} />}
              />
            </Marked>
          )}

          <MilestonesSection state={state} actions={actions} markChanges />

          <div className="button-group button-group--end">
            {pending.length > 0 && (
              <Button variant="secondary" onClick={actions.discard}>
                Discard Changes
              </Button>
            )}
            <Button
              disabled={pending.length === 0}
              onClick={() => {
                actions.publish();
                setMode("live");
              }}
            >
              Publish Version {current.number + 1}
            </Button>
          </div>
          {pending.length === 0 && (
            <p className="text-sm proto-end">
              Nothing has changed since Version {current.number}.
            </p>
          )}
        </>
      )}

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
    </>
  );
}

/** A section with a left accent when it differs from the live version,
 *  ending with a toggle to read what Users see now. The "Changed" tag
 *  goes in the section's own heading (see `ChangedTag`). */
function Marked({
  on,
  live,
  version,
  children,
}: {
  on: boolean;
  live: React.ReactNode;
  version: number;
  children: React.ReactNode;
}) {
  const [showing, setShowing] = useState(false);
  if (!on) return <div className="proto-marked-off">{children}</div>;
  return (
    <div className="proto-marked">
      {children}
      <p className="text-sm proto-marked-label">
        <button
          type="button"
          className="link-quiet proto-linkbutton"
          aria-expanded={showing}
          onClick={() => setShowing((s) => !s)}
        >
          {showing ? "Hide" : "Show"} what Users see now (Version {version})
        </button>
      </p>
      {showing && <div className="proto-marked-live">{live}</div>}
    </div>
  );
}

const ChangedTag = ({ on }: { on: boolean }) =>
  on ? <span className="proto-tag">Changed</span> : null;
