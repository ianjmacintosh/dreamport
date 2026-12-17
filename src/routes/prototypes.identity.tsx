// PROTOTYPE — throwaway (#300). Lives on 300-prototype-visual-identity only;
// never merge. Dreamport's visual identity, drawn as whole landing pages.
// Round 22: every pick on one page; the picker sets the cursors: a jumbo
// 128×128 arrow (two shapes) and a gloved pointer on links and buttons,
// or the system defaults. Art: Kenney's Cursor Pack (CC0), see
// public/prototype-cursors/README.md. Outside every layout, so the page
// brings its own bar and footer.
//   /prototypes/identity?v=1..3   keys: 1-3, ←/→, R replays
import { useCallback, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";

import { Picker } from "./-prototype-identity/Picker";
import { Landing } from "./-prototype-identity/Variants";

const VARIANTS = [
  { name: "Classic Arrow", cursor: "classic" },
  { name: "Toon Arrow", cursor: "toon" },
  { name: "Default", cursor: undefined },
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

  return (
    <div data-cursor={VARIANTS[v - 1].cursor}>
      <Landing key={mountKey} />
      <Picker
        names={VARIANTS.map((x) => x.name)}
        current={v - 1}
        onChange={choose}
        onReplay={replay}
      />
    </div>
  );
}
