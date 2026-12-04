import { useState } from "react";
import { redirect } from "@tanstack/react-router";

import {
  saveBarStatus,
  type LastAction,
  type SaveBarAction,
} from "../../components/SaveBar";

/*
 * What the Path editor's screens share (#260): Edit, its Settings and
 * Versions each load the Draft from `/api/paths/:pathId` (see
 * `src/worker/paths.ts`), and both Edit screens end with the Save Bar.
 */

export interface PathHead {
  id: string;
  name: string;
  description: string;
  createdAt: string;
}

export interface VersionSummary {
  id: string;
  number: number;
  savedAt: string;
  published: boolean;
  /** How many Users hold a copy of it. */
  holders: number;
  /** With none (#248), it can't be published and has no Trailhead. */
  milestones: number;
}

export interface MilestoneFields {
  name: string;
  description: string;
  doneWhen: string;
  outcome: string;
}

export interface Task {
  id: string;
  title: string;
}

export interface Milestone extends MilestoneFields {
  id: string;
  tasks: Task[];
}

/** Whether Users Add a version straight away or Request it (#248). */
export type Access = "open" | "request";

export interface Draft extends PathHead {
  milestones: Milestone[];
  updatedAt: string;
  /** Exactly what the latest version saved: nothing edited since. */
  matchesLatest: boolean;
  /** The Draft's Access, saved with the next version (#248). */
  access: Access;
  /** Requests waiting on the Guide, across every version. */
  pendingRequests: number;
  /** Newest first. */
  versions: VersionSummary[];
  /** The Draft's Notes About Getting Access (#246); empty for none. */
  accessNotes: string;
}

/**
 * The Draft for a screen's loader. Not signed in, not this User's Path,
 * offline: back to the list, as an unknown Product goes back to `/app`.
 */
export async function loadDraft(pathId: string): Promise<Draft> {
  const res = await fetch(`/api/paths/${pathId}`).catch(() => null);
  if (!res || !res.ok) {
    throw redirect({ to: "/app/paths" });
  }
  const { draft } = (await res.json()) as { draft: Draft };
  return draft;
}

/**
 * Plain `fetch` never times out on its own; this aborts after `timeoutMs`
 * so a request to a server that went away lands in a `catch` instead of
 * hanging. Same helper `/app` and the Product pages each keep a copy of.
 */
export function fetchWithTimeout(
  input: string,
  init: RequestInit,
  timeoutMs = 5_000,
): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(input, { ...init, signal: controller.signal }).finally(() =>
    clearTimeout(timeout),
  );
}

/**
 * Runs `fn`, then waits out the rest of `minMs`, so a pending button state
 * is perceivable rather than a flicker (docs/adr/0013). `Date.now()` stays
 * out of the component for the React Compiler's purity check. Same helper
 * `/app` and the Product pages each keep a copy of.
 */
export async function withMinimumDuration<T>(
  fn: () => Promise<T>,
  minMs = 400,
): Promise<T> {
  const startedAt = Date.now();
  try {
    return await fn();
  } finally {
    const remaining = minMs - (Date.now() - startedAt);
    if (remaining > 0) {
      await new Promise((resolve) => setTimeout(resolve, remaining));
    }
  }
}

export type Sent<T> =
  | { ok: true; body: T }
  | { ok: false; conflict: string | undefined };

