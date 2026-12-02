// PROTOTYPE — throwaway (#259). Round 2: Path settings and a version's
// Milestones on separate screens, diverging on how those screens connect.
//   1  Three Screens   the Trailhead is the Path's home, with Path Settings
//                      and Edit Milestones as two sibling screens off it
//   2  Settings Home   Path Settings is the Path's home; the Milestones
//                      screen sits one level below it
//   3  Trailhead Hub   the Trailhead is home and settings are edited in
//                      place right on it; only Milestones get a screen
import { useState } from "react";

import Button from "../../../components/Button";
import {
  type Actions,
  type ProtoState,
  accessName,
  AccessRadios,
  BackLink,
  HistoryBlock,
  InPlace,
  latest,
  MilestonesEditor,
  NotesForm,
  NotesView,
  pathPageUrl,
  QuietButton,
  ShareBlock,
  taskTotal,
  TitleDescriptionForm,
  TrailheadSplit,
} from "./shared";

interface Props {
  state: ProtoState;
  actions: Actions;
}

// ---------------------------------------------------- settings sections --

function TitleDescription({
  state,
  actions,
  onTrailhead,
}: Props & { onTrailhead?: boolean }) {
  return (
    <InPlace
      id="proto-about"
      heading={onTrailhead ? "About This Path" : "Title and Description"}
      editLabel="Edit Title and Description"
      view={
        <>
          {!onTrailhead && (
            <p>
              <b>{state.name}</b>
            </p>
          )}
          <p>{state.description}</p>
        </>
      }
      form={(close) => (
        <TitleDescriptionForm state={state} actions={actions} close={close} />
      )}
    />
  );
}

function AccessSection({ state, actions }: Props) {
  return (
    <section aria-labelledby="proto-access">
      <h2 id="proto-access" className="text-h4">
        Access
      </h2>
      <AccessRadios
        value={state.access}
        onChange={actions.setAccess}
        name="proto-access"
      />
      <p className="text-sm proto-after-radios">
        Saved as soon as you pick. Users who have this Path keep it.
      </p>
    </section>
  );
}

function NotesSection({ state, actions }: Props) {
  if (state.access !== "request") return null;
  return (
    <InPlace
      id="proto-notes"
      heading="Notes About Getting Access"
      editLabel={state.notes ? "Edit Notes" : "Write Notes"}
      view={<NotesView notes={state.notes} />}
      form={(close) => (
        <NotesForm
          state={state}
          actions={actions}
          close={close}
          labelledBy="proto-notes"
        />
      )}
    />
  );
}

/** The Path's settings in two columns: what it says and who gets it on
 *  the left, Share and History on the right (round 1's rail). */
function SettingsColumns({
  state,
  actions,
  extra,
}: Props & { extra?: React.ReactNode }) {
  return (
    <div className="proto-rail-layout">
      <div className="proto-stack">
        <TitleDescription state={state} actions={actions} />
        <AccessSection state={state} actions={actions} />
        <NotesSection state={state} actions={actions} />
      </div>
      <aside className="proto-rail" aria-label="Sharing and history">
        {extra}
        <ShareBlock />
        <HistoryBlock state={state} />
      </aside>
    </div>
  );
}

const versionLine = (state: ProtoState) =>
  `Version ${latest(state).number} · Access: ${accessName(state.access)}`;

// ------------------------------------------------------- 1. Three Screens --

