/** What the User last did from the Save Bar on this screen, until the next edit. */
export type LastAction = { kind: "saved" | "published"; number: number } | null;

/** The part of a Path's Draft the Save Bar reads. */
export interface SaveBarDraft {
  /** The newest saved version, or null with nothing saved. */
  latest: { number: number; published: boolean } | null;
  /** Whether the Draft has changed since `latest` was saved. */
  changed: boolean;
  /** Whether the Path is open. */
  open: boolean;
  /** Whether the User can publish: only a Guide can. */
  canPublish: boolean;
}

export type SaveBarStatus =
  /** The Draft differs from the latest version, or nothing is saved yet (`since` null). */
  | { kind: "unsaved"; since: number | null; canPublish: boolean }
  /** Just saved, not published. */
  | { kind: "saved"; number: number }
  /** Just published. `closed`: the Path is closed, so no one new can get it yet. */
  | { kind: "published"; number: number; closed: boolean }
  /** Nothing to save, and the newest version isn't published. */
  | { kind: "unpublished"; number: number }
  /** Nothing to save, and the newest version is published. */
  | { kind: "upToDate"; number: number }
  /** Nothing to save, for a User who can't publish. */
  | { kind: "current"; number: number };

export function saveBarStatus(
  draft: SaveBarDraft,
  lastAction: LastAction,
): SaveBarStatus {
  const { latest } = draft;
  if (!latest || draft.changed) {
    return {
      kind: "unsaved",
      since: latest?.number ?? null,
      canPublish: draft.canPublish,
    };
  }
  if (!draft.canPublish) return { kind: "current", number: latest.number };
  if (lastAction?.kind === "published") {
    return {
      kind: "published",
      number: lastAction.number,
      closed: !draft.open,
    };
  }
  if (lastAction?.kind === "saved") {
    return { kind: "saved", number: lastAction.number };
  }
  return latest.published
    ? { kind: "upToDate", number: latest.number }
    : { kind: "unpublished", number: latest.number };
}

export type SaveBarAction =
  | { kind: "discard" }
  | { kind: "save" }
  | { kind: "saveAndPublish" }
  | { kind: "publish"; number: number };

export interface SaveBarButton {
  action: SaveBarAction;
  label: string;
  /** Its label while the action is in flight (docs/adr/0013). */
  pendingLabel: string;
}

const DISCARD: SaveBarButton = {
  action: { kind: "discard" },
  label: "Discard Changes",
  pendingLabel: "Discarding…",
};
const SAVE: SaveBarButton = {
  action: { kind: "save" },
  label: "Save",
  pendingLabel: "Saving…",
};
const SAVE_AND_PUBLISH: SaveBarButton = {
  action: { kind: "saveAndPublish" },
  label: "Save & Publish",
  pendingLabel: "Publishing…",
};
const publishButton = (number: number): SaveBarButton => ({
  action: { kind: "publish", number },
  label: `Publish Version ${number}`,
  pendingLabel: "Publishing…",
});

type Views = {
  [K in SaveBarStatus["kind"]]: (
    status: Extract<SaveBarStatus, { kind: K }>,
  ) => { sentence: string; buttons: SaveBarButton[] };
};

/** Each status's one sentence and its buttons, the main action last. */
const VIEWS: Views = {
  unsaved: ({ since, canPublish }) => ({
    sentence:
      since === null
        ? "Nothing is saved yet."
        : `You have unsaved changes since Version ${since}.`,
    buttons: [
      ...(since === null ? [] : [DISCARD]),
      SAVE,
      ...(canPublish ? [SAVE_AND_PUBLISH] : []),
    ],
  }),
  saved: ({ number }) => ({
    sentence: `Version ${number} is saved but not published: no one new can get it yet.`,
    buttons: [publishButton(number)],
  }),
  published: ({ number, closed }) => ({
    sentence: closed
      ? `Version ${number} is published, but this Path is closed: no one new can get it until you open it.`
      : `Version ${number} is published: new Users can get it.`,
    buttons: [],
  }),
  unpublished: ({ number }) => ({
    sentence: `Version ${number} is saved but not published.`,
    buttons: [publishButton(number)],
  }),
  upToDate: ({ number }) => ({
    sentence: `Version ${number} is published.`,
    buttons: [],
  }),
  current: ({ number }) => ({
    sentence: `Version ${number} is saved.`,
    buttons: [],
  }),
};

export function saveBarView(status: SaveBarStatus): {
  sentence: string;
  buttons: SaveBarButton[];
} {
  return (
    VIEWS[status.kind] as (s: SaveBarStatus) => ReturnType<typeof saveBarView>
  )(status);
}

/** The question Discard Changes asks in place before it acts. */
export function discardQuestion(since: number): string {
  return `Discard your changes since Version ${since}? This can't be undone.`;
}
