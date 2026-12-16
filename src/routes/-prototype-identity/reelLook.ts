// PROTOTYPE — throwaway (#300). How the dream reel's footage is treated,
// chosen from the picker at the top of the page and shared with every
// reel-filled word (the hero's "dream", the footer's DREAMPORT).
//   wash    white laid over the footage inside the canvas (0 = none)
//   filter  a CSS filter on the finished canvas element (works in Safari,
//           unlike the canvas's own ctx.filter)
import { createContext } from "react";

export type ReelLook = { name: string; wash: number; filter: string };

export const REEL_LOOKS: ReelLook[] = [
  { name: "Lifted", wash: 0.4, filter: "none" },
  { name: "Clean", wash: 0, filter: "none" },
  { name: "Punchy", wash: 0, filter: "contrast(1.3) saturate(1.4)" },
  {
    name: "Max Punch",
    wash: 0,
    filter: "contrast(1.6) saturate(1.7) brightness(1.05)",
  },
];

export const ReelLookContext = createContext<ReelLook>(REEL_LOOKS[3]);
