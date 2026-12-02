/* eslint-disable react-refresh/only-export-components -- throwaway prototype */
// PROTOTYPE — throwaway (#259). Lives on 259-prototype-path-editor only;
// never merge.
//
// Round 3's shared ground. The model, agreed with Ian after round 2:
// - A version holds everything: title, description, Access (Open or By
//   Request), Notes About Getting Access, and the Milestones and Tasks.
//   A saved version never changes (the book model).
// - Published is a version's own status. A saved version starts
//   unpublished; the Guide publishes it when ready. Several versions can be
//   published at once, so an old one can stay on sale exactly as it was.
//   Buttons: Save and Save & Publish while there are changes, Publish when
//   there aren't and the newest version isn't published.
// - Close All Path Access is a separate, Path-level emergency switch: while
//   it's on, no one new can get any version, published or not. Users who
//   already have a version never lose it, and pending Requests stay pending.
// - The Guide's Trailhead shows the newest published version.
// - Notes About Getting Access show on the Trailhead only for By Request.
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";

import Button from "../../../components/Button";
import Checkbox from "../../../components/Checkbox";
import Dialog from "../../../components/Dialog";
import Notice from "../../../components/Notice";
import Radio from "../../../components/Radio";
import TextArea from "../../../components/TextArea";
import TextInput from "../../../components/TextInput";

// ---------------------------------------------------------------- model --

export interface Task {
  id: string;
  title: string;
}

export interface Milestone {
  id: string;
  name: string;
  outcome: string;
  description: string;
  doneWhen: string;
  tasks: Task[];
}

export type Access = "open" | "request";

export interface Content {
  name: string;
  description: string;
  access: Access;
  notes: string;
  milestones: Milestone[];
}

export interface Version {
  number: number;
  savedAt: string;
  published: boolean;
  /** Users who hold this version. */
  holders: number;
  content: Content;
}

export interface ProtoState {
  pathClosed: boolean;
  /** The next version, being edited. */
  draft: Content;
  /** Oldest first. */
  versions: Version[];
  /** What the last Save / Publish did, until the next edit. */
  flash: { kind: "saved" | "published"; number: number } | null;
}

export const ACCESS: { key: Access; name: string; hint: string }[] = [
  { key: "open", name: "Open", hint: "Any User can Add it straight away." },
  {
    key: "request",
    name: "By Request",
    hint: "A User Requests it, and you decide who gets it.",
  },
];

export const accessName = (a: Access) =>
  ACCESS.find((x) => x.key === a)?.name ?? a;

const NOTES = `Access costs $40 (US dollars), paid once.

How to pay:
1. Send $40 by PayPal to marta.popups@example.com.
2. In the payment note, write the email address you use on Dreamport.
3. Come back here and press Request.

I check payments every evening (Lisbon time) and Approve Requests within two days.`;

const MILESTONES: Milestone[] = [
  {
    id: "m1",
    name: "Pick Your Market",
    outcome: "A stall booked for a Saturday",
    description:
      "Visit two or three weekend markets as a shopper first. Note who buys, what sells and what a stall costs.",
    doneWhen: "You've paid a deposit on a stall.",
    tasks: [
      { id: "t1", title: "Visit three markets on a Saturday morning" },
      { id: "t2", title: "Ask two stallholders what a good day looks like" },
      { id: "t3", title: "Book and pay for a stall" },
    ],
  },
  {
    id: "m2",
    name: "Price the First Batch",
    outcome: "A price you can defend",
    description:
      "Work out what one unit costs you, then what the market will bear. The gap is your margin.",
    doneWhen: "Every item has a price tag and you know your break-even.",
    tasks: [
      { id: "t4", title: "Add up the cost of one unit" },
      { id: "t5", title: "Check prices at three competing stalls" },
    ],
  },
  {
    id: "m3",
    name: "Sell Out a Saturday",
    outcome: "Real sales, real feedback",
    description:
      "Show up early, keep the stall full and talk to everyone who stops.",
    doneWhen: "The day is over and you've counted the till.",
    tasks: [
      { id: "t6", title: "Pack the car the night before" },
      { id: "t7", title: "Write down every question a buyer asks" },
    ],
  },
  {
    id: "m4",
    name: "Build the List",
    outcome: "Fifty people who want more",
    description:
      "A sign-up sheet on the stall and a reason to sign: first look at the next batch.",
    doneWhen: "Fifty names on the list.",
    tasks: [{ id: "t8", title: "Print a sign-up sheet" }],
  },
];

