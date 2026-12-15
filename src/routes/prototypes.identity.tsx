// PROTOTYPE — throwaway (#300). Lives on 300-prototype-visual-identity only;
// never merge. Dreamport's visual identity, drawn as whole landing pages.
// Round 4 combines Marker (Crimson & Sky, the dream reel inside the word)
// with Sorcerer's sparks, four ways; the panel on the right tunes the spark
// physics for all four. Outside every layout, so each variant brings its
// own bar and footer.
//   /prototypes/identity?v=1..4   keys: 1-4, ←/→, R replays
import { useCallback, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";

import { Picker } from "./-prototype-identity/Picker";
import { PhysicsPanel } from "./-prototype-identity/PhysicsPanel";
import {
  ButtonMagic,
  Everywhere,
  FromTheWord,
  SparkBand,
} from "./-prototype-identity/Variants";

const VARIANTS = [
  { name: "Everywhere", Component: Everywhere },
  { name: "From the Word", Component: FromTheWord },
  { name: "Spark Band", Component: SparkBand },
  { name: "Button Magic", Component: ButtonMagic },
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
      <PhysicsPanel />
      <Picker
        names={VARIANTS.map((x) => x.name)}
        current={v - 1}
        onChange={choose}
        onReplay={replay}
      />
    </>
  );
}
