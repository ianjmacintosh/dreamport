// PROTOTYPE — throwaway (#259). Lives on 259-prototype-path-editor only;
// never merge. The Path editor overhaul, round 3: three variants behind a
// picker, all on one in-memory Path (the model is at the top of
// ./-prototype-path-editor/shared.tsx). Round 1 is commit 59726da, round 2
// commit 55f7771.
//
// Each screen is its own address, so the breadcrumbs follow it:
//   /app/prototypes/path-editor                 the Guide's Trailhead
//   /app/prototypes/path-editor/edit            the Milestones
//   /app/prototypes/path-editor/edit/settings   the version's Settings
//   /app/prototypes/path-editor/path-settings   Path Settings
//   /app/prototypes/path-editor/versions        Versions (variant 1)
//   /app/prototypes/path-editor/page            the Path as a User sees it
// ?v=1..3 picks a variant (remembered); ?reset starts the Path over.
import { useCallback, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";

import type { BreadcrumbsProps } from "../../components/Breadcrumbs";
import { Picker } from "./-prototype-path-editor/Picker";
import {
  type Screen,
  BASE,
  loadState,
  newestPublished,
  UserTrailhead,
  useProtoState,
} from "./-prototype-path-editor/shared";
import {
  SaveBarVariant,
  VersionsInPathSettings,
  VersionsOnTrailhead,
} from "./-prototype-path-editor/Variants";
import "./-prototype-path-editor/prototype.css";

const VARIANTS = [
  { name: "Save Bar", Component: SaveBarVariant },
  { name: "Versions in Path Settings", Component: VersionsInPathSettings },
  { name: "Versions on Trailhead", Component: VersionsOnTrailhead },
];

const PICKED = "proto-259-variant";

const SCREENS: Record<Screen, string | null> = {
  "": null,
  edit: "Edit",
  "edit/settings": "Settings",
  "path-settings": "Path Settings",
  versions: "Versions",
};

function crumbs(splat: string): BreadcrumbsProps {
  const s = loadState();
  const name = (newestPublished(s)?.content ?? s.draft).name;
  const root = { label: "Pathfinder", href: "/app/paths" };
  const path = { label: name, href: BASE };
  if (splat === "edit/settings") {
    return {
      trail: [root, path, { label: "Edit", href: `${BASE}/edit` }],
      current: "Settings",
    };
  }
  const label = SCREENS[splat as Screen];
  return label
    ? { trail: [root, path], current: label }
    : { trail: [root], current: name };
}

export const Route = createFileRoute(
  "/_appShell/app_/prototypes/path-editor/$",
)({
  loader: ({ params }) => ({ breadcrumbs: crumbs(params._splat ?? "") }),
  component: Harness,
});

function Harness() {
  const [state, actions] = useProtoState();
  const splat = Route.useParams()._splat ?? "";
  const [current, setCurrent] = useState(() => {
    const n = parseInt(
      new URLSearchParams(location.search).get("v") ??
        localStorage.getItem(PICKED) ??
        "",
      10,
    );
    return n >= 1 && n <= VARIANTS.length ? n - 1 : 0;
  });
  const onChange = useCallback((i: number) => {
    setCurrent(i);
    localStorage.setItem(PICKED, String(i + 1));
    const url = new URL(location.href);
    url.searchParams.set("v", String(i + 1));
    url.searchParams.delete("reset");
    history.replaceState(history.state, "", url);
  }, []);

  if (splat === "page") return <UserTrailhead state={state} />;

  const screen = (splat in SCREENS ? splat : "") as Screen;
  const { Component } = VARIANTS[current];
  return (
    <>
      {/* Keyed so switching re-mounts the variant; the Path's state is
          shared, so every variant shows the same Path. */}
      <Component
        key={`${current}-${screen}`}
        state={state}
        actions={actions}
        screen={screen}
      />
      <Picker
        names={VARIANTS.map((v) => v.name)}
        current={current}
        onChange={onChange}
        position="top"
      />
    </>
  );
}