/** A JSON request: the body on success, or a 409's own words. */
export async function send<T>(
  url: string,
  method: string,
  body?: unknown,
): Promise<Sent<T>> {
  const res = await fetchWithTimeout(url, {
    method,
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (res.ok) {
    return { ok: true, body: (await res.json()) as T };
  }
  if (res.status !== 409) {
    return { ok: false, conflict: undefined };
  }
  const { error } = (await res.json().catch(() => ({}))) as {
    error?: string;
  };
  return { ok: false, conflict: error };
}

export const CONNECTION_FAILED =
  "Something went wrong. Check your connection and try again.";
export const PUBLISH_FAILED = "We couldn't change that. Try again in a moment.";
const SAVE_FAILED = "We couldn't save a version. Try again in a moment.";
const DISCARD_FAILED =
  "We couldn't discard your changes. Try again in a moment.";

/** A version as a publish or unpublish answers it: no counts. */
export type PublishedVersion = Omit<VersionSummary, "holders" | "milestones">;

/** Swap in a version a publish or unpublish answered, keeping its counts. */
export function withVersion(
  versions: VersionSummary[],
  version: PublishedVersion,
): VersionSummary[] {
  return versions.map((v) =>
    v.number === version.number ? { ...v, ...version } : v,
  );
}

/**
 * The Save Bar's state and actions for one screen. `unsent` is whether the
 * screen holds edits not yet written to the Draft, which `flush` writes
 * before a save: it answers why it couldn't, or null. `touch` is for after
 * any Draft write lands.
 */
export function useSaveBar({
  draft,
  guide,
  unsent = false,
  flush = async () => null,
  onDiscarded,
}: {
  draft: Draft;
  guide: boolean;
  unsent?: boolean;
  flush?: () => Promise<string | null>;
  onDiscarded: (draft: Draft) => void;
}) {
  const [versions, setVersions] = useState(draft.versions);
  const [matchesLatest, setMatchesLatest] = useState(draft.matchesLatest);
  const [lastAction, setLastAction] = useState<LastAction>(null);
  const [pending, setPending] = useState<SaveBarAction["kind"] | null>(null);
  const [error, setError] = useState("");
  const pathUrl = `/api/paths/${draft.id}`;
  const latest = versions.at(0);

  async function save(publish: boolean) {
    const unwritten = await flush();
    if (unwritten !== null) {
      setError(unwritten);
      return;
    }
    const saved = await send<{ version: VersionSummary }>(
      `${pathUrl}/versions`,
      "POST",
      publish ? { publish: true } : undefined,
    );
    if (!saved.ok) {
      setError(saved.conflict ?? SAVE_FAILED);
      return;
    }
    const { version } = saved.body;
    setVersions((prev) => [version, ...prev]);
    setMatchesLatest(true);
    setLastAction({
      kind: version.published ? "published" : "saved",
      number: version.number,
    });
  }

  async function publish(number: number) {
    const sent = await send<{ version: PublishedVersion }>(
      `${pathUrl}/versions/${number}/published`,
      "PUT",
    );
    if (!sent.ok) {
      setError(sent.conflict ?? PUBLISH_FAILED);
      return;
    }
    setVersions((prev) => withVersion(prev, sent.body.version));
    setLastAction({ kind: "published", number });
  }

  async function discard() {
    const discarded = await send<{ draft: Draft }>(
      `${pathUrl}/discard-changes`,
      "POST",
    );
    if (!discarded.ok) {
      setError(discarded.conflict ?? DISCARD_FAILED);
      return;
    }
    const restored = discarded.body.draft;
    setVersions(restored.versions);
    setMatchesLatest(restored.matchesLatest);
    setLastAction(null);
    onDiscarded(restored);
  }

  async function act(action: SaveBarAction) {
    setError("");
    setPending(action.kind);
    try {
      await withMinimumDuration(() => {
        switch (action.kind) {
          case "save":
            return save(false);
          case "saveAndPublish":
            return save(true);
          case "publish":
            return publish(action.number);
          case "discard":
            return discard();
        }
      });
    } catch {
      setError(CONNECTION_FAILED);
    } finally {
      setPending(null);
    }
  }

  return {
    versions,
    status: saveBarStatus(
      {
        latest: latest ?? null,
        changed: !matchesLatest || unsent,
        canPublish: guide,
      },
      lastAction,
    ),
    pending,
    error,
    act,
    touch() {
      setMatchesLatest(false);
      setLastAction(null);
    },
  };
}
