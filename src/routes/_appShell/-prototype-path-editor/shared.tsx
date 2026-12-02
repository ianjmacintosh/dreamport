/* eslint-disable react-refresh/only-export-components -- throwaway prototype */
// PROTOTYPE — throwaway (#259). Lives on 259-prototype-path-editor only;
// never merge.
//
// Round 2's shared ground. The model, from Ian's round 1 notes:
// - Path settings (title, description, Access, Notes About Getting
//   Access) belong to the Path, not to a version. They save on their own
//   and every User sees them at once, so there's nothing to "publish".
// - A version holds what changes between versions: the Milestones, their
//   outcome, description and Done When, and their Tasks.
// - "Save Version {n}" turns the Milestones being edited into the next
//   version, and that's the one new Users get. No separate Publish: Access
//   (Closed / By Request / Open, #248) says whether anyone new gets it.
//   Users who hold an older version keep it (#228).
// - No running list of changes: Save is just disabled when nothing changed.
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

export interface Version {
  number: number;
  savedAt: string;
  /** Users who hold this version. */
  holders: number;
  milestones: Milestone[];
}

export type Access = "closed" | "request" | "open";

export interface ProtoState {
  name: string;
  description: string;
  notes: string;
  access: Access;
  /** The next version, being edited. */
  draft: Milestone[];
  /** Oldest first; the last one is what new Users get. */
  versions: Version[];
  /** Set by Save Version, cleared by the next Milestone edit. */
  justSaved: number | null;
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
  { key: "open", name: "Open", hint: "Any User can Add it straight away." },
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

export function initialState(): ProtoState {
  return {
    name: "Pop-Up Shop Launch",
    description:
      "Take a product from your kitchen table to a weekend market stall: price it, test it on real buyers, and leave with a list of people who want more.",
    notes: NOTES,
    access: "request",
    draft: clone(MILESTONES),
    versions: [
      {
        number: 1,
        savedAt: "2026-09-02T14:10:00Z",
        holders: 4,
        milestones: clone(MILESTONES).slice(0, 3),
      },
      {
        number: 2,
        savedAt: "2026-10-14T18:32:00Z",
        holders: 9,
        milestones: clone(MILESTONES),
      },
      {
        number: 3,
        savedAt: "2026-11-18T12:05:00Z",
        holders: 12,
        milestones: clone(MILESTONES),
      },
    ],
    justSaved: null,
  };
}

export const latest = (s: ProtoState) => s.versions[s.versions.length - 1];

export const isDirty = (s: ProtoState) =>
  JSON.stringify(s.draft) !== JSON.stringify(latest(s).milestones);

export const taskTotal = (ms: Milestone[]) =>
  ms.reduce((n, m) => n + m.tasks.length, 0);

// -------------------------------------------------------------- actions --

export type MilestoneFields = Omit<Milestone, "id" | "tasks">;

export interface Actions {
  setNameDescription: (name: string, description: string) => void;
  setNotes: (notes: string) => void;
  setAccess: (a: Access) => void;
  editMilestone: (id: string, fields: MilestoneFields) => void;
  addMilestone: (fields: MilestoneFields) => string;
  addTask: (milestoneId: string, title: string) => void;
  renameTask: (milestoneId: string, taskId: string, title: string) => void;
  deleteTask: (milestoneId: string, taskId: string) => void;
  saveVersion: () => void;
  discard: () => void;
}

const STORAGE = "proto-259-path-editor-r2";

/** State lives in localStorage so the Path page (a new tab) and a reload
 *  see the same Path. `?reset` starts over. */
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

  const editDraft = (f: (d: Milestone[]) => Milestone[] | void) =>
    setState((s) => {
      const d = clone(s.draft);
      return { ...s, draft: f(d) ?? d, justSaved: null };
    });
  const onMilestone = (id: string, f: (m: Milestone) => void) =>
    editDraft((d) => {
      const m = d.find((x) => x.id === id);
      if (m) f(m);
    });

