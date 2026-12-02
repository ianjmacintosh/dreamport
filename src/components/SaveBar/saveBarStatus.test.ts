import { describe, expect, test } from "vitest";

import {
  discardQuestion,
  saveBarStatus,
  saveBarView,
  type LastAction,
  type SaveBarDraft,
} from "./saveBarStatus";

const GUIDES: SaveBarDraft = {
  latest: { number: 2, published: true },
  changed: false,
  open: true,
  canPublish: true,
};

/** The sentence and button labels the bar shows for a Draft and last action. */
function shown(draft: Partial<SaveBarDraft>, lastAction: LastAction = null) {
  const { sentence, buttons } = saveBarView(
    saveBarStatus({ ...GUIDES, ...draft }, lastAction),
  );
  return { sentence, buttons: buttons.map((b) => b.label) };
}

describe("the Save Bar", () => {
  test("with nothing saved yet: Save and Save & Publish, nothing to discard", () => {
    expect(shown({ latest: null, changed: true })).toEqual({
      sentence: "Nothing is saved yet.",
      buttons: ["Save", "Save & Publish"],
    });
  });

  test("with changes since a version: Discard Changes, Save and Save & Publish, even after a publish", () => {
    const changed = {
      sentence: "You have unsaved changes since Version 2.",
      buttons: ["Discard Changes", "Save", "Save & Publish"],
    };
    expect(shown({ changed: true })).toEqual(changed);
    expect(shown({ changed: true }, { kind: "published", number: 2 })).toEqual(
      changed,
    );
  });

  test("just saved: not published yet, with Publish for that version", () => {
    expect(
      shown(
        { latest: { number: 3, published: false } },
        { kind: "saved", number: 3 },
      ),
    ).toEqual({
      sentence:
        "Version 3 is saved but not published: no one new can get it yet.",
      buttons: ["Publish Version 3"],
    });
  });

  test("just published on an open Path: new Users can get it, no buttons", () => {
    expect(shown({}, { kind: "published", number: 2 })).toEqual({
      sentence: "Version 2 is published: new Users can get it.",
      buttons: [],
    });
  });

  test("just published on a closed Path: says no one new can get it until it's opened", () => {
    expect(shown({ open: false }, { kind: "published", number: 2 })).toEqual({
      sentence:
        "Version 2 is published, but this Path is closed: no one new can get it until you open it.",
      buttons: [],
    });
  });

  test("nothing to save and the newest version unpublished: Publish for it", () => {
    expect(shown({ latest: { number: 4, published: false } })).toEqual({
      sentence: "Version 4 is saved but not published.",
      buttons: ["Publish Version 4"],
    });
  });

  test("nothing to save and the newest version published: no buttons", () => {
    expect(shown({})).toEqual({
      sentence: "Version 2 is published.",
      buttons: [],
    });
  });

  test("for a User who can't publish: never Save & Publish or Publish, and never a word about publishing", () => {
    const plain = { canPublish: false };
    expect(shown({ ...plain, latest: null, changed: true })).toEqual({
      sentence: "Nothing is saved yet.",
      buttons: ["Save"],
    });
    expect(shown({ ...plain, changed: true })).toEqual({
      sentence: "You have unsaved changes since Version 2.",
      buttons: ["Discard Changes", "Save"],
    });
    expect(
      shown(
        { ...plain, latest: { number: 3, published: false } },
        { kind: "saved", number: 3 },
      ),
    ).toEqual({ sentence: "Version 3 is saved.", buttons: [] });
  });

  test("Discard Changes asks first, naming the version it goes back to", () => {
    expect(discardQuestion(2)).toBe(
      "Discard your changes since Version 2? This can't be undone.",
    );
  });
});