const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

const DESCRIPTION =
  "Take a product from your kitchen table to a weekend market stall: price it, test it on real buyers, and leave with a list of people who want more.";

export function initialState(): ProtoState {
  const v3: Content = {
    name: "Pop-Up Shop Launch",
    description: DESCRIPTION,
    access: "request",
    notes: NOTES,
    milestones: clone(MILESTONES),
  };
  const v1: Content = {
    ...clone(v3),
    access: "open",
    notes: "",
    milestones: clone(MILESTONES).slice(0, 3),
  };
  return {
    pathClosed: false,
    draft: clone(v3),
    versions: [
      {
        number: 1,
        savedAt: "2026-09-02T14:10:00Z",
        published: false,
        holders: 4,
        content: v1,
      },
      {
        number: 2,
        savedAt: "2026-10-14T18:32:00Z",
        published: true,
        holders: 9,
        content: clone(v3),
      },
      {
        number: 3,
        savedAt: "2026-11-18T12:05:00Z",
        published: true,
        holders: 12,
        content: clone(v3),
      },
    ],
    flash: null,
  };
}

export const latest = (s: ProtoState) => s.versions[s.versions.length - 1];

export const newestPublished = (s: ProtoState) =>
  [...s.versions].reverse().find((v) => v.published);

export const isDirty = (s: ProtoState) =>
  JSON.stringify(s.draft) !== JSON.stringify(latest(s).content);

// -------------------------------------------------------------- actions --

export type MilestoneFields = Omit<Milestone, "id" | "tasks">;

export interface Actions {
  setField: <K extends "name" | "description" | "access" | "notes">(
    key: K,
    value: Content[K],
  ) => void;
  editMilestone: (id: string, fields: MilestoneFields) => void;
  addMilestone: (fields: MilestoneFields) => string;
  addTask: (milestoneId: string, title: string) => void;
  renameTask: (milestoneId: string, taskId: string, title: string) => void;
  deleteTask: (milestoneId: string, taskId: string) => void;
  save: (publish: boolean) => void;
  setPublished: (number: number, published: boolean) => void;
  discard: () => void;
  setPathClosed: (closed: boolean) => void;
}

const STORAGE = "proto-259-path-editor-r3";

export function loadState(): ProtoState {
  const saved = localStorage.getItem(STORAGE);
  return saved ? (JSON.parse(saved) as ProtoState) : initialState();
}

/** State lives in localStorage so each screen (its own URL), the Path page
 *  and a reload see the same Path. `?reset` starts over. */
export function useProtoState(): [ProtoState, Actions] {
  const [state, setState] = useState<ProtoState>(() => {
    if (new URLSearchParams(location.search).has("reset")) {
      localStorage.removeItem(STORAGE);
    }
    return loadState();
  });

  useEffect(() => {
    localStorage.setItem(STORAGE, JSON.stringify(state));
  }, [state]);

  const edit = (f: (d: Content) => void) =>
    setState((s) => {
      const draft = clone(s.draft);
      f(draft);
      return { ...s, draft, flash: null };
    });
  const onMilestone = (id: string, f: (m: Milestone) => void) =>
    edit((d) => {
      const m = d.milestones.find((x) => x.id === id);
      if (m) f(m);
    });

  const actions: Actions = {
    setField: (key, value) => edit((d) => void (d[key] = value)),
    editMilestone: (id, fields) =>
      onMilestone(id, (m) => Object.assign(m, fields)),
    addMilestone: (fields) => {
      const id = `m${Date.now()}`;
      edit((d) => void d.milestones.push({ id, ...fields, tasks: [] }));
      return id;
    },
    addTask: (mid, title) =>
      onMilestone(mid, (m) => m.tasks.push({ id: `t${Date.now()}`, title })),
    renameTask: (mid, tid, title) =>
      onMilestone(mid, (m) => {
        const t = m.tasks.find((x) => x.id === tid);
        if (t) t.title = title;
      }),
    deleteTask: (mid, tid) =>
      onMilestone(mid, (m) => {
        m.tasks = m.tasks.filter((t) => t.id !== tid);
      }),
    save: (publish) =>
      setState((s) => {
        const number = latest(s).number + 1;
        return {
          ...s,
          versions: [
            ...s.versions,
            {
              number,
              savedAt: new Date().toISOString(),
              published: publish,
              holders: 0,
              content: clone(s.draft),
            },
          ],
          flash: { kind: publish ? "published" : "saved", number },
        };
      }),
    setPublished: (number, published) =>
      setState((s) => ({
        ...s,
        versions: s.versions.map((v) =>
          v.number === number ? { ...v, published } : v,
        ),
        flash:
          published && number === latest(s).number
            ? { kind: "published", number }
            : s.flash,
      })),
    discard: () =>
      setState((s) => ({ ...s, draft: clone(latest(s).content), flash: null })),
    setPathClosed: (pathClosed) => setState((s) => ({ ...s, pathClosed })),
  };
  return [state, actions];
}

