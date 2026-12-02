// PROTOTYPE — throwaway (#259). Lives on 259-prototype-path-editor only;
// never merge.
//
// The shared ground every variant stands on: one in-memory Path, the
// proposed publishing model, and the pieces that aren't the axis being
// compared (Milestones and Tasks, the Edit Path Dialog, the Access radios).
//
// The model every variant assumes:
// - The page is always the Draft. "Publish Version {n}" turns the Draft
//   into the next version and makes it the one new Users get, in one step.
//   Save as New Version and per-version Publish are gone.
// - Exactly one version is live: the newest. Users who hold an older one
//   keep it (#228); nobody else can get it.
// - Access is one setting, Closed / By Request / Open (#248), so "Path
//   Status: Open" is gone and Closed replaces Unpublish.
// - The Path has one address to share: its page, which always shows the
//   live version.
/* eslint-disable react-refresh/only-export-components -- throwaway prototype */
import { useEffect, useRef, useState } from "react";

import Button from "../../../components/Button";
import Dialog from "../../../components/Dialog";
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

export interface Snapshot {
  name: string;
  description: string;
  notes: string;
  milestones: Milestone[];
}

export interface Version {
  number: number;
  publishedAt: string;
  /** Users who hold this version. */
  holders: number;
  snapshot: Snapshot;
}

export type Access = "closed" | "request" | "open";

export interface ProtoState {
  draft: Snapshot;
  /** Oldest first; the last one is live. */
  versions: Version[];
  access: Access;
  /** Set by Publish, cleared by the next edit. */
  justPublished: number | null;
}

export const ACCESS: { key: Access; name: string; hint: string }[] = [
  {
    key: "closed",
    name: "Closed",
    hint: "No one new can get this Path. Users who have it keep it.",
  },
  {
    key: "request",
    name: "By Request",
    hint: "A User Requests it, and you decide who gets it.",
  },
  {
    key: "open",
    name: "Open",
    hint: "Any User can Add it straight away.",
  },
];

export const accessName = (a: Access) =>
  ACCESS.find((x) => x.key === a)?.name ?? a;

const NOTES_V3 = `Access costs $40 (US dollars), paid once.

How to pay:
1. Send $40 by PayPal to marta.popups@example.com.
2. In the payment note, write the email address you use on Dreamport.
3. Come back here and press Request.

I check payments every evening and Approve Requests within two days.`;

