// PROTOTYPE — throwaway (#300). Lives on 300-prototype-visual-identity only;
// never merge. Dreamport's visual identity, drawn as whole landing pages.
// Round 14: three forms of Dream Sequence's frame 2 (Real Talk); the top
// picker sets the footage's look (Punchy picked). Outside every layout, so
// each variant brings its own bar and footer.
//   /prototypes/identity?v=1..3&reel=1..4   keys: 1-3, ←/→, R replays
//   (the top picker sets the reel's look: mouse only)
import { useCallback, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";

import { Picker } from "./-prototype-identity/Picker";
import { REEL_LOOKS, ReelLookContext } from "./-prototype-identity/reelLook";
import {
  BlueThread,
  GreenThread,
  LinocutV,
} from "./-prototype-identity/Variants";

const VARIANTS = [
  { name: "Blue Thread", Component: BlueThread },
  { name: "Green Thread", Component: GreenThread },
  { name: "Linocut", Component: LinocutV },
];

export const Route = createFileRoute("/prototypes/identity")({
  validateSearch: (s: Record<string, unknown>): { v: number; reel: number } => {
    const v = Number(s.v);
    const reel = Number(s.reel);
    return {
      // Picks: Blue Thread (1) and the Punchy look (3).
      v: v >= 1 && v <= VARIANTS.length ? v : 1,
      reel: reel >= 1 && reel <= REEL_LOOKS.length ? reel : 3,
    };
  },
  component: IdentityPrototype,
});

function IdentityPrototype() {
  const { v, reel } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const [mountKey, setMountKey] = useState(0);
  const choose = useCallback(
    (i: number) =>
      void navigate({ search: (s) => ({ ...s, v: i + 1 }), replace: true }),
    [navigate],
  );
  const chooseLook = useCallback(
    (i: number) =>
      void navigate({ search: (s) => ({ ...s, reel: i + 1 }), replace: true }),
    [navigate],
  );
  const replay = useCallback(() => setMountKey((k) => k + 1), []);
  const { Component } = VARIANTS[v - 1];

  return (
    <ReelLookContext.Provider value={REEL_LOOKS[reel - 1]}>
      <Component key={`${v}-${mountKey}`} />
      {/* Second picker, top: how the dream reel's footage is treated. Keys
          stay with the bottom picker. */}
      <Picker
        names={REEL_LOOKS.map((x) => x.name)}
        current={reel - 1}
        onChange={chooseLook}
        position="top"
        keys={false}
      />
      <Picker
        names={VARIANTS.map((x) => x.name)}
        current={v - 1}
        onChange={choose}
        onReplay={replay}
      />
    </ReelLookContext.Provider>
  );
}