// ------------------------------------------------------------- routing --

export const BASE = "/app/prototypes/path-editor";

export type Screen =
  | ""
  | "edit"
  | "edit/settings"
  | "path-settings"
  | "versions";

/** Each screen is its own URL, so the breadcrumbs follow it and Back works. */
export function useGo() {
  const navigate = useNavigate();
  return (screen: Screen) =>
    void navigate({
      to: "/app/prototypes/path-editor/$",
      params: { _splat: screen },
    });
}

export const pathPageUrl = () => `${location.origin}${BASE}/page`;
export const shortUrl = (url: string) => url.replace(/^https?:\/\//, "");

// ------------------------------------------------------------- helpers --

export function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export const holders = (n: number) =>
  n === 0 ? "No Users yet" : n === 1 ? "1 User has it" : `${n} Users have it`;

/** Plain text: a blank line starts a paragraph, a line break stays one. */
export function NotesText({ text }: { text: string }) {
  return text.split(/\n\s*\n/).map((paragraph, i) => {
    const lines = paragraph.split("\n");
    return (
      <p key={i}>
        {lines.map((line, j) => (
          <span key={j}>
            {line}
            {j < lines.length - 1 && <br />}
          </span>
        ))}
      </p>
    );
  });
}

export function CopyLinkButton({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return (
    <Button
      variant="secondary"
      state={copied ? "copied" : "ready"}
      onClick={() => {
        void navigator.clipboard?.writeText(url).catch(() => {});
        setCopied(true);
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setCopied(false), 1600);
      }}
    >
      <Button.State name="ready">Copy Link</Button.State>
      <Button.State name="copied">Copied Link</Button.State>
    </Button>
  );
}

// ------------------------------------------------- saving and publishing --

/** One sentence on where the version being edited stands. */
export function statusText(s: ProtoState): string {
  const v = latest(s);
  const closedTail = s.pathClosed
    ? " All Path access is closed, though, so no one new can get it until you reopen it."
    : "";
  if (s.flash?.kind === "saved")
    return `Version ${s.flash.number} is saved but not published: no one new can get it yet.`;
  if (s.flash?.kind === "published")
    return `Version ${s.flash.number} is published: new Users can get it.${closedTail}`;
  if (isDirty(s)) return `You have unsaved changes since Version ${v.number}.`;
  return v.published
    ? `Version ${v.number} is published. Nothing to save.`
    : `Version ${v.number} is saved but not published.`;
}

/** Save / Save & Publish with changes; Publish without, when the newest
 *  version isn't published; nothing when there's nothing to do. */
export function SaveButtons({
  state,
  actions,
  withDiscard = true,
}: {
  state: ProtoState;
  actions: Actions;
  withDiscard?: boolean;
}) {
  const v = latest(state);
  if (isDirty(state)) {
    return (
      <>
        {withDiscard && (
          <Button variant="secondary" onClick={actions.discard}>
            Discard Changes
          </Button>
        )}
        <Button variant="secondary" onClick={() => actions.save(false)}>
          Save
        </Button>
        <Button onClick={() => actions.save(true)}>Save &amp; Publish</Button>
      </>
    );
  }
  if (!v.published) {
    return (
      <Button onClick={() => actions.setPublished(v.number, true)}>
        Publish Version {v.number}
      </Button>
    );
  }
  return null;
}

/**
 * Every saved version, newest first, with its Published status. `mode`
 * picks the control: Publish / Unpublish buttons (Unpublish confirming in
 * place), or a "Published" check box that acts at once.
 */
export function VersionList({
  state,
  actions,
  mode,
}: {
  state: ProtoState;
  actions: Actions;
  mode: "buttons" | "checkbox";
}) {
  const [confirming, setConfirming] = useState<number | null>(null);
  return (
    <ul className="list proto-versions">
      {[...state.versions].reverse().map((v) => (
        <li key={v.number} className="list-row">
          <span className="list-row-name">
            <b>Version {v.number}</b>
            <span aria-hidden="true"> · </span>
            {v.published ? "Published" : "Not published"}
            <br />
            <span className="text-sm">
              {accessName(v.content.access)}
              <span aria-hidden="true"> · </span>
              Saved {formatDate(v.savedAt)}
              <span aria-hidden="true"> · </span>
              {holders(v.holders)}
            </span>
            {confirming === v.number && (
              <>
                <br />
                <span className="text-sm">
                  <i>
                    New Users can&apos;t get Version {v.number} once it&apos;s
                    unpublished. Users who have it keep it.
                  </i>
                </span>
              </>
            )}
          </span>
          <div className="list-row-action">
            {mode === "checkbox" ? (
              <label className="proto-check">
                <Checkbox
                  checked={v.published}
                  onChange={(e) =>
                    actions.setPublished(v.number, e.target.checked)
                  }
                />
                Published
              </label>
            ) : confirming === v.number ? (
              <div className="button-group">
                <Button variant="secondary" onClick={() => setConfirming(null)}>
                  Cancel
                </Button>
                <Button
                  onClick={() => {
                    actions.setPublished(v.number, false);
                    setConfirming(null);
                  }}
                >
                  Unpublish
                </Button>
              </div>
            ) : v.published ? (
              <Button
                variant="secondary"
                onClick={() => setConfirming(v.number)}
              >
                Unpublish
              </Button>
            ) : (
              <Button
                variant="secondary"
                onClick={() => actions.setPublished(v.number, true)}
              >
                Publish
              </Button>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

// ------------------------------------------------------------- screens --

const taskCount = (n: number) =>
  n === 0 ? "No Tasks" : n === 1 ? "1 Task" : `${n} Tasks`;

function RouteList({
  milestones,
  label,
  pickedId,
  onPick,
}: {
  milestones: Milestone[];
  label: string;
  pickedId?: string;
  onPick?: (id: string) => void;
}) {
  return (
    <ol aria-labelledby={label} className="journey-route">
      {milestones.map((m, i) => (
        <li
          key={m.id}
          className="journey-route-stop"
          data-status={m.id === pickedId ? "current" : "future"}
        >
          <span className="journey-route-dot">
            <span aria-hidden="true">{i + 1}</span>
          </span>
          <span className="journey-route-name">
            {onPick ? (
              <button
                type="button"
                className="journey-route-pick"
                aria-pressed={m.id === pickedId}
                onClick={() => onPick(m.id)}
              >
                {m.name}
              </button>
            ) : (
              m.name
            )}
          </span>
          <span className="journey-route-outcome">
            {onPick ? taskCount(m.tasks.length) : m.outcome}
          </span>
        </li>
      ))}
    </ol>
  );
}

function ClosedNotice() {
  return (
    <Notice>
      <p>
        All access to this Path is closed: no one new can get any version. Users
        who have one keep it.
      </p>
      <p>Reopen it from Path Settings.</p>
    </Notice>
  );
}

/**
 * The Guide's own Trailhead, where opening their Path lands: the newest
 * published version as Users see it, Edit Milestones under the route.
 * `actions` goes in the h1's row, `extra` at the end of the right column.
 */
export function GuideTrailhead({
  state,
  headingActions,
  extra,
}: {
  state: ProtoState;
  headingActions: React.ReactNode;
  extra?: React.ReactNode;
}) {
  const go = useGo();
  const shown = newestPublished(state);
  const content = shown?.content ?? state.draft;
  return (
    <>
      <div className="heading-row">
        <h1>{content.name}</h1>
        <div className="button-group">{headingActions}</div>
      </div>
      <p className="text-sm">
        {shown
          ? `Version ${shown.number} · ${accessName(content.access)}`
          : "Nothing published yet"}
      </p>
      {state.pathClosed && <ClosedNotice />}
      <div className="journey-split">
        <div>
          <h2 id="proto-route">Milestones</h2>
          <RouteList milestones={content.milestones} label="proto-route" />
          <p>
            <Button variant="secondary" onClick={() => go("edit")}>
              Edit Milestones
            </Button>
          </p>
        </div>
        <div>
          <p>{content.description}</p>
          {content.access === "request" && content.notes && (
            <>
              <h2 className="text-h4">Notes About Getting Access</h2>
              <NotesText text={content.notes} />
            </>
          )}
          {extra}
        </div>
      </div>
    </>
  );
}

/** What a User sees at the Path's address. */
export function UserTrailhead({ state }: { state: ProtoState }) {
  const [done, setDone] = useState(false);
  const shown = newestPublished(state);
  if (!shown || state.pathClosed) {
    return (
      <>
        <h1>Path not available</h1>
        <p>This Path is no longer available.</p>
      </>
    );
  }
  const c = shown.content;
  return (
    <>
      <h1>{c.name}</h1>
      <p className="text-sm">
        Version {shown.number} · {accessName(c.access)}
      </p>
      <div className="journey-split">
        <div>
          <h2 id="proto-user-route">Milestones</h2>
          <RouteList milestones={c.milestones} label="proto-user-route" />
        </div>
        <div>
          <p>{c.description}</p>
          {c.access === "request" && c.notes && (
            <>
              <h2 className="text-h4">Notes About Getting Access</h2>
              <NotesText text={c.notes} />
            </>
          )}
          <div className="button-group button-group--end">
            <Button disabled={done} onClick={() => setDone(true)}>
              {c.access === "request"
                ? done
                  ? "Requested"
                  : "Request"
                : done
                  ? "Added"
                  : "Add This Path"}
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}

/**
 * Editing the next version's Milestones. "Settings" in the h1's row opens
 * the version's own title, description, Access and notes. `top` goes under
 * the h1, `bottom` after the Milestones, `headingExtra` beside Settings.
 */
export function EditMilestonesScreen({
  state,
  actions,
  top,
  bottom,
  headingExtra,
}: {
  state: ProtoState;
  actions: Actions;
  top?: React.ReactNode;
  bottom?: React.ReactNode;
  headingExtra?: React.ReactNode;
}) {
  const go = useGo();
  const ms = state.draft.milestones;
  const [pickedId, setPickedId] = useState(ms[0]?.id);
  const picked = ms.find((m) => m.id === pickedId) ?? ms[0];
  const [dialog, setDialog] = useState<"edit" | "add" | null>(null);

  return (
    <>
      <div className="heading-row">
        <h1>{state.draft.name}</h1>
        <div className="button-group">
          <Button variant="secondary" onClick={() => go("edit/settings")}>
            Settings
          </Button>
          {headingExtra}
        </div>
      </div>
      {top}
      {state.pathClosed && <ClosedNotice />}

      <div className="journey-split journey-split--route-first">
        <div>
          <h2 id="proto-milestones">Milestones</h2>
          <RouteList
            milestones={ms}
            label="proto-milestones"
            pickedId={picked.id}
            onPick={setPickedId}
          />
          <p>
            <Button variant="secondary" onClick={() => setDialog("add")}>
              Add Milestone
            </Button>
          </p>
        </div>
        <section aria-labelledby="proto-picked">
          <div className="heading-row">
            <h3 id="proto-picked">{picked.name}</h3>
            <Button variant="secondary" onClick={() => setDialog("edit")}>
              Edit Milestone
            </Button>
          </div>
          <p>{picked.outcome}</p>
          <p>{picked.description}</p>
          <h4>Done When</h4>
          <p>{picked.doneWhen}</p>
          <h4>Tasks</h4>
          <TaskList key={picked.id} milestone={picked} actions={actions} />
        </section>
      </div>

      {bottom}

      <Dialog
        open={dialog !== null}
        onOpenChange={(o) => !o && setDialog(null)}
        title={dialog === "add" ? "Add Milestone" : "Edit Milestone"}
      >
        {dialog && (
          <MilestoneForm
            initial={dialog === "edit" ? picked : undefined}
            onCancel={() => setDialog(null)}
            onSave={(fields) => {
              if (dialog === "edit") actions.editMilestone(picked.id, fields);
              else setPickedId(actions.addMilestone(fields));
              setDialog(null);
            }}
          />
        )}
      </Dialog>
    </>
  );
}

/** The next version's own settings: they're saved with the version, so
 *  they change the draft like any Milestone edit. */
export function VersionSettingsScreen({
  state,
  actions,
  top,
  bottom,
  headingExtra,
}: {
  state: ProtoState;
  actions: Actions;
  top?: React.ReactNode;
  bottom?: React.ReactNode;
  headingExtra?: React.ReactNode;
}) {
  const d = state.draft;
  return (
    <>
      <div className="heading-row">
        <h1>Settings</h1>
        {headingExtra && <div className="button-group">{headingExtra}</div>}
      </div>
      {top}
      <p>
        These belong to the version you&apos;re editing. Users who have an
        earlier version keep its title, description, Access and notes.
      </p>
      <TextInput
        id="proto-title"
        label="Title"
        value={d.name}
        onChange={(e) => actions.setField("name", e.target.value)}
      />
      <TextArea
        id="proto-description"
        label="Description"
        value={d.description}
        onChange={(e) => actions.setField("description", e.target.value)}
      />
      <h2 id="proto-access" className="text-h4 proto-section">
        Access
      </h2>
      <div
        className="radio-group"
        role="radiogroup"
        aria-labelledby="proto-access"
      >
        {ACCESS.map((a) => (
          <label key={a.key}>
            <Radio
              name="proto-access"
              value={a.key}
              checked={d.access === a.key}
              onChange={() => actions.setField("access", a.key)}
            />
            <span>
              <b>{a.name}</b>
              <br />
              <span className="text-sm">{a.hint}</span>
            </span>
          </label>
        ))}
      </div>
      {d.access === "request" && (
        <>
          <h2 id="proto-notes" className="text-h4 proto-section">
            Notes About Getting Access
          </h2>
          <TextArea
            id="proto-notes-field"
            labelledBy="proto-notes"
            rows={8}
            value={d.notes}
            onChange={(e) => actions.setField("notes", e.target.value)}
          />
        </>
      )}
      {bottom}
    </>
  );
}

/** Path-level settings: the link to share, `extra`, and the emergency
 *  Close All Path Access at the end. */
export function PathSettingsScreen({
  state,
  actions,
  extra,
}: {
  state: ProtoState;
  actions: Actions;
  extra?: React.ReactNode;
}) {
  const [dialog, setDialog] = useState(false);
  const url = pathPageUrl();
  return (
    <>
      <h1>Path Settings</h1>
      {state.pathClosed && <ClosedNotice />}
      <h2 className="text-h4">Share</h2>
      <p className="text-sm proto-break">
        <a href={url} target="_blank" rel="noreferrer">
          {shortUrl(url)}
        </a>
      </p>
      <CopyLinkButton url={url} />
      {extra}
      <h2 className="text-h4 proto-section">
        {state.pathClosed ? "Path Access Is Closed" : "Close All Path Access"}
      </h2>
      {state.pathClosed ? (
        <>
          <p>
            No one new can get any version of this Path, published or not. Users
            who have a version keep it, and pending Requests stay pending.
            Reopen it to put things back as they were.
          </p>
          <p>
            <Button onClick={() => actions.setPathClosed(false)}>
              Reopen Path Access
            </Button>
          </p>
        </>
      ) : (
        <>
          <p>
            For emergencies. Stops anyone new getting any version of this Path,
            published or not, until you reopen it. Users who already have a
            version keep it.
          </p>
          <p>
            <Button variant="secondary" onClick={() => setDialog(true)}>
              Close All Path Access
            </Button>
          </p>
        </>
      )}
      <Dialog
        open={dialog}
        onOpenChange={setDialog}
        title="Close All Access to This Path?"
      >
        <p>
          No one new will be able to get any version of &ldquo;
          {state.draft.name}&rdquo;, including the published ones. Users who
          already have a version keep it, and pending Requests stay pending.
          Everything comes back as it was when you reopen it.
        </p>
        <div className="button-group button-group--end">
          <Button variant="secondary" onClick={() => setDialog(false)}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              actions.setPathClosed(true);
              setDialog(false);
            }}
          >
            Close All Path Access
          </Button>
        </div>
      </Dialog>
    </>
  );
}

// ----------------------------------------------------- Milestone pieces --

function MilestoneForm({
  initial,
  onCancel,
  onSave,
}: {
  initial?: MilestoneFields;
  onCancel: () => void;
  onSave: (f: MilestoneFields) => void;
}) {
  const [f, setF] = useState<MilestoneFields>({
    name: initial?.name ?? "",
    outcome: initial?.outcome ?? "",
    description: initial?.description ?? "",
    doneWhen: initial?.doneWhen ?? "",
  });
  const set =
    (k: keyof MilestoneFields) => (e: { target: { value: string } }) =>
      setF((x) => ({ ...x, [k]: e.target.value }));
  return (
    <>
      <TextInput
        id="pm-name"
        label="Name"
        value={f.name}
        onChange={set("name")}
      />
      <TextInput
        id="pm-outcome"
        label="Outcome"
        value={f.outcome}
        onChange={set("outcome")}
      />
      <TextArea
        id="pm-description"
        label="Description"
        value={f.description}
        onChange={set("description")}
      />
      <TextArea
        id="pm-done"
        label="Done When"
        value={f.doneWhen}
        onChange={set("doneWhen")}
      />
      <div className="button-group button-group--end">
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          disabled={!f.name.trim()}
          onClick={() =>
            onSave({
              name: f.name.trim(),
              outcome: f.outcome.trim(),
              description: f.description.trim(),
              doneWhen: f.doneWhen.trim(),
            })
          }
        >
          {initial ? "Update Milestone" : "Add Milestone"}
        </Button>
      </div>
    </>
  );
}

function TaskList({
  milestone,
  actions,
}: {
  milestone: Milestone;
  actions: Actions;
}) {
  const [title, setTitle] = useState("");
  return (
    <>
      {milestone.tasks.length > 0 && (
        <ol className="list list--cards" aria-label="Tasks">
          {milestone.tasks.map((t) => (
            <TaskRow
              key={t.id}
              task={t}
              onRename={(x) => actions.renameTask(milestone.id, t.id, x)}
              onDelete={() => actions.deleteTask(milestone.id, t.id)}
            />
          ))}
        </ol>
      )}
      <form
        className="field-row"
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim()) return;
          actions.addTask(milestone.id, title.trim());
          setTitle("");
        }}
      >
        <TextInput
          id="proto-new-task"
          label="Task title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <Button type="submit" variant="secondary">
          Add Task
        </Button>
      </form>
    </>
  );
}

function TaskRow({
  task,
  onRename,
  onDelete,
}: {
  task: Task;
  onRename: (title: string) => void;
  onDelete: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(task.title);
  if (editing) {
    return (
      <li className="list-row">
        <form
          className="field-row"
          onSubmit={(e) => {
            e.preventDefault();
            if (title.trim()) onRename(title.trim());
            setEditing(false);
          }}
        >
          <TextInput
            id={`proto-task-${task.id}`}
            label="Task title"
            value={title}
            autoFocus
            onChange={(e) => setTitle(e.target.value)}
          />
          <div className="button-group">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setEditing(false)}
            >
              Cancel
            </Button>
            <Button type="button" variant="secondary" onClick={onDelete}>
              Delete
            </Button>
            <Button type="submit">Update Task</Button>
          </div>
        </form>
      </li>
    );
  }
  return (
    <li className="list-row">
      <span className="list-row-name">{task.title}</span>
      <div className="list-row-action">
        <Button
          variant="secondary"
          onClick={() => {
            setTitle(task.title);
            setEditing(true);
          }}
        >
          Edit
        </Button>
      </div>
    </li>
  );
}
