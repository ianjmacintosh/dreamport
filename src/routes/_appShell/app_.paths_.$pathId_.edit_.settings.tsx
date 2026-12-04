import { useRef, useState } from "react";
import { createFileRoute, useRouter } from "@tanstack/react-router";

import type { BreadcrumbsProps } from "../../components/Breadcrumbs";
import Radio from "../../components/Radio";
import SaveBar from "../../components/SaveBar";
import TextArea from "../../components/TextArea";
import TextInput from "../../components/TextInput";
import {
  type Access,
  loadDraft,
  send,
  useSaveBar,
  type Draft,
} from "./-path-editor";

/** Mirror `src/worker/paths.ts`; the server enforces the real limits. */
const PATH_NAME_MAX_LENGTH = 200;
const PATH_DESCRIPTION_MAX_LENGTH = 2000;
const ACCESS_NOTES_MAX_LENGTH = 4000;

const UPDATE_FAILED = "We couldn't update that. Try again in a moment.";
const NO_NAME = "Add a name before saving a version.";

const ACCESS_CHOICES: { value: Access; name: string; hint: string }[] = [
  {
    value: "open",
    name: "Open",
    hint: "Any User can Add this version straight away.",
  },
  {
    value: "request",
    name: "By Request",
    hint: "A User Requests this version, and you Approve or Deny each Request.",
  },
];

// `edit_` so this page is a sibling of the Edit screen, which renders no
// `<Outlet />`, not its child.
export const Route = createFileRoute(
  "/_appShell/app_/paths_/$pathId_/edit_/settings",
)({
  // As the Edit screen: its state starts from the loader's, so never a
  // cached copy.
  gcTime: 0,
  loader: async ({ params }) => {
    const draft = await loadDraft(params.pathId);
    return {
      draft,
      breadcrumbs: {
        trail: [
          { label: "Pathfinder", href: "/app/paths" },
          { label: draft.name, href: `/app/paths/${draft.id}` },
          { label: "Edit", href: `/app/paths/${draft.id}/edit` },
        ],
        current: "Settings",
      } satisfies BreadcrumbsProps,
    };
  },
  component: PathSettings,
});

/** What the Settings screen edits, as typed or as last written to the Draft. */
interface Fields {
  name: string;
  description: string;
  access: Access;
  accessNotes: string;
}

const fieldsOf = (draft: Draft): Fields => ({
  name: draft.name,
  description: draft.description,
  access: draft.access,
  accessNotes: draft.accessNotes,
});

/**
 * The next version's own settings (#259, #260, #248): its name,
 * description and, for a Guide, its Access and, while By Request, its
 * Notes About Getting Access. They go into the same Draft as the
 * Milestones, so the Save Bar here is the Edit screen's: a text field is
 * written to the Draft when it loses focus, a picked Access at once, and
 * both before a save.
 */
