// PROTOTYPE — throwaway (#300). The picker from the prototype skill's
// PICKER.md, its markup, classes and behavior contract kept as specified.
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import "./picker.css";

export function Picker({
  names,
  current,
  onChange,
  onReplay,
  position,
  keys = true,
}: {
  names: string[];
  current: number;
  onChange: (i: number) => void;
  onReplay?: () => void;
  position?: "top";
  keys?: boolean;
}) {
  const items = useRef<(HTMLButtonElement | null)[]>([]);
  const [highlight, setHighlight] = useState({ width: 0, left: 0 });
  const [ready, setReady] = useState(false);

  useLayoutEffect(() => {
    const move = () => {
      const el = items.current[current];
      if (el) setHighlight({ width: el.offsetWidth, left: el.offsetLeft });
    };
    move();
    window.addEventListener("resize", move);
    return () => window.removeEventListener("resize", move);
  }, [current]);

  useEffect(() => {
    // Enable the slide only after first paint, so load doesn't animate.
    const id = requestAnimationFrame(() =>
      requestAnimationFrame(() => setReady(true)),
    );
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    if (!keys) return;
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable)
        return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const num = parseInt(e.key, 10);
      if (num >= 1 && num <= names.length) onChange(num - 1);
      else if (e.key === "ArrowRight") onChange((current + 1) % names.length);
      else if (e.key === "ArrowLeft")
        onChange((current - 1 + names.length) % names.length);
      else if ((e.key === "r" || e.key === "R") && onReplay) onReplay();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [current, keys, names.length, onChange, onReplay]);

  return (
    <nav
      className="proto-picker"
      aria-label="Prototype variants"
      data-ready={ready ? "" : undefined}
      data-position={position}
    >
      <span
        className="proto-picker-highlight"
        aria-hidden="true"
        style={{
          width: highlight.width,
          transform: `translateX(${highlight.left}px)`,
        }}
      />
      {names.map((name, i) => (
        <button
          key={name}
          ref={(el) => {
            items.current[i] = el;
          }}
          type="button"
          className="proto-picker-item"
          data-active={i === current ? "" : undefined}
          aria-current={i === current ? "true" : undefined}
          onClick={() => onChange(i)}
        >
          {name}
        </button>
      ))}
      {onReplay && (
        <>
          <span className="proto-picker-divider" aria-hidden="true" />
          <button
            type="button"
            className="proto-picker-item proto-picker-replay"
            aria-label="Replay animation (R)"
            onClick={onReplay}
          >
            ↻
          </button>
        </>
      )}
    </nav>
  );
}
