import { useRef, useState } from "react";
import { createFileRoute, useRouter } from "@tanstack/react-router";

import type { BreadcrumbsProps } from "../../components/Breadcrumbs";
import SaveBar from "../../components/SaveBar";
import TextArea from "../../components/TextArea";
import TextInput from "../../components/TextInput";
import { loadDraft, send, useSaveBar, type Draft } from "./-path-editor";

/** Mirror `src/worker/paths.ts`; the server enforces the real limits. */
const PATH_NAME_MAX_LENGTH = 200;
const PATH_DESCRIPTION_MAX_LENGTH = 2000;
const ACCESS_NOTES_MAX_LENGTH = 4000;

const UPDATE_FAILED = "We couldn't update that. Try again in a moment.";
const NO_NAME = "Add a name before saving a version.";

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
  accessNotes: string;
}

const fieldsOf = (draft: Draft): Fields => ({
  name: draft.name,
  description: draft.description,
  accessNotes: draft.accessNotes,
});

/**
 * The next version's own settings (#259, #260): its name, description
 * and, on a By Request Path, Notes About Getting Access. They go into the
 * same Draft as the Milestones, so the Save Bar here is the Edit screen's:
 * a field is written to the Draft when it loses focus, and before a save.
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
  const withNotes = guide && draft.access === "request";
  const pathUrl = `/api/paths/${draft.id}`;
  const unsent =
    fields.name !== written.name ||
    fields.description !== written.description ||
    (withNotes && fields.accessNotes !== written.accessNotes);

  const bar = useSaveBar({
    draft,
    guide,
    open: draft.open,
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
    if (withNotes && next.accessNotes !== last.accessNotes) {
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

  function flush(): Promise<string | null> {
    const next = fields;
    writing.current = writing.current.then(() => write(next, written));
    return writing.current;
  }

  /** On blur: write, unless the name is empty, which waits for a save to say so. */
  function writeOnBlur() {
    if (!unsent || !fields.name.trim()) return;
    setError("");
    void flush()
      .then((why) => setError(why ?? ""))
      .catch(() => setError(UPDATE_FAILED));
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
