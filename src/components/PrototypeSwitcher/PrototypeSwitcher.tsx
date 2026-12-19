import { useEffect } from "react";

import "./PrototypeSwitcher.css";

export interface PrototypeVariantOption<K extends string = string> {
  key: K;
  name: string;
}

interface PrototypeSwitcherProps<K extends string = string> {
  variants: readonly PrototypeVariantOption<K>[];
  current: K;
  onSelect: (key: K) => void;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  return target.isContentEditable;
}

/**
 * PROTOTYPE — THROWAWAY floating bottom-centre variant switcher.
 *
 * Cycles variants with click arrows or Left/Right arrow keys, updating the
 * route's `?variant=` search param via `onSelect`. Hidden in production
 * builds so a stray merge can never expose it to users.
 */
export function PrototypeSwitcher<K extends string = string>({
  variants,
  current,
  onSelect,
}: PrototypeSwitcherProps<K>) {
  const index = Math.max(
    0,
    variants.findIndex((v) => v.key === current),
  );
  const active = variants[index] ?? variants[0];

  useEffect(() => {
    if (!import.meta.env.DEV || variants.length === 0) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (isEditableElement(event.target)) return;

      if (event.key === "ArrowLeft") {
        event.preventDefault();
        const prev = (index - 1 + variants.length) % variants.length;
        onSelect(variants[prev].key);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        const next = (index + 1) % variants.length;
        onSelect(variants[next].key);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [index, onSelect, variants]);

  if (!import.meta.env.DEV || !active) return null;

  const goPrev = () => {
    const prev = (index - 1 + variants.length) % variants.length;
    onSelect(variants[prev].key);
  };

  const goNext = () => {
    const next = (index + 1) % variants.length;
    onSelect(variants[next].key);
  };

  return (
    <nav className="prototype-switcher" aria-label="Prototype variant switcher">
      <button
        type="button"
        className="prototype-switcher-arrow"
        onClick={goPrev}
        aria-label="Previous variant"
        title="Previous variant (←)"
      >
        ←
      </button>
      <div className="prototype-switcher-label">
        <span className="prototype-switcher-key">{active.key}</span>
        <span className="prototype-switcher-sep" aria-hidden="true">
          —
        </span>
        <span className="prototype-switcher-name">{active.name}</span>
        <span className="prototype-switcher-count">
          {index + 1}/{variants.length}
        </span>
      </div>
      <button
        type="button"
        className="prototype-switcher-arrow"
        onClick={goNext}
        aria-label="Next variant"
        title="Next variant (→)"
      >
        →
      </button>
    </nav>
  );
}

export default PrototypeSwitcher;
