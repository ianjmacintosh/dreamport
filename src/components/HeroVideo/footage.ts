/** Ian's launch footage (#300): silent, 10 s, looping. The phone copy is
 * smaller (854×480, ~0.8 MB) than the desktop one (1280×720, ~2.2 MB). */
export const FOOTAGE = {
  desktop: "/landing/reel.mp4",
  phone: "/landing/reel-phone.mp4",
  still: "/landing/reel_still.jpg",
  phoneQuery: "(max-width: 640px)",
} as const;

export const prefersReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;