export function ThreeScreens({ state, actions }: Props) {
  const [screen, setScreen] = useState<"home" | "settings" | "milestones">(
    "home",
  );
  const home = () => setScreen("home");

  if (screen === "settings") {
    return (
      <>
        <BackLink onClick={home}>Back to {state.name}</BackLink>
        <h1>Path Settings</h1>
        <SettingsColumns state={state} actions={actions} />
      </>
    );
  }
  if (screen === "milestones") {
    return (
      <MilestonesEditor
        state={state}
        actions={actions}
        header={
          <>
            <BackLink onClick={home}>Back to {state.name}</BackLink>
            <h1>Edit Milestones</h1>
          </>
        }
      />
    );
  }
  return (
    <>
      <div className="heading-row">
        <h1>{state.name}</h1>
        <div className="button-group">
          <Button variant="secondary" onClick={() => setScreen("settings")}>
            Path Settings
          </Button>
          <Button variant="secondary" onClick={() => setScreen("milestones")}>
            Edit Milestones
          </Button>
        </div>
      </div>
      <p className="text-sm">{versionLine(state)}</p>
      <TrailheadSplit
        state={state}
        right={
          <>
            <p>{state.description}</p>
            {state.access === "request" && state.notes && (
              <>
                <h2 className="text-h4">Notes About Getting Access</h2>
                <NotesView notes={state.notes} />
              </>
            )}
          </>
        }
      />
    </>
  );
}

// ------------------------------------------------------ 2. Settings Home --

export function SettingsHome({ state, actions }: Props) {
  const [screen, setScreen] = useState<"home" | "milestones">("home");

  if (screen === "milestones") {
    return (
      <MilestonesEditor
        state={state}
        actions={actions}
        header={
          <>
            <BackLink onClick={() => setScreen("home")}>
              Back to {state.name}
            </BackLink>
            <h1>Edit Milestones</h1>
          </>
        }
      />
    );
  }
  const current = latest(state);
  return (
    <>
      <h1>{state.name}</h1>
      <p className="text-sm">
        {versionLine(state)}
        <span aria-hidden="true"> · </span>
        <a
          className="link-quiet"
          href={pathPageUrl()}
          target="_blank"
          rel="noreferrer"
        >
          View Path Page
        </a>
      </p>
      <SettingsColumns
        state={state}
        actions={actions}
        extra={
          <section aria-labelledby="proto-ms-summary">
            <h2 id="proto-ms-summary" className="text-h4">
              Milestones
            </h2>
            <p>
              Version {current.number} has {current.milestones.length}{" "}
              Milestones and {taskTotal(current.milestones)} Tasks.
            </p>
            <Button variant="secondary" onClick={() => setScreen("milestones")}>
              Edit Milestones
            </Button>
          </section>
        }
      />
    </>
  );
}

// ------------------------------------------------------ 3. Trailhead Hub --

export function TrailheadHub({ state, actions }: Props) {
  const [screen, setScreen] = useState<"home" | "milestones">("home");
  const [changingAccess, setChangingAccess] = useState(false);

  if (screen === "milestones") {
    return (
      <MilestonesEditor
        state={state}
        actions={actions}
        header={
          <>
            <BackLink onClick={() => setScreen("home")}>
              Back to {state.name}
            </BackLink>
            <h1>Edit Milestones</h1>
          </>
        }
      />
    );
  }
  return (
    <>
      <div className="heading-row">
        <h1>{state.name}</h1>
        <Button variant="secondary" onClick={() => setScreen("milestones")}>
          Edit Milestones
        </Button>
      </div>
      <p className="text-sm">
        {versionLine(state)}
        {!changingAccess && (
          <>
            <span aria-hidden="true"> · </span>
            <QuietButton onClick={() => setChangingAccess(true)}>
              Change Access
            </QuietButton>
          </>
        )}
      </p>
      {changingAccess && (
        <div className="proto-reveal">
          <AccessRadios
            value={state.access}
            onChange={actions.setAccess}
            name="proto-hub-access"
          />
          <p className="text-sm proto-after-radios">
            Saved as soon as you pick. Users who have this Path keep it.{" "}
            <QuietButton onClick={() => setChangingAccess(false)}>
              Done
            </QuietButton>
          </p>
        </div>
      )}
      <TrailheadSplit
        state={state}
        right={
          <div className="proto-stack">
            <TitleDescription state={state} actions={actions} onTrailhead />
            <NotesSection state={state} actions={actions} />
            <ShareBlock />
            <HistoryBlock state={state} />
          </div>
        }
      />
    </>
  );
}
