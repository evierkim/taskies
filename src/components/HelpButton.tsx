import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";

type Place = "wall" | "outside";

type Step = {
  selector?: string;
  title: string;
  body: string;
  /** Shown when this step has nothing on screen to highlight. */
  emptyBody?: string;
};

const WALL_STEPS: Step[] = [
  {
    selector: ".add-plus, .add",
    title: "Add a task",
    body: "Press the plus. Type a short name and the taskie appears on the wall.",
  },
  {
    selector: ".taskie-body",
    title: "A taskie",
    body: "Drag it to the window when the task is done. Or press Let one out and choose it from the list. Double-click, then confirm, to remove it.",
    emptyBody:
      "A taskie is one task. Add one with the plus and it wanders on the wall. Drag it to the window when you're done, or press Let one out and choose it from the list. Double-click, then confirm, to remove it.",
  },
  {
    selector: ".window-hit",
    title: "The window",
    body: "Click the window to look outside at the taskies you have finished.",
  },
  {
    selector: ".pick-random",
    title: "Pick one for me",
    body: "When you don't know where to start, this chooses a taskie for you.",
  },
  {
    selector: ".done-release",
    title: "Let one out",
    body: "Press Let one out, then choose the finished task. That taskie moves to the window and goes outside.",
  },
];

const OUTSIDE_STEPS: Step[] = [
  {
    selector: ".taskie-body",
    title: "Finished taskies",
    body: "They stay out here. Hover one to move it back to the wall, or double-click and confirm to remove it.",
    emptyBody:
      "Finished taskies stay out here in the grass. Let one out from the wall and it shows up here. Hover one to move it back, or double-click and confirm to remove it.",
  },
  {
    selector: ".latch",
    title: "Back to the wall",
    body: "View Wall takes you back.",
  },
];

function stepsFor(stage: HTMLElement, place: Place): Step[] {
  const source = place === "wall" ? WALL_STEPS : OUTSIDE_STEPS;
  return source.filter((step) => {
    if (step.emptyBody) return true;
    if (!step.selector) return true;
    return Boolean(stage.querySelector(step.selector));
  });
}

type Props = {
  place: Place;
};