  const actions: Actions = {
    setNameDescription: (name, description) =>
      setState((s) => ({ ...s, name, description })),
    setNotes: (notes) => setState((s) => ({ ...s, notes })),
    setAccess: (access) => setState((s) => ({ ...s, access })),
    editMilestone: (id, fields) =>
      onMilestone(id, (m) => Object.assign(m, fields)),
    addMilestone: (fields) => {
      const id = `m${Date.now()}`;
      editDraft((d) => [...d, { id, ...fields, tasks: [] }]);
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
    saveVersion: () =>
      setState((s) => {
        const number = latest(s).number + 1;
        return {
          ...s,
          versions: [
            ...s.versions,
            {
              number,
              savedAt: new Date().toISOString(),
              holders: 0,
              milestones: clone(s.draft),
            },
          ],
          justSaved: number,
        };
      }),
    discard: () =>
      setState((s) => ({
        ...s,
        draft: clone(latest(s).milestones),
        justSaved: null,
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

export const shortUrl = (url: string) => url.replace(/^https?:\/\//, "");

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

/** A quiet link that acts on the page: a button to assistive tech. */
export function QuietButton({
  onClick,
  children,
  dialog,
}: {
  onClick: () => void;
  children: React.ReactNode;
  dialog?: boolean;
}) {
  return (
    <a
      href="#"
      role="button"
      aria-haspopup={dialog ? "dialog" : undefined}
      className="link-quiet"
      onClick={(e) => {
        e.preventDefault();
        onClick();
      }}
    >
      {children}
    </a>
  );
}

/** "‹ Back to …" above a screen's h1, a step up the Path's screens. */
export function BackLink({
  onClick,
  children,
}: {
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <p className="text-sm proto-back">
      <QuietButton onClick={onClick}>
        <span aria-hidden="true">‹ </span>
        {children}
      </QuietButton>
    </p>
  );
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
}: {
  value: Access;
  onChange: (a: Access) => void;
  name: string;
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
            <br />
            <span className="text-sm">{a.hint}</span>
          </span>
        </label>
      ))}
    </div>
  );
}

/** Share: the address as its own line, then Copy Link. */
export function ShareBlock() {
  const url = pathPageUrl();
  return (
    <section aria-labelledby="proto-share">
      <h2 id="proto-share" className="text-h4">
        Share
      </h2>
      <p className="text-sm proto-break">
        <a href={url} target="_blank" rel="noreferrer">
          {shortUrl(url)}
        </a>
      </p>
      <CopyLinkButton url={url} />
    </section>
  );
}

/** History as round 1's rail had it: newest first, a date and who has it. */
export function HistoryBlock({ state }: { state: ProtoState }) {
  const current = latest(state);
  return (
    <section aria-labelledby="proto-history">
      <h2 id="proto-history" className="text-h4">
        History
      </h2>
      <ol className="proto-history" reversed>
        {[...state.versions].reverse().map((v) => (
          <li key={v.number}>
            <b>Version {v.number}</b>
            {v === current && " (current)"}
            <br />
            <span className="text-sm">
              {formatDate(v.savedAt)} · {holders(v.holders)}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/**
 * A section edited in place: heading, its content, then one secondary
 * button after the content (never in the heading's row, so the content
 * sits right under the heading).
 */
export function InPlace({
  id,
  heading,
  view,
  editLabel,
  form,
}: {
  id: string;
  heading: string;
  view: React.ReactNode;
  editLabel: string;
  form: (close: () => void) => React.ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="text-h4">
        {heading}
      </h2>
      {editing ? (
        form(() => setEditing(false))
      ) : (
        <>
          {view}
          <p>
            <Button variant="secondary" onClick={() => setEditing(true)}>
              {editLabel}
            </Button>
          </p>
        </>
      )}
    </section>
  );
}

export function TitleDescriptionForm({
  state,
  actions,
  close,
}: {
  state: ProtoState;
  actions: Actions;
  close: () => void;
}) {
  const [name, setName] = useState(state.name);
  const [description, setDescription] = useState(state.description);
  return (
    <>
      <TextInput
        id="proto-path-name"
        label="Title"
        value={name}
        autoFocus
        onChange={(e) => setName(e.target.value)}
      />
      <TextArea
        id="proto-path-description"
        label="Description"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
      />
      <div className="button-group button-group--end">
        <Button variant="secondary" onClick={close}>
          Cancel
        </Button>
        <Button
          onClick={() => {
            actions.setNameDescription(name.trim(), description.trim());
            close();
          }}
        >
          Save
        </Button>
      </div>
    </>
  );
}

export function NotesForm({
  state,
  actions,
  close,
  labelledBy,
}: {
  state: ProtoState;
  actions: Actions;
  close: () => void;
  labelledBy: string;
}) {
  const [text, setText] = useState(state.notes);
  return (
    <>
      <TextArea
        id={`${labelledBy}-field`}
        labelledBy={labelledBy}
        autoFocus
        rows={8}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="button-group button-group--end">
        <Button variant="secondary" onClick={close}>
          Cancel
        </Button>
        <Button
          onClick={() => {
            actions.setNotes(text.trim());
            close();
          }}
        >
          Save Notes
        </Button>
      </div>
    </>
  );
}

export const NotesView = ({ notes }: { notes: string }) =>
  notes ? (
    <NotesText text={notes} />
  ) : (
    <p>No notes yet. Users see only the Request button.</p>
  );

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

/** The Path as Users see it (its Trailhead): the current version's route on
 *  the left, `right` in the right column. */
export function TrailheadSplit({
  state,
  right,
}: {
  state: ProtoState;
  right: React.ReactNode;
}) {
  return (
    <div className="journey-split">
      <div>
        <h2 id="proto-route">Milestones</h2>
        <RouteList milestones={latest(state).milestones} label="proto-route" />
      </div>
      <div>{right}</div>
    </div>
  );
}

/** What a User sees on the Path's page. */
export function UserTrailhead({ state }: { state: ProtoState }) {
  const [done, setDone] = useState(false);
  return (
    <>
      <h1>{state.name}</h1>
      <p className="text-sm">
        Version {latest(state).number} · Access: {accessName(state.access)}
      </p>
      <TrailheadSplit
        state={state}
        right={
          <>
            <p>{state.description}</p>
            {state.access === "request" && state.notes && (
              <>
                <h2 className="text-h4">Notes About Getting Access</h2>
                <NotesText text={state.notes} />
              </>
            )}
            {state.access === "closed" ? (
              <p>
                <i>This Path ({state.name}) is no longer available.</i>
              </p>
            ) : (
              <div className="button-group button-group--end">
                <Button disabled={done} onClick={() => setDone(true)}>
                  {state.access === "request"
                    ? done
                      ? "Requested"
                      : "Request"
                    : done
                      ? "Added"
                      : "Add This Path"}
                </Button>
              </div>
            )}
          </>
        }
      />
    </>
  );
}

// ------------------------------------------------- the Milestones screen --

/**
 * The screen for the next version: the Milestones and their Tasks, ending
 * with Discard Changes and Save Version {n}. `header` goes above, since
 * each variant reaches it differently.
 */
export function MilestonesEditor({
  state,
  actions,
  header,
}: {
  state: ProtoState;
  actions: Actions;
  header: React.ReactNode;
}) {
  const ms = state.draft;
  const [pickedId, setPickedId] = useState(ms[0]?.id);
  const picked = ms.find((m) => m.id === pickedId) ?? ms[0];
  const [dialog, setDialog] = useState<"edit" | "add" | null>(null);
  const dirty = isDirty(state);
  const current = latest(state).number;

  return (
    <>
      {header}
      <p className="text-sm">
        {dirty
          ? `Editing Version ${current + 1}. New Users get Version ${current} until you save.`
          : `Version ${current} is current. Any change here starts Version ${current + 1}.`}
      </p>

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

      <div className="button-group button-group--end">
        {dirty && (
          <Button variant="secondary" onClick={actions.discard}>
            Discard Changes
          </Button>
        )}
        <Button disabled={!dirty} onClick={actions.saveVersion}>
          Save Version {current + 1}
        </Button>
      </div>
      {state.justSaved ? (
        <p role="status" className="proto-end">
          Version {state.justSaved} is saved: new Users get it. Users who have
          an earlier version keep theirs.
        </p>
      ) : (
        !dirty && (
          <p className="text-sm proto-end">
            Nothing has changed since Version {current}.
          </p>
        )
      )}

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
