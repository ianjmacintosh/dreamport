// PROTOTYPE — throwaway (#259). Round 3: every variant has the same
// screens (the Trailhead first, Edit opening on the Milestones, the
// version's own Settings, Path Settings with Close All Path Access), and
// diverges on where saving lives and where the version list with its
// Published status lives.
//   1  Save Bar           a bar stuck to the window's bottom on both edit
//                         screens; Versions is a screen of its own
//   2  Versions in Path   Save at the end of each edit screen; the version
//      Settings           list sits in Path Settings
//   3  Versions on        Save at the top beside Settings; the version list
//      Trailhead          sits on the Trailhead with Published check boxes
import { Fragment } from "react";

import Button from "../../../components/Button";
import {
  type Actions,
  type ProtoState,
  type Screen,
  EditMilestonesScreen,
  GuideTrailhead,
  isDirty,
  PathSettingsScreen,
  SaveButtons,
  statusText,
  useGo,
  VersionList,
  VersionSettingsScreen,
} from "./shared";

interface Props {
  state: ProtoState;
  actions: Actions;
  screen: Screen;
}

// ------------------------------------------------------------ 1. Save Bar --

function SaveBar({ state, actions }: Omit<Props, "screen">) {
  return (
    <div className="proto-bar" role="region" aria-label="Saving">
      <p role="status">{statusText(state)}</p>
      <div className="button-group">
        <SaveButtons state={state} actions={actions} />
      </div>
    </div>
  );
}

export function SaveBarVariant({ state, actions, screen }: Props) {
  const go = useGo();
  const bar = <SaveBar state={state} actions={actions} />;
  switch (screen) {
    case "edit":
      return (
        <EditMilestonesScreen state={state} actions={actions} bottom={bar} />
      );
    case "edit/settings":
      return (
        <VersionSettingsScreen state={state} actions={actions} bottom={bar} />
      );
    case "path-settings":
      return <PathSettingsScreen state={state} actions={actions} />;
    case "versions":
      return (
        <>
          <h1>Versions</h1>
          <p>
            New Users can get any published version. Users who have a version
            keep it, published or not.
          </p>
          <VersionList state={state} actions={actions} mode="buttons" />
        </>
      );
    default:
      return (
        <GuideTrailhead
          state={state}
          headingActions={
            <>
              <Button variant="secondary" onClick={() => go("versions")}>
                Versions
              </Button>
              <Button variant="secondary" onClick={() => go("path-settings")}>
                Path Settings
              </Button>
            </>
          }
        />
      );
  }
}

// ------------------------------------------ 2. Versions in Path Settings --

function SaveAtEnd({ state, actions }: Omit<Props, "screen">) {
  return (
    <>
      <div className="button-group button-group--end">
        <SaveButtons state={state} actions={actions} />
      </div>
      <p role="status" className="proto-end">
        {statusText(state)}
      </p>
    </>
  );
}

export function VersionsInPathSettings({ state, actions, screen }: Props) {
  const go = useGo();
  const end = <SaveAtEnd state={state} actions={actions} />;
  switch (screen) {
    case "edit":
      return (
        <EditMilestonesScreen state={state} actions={actions} bottom={end} />
      );
    case "edit/settings":
      return (
        <VersionSettingsScreen state={state} actions={actions} bottom={end} />
      );
    case "path-settings":
      return (
        <PathSettingsScreen
          state={state}
          actions={actions}
          extra={
            <>
              <h2 className="text-h4 proto-section">Versions</h2>
              <p>
                New Users can get any published version. Users who have a
                version keep it, published or not.
              </p>
              <VersionList state={state} actions={actions} mode="buttons" />
            </>
          }
        />
      );
    default:
      return (
        <GuideTrailhead
          state={state}
          headingActions={
            <Button variant="secondary" onClick={() => go("path-settings")}>
              Path Settings
            </Button>
          }
        />
      );
  }
}

// --------------------------------------------- 3. Versions on Trailhead --

function SaveAtTop({ state, actions }: Omit<Props, "screen">) {
  return <SaveButtons state={state} actions={actions} withDiscard={false} />;
}

function StatusUnderH1({ state, actions }: Omit<Props, "screen">) {
  return (
    <p role="status" className="text-sm">
      {statusText(state)}
      {isDirty(state) && (
        <>
          <span aria-hidden="true"> · </span>
          <a
            href="#"
            role="button"
            className="link-quiet"
            onClick={(e) => {
              e.preventDefault();
              actions.discard();
            }}
          >
            Discard Changes
          </a>
        </>
      )}
    </p>
  );
}

export function VersionsOnTrailhead({ state, actions, screen }: Props) {
  const go = useGo();
  const top = <StatusUnderH1 state={state} actions={actions} />;
  const save = <SaveAtTop state={state} actions={actions} />;
  switch (screen) {
    case "edit":
      return (
        <EditMilestonesScreen
          state={state}
          actions={actions}
          top={top}
          headingExtra={save}
        />
      );
    case "edit/settings":
      return (
        <VersionSettingsScreen
          state={state}
          actions={actions}
          top={top}
          headingExtra={save}
        />
      );
    case "path-settings":
      return <PathSettingsScreen state={state} actions={actions} />;
    default:
      return (
        <GuideTrailhead
          state={state}
          headingActions={
            <Button variant="secondary" onClick={() => go("path-settings")}>
              Path Settings
            </Button>
          }
          extra={
            <Fragment>
              <h2 className="text-h4 proto-section">Versions</h2>
              <p className="text-sm">
                Only you see this. New Users can get any published version.
              </p>
              <VersionList state={state} actions={actions} mode="checkbox" />
            </Fragment>
          }
        />
      );
  }
}
