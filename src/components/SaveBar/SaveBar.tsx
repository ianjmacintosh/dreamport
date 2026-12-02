import { useState } from "react";

import Button from "../Button";
import {
  discardQuestion,
  saveBarView,
  type SaveBarAction,
  type SaveBarStatus,
} from "./saveBarStatus";

interface SaveBarProps {
  status: SaveBarStatus;
  /** The action in flight, or null. */
  pending: SaveBarAction["kind"] | null;
  /** Why the last action didn't go through; empty for none. */
  error: string;
  onAction: (action: SaveBarAction) => Promise<void>;
}

/**
 * Where a Path's next version stands, stuck to the window's bottom on the
 * Path editor's screens (#259, docs/design-decisions.md): one sentence,
 * then the buttons for it, the main action last. Discard Changes asks in
 * place, in the bar, before it acts.
 */
export function SaveBar({ status, pending, error, onAction }: SaveBarProps) {
  const [isConfirmingDiscard, setIsConfirmingDiscard] = useState(false);
  const view = saveBarView(status);
  const confirming =
    isConfirmingDiscard && status.kind === "unsaved" && status.since !== null
      ? status.since
      : null;
  const isBusy = pending !== null;

  async function act(action: SaveBarAction) {
    await onAction(action);
    setIsConfirmingDiscard(false);
  }

  return (
    <div className="save-bar" role="region" aria-label="Saving">
      <p role="status">
        {confirming === null ? view.sentence : discardQuestion(confirming)}
      </p>
      {confirming !== null ? (
        <div className="button-group">
          <Button
            variant="secondary"
            disabled={isBusy}
            onClick={() => setIsConfirmingDiscard(false)}
          >
            Cancel
          </Button>
          <Button
            disabled={isBusy}
            state={pending === "discard" ? "pending" : "ready"}
            onClick={() => void act({ kind: "discard" })}
          >
            <Button.State name="ready">Discard Changes</Button.State>
            <Button.State name="pending">Discarding…</Button.State>
          </Button>
        </div>
      ) : (
        view.buttons.length > 0 && (
          <div className="button-group">
            {view.buttons.map(({ action, label, pendingLabel }, i) => (
              <Button
                key={action.kind}
                variant={
                  i === view.buttons.length - 1 ? "primary" : "secondary"
                }
                disabled={isBusy}
                state={pending === action.kind ? "pending" : "ready"}
                onClick={() =>
                  action.kind === "discard"
                    ? setIsConfirmingDiscard(true)
                    : void act(action)
                }
              >
                <Button.State name="ready">{label}</Button.State>
                <Button.State name="pending">{pendingLabel}</Button.State>
              </Button>
            ))}
          </div>
        )
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

export default SaveBar;
