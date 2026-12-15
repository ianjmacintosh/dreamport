// PROTOTYPE — throwaway (#300). Lives on 300-prototype-visual-identity only;
// never merge. Round 2. Dreamport's visual identity (a palette to replace Solarized
// Light and the violet → magenta bar, plus a signature motif), four ways,
// each drawn as a whole landing page so the palette is judged on a bar, a
// hero, a form, cards and a footer at once. Outside every layout, so each
// variant brings its own bar and footer.
//   /prototypes/identity?v=1..4&p=1..3   keys: 1-4, ←/→, R replays
//   p picks Marker's palette, from the second picker at the top.
import { useCallback, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";

import { Picker } from "./-prototype-identity/Picker";
import {
  DaylightStars,
  Kaleidoscope,
  Marker,
  Sorcerer,
} from "./-prototype-identity/Variants";

const MARKER_PALETTES = [
  "Cobalt & Lime",
  "Crimson & Sky",
  "Emerald & Flamingo",
];

const VARIANTS = [
  { name: "Marker", Component: Marker },
  { name: "Daylight Stars", Component: DaylightStars },
  { name: "Kaleidoscope", Component: Kaleidoscope },
  { name: "Sorcerer", Component: Sorcerer },
];

export const Route = createFileRoute("/prototypes/identity")({
  validateSearch: (s: Record<string, unknown>): { v: number; p: number } => {
    const v = Number(s.v);
    const p = Number(s.p);
    return {
      v: v >= 1 && v <= VARIANTS.length ? v : 1,
      p: p >= 1 && p <= MARKER_PALETTES.length ? p : 1,
    };
  },
  component: IdentityPrototype,
});

function IdentityPrototype() {
  const { v, p } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const [mountKey, setMountKey] = useState(0);
  const choose = useCallback(
    (i: number) =>
      void navigate({ search: (s) => ({ ...s, v: i + 1 }), replace: true }),
    [navigate],
  );
  const choosePalette = useCallback(
    (i: number) =>
      void navigate({ search: (s) => ({ ...s, p: i + 1 }), replace: true }),
    [navigate],
  );
  const replay = useCallback(() => setMountKey((k) => k + 1), []);
  const { Component } = VARIANTS[v - 1];

  return (
    <>
      <Component key={`${v}-${mountKey}`} palette={p - 1} />
      {v === 1 && (
        <Picker
          position="top"
          keys={false}
          names={MARKER_PALETTES}
          current={p - 1}
          onChange={choosePalette}
        />
      )}
      <Picker
        names={VARIANTS.map((x) => x.name)}
        current={v - 1}
        onChange={choose}
        onReplay={replay}
      />
    </>
  );
}
