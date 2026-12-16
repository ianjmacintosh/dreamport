// PROTOTYPE — throwaway (#300). Lives on 300-prototype-visual-identity only;
// never merge. Dreamport's visual identity, drawn as whole landing pages.
// Round 8: Marker in Crimson & Sky with the Lifted reel; the Wordmark Reel
// footer on five grounds. Outside every layout, so
// each variant brings its own bar and footer.
//   /prototypes/identity?v=1..5   keys: 1-5, ←/→, R replays
import { useCallback, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";

import { Picker } from "./-prototype-identity/Picker";
import {
  Blush,
  Ink,
  Oxblood,
  Sky,
  White,
} from "./-prototype-identity/Variants";

const VARIANTS = [
  { name: "White", Component: White },
  { name: "Ink", Component: Ink },
  { name: "Oxblood", Component: Oxblood },
  { name: "Blush", Component: Blush },
  { name: "Sky", Component: Sky },
];

export const Route = createFileRoute("/prototypes/identity")({
  validateSearch: (s: Record<string, unknown>): { v: number } => {
    const v = Number(s.v);
    return { v: v >= 1 && v <= VARIANTS.length ? v : 1 };
  },
  component: IdentityPrototype,
});

function IdentityPrototype() {
  const { v } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const [mountKey, setMountKey] = useState(0);
  const choose = useCallback(
    (i: number) => void navigate({ search: { v: i + 1 }, replace: true }),
    [navigate],
  );
  const replay = useCallback(() => setMountKey((k) => k + 1), []);
  const { Component } = VARIANTS[v - 1];

  return (
    <>
      <Component key={`${v}-${mountKey}`} />
      <Picker
        names={VARIANTS.map((x) => x.name)}
        current={v - 1}
        onChange={choose}
        onReplay={replay}
      />
    </>
  );
}
