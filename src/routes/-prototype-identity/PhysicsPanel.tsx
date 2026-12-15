// PROTOTYPE — throwaway (#300). Harness chrome, like the picker: a panel of
// sliders for the spark physics. Not part of any variant's design.
import { useState, useSyncExternalStore } from "react";

import {
  DEFAULT_PHYSICS,
  PHYSICS_LIMITS,
  getPhysics,
  setPhysics,
  subscribePhysics,
  type Physics,
} from "./sparks";

import "./panel.css";

const OPEN_KEY = "dreamport-prototype-spark-panel-open";

export function PhysicsPanel() {
  const physics = useSyncExternalStore(subscribePhysics, getPhysics);
  // Starts closed so it never covers the hero; remembers being opened.
  const [open, setOpenState] = useState(
    () => localStorage.getItem(OPEN_KEY) === "1",
  );
  const setOpen = (fn: (o: boolean) => boolean) =>
    setOpenState((o) => {
      const next = fn(o);
      localStorage.setItem(OPEN_KEY, next ? "1" : "0");
      return next;
    });
  const [copied, setCopied] = useState(false);

  function copy() {
    void navigator.clipboard
      .writeText(JSON.stringify(physics, null, 2))
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      });
  }

  return (
    <aside className="proto-panel" aria-label="Spark physics">
      <button
        type="button"
        className="proto-panel-toggle"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        Spark physics {open ? "▾" : "▸"}
      </button>
      {open && (
        <div className="proto-panel-body">
          {(Object.keys(PHYSICS_LIMITS) as (keyof Physics)[]).map((key) => {
            const lim = PHYSICS_LIMITS[key];
            return (
              <label key={key} className="proto-panel-row">
                <span>{lim.label}</span>
                <input
                  type="range"
                  min={lim.min}
                  max={lim.max}
                  step={lim.step}
                  value={physics[key]}
                  onChange={(e) =>
                    setPhysics({ [key]: Number(e.target.value) })
                  }
                />
                <output>{physics[key]}</output>
              </label>
            );
          })}
          <div className="proto-panel-actions">
            <button type="button" onClick={() => setPhysics(DEFAULT_PHYSICS)}>
              Reset
            </button>
            <button type="button" onClick={copy}>
              {copied ? "Copied" : "Copy values"}
            </button>
          </div>
        </div>
      )}
    </aside>
  );
}
