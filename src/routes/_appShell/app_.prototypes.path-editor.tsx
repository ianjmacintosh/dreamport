// PROTOTYPE — throwaway (#259). Lives on 259-prototype-path-editor only;
// never merge. The Path editor overhaul: four variants behind a picker,
// all on one in-memory Path (see ./-prototype-path-editor/shared.tsx for
// the publishing model they share).
//
//   /app/prototypes/path-editor?v=1..4   the editor, as the Guide
//   /app/prototypes/path-editor?page     the Path's page, as a User sees it
//   add &reset to start the Path over
import { useCallback, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";

import type { BreadcrumbsProps } from "../../components/Breadcrumbs";
import { Picker } from "./-prototype-path-editor/Picker";
import { LiveView, live, useProtoState } from "./-prototype-path-editor/shared";
import { VariantBar } from "./-prototype-path-editor/VariantBar";
import { VariantPreview } from "./-prototype-path-editor/VariantPreview";
import { VariantRail } from "./-prototype-path-editor/VariantRail";
import { VariantTabs } from "./-prototype-path-editor/VariantTabs";
import "./-prototype-path-editor/prototype.css";

const VARIANTS = [
  { name: "Publish Bar", Component: VariantBar },
  { name: "Settings Rail", Component: VariantRail },
  { name: "Tabs", Component: VariantTabs },
  { name: "Preview First", Component: VariantPreview },
];

export const Route = createFileRoute("/_appShell/app_/prototypes/path-editor")({
  loader: () => ({
    breadcrumbs: {
      trail: [{ label: "Pathfinder", href: "/app/paths" }],
      current: "Pop-Up Shop Launch",
    } satisfies BreadcrumbsProps,
  }),
  component: Harness,
});

function Harness() {
  const [state, actions] = useProtoState();
  const params = new URLSearchParams(location.search);
  const requested = parseInt(params.get("v") ?? "", 10);
  const [current, setCurrent] = useState(
    requested >= 1 && requested <= VARIANTS.length ? requested - 1 : 0,
  );
  const onChange = useCallback((i: number) => {
    setCurrent(i);
    const url = new URL(location.href);
    url.searchParams.set("v", String(i + 1));
    url.searchParams.delete("reset");
    history.replaceState(history.state, "", url);
  }, []);

  if (params.has("page")) {
    const v = live(state);
    return (
      <>
        <h1>{v.snapshot.name}</h1>
        <p className="text-sm">Version {v.number} · Price: Free</p>
        <LiveView state={state} showRequest />
      </>
    );
  }

  const { Component } = VARIANTS[current];
  return (
    <>
      {/* Keyed so switching re-mounts the variant; the Path's state is
          shared, so every variant shows the same Draft. */}
      <Component key={current} state={state} actions={actions} />
      <Picker
        names={VARIANTS.map((v) => v.name)}
        current={current}
        onChange={onChange}
        position="top"
      />
    </>
  );
}
