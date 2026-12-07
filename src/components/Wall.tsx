import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import closedWall from "../assets/background-closed.png";
import openWall from "../assets/background-open.png";
import type { PlaceOffset } from "../storage";
import type { Task } from "../types";
import HelpButton from "./HelpButton";
import Taskie from "./Taskie";

type Props = {
  tasks: Task[]; // wall creatures only; new ones spawn in a ground slot and roam
  offsets: Record<string, PlaceOffset>;
  onAdd: (name: string) => string;
  onRelease: (id: string) => void;
  onRemove: (id: string) => void;
  onMove: (id: string, offset: PlaceOffset) => void;
  onHover: (id: string | null) => void;
  onLook: () => void;
  /** Open the bottom name field on first paint, same place as later adds. */
  startAdding?: boolean;
  onAddClosed?: () => void;
};

export default function Wall({
  tasks,
  offsets,
  onAdd,
  onRelease,
  onRemove,
  onMove,
  onHover,
  onLook,
  startAdding = false,
  onAddClosed,
}: Props) {
  const [name, setName] = useState("");
  const [adding, setAdding] = useState(startAdding);
  const [windowHovered, setWindowHovered] = useState(false);
  const [nearWindow, setNearWindow] = useState(false);
  const [spotlightId, setSpotlightId] = useState<string | null>(null);
  const [newbornId, setNewbornId] = useState<string | null>(null);
  const [doneOpen, setDoneOpen] = useState(false);
  const [guideId, setGuideId] = useState<string | null>(null);
  const doneTitleId = useId();
  const nearIds = useRef(new Set<string>());
  const slotByIdRef = useRef<Record<string, number>>({});
  const stageRef = useRef<HTMLDivElement>(null);
  const nameBoxRef = useRef<HTMLTextAreaElement>(null);
  const canAdd = name.trim().length > 0;
  const windowOpen = windowHovered || nearWindow;

  // Hover is based on the pointer's position, not which element is on top,
  // so a taskie sitting on the glass cannot block the window from opening.
  useEffect(() => {
    function overWindow(e: PointerEvent) {
      const win = stageRef.current?.querySelector(".window-hit");
      if (!(win instanceof HTMLElement)) return;
      const b = win.getBoundingClientRect();
      const inside =
        e.clientX >= b.left &&
        e.clientX <= b.right &&
        e.clientY >= b.top &&
        e.clientY <= b.bottom;
      setWindowHovered((cur) => (cur === inside ? cur : inside));
    }
    window.addEventListener("pointermove", overWindow);
    return () => window.removeEventListener("pointermove", overWindow);
  }, []);

  useEffect(() => {
    if (!adding) return;
    nameBoxRef.current?.focus();
  }, [adding]);

  useEffect(() => {
    if (!doneOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setDoneOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [doneOpen]);

  // Stable unique ground slots: keep old ones when possible, fill the next free spot.
  const slotById: Record<string, number> = {};
  {
    const used = new Set<number>();
    for (const task of tasks) {
      const kept = slotByIdRef.current[task.id];
      if (kept !== undefined && !used.has(kept)) {
        slotById[task.id] = kept;
        used.add(kept);
      }
    }
    for (const task of tasks) {
      if (slotById[task.id] !== undefined) continue;
      let slot = 0;
      while (used.has(slot)) slot += 1;
      slotById[task.id] = slot;
      used.add(slot);
    }
    slotByIdRef.current = slotById;
  }

  useEffect(() => {
    if (!spotlightId) return;
    const t = window.setTimeout(() => setSpotlightId(null), 5000);
    return () => window.clearTimeout(t);
  }, [spotlightId]);

  // Drop near-state for creatures that left the wall (released).
  useEffect(() => {
    const alive = new Set(tasks.map((t) => t.id));
    let changed = false;
    for (const id of [...nearIds.current]) {
      if (!alive.has(id)) {
        nearIds.current.delete(id);
        changed = true;
      }
    }
    if (changed) setNearWindow(nearIds.current.size > 0);
  }, [tasks]);

  function resizeNameBox(el: HTMLTextAreaElement) {
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }

  function closeAdd() {
    setAdding(false);
    setName("");
    if (nameBoxRef.current) {
      nameBoxRef.current.style.height = "auto";
    }
    onAddClosed?.();
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    const id = onAdd(trimmed);
    setNewbornId(id);
    window.setTimeout(() => {
      setNewbornId((cur) => (cur === id ? null : cur));
    }, 2800);
    closeAdd();
  }

  function onNameChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    setName(e.target.value);
    resizeNameBox(e.target);
  }

  function pickRandom() {
    if (tasks.length === 0) return;
    const pick = tasks[Math.floor(Math.random() * tasks.length)];
    setSpotlightId(pick.id);
  }

  function handleNearWindow(id: string, near: boolean) {
    if (near) nearIds.current.add(id);
    else nearIds.current.delete(id);
    setNearWindow(nearIds.current.size > 0);
  }

  return (
    <div
      ref={stageRef}
      className="stage"
      style={{ backgroundImage: `url(${windowOpen ? openWall : closedWall})` }}
    >
      <HelpButton place="wall" />

      <div className="wall-hints">
        <p className="wall-hint">
          Drag a taskie to the window when you have completed its task!
        </p>
        <p className="wall-hint-sub">Double-click a taskie and confirm to remove it</p>
      </div>

      {/* Opens on hover or when a creature is dragged near; click looks outside. */}
      <button
        className="window-hit"
        onClick={onLook}
        aria-label="View Outside"
      >
        {windowHovered && <span className="window-label">View Outside</span>}
      </button>

      {tasks.map((task) => (
        <div key={task.id} className={`slot slot-${slotById[task.id] ?? 0}`}>
          <Taskie
            task={task}
            offset={offsets[task.id]}
            onHover={onHover}
            onRelease={onRelease}
            onRemove={onRemove}
            onMove={onMove}
            spotlight={task.id === spotlightId}
            newborn={task.id === newbornId}
            dragConstraintsRef={stageRef}
            onNearWindow={(near) => handleNearWindow(task.id, near)}
            guideToWindow={task.id === guideId}
            onGuided={() => setGuideId(null)}
          />
        </div>
      ))}

      {adding ? (
        <form className="add" onSubmit={submit}>
          <label className="add-label" htmlFor="task-name">
            Type a task that you need to do
          </label>
          <div className="add-row">
            <textarea
              id="task-name"
              ref={nameBoxRef}
              value={name}
              onChange={onNameChange}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.preventDefault();
                  closeAdd();
                  return;
                }
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  e.currentTarget.form?.requestSubmit();
                }
              }}
              maxLength={60}
              rows={1}
              placeholder="e.g. open a roth IRA"
              aria-label="Task that you need to do"
            />
            <div className="add-actions">
              <button type="submit" aria-label="Add task" disabled={!canAdd}>
                +
              </button>
              <button type="button" aria-label="Close" onClick={closeAdd}>
                ×
              </button>
            </div>
          </div>
        </form>
      ) : (
        <button
          type="button"
          className="add-plus"
          onClick={() => setAdding(true)}
          aria-label="Add a task"
          title="Add a task"
        >
          {/* One SVG path = one plus outline (no stacked rect borders). */}
          <svg className="add-plus-svg" viewBox="0 0 100 100" aria-hidden="true">
            <path
              className="add-plus-glass"
              d="M38 6h24a8 8 0 0 1 8 8v18h18a8 8 0 0 1 8 8v24a8 8 0 0 1-8 8H70v18a8 8 0 0 1-8 8H38a8 8 0 0 1-8-8V72H12a8 8 0 0 1-8-8V40a8 8 0 0 1 8-8h18V14a8 8 0 0 1 8-8z"
            />
            <rect className="add-plus-mark" x="46" y="26" width="8" height="48" rx="2" />
            <rect className="add-plus-mark" x="26" y="46" width="48" height="8" rx="2" />
          </svg>
        </button>
      )}

      <button
        type="button"
        className="pick-random"
        onClick={pickRandom}
        disabled={tasks.length === 0}
        aria-label="Pick one for me"
        title="Pick one for me"
      >
        Pick one for me
      </button>
      <button
        type="button"
        className="done-release"
        onClick={() => setDoneOpen(true)}
        disabled={tasks.length === 0 || guideId !== null}
        aria-label="Let one out"
        title="Let one out"
      >
        Let one out
      </button>
      {doneOpen &&
        createPortal(
          <div className="remove-confirm-backdrop" onClick={() => setDoneOpen(false)}>
            <div
              className="remove-confirm done-list"
              role="dialog"
              aria-modal="true"
              aria-labelledby={doneTitleId}
              onClick={(e) => e.stopPropagation()}
            >
              <p id={doneTitleId} className="remove-confirm-title">
                Which one goes outside?
              </p>
              <div className="done-choices">
                {tasks.length === 0 ? (
                  <p className="done-empty">No taskies on the wall yet.</p>
                ) : (
                  tasks.map((task) => (
                    <button
                      key={task.id}
                      type="button"
                      className="done-choice"
                      onClick={() => {
                        setDoneOpen(false);
                        setGuideId(task.id);
                      }}
                    >
                      {task.name}
                    </button>
                  ))
                )}
              </div>
              <button
                type="button"
                className="done-cancel"
                onClick={() => setDoneOpen(false)}
              >
                Cancel
              </button>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