const NOTES_DRAFT = `Access costs $35 (US dollars), paid once. Market season discount until December 31.

How to pay:
1. Send $35 by PayPal to marta.popups@example.com.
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

function v3(): Snapshot {
  return {
    name: "Pop-Up Shop Launch",
    description:
      "Take a product from your kitchen table to a weekend market stall: price it, test it on real buyers, and leave with a list of people who want more.",
    notes: NOTES_V3,
    milestones: clone(MILESTONES),
  };
}

export function initialState(): ProtoState {
  const live = v3();
  const draft = clone(live);
  draft.notes = NOTES_DRAFT;
  draft.milestones[1].tasks.push({
    id: "t9",
    title: "Decide on a bundle price for two",
  });
  const v1 = clone(live);
  v1.milestones = v1.milestones.slice(0, 3);
  v1.notes = "";
  return {
    draft,
    versions: [
      {
        number: 1,
        publishedAt: "2026-09-02T14:10:00Z",
        holders: 4,
        snapshot: v1,
      },
      {
        number: 2,
        publishedAt: "2026-10-14T18:32:00Z",
        holders: 9,
        snapshot: clone(live),
      },
      {
        number: 3,
        publishedAt: "2026-11-18T12:05:00Z",
        holders: 12,
        snapshot: live,
      },
    ],
    access: "request",
    justPublished: null,
  };
}

export const live = (s: ProtoState) => s.versions[s.versions.length - 1];

export interface Change {
  /** Which part of the page it's about, for variants that mark sections. */
  area: "name" | "description" | "notes" | "milestones";
  label: string;
}

/** What the Draft has that the live version doesn't, in page order. */
export function changes(s: ProtoState): Change[] {
  const a = live(s).snapshot;
  const b = s.draft;
  const out: Change[] = [];
  if (a.name !== b.name) out.push({ area: "name", label: "Name" });
  if (a.description !== b.description)
    out.push({ area: "description", label: "About This Path" });
  if (a.notes !== b.notes)
    out.push({ area: "notes", label: "Notes About Getting Access" });
  for (const m of b.milestones) {
    const old = a.milestones.find((x) => x.id === m.id);
    if (!old) {
      out.push({ area: "milestones", label: `New Milestone: ${m.name}` });
      continue;
    }
    const added = m.tasks.filter(
      (t) => !old.tasks.some((o) => o.id === t.id),
    ).length;
    const removed = old.tasks.filter(
      (o) => !m.tasks.some((t) => t.id === o.id),
    ).length;
    const edited = m.tasks.filter((t) =>
      old.tasks.some((o) => o.id === t.id && o.title !== t.title),
    ).length;
    const bits = [
      added && `${added} Task${added > 1 ? "s" : ""} added`,
      edited && `${edited} Task${edited > 1 ? "s" : ""} edited`,
      removed && `${removed} Task${removed > 1 ? "s" : ""} removed`,
    ].filter(Boolean);
    if (bits.length)
      out.push({ area: "milestones", label: `${m.name}: ${bits.join(", ")}` });
  }
  return out;
}

export function taskStatus(
  s: ProtoState,
  milestoneId: string,
  task: Task,
): "new" | "edited" | null {
  const old = live(s).snapshot.milestones.find((m) => m.id === milestoneId);
  const o = old?.tasks.find((t) => t.id === task.id);
  if (!o) return "new";
  return o.title === task.title ? null : "edited";
}

// -------------------------------------------------------------- actions --

export interface Actions {
  setNameDescription: (name: string, description: string) => void;
  setNotes: (notes: string) => void;
  addTask: (milestoneId: string, title: string) => void;
  renameTask: (milestoneId: string, taskId: string, title: string) => void;
  deleteTask: (milestoneId: string, taskId: string) => void;
  setAccess: (a: Access) => void;
  publish: () => void;
  discard: () => void;
}

const STORAGE = "proto-259-path-editor";

/** State lives in localStorage so the Path page preview (a new tab) and
 *  a reload see the same Path. `?reset` starts over. */
export function useProtoState(): [ProtoState, Actions] {
  const [state, setState] = useState<ProtoState>(() => {
    if (new URLSearchParams(location.search).has("reset")) {
      localStorage.removeItem(STORAGE);
    }
    const saved = localStorage.getItem(STORAGE);
    return saved ? (JSON.parse(saved) as ProtoState) : initialState();
  });

  useEffect(() => {
    localStorage.setItem(STORAGE, JSON.stringify(state));
  }, [state]);

  const edit = (f: (d: Snapshot) => void) =>
    setState((s) => {
      const draft = clone(s.draft);
      f(draft);
      return { ...s, draft, justPublished: null };
    });
  const onMilestone = (id: string, f: (m: Milestone) => void) =>
    edit((d) => {
      const m = d.milestones.find((x) => x.id === id);
      if (m) f(m);
    });

  const actions: Actions = {
    setNameDescription: (name, description) =>
      edit((d) => {
        d.name = name;
        d.description = description;
      }),
    setNotes: (notes) => edit((d) => void (d.notes = notes)),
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
    setAccess: (access) => setState((s) => ({ ...s, access })),
    publish: () =>
      setState((s) => {
        const number = live(s).number + 1;
        return {
          ...s,
          versions: [
            ...s.versions,
            {
              number,
              publishedAt: new Date().toISOString(),
              holders: 0,
              snapshot: clone(s.draft),
            },
          ],
          justPublished: number,
        };
      }),
    discard: () =>
      setState((s) => ({
        ...s,
        draft: clone(live(s).snapshot),
        justPublished: null,
      })),
  };
  return [state, actions];
}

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

export const pathPageUrl = () =>
  `${location.origin}/app/prototypes/path-editor?page`;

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

// ----------------------------------------------------------- components --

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

export function AccessRadios({
  value,
  onChange,
  name,
  compact,
}: {
  value: Access;
  onChange: (a: Access) => void;
  name: string;
  /** No hints: for a narrow rail. */
  compact?: boolean;
}) {
  return (
    <div className="radio-group" role="radiogroup" aria-label="Access">
      {ACCESS.map((a) => (
        <label key={a.key}>
          <Radio
            name={name}
            value={a.key}
            checked={value === a.key}
            onChange={() => onChange(a.key)}
          />
          <span>
            <b>{a.name}</b>
            {!compact && (
              <>
                <br />
                <span className="text-sm">{a.hint}</span>
              </>
            )}
          </span>
        </label>
      ))}
    </div>
  );
}

export function ChangeAccessDialog({
  open,
  value,
  onClose,
  onSave,
}: {
  open: boolean;
  value: Access;
  onClose: () => void;
  onSave: (a: Access) => void;
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title="Change Access"
    >
      {open && (
        <ChangeAccessForm value={value} onClose={onClose} onSave={onSave} />
      )}
    </Dialog>
  );
}

function ChangeAccessForm({
  value,
  onClose,
  onSave,
}: {
  value: Access;
  onClose: () => void;
  onSave: (a: Access) => void;
}) {
  const [picked, setPicked] = useState(value);
  return (
    <>
      <p>Who can get this Path from now on. Users who have it keep it.</p>
      <AccessRadios value={picked} onChange={setPicked} name="access-dialog" />
      <div className="button-group button-group--end">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={() => onSave(picked)}>Save</Button>
      </div>
    </>
  );
}

export function EditPathDialog({
  open,
  draft,
  onClose,
  onSave,
}: {
  open: boolean;
  draft: Snapshot;
  onClose: () => void;
  onSave: (name: string, description: string) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()} title="Edit Path">
      {open && <EditPathForm draft={draft} onClose={onClose} onSave={onSave} />}
    </Dialog>
  );
}

function EditPathForm({
  draft,
  onClose,
  onSave,
}: {
  draft: Snapshot;
  onClose: () => void;
  onSave: (name: string, description: string) => void;
}) {
  const [name, setName] = useState(draft.name);
  const [description, setDescription] = useState(draft.description);
  return (
    <>
      <TextInput
        id="proto-path-name"
        label="Name"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <TextArea
        id="proto-path-description"
        label="Description"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
      />
      <div className="button-group button-group--end">
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={() => onSave(name.trim(), description.trim())}>
          Update Path
        </Button>
      </div>
    </>
  );
}

/** Notes edited in place. `heading` renders above, and the variant
 *  decides what goes around it. */
export function NotesEditor({
  notes,
  onSave,
  onCancel,
  headingId,
}: {
  notes: string;
  onSave: (notes: string) => void;
  onCancel: () => void;
  headingId: string;
}) {
  const [text, setText] = useState(notes);
  return (
    <>
      <TextArea
        id={`${headingId}-field`}
        labelledBy={headingId}
        autoFocus
        rows={8}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="button-group button-group--end">
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button onClick={() => onSave(text.trim())}>Save Notes</Button>
      </div>
    </>
  );
}

/**
 * Notes About Getting Access as a section: plain heading, the notes right
 * under it (no button in the heading's row to push them away), then Edit
 * Notes after them, the way Manage Milestones sits under the route.
 */
export function NotesSection({
  notes,
  onSave,
  marker,
}: {
  notes: string;
  onSave: (notes: string) => void;
  /** Rendered after the heading, e.g. a "Changed" tag. */
  marker?: React.ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  return (
    <section aria-labelledby="proto-notes-heading">
      <h2 id="proto-notes-heading" className="text-h4">
        Notes About Getting Access{marker}
      </h2>
      {editing ? (
        <NotesEditor
          notes={notes}
          headingId="proto-notes-heading"
          onCancel={() => setEditing(false)}
          onSave={(n) => {
            onSave(n);
            setEditing(false);
          }}
        />
      ) : (
        <>
          {notes ? (
            <NotesText text={notes} />
          ) : (
            <p>No notes yet. Users see only the Request button.</p>
          )}
          <p>
            <Button variant="secondary" onClick={() => setEditing(true)}>
              {notes ? "Edit Notes" : "Write Notes"}
            </Button>
          </p>
        </>
      )}
    </section>
  );
}

const taskCount = (n: number) =>
  n === 0 ? "No Tasks" : n === 1 ? "1 Task" : `${n} Tasks`;

/** The Milestones route and the picked Milestone's Tasks, as today's
 *  editor has them (minus drag-to-reorder, which isn't being compared). */
export function MilestonesSection({
  state,
  actions,
  markChanges,
}: {
  state: ProtoState;
  actions: Actions;
  /** Tag Tasks that differ from the live version. */
  markChanges?: boolean;
}) {
  const ms = state.draft.milestones;
  const [pickedId, setPickedId] = useState(ms[0]?.id);
  const picked = ms.find((m) => m.id === pickedId) ?? ms[0];
  const [newTask, setNewTask] = useState("");
  return (
    <div className="journey-split journey-split--route-first">
      <div>
        <h2 id="proto-milestones-heading">Milestones</h2>
        <ol
          aria-labelledby="proto-milestones-heading"
          className="journey-route"
        >
          {ms.map((m, i) => (
            <li
              key={m.id}
              className="journey-route-stop"
              data-status={m.id === picked.id ? "current" : "future"}
            >
              <span className="journey-route-dot">
                <span aria-hidden="true">{i + 1}</span>
              </span>
              <span className="journey-route-name">
                <button
                  type="button"
                  className="journey-route-pick"
                  aria-pressed={m.id === picked.id}
                  onClick={() => setPickedId(m.id)}
                >
                  {m.name}
                </button>
              </span>
              <span className="journey-route-outcome">
                {taskCount(m.tasks.length)}
              </span>
            </li>
          ))}
        </ol>
      </div>
      <section aria-labelledby="proto-picked-heading">
        <h3 id="proto-picked-heading">{picked.name}</h3>
        <p>{picked.outcome}</p>
        <p>{picked.description}</p>
        <h4>Done When</h4>
        <p>{picked.doneWhen}</p>
        <h4>Tasks</h4>
        <ol className="list list--cards" aria-label="Tasks">
          {picked.tasks.map((t) => (
            <TaskRow
              key={t.id}
              task={t}
              status={markChanges ? taskStatus(state, picked.id, t) : null}
              onRename={(title) => actions.renameTask(picked.id, t.id, title)}
              onDelete={() => actions.deleteTask(picked.id, t.id)}
            />
          ))}
        </ol>
        <form
          className="field-row"
          onSubmit={(e) => {
            e.preventDefault();
            if (!newTask.trim()) return;
            actions.addTask(picked.id, newTask.trim());
            setNewTask("");
          }}
        >
          <TextInput
            id="proto-new-task"
            label="Task title"
            value={newTask}
            onChange={(e) => setNewTask(e.target.value)}
          />
          <Button type="submit" variant="secondary">
            Add Task
          </Button>
        </form>
      </section>
    </div>
  );
}

function TaskRow({
  task,
  status,
  onRename,
  onDelete,
}: {
  task: Task;
  status: "new" | "edited" | null;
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
      <span className="list-row-name">
        {task.title}
        {status && (
          <span className="proto-tag">
            {status === "new" ? "New" : "Edited"}
          </span>
        )}
      </span>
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

/** What anyone opening the Path's address sees: the live version, as
 *  the Trailhead shows it. Used by the Path page preview and variant 4. */
export function LiveView({
  state,
  showRequest,
}: {
  state: ProtoState;
  showRequest: boolean;
}) {
  const v = live(state);
  const s = v.snapshot;
  const [requested, setRequested] = useState(false);
  return (
    <div className="journey-split">
      <div>
        <h2 id="proto-live-milestones">Milestones</h2>
        <ol aria-labelledby="proto-live-milestones" className="journey-route">
          {s.milestones.map((m, i) => (
            <li key={m.id} className="journey-route-stop" data-status="future">
              <span className="journey-route-dot">
                <span aria-hidden="true">{i + 1}</span>
              </span>
              <span className="journey-route-name">{m.name}</span>
              <span className="journey-route-outcome">{m.outcome}</span>
            </li>
          ))}
        </ol>
      </div>
      <div>
        <p>{s.description}</p>
        {state.access === "request" && s.notes && (
          <>
            <h2 className="text-h4">Notes About Getting Access</h2>
            <NotesText text={s.notes} />
          </>
        )}
        {showRequest && state.access === "request" && (
          <div className="button-group button-group--end">
            <Button disabled={requested} onClick={() => setRequested(true)}>
              {requested ? "Requested" : "Request"}
            </Button>
          </div>
        )}
        {showRequest && state.access === "open" && (
          <div className="button-group button-group--end">
            <Button disabled={requested} onClick={() => setRequested(true)}>
              {requested ? "Added" : "Add This Path"}
            </Button>
          </div>
        )}
        {state.access === "closed" && (
          <p>
            <i>This Path ({s.name}) is no longer available.</i>
          </p>
        )}
      </div>
    </div>
  );
}
