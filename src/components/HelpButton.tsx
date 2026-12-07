import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";

const STEPS = [
  "Press the plus at the bottom to add a task by name.",
  "Drag a taskie to the window when you finish its task. Or hover it and press F, then confirm.",
  "Click the window to see finished taskies outside. View Wall brings you back.",
  "Pick one for me chooses a task when you don't know where to start.",
  "Double-click a taskie, then confirm, to remove it.",
];

export default function HelpButton() {
  const [open, setOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        className="help-button"
        onClick={() => setOpen(true)}
        aria-label="Tutorial"
        title="Tutorial"
      >
        ?
      </button>
      {open &&
        createPortal(
          <div className="tutorial-backdrop" onClick={() => setOpen(false)}>
            <div
              className="tutorial"
              role="dialog"
              aria-modal="true"
              aria-labelledby={titleId}
              onClick={(e) => e.stopPropagation()}
            >
              <h2 id={titleId} className="tutorial-title">
                How Taskies work
              </h2>
              <ol className="tutorial-steps">
                {STEPS.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
              <button
                ref={closeRef}
                type="button"
                className="tutorial-close"
                onClick={() => setOpen(false)}
              >
                Close
              </button>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