export default function HelpButton({ place }: Props) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [steps, setSteps] = useState<Step[]>([]);
  const [index, setIndex] = useState(0);
  const [spotlight, setSpotlight] = useState(true);
  const titleId = useId();
  const step = steps[index];
  const last = index >= steps.length - 1;

  function close() {
    setOpen(false);
  }

  function start() {
    const stage = buttonRef.current?.closest(".stage");
    if (!(stage instanceof HTMLElement)) return;
    const next = stepsFor(stage, place);
    if (next.length === 0) return;
    setSteps(next);
    setIndex(0);
    setOpen(true);
  }

  useEffect(() => {
    if (!open || !step) return;
    const stage = buttonRef.current?.closest(".stage");
    const found = step.selector ? Boolean(stage?.querySelector(step.selector)) : false;
    setSpotlight(found);
  }, [open, step]);

  useEffect(() => {
    if (!open || !step) return;
    const spot = document.querySelectorAll<HTMLElement>("[data-tutorial-shade], [data-tutorial-ring]");
    let frame = 0;
    const tick = () => {
      const stage = buttonRef.current?.closest(".stage");
      const target = step.selector ? stage?.querySelector(step.selector) : null;
      const card = cardRef.current;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const ring = document.querySelector<HTMLElement>("[data-tutorial-ring]");
      const holeEl = document.querySelector<HTMLElement>("[data-tutorial-hole]");

      function placeShades(hole: { left: number; top: number; width: number; height: number }) {
        const boxes = [
          { left: 0, top: 0, width: vw, height: Math.max(0, hole.top) },
          { left: 0, top: hole.top, width: Math.max(0, hole.left), height: hole.height },
          {
            left: hole.left + hole.width,
            top: hole.top,
            width: Math.max(0, vw - (hole.left + hole.width)),
            height: hole.height,
          },
          {
            left: 0,
            top: hole.top + hole.height,
            width: vw,
            height: Math.max(0, vh - (hole.top + hole.height)),
          },
        ];
        spot.forEach((el, i) => {
          if (el.dataset.tutorialShade === undefined) return;
          const box = boxes[i];
          if (!box) return;
          el.style.left = `${box.left}px`;
          el.style.top = `${box.top}px`;
          el.style.width = `${box.width}px`;
          el.style.height = `${box.height}px`;
        });
      }

      function placeCard(anchor: { left: number; top: number; width: number; height: number } | null) {
        if (!card) return;
        const cardBox = card.getBoundingClientRect();
        const margin = 16;
        let top = margin;
        let left = (vw - cardBox.width) / 2;
        if (anchor) {
          top = anchor.top + anchor.height + margin;
          if (top + cardBox.height > vh - margin) {
            top = anchor.top - margin - cardBox.height;
          }
          if (top < margin) top = margin;
          left = anchor.left + anchor.width / 2 - cardBox.width / 2;
        } else {
          top = (vh - cardBox.height) / 2;
        }
        left = Math.max(margin, Math.min(left, vw - cardBox.width - margin));
        card.style.left = `${left}px`;
        card.style.top = `${Math.max(margin, top)}px`;
        card.style.visibility = "visible";
      }

      if (target) {
        const rect = target.getBoundingClientRect();
        const pad = 10;
        const hole = {
          left: rect.left - pad,
          top: rect.top - pad,
          width: rect.width + pad * 2,
          height: rect.height + pad * 2,
        };
        placeShades(hole);
        if (ring) {
          ring.style.display = "block";
          ring.style.left = `${hole.left}px`;
          ring.style.top = `${hole.top}px`;
          ring.style.width = `${hole.width}px`;
          ring.style.height = `${hole.height}px`;
        }
        if (holeEl) {
          holeEl.style.display = "block";
          holeEl.style.left = `${hole.left}px`;
          holeEl.style.top = `${hole.top}px`;
          holeEl.style.width = `${hole.width}px`;
          holeEl.style.height = `${hole.height}px`;
        }
        placeCard(hole);
      } else {
        placeShades({ left: 0, top: 0, width: 0, height: 0 });
        if (ring) ring.style.display = "none";
        if (holeEl) holeEl.style.display = "none";
        placeCard(null);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") close();
    }
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, step]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className="help-button"
        onClick={start}
        aria-label="Tutorial"
        title="Tutorial"
      >
        ?
      </button>
      {open &&
        step &&
        createPortal(
          <div className="tutorial-layer">
            <div data-tutorial-shade className="tutorial-shade" />
            <div data-tutorial-shade className="tutorial-shade" />
            <div data-tutorial-shade className="tutorial-shade" />
            <div data-tutorial-shade className="tutorial-shade" />
            <div data-tutorial-hole className="tutorial-hole" />
            <div data-tutorial-ring className="tutorial-ring" />
            <div
              ref={cardRef}
              className="tutorial-card"
              role="dialog"
              aria-modal="true"
              aria-labelledby={titleId}
            >
              <div className="tutorial-head">
                <p className="tutorial-count">
                  {index + 1} of {steps.length}
                </p>
                <button
                  type="button"
                  className="tutorial-close"
                  onClick={close}
                  aria-label="Close tutorial"
                >
                  ×
                </button>
              </div>
              <h2 id={titleId} className="tutorial-title">
                {step.title}
              </h2>
              <p className="tutorial-body">
                {!spotlight && step.emptyBody ? step.emptyBody : step.body}
              </p>
              <div className="tutorial-actions">
                <button
                  type="button"
                  className="tutorial-next"
                  onClick={() => {
                    if (last) close();
                    else setIndex((n) => n + 1);
                  }}
                >
                  {last ? "Done" : "Next"}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