function PathSettings() {
  const { draft } = Route.useLoaderData();
  const { guide } = Route.useRouteContext();
  const router = useRouter();
  const [fields, setFields] = useState<Fields>(() => fieldsOf(draft));
  const [written, setWritten] = useState<Fields>(() => fieldsOf(draft));
  const [error, setError] = useState("");
  // One write at a time, in order: a blur and a Save landing together
  // would otherwise race.
  const writing = useRef<Promise<string | null>>(Promise.resolve(null));
  const milestoneIds = useRef(draft.milestones.map((m) => ({ id: m.id })));
  const withNotes = guide && fields.access === "request";
  const pathUrl = `/api/paths/${draft.id}`;
  const unsent =
    fields.name !== written.name ||
    fields.description !== written.description ||
    (guide && fields.access !== written.access) ||
    (withNotes && fields.accessNotes !== written.accessNotes);

  const bar = useSaveBar({
    draft,
    guide,
    unsent,
    flush,
    onDiscarded: (restored) => {
      setFields(fieldsOf(restored));
      setWritten(fieldsOf(restored));
      void router.invalidate();
    },
  });

  /** Write whatever's changed since the last write; answers why it couldn't, or null. */
  async function write(next: Fields, last: Fields): Promise<string | null> {
    if (!next.name.trim()) return NO_NAME;
    let landed: Draft | null = null;
    if (next.name !== last.name || next.description !== last.description) {
      const sent = await send<{ draft: Draft }>(pathUrl, "PATCH", {
        name: next.name,
        description: next.description,
        milestones: milestoneIds.current,
      });
      if (!sent.ok) return sent.conflict ?? UPDATE_FAILED;
      landed = sent.body.draft;
    }
    if (guide && next.access !== last.access) {
      const sent = await send<{ draft: Draft }>(`${pathUrl}/access`, "PUT", {
        access: next.access,
      });
      if (!sent.ok) return sent.conflict ?? UPDATE_FAILED;
      landed = sent.body.draft;
    }
    if (
      guide &&
      next.access === "request" &&
      next.accessNotes !== last.accessNotes
    ) {
      const sent = await send<{ draft: Draft }>(
        `${pathUrl}/access-notes`,
        "PUT",
        {
          accessNotes: next.accessNotes,
        },
      );
      if (!sent.ok) return sent.conflict ?? UPDATE_FAILED;
      landed = sent.body.draft;
    }
    if (landed) {
      milestoneIds.current = landed.milestones.map((m) => ({ id: m.id }));
      setWritten(fieldsOf(landed));
      bar.touch();
      // The breadcrumbs come from the loader; rerun it for a new name.
      void router.invalidate();
    }
    return null;
  }

  function flush(next = fields): Promise<string | null> {
    writing.current = writing.current.then(() => write(next, written));
    return writing.current;
  }

  /** Write `next`, unless the name is empty, which waits for a save to say so. */
  function writeNow(next: Fields) {
    if (!next.name.trim()) return;
    setError("");
    void flush(next)
      .then((why) => setError(why ?? ""))
      .catch(() => setError(UPDATE_FAILED));
  }

  function writeOnBlur() {
    if (unsent) writeNow(fields);
  }

  function pickAccess(access: Access) {
    const next = { ...fields, access };
    setFields(next);
    writeNow(next);
  }

  return (
    <>
      <h1>Settings</h1>
      <TextInput
        id="path-name"
        label="Path name"
        value={fields.name}
        onChange={(e) => setFields({ ...fields, name: e.target.value })}
        onBlur={writeOnBlur}
        maxLength={PATH_NAME_MAX_LENGTH}
        required
      />
      <TextArea
        id="path-description"
        label="Description"
        value={fields.description}
        onChange={(e) => setFields({ ...fields, description: e.target.value })}
        onBlur={writeOnBlur}
        maxLength={PATH_DESCRIPTION_MAX_LENGTH}
      />
      {guide && (
        <>
          <h2 id="access-heading" className="text-h4">
            Access
          </h2>
          <div
            className="radio-group"
            role="radiogroup"
            aria-labelledby="access-heading"
          >
            {ACCESS_CHOICES.map((choice) => (
              <label key={choice.value}>
                <Radio
                  name="access"
                  value={choice.value}
                  checked={fields.access === choice.value}
                  onChange={() => pickAccess(choice.value)}
                />
                <b>{choice.name}</b>
                <span className="text-sm">
                  <br />
                  {choice.hint}
                </span>
              </label>
            ))}
          </div>
        </>
      )}
      {withNotes && (
        <>
          <h2 id="access-notes-heading" className="text-h4">
            Notes About Getting Access
          </h2>
          <TextArea
            id="access-notes"
            labelledBy="access-notes-heading"
            rows={8}
            value={fields.accessNotes}
            onChange={(e) =>
              setFields({ ...fields, accessNotes: e.target.value })
            }
            onBlur={writeOnBlur}
            maxLength={ACCESS_NOTES_MAX_LENGTH}
          />
        </>
      )}
      {error && <p role="alert">{error}</p>}
      <SaveBar
        status={bar.status}
        pending={bar.pending}
        error={bar.error}
        onAction={bar.act}
      />
    </>
  );
}
