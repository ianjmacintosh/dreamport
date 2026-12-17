// PROTOTYPE — throwaway (#300). Lives on 300-prototype-visual-identity only;
// never merge. Dreamport's visual identity, drawn as whole landing pages.
// Round 18: every pick on one page. The bottom picker sets the Dream
// Sequence numbers' colour, the top one the footer's. Outside every
// layout, so the page brings its own bar and footer.
//   /prototypes/identity?v=1..4&foot=1..3   keys: 1-4 (numbers), ←/→
//   (the top picker, the footer, is mouse only)
import { useCallback, type CSSProperties } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";

import { Picker } from "./-prototype-identity/Picker";
import { Landing } from "./-prototype-identity/Variants";

// Contrast on white: 5.9, 3.9, 14.1 and 3.5 to 1 (huge display type).
const NUMBERS = [
  { name: "Crimson", color: "#c8102e" },
  { name: "iMessage Blue", color: "#0a7cff" },
  { name: "Navy", color: "#14285e" },
  { name: "Sky Blue", color: "#1f8fd6" },
];
// Sky links on each: 12.2, 11.9 and 12.9 to 1.
const FOOTERS = [
  { name: "Oxblood", color: "#2a0610" },
  { name: "Inky Navy", color: "#0b1433" },
  { name: "Midnight", color: "#070b18" },
];

export const Route = createFileRoute("/prototypes/identity")({
  validateSearch: (s: Record<string, unknown>): { v: number; foot: number } => {
    const v = Number(s.v);
    const foot = Number(s.foot);
    return {
      v: v >= 1 && v <= NUMBERS.length ? v : 1,
      foot: foot >= 1 && foot <= FOOTERS.length ? foot : 2,
    };
  },
  component: IdentityPrototype,
});

function IdentityPrototype() {
  const { v, foot } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const choose = useCallback(
    (i: number) =>
      void navigate({ search: (s) => ({ ...s, v: i + 1 }), replace: true }),
    [navigate],
  );
  const chooseFoot = useCallback(
    (i: number) =>
      void navigate({ search: (s) => ({ ...s, foot: i + 1 }), replace: true }),
    [navigate],
  );
  const colors = {
    "--num-color": NUMBERS[v - 1].color,
    "--foot-color": FOOTERS[foot - 1].color,
  } as CSSProperties;

  return (
    <div style={colors}>
      <Landing />
      <Picker
        names={FOOTERS.map((x) => x.name)}
        current={foot - 1}
        onChange={chooseFoot}
        position="top"
        keys={false}
      />
      <Picker
        names={NUMBERS.map((x) => x.name)}
        current={v - 1}
        onChange={choose}
      />
    </div>
  );
}
