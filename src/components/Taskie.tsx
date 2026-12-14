import { useEffect, useId, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import {
  animate,
  motion,
  useDragControls,
  useMotionValue,
  type MotionValue,
} from "motion/react";
import black from "../assets/taskie-black.png";
import moss1 from "../assets/taskie-moss1.png";
import moss2 from "../assets/taskie-moss2.png";
import moss3 from "../assets/taskie-moss3.png";
import green from "../assets/taskie-green.png";
import pink from "../assets/taskie-pink.png";
import type { PlaceOffset } from "../storage";
import type { Task } from "../types";

// Color 2 has no drawing yet: green shifted by hue (see .color-2 in styles.css).
const BRIGHT = [pink, green, green];
// Wall body: bare soot, then the three moss drawings.
const WALL = [black, moss1, moss2, moss3];

type Props = {
  task: Task;
  /** Saved free-move offset for this place; restored when the view remounts. */
  offset?: PlaceOffset;
  onHover?: (id: string | null) => void;
  onRelease?: (id: string) => void;
  /** Double-click removes the task entirely. */
  onRemove?: (id: string) => void;
  /** Return a freed creature to the wall (outdoor only). */
  onReturn?: (id: string) => void;
  onMove?: (id: string, offset: PlaceOffset) => void;
  spotlight?: boolean;
  /** Brief glow right after the creature is created. */
  newborn?: boolean;
  /** Stage element; drag stays inside the scene. */
  dragConstraintsRef?: RefObject<HTMLElement | null>;
  /** Fires only when near/far state changes for this creature. */
  onNearWindow?: (near: boolean) => void;
  /** Scripted drag to the window, then release. */
  guideToWindow?: boolean;
  onGuided?: () => void;
};

function nearWindow(node: HTMLElement | null): boolean {
  if (!node) return false;
  const stage = node.closest(".stage");
  const win = stage?.querySelector(".window-hit");
  if (!win) return false;
  const a = node.getBoundingClientRect();
  const b = win.getBoundingClientRect();
  const cx = a.left + a.width / 2;
  const cy = a.top + a.height / 2;
  const pad = 24;
  return (
    cx >= b.left - pad &&
    cx <= b.right + pad &&
    cy >= b.top - pad &&
    cy <= b.bottom + pad
  );
}

type HitBox = { left: number; right: number; top: number; bottom: number };

function hitBoxForTaskie(body: HTMLElement): HitBox | null {
  const img = body.querySelector(".taskie-img");
  const nameEl = body.querySelector(".taskie-name");
  if (!img && !nameEl) return null;

  let left = Infinity;
  let right = -Infinity;
  let top = Infinity;
  let bottom = -Infinity;

  if (img) {
    const ir = img.getBoundingClientRect();
    const cx = ir.left + ir.width / 2;
    const cy = ir.top + ir.height / 2;
    const r = Math.min(ir.width, ir.height) / 2;
    left = Math.min(left, cx - r);
    right = Math.max(right, cx + r);
    top = Math.min(top, cy - r);
    bottom = Math.max(bottom, cy + r);
  }
  if (nameEl) {
    const nr = nameEl.getBoundingClientRect();
    left = Math.min(left, nr.left);
    right = Math.max(right, nr.right);
    top = Math.min(top, nr.top);
    bottom = Math.max(bottom, nr.bottom);
  }
  return { left, right, top, bottom };
}

function overlapsBox(a: HitBox, b: DOMRect): boolean {
  return a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom;
}

function fitsInStage(box: HitBox, stageBox: DOMRect, pad: number): boolean {
  return (
    box.left >= stageBox.left + pad &&
    box.right <= stageBox.right - pad &&
    box.top >= stageBox.top + pad &&
    box.bottom <= stageBox.bottom - pad
  );
}

/** Thin inset from the stage edge; creatures are redirected when they cross it. */
const STAGE_EDGE_PAD = 10;

/** Gentle slide apart so names don't sit on each other. Pixels per frame. */
const SEP_PAD = 8;
const SEP_STEP = 0.5;
const SEP_DECAY = 0.1;

type SepEntry = {
  el: HTMLElement;
  sepX: MotionValue<number>;
  sepY: MotionValue<number>;
  held: () => boolean;
};

const sepEntries = new Set<SepEntry>();
let sepRaf = 0;

function overlapAmount(a: HitBox, b: HitBox, pad: number) {
  return {
    ix: Math.min(a.right, b.right) - Math.max(a.left, b.left) + pad,
    iy: Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) + pad,
  };
}

function tickSeparation() {
  if (sepEntries.size === 0) {
    sepRaf = 0;
    return;
  }
  const measured = [...sepEntries]
    .filter((e) => e.el.isConnected)
    .map((e) => ({ e, box: hitBoxForTaskie(e.el) }))
    .filter((m): m is { e: SepEntry; box: HitBox } => m.box !== null);

  const push = measured.map(() => ({ x: 0, y: 0 }));
  const rawOverlap = measured.map(() => false);

  for (let i = 0; i < measured.length; i++) {
    for (let j = i + 1; j < measured.length; j++) {
      const a = measured[i];
      const b = measured[j];
      const vis = overlapAmount(a.box, b.box, SEP_PAD);
      const raw = overlapAmount(
        {
          left: a.box.left - a.e.sepX.get(),
          right: a.box.right - a.e.sepX.get(),
          top: a.box.top - a.e.sepY.get(),
          bottom: a.box.bottom - a.e.sepY.get(),
        },
        {
          left: b.box.left - b.e.sepX.get(),
          right: b.box.right - b.e.sepX.get(),
          top: b.box.top - b.e.sepY.get(),
          bottom: b.box.bottom - b.e.sepY.get(),
        },
        SEP_PAD,
      );
      if (raw.ix > 0 && raw.iy > 0) {
        rawOverlap[i] = true;
        rawOverlap[j] = true;
      }
      if (vis.ix <= 0 || vis.iy <= 0) continue;

      const step = Math.min(SEP_STEP, Math.min(vis.ix, vis.iy) * 0.2);
      const acx = (a.box.left + a.box.right) / 2;
      const bcx = (b.box.left + b.box.right) / 2;
      const acy = (a.box.top + a.box.bottom) / 2;
      const bcy = (b.box.top + b.box.bottom) / 2;
      let sx = 0;
      let sy = 0;
      if (vis.ix <= vis.iy) {
        const sign = acx === bcx ? 1 : acx > bcx ? 1 : -1;
        sx = sign * step;
      } else {
        const sign = acy === bcy ? -1 : acy > bcy ? 1 : -1;
        sy = sign * step;
      }
      if (!a.e.held()) {
        push[i].x += sx;
        push[i].y += sy;
      }
      if (!b.e.held()) {
        push[j].x -= sx;
        push[j].y -= sy;
      }
    }
  }

  for (let i = 0; i < measured.length; i++) {
    const { e } = measured[i];
    if (e.held()) continue;
    let dx = push[i].x;
    let dy = push[i].y;
    const plen = Math.hypot(dx, dy);
    if (plen > SEP_STEP) {
      dx = (dx / plen) * SEP_STEP;
      dy = (dy / plen) * SEP_STEP;
    }
    let nx = e.sepX.get() + dx;
    let ny = e.sepY.get() + dy;
    if (!rawOverlap[i] && dx === 0 && dy === 0) {
      const mag = Math.hypot(nx, ny);
      if (mag < 0.25) {
        nx = 0;
        ny = 0;
      } else {
        const decay = Math.min(SEP_DECAY, mag);
        nx -= (nx / mag) * decay;
        ny -= (ny / mag) * decay;
      }
    }
    if (nx !== e.sepX.get()) e.sepX.set(nx);
    if (ny !== e.sepY.get()) e.sepY.set(ny);
  }

  sepRaf = requestAnimationFrame(tickSeparation);
}

function registerSeparation(entry: SepEntry) {
  sepEntries.add(entry);
  if (!sepRaf) sepRaf = requestAnimationFrame(tickSeparation);
}

function unregisterSeparation(entry: SepEntry) {
  sepEntries.delete(entry);
  if (sepEntries.size === 0 && sepRaf) {
    cancelAnimationFrame(sepRaf);
    sepRaf = 0;
  }
}

/**
 * Keeps the creature inside the stage by setting a one-frame correction.
 * Uses the raw (unclamped) box so the push does not accumulate over time.
 */
function redirectInsideStage(
  body: HTMLElement,
  clampX: MotionValue<number>,
  clampY: MotionValue<number>,
) {
  const stage = body.closest(".stage");
  if (!stage) return;

  const stageBox = stage.getBoundingClientRect();
  const hit = hitBoxForTaskie(body);
  if (!hit) return;

  const rawLeft = hit.left - clampX.get();
  const rawRight = hit.right - clampX.get();
  const rawTop = hit.top - clampY.get();
  const rawBottom = hit.bottom - clampY.get();

  const leftBound = stageBox.left + STAGE_EDGE_PAD;
  const rightBound = stageBox.right - STAGE_EDGE_PAD;
  const topBound = stageBox.top + STAGE_EDGE_PAD;
  const bottomBound = stageBox.bottom - STAGE_EDGE_PAD;

  let nextX = 0;
  let nextY = 0;
  if (rawLeft < leftBound) nextX = leftBound - rawLeft;
  else if (rawRight > rightBound) nextX = rightBound - rawRight;
  if (rawTop < topBound) nextY = topBound - rawTop;
  else if (rawBottom > bottomBound) nextY = bottomBound - rawBottom;

  if (nextX !== clampX.get()) clampX.set(nextX);
  if (nextY !== clampY.get()) clampY.set(nextY);
}

/**
 * After a drop on UI, move the taskie just outside that control.
 * Picks a direction that stays on-stage so stage clamping cannot pull it back
 * under Pick one for me (which was leaving the name behind the button).
 */
function nudgeClearOfUi(
  body: HTMLElement,
  x: MotionValue<number>,
  y: MotionValue<number>,
) {
  const stage = body.closest(".stage");
  if (!stage) return;

  const stageBox = stage.getBoundingClientRect();
  const blockers = stage.querySelectorAll(
    ".add, .add-plus, .pick-random, .done-release, .help-button, .wall-hints, .outdoor-hints",
  );
  const hit = hitBoxForTaskie(body);
  if (!hit) return;

  let dx = 0;
  let dy = 0;
  const stagePad = 8;

  for (const blocker of blockers) {
    const b = blocker.getBoundingClientRect();
    const isCorner =
      blocker.classList.contains("pick-random") ||
      blocker.classList.contains("done-release");
    const isTopHints =
      blocker.classList.contains("wall-hints") ||
      blocker.classList.contains("outdoor-hints");
    const gap = isCorner || isTopHints ? 12 : 6;
    const cur: HitBox = {
      left: hit.left + dx,
      right: hit.right + dx,
      top: hit.top + dy,
      bottom: hit.bottom + dy,
    };
    if (!overlapsBox(cur, b)) continue;

    const options = [
      { dx: b.left - gap - cur.right, dy: 0 }, // left
      { dx: b.right + gap - cur.left, dy: 0 }, // right
      { dx: 0, dy: b.top - gap - cur.bottom }, // up
      { dx: 0, dy: b.bottom + gap - cur.top }, // down
    ];

    const scored = options.map((opt) => {
      const next: HitBox = {
        left: cur.left + opt.dx,
        right: cur.right + opt.dx,
        top: cur.top + opt.dy,
        bottom: cur.bottom + opt.dy,
      };
      const dist = Math.abs(opt.dx) + Math.abs(opt.dy);
      let weight = dist;
      if (blocker.classList.contains("pick-random")) {
        // Bottom left: prefer right, then up.
        if (opt.dx > 0) weight *= 0.7;
        else if (opt.dy < 0) weight *= 0.85;
        else weight *= 1.4;
      } else if (blocker.classList.contains("done-release")) {
        // Bottom right: prefer left, then up.
        if (opt.dx < 0) weight *= 0.7;
        else if (opt.dy < 0) weight *= 0.85;
        else weight *= 1.4;
      } else if (isTopHints) {
        // Prefer just below the instructions.
        if (opt.dy > 0) weight *= 0.65;
        else weight *= 1.35;
      } else if (opt.dy > 0) {
        weight *= 0.85; // prefer below the text box
      }
      if (!fitsInStage(next, stageBox, stagePad)) weight += 10000;
      return { opt, weight };
    });

    scored.sort((a, b) => a.weight - b.weight);
    dx += scored[0].opt.dx;
    dy += scored[0].opt.dy;
  }

  if (dx === 0 && dy === 0) return;

  x.set(x.get() + dx);
  y.set(y.get() + dy);
}

// Thin shell. Each concern lives in its own wrapper/child so people can work
// in parallel: wander (CSS on .taskie-wander), drag/release (wrap .taskie-body).
export default function Taskie({
  task,
  offset,
  onHover,
  onRelease,
  onRemove,
  onReturn,
  onMove,
  spotlight,
  newborn,
  dragConstraintsRef,
  onNearWindow,
  guideToWindow,
  onGuided,
}: Props) {
  const outside = task.place === "outside";
  const bodyRef = useRef<HTMLDivElement>(null);
  const wasNear = useRef(false);
  const dragControls = useDragControls();
  const x = useMotionValue(offset?.x ?? 0);
  const y = useMotionValue(offset?.y ?? 0);
  // Ephemeral edge bounce; not saved. Keeps CSS wander from leaving the stage.
  const clampX = useMotionValue(0);
  const clampY = useMotionValue(0);
  // Ephemeral overlap slide; not saved. Roam path is unchanged underneath.
  const sepX = useMotionValue(0);
  const sepY = useMotionValue(0);
  const heldRef = useRef(false);
  const [dragging, setDragging] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [showBright, setShowBright] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [confirmingRemove, setConfirmingRemove] = useState(false);
  const [guiding, setGuiding] = useState(false);
  const removeTitleId = useId();
  heldRef.current = dragging || exiting || guiding;

  // Free drag on the wall and outside; release-through-window still uses wall drag.
  const canDrag = !exiting && !guiding;

  useEffect(() => {
    const el = bodyRef.current;
    if (!el) return;
    const entry: SepEntry = {
      el,
      sepX,
      sepY,
      held: () => heldRef.current,
    };
    registerSeparation(entry);
    return () => unregisterSeparation(entry);
  }, [sepX, sepY]);

  useEffect(() => {
    if (!confirmingRemove) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setConfirmingRemove(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirmingRemove]);

  useEffect(() => {
    if (!guideToWindow || outside || !onRelease) return;
    let cancelled = false;
    setGuiding(true);
    heldRef.current = true;
    bodyRef.current?.closest(".taskie-wander")?.classList.add("guiding");
    setConfirmingRemove(false);
    x.set(x.get() + clampX.get() + sepX.get());
    y.set(y.get() + clampY.get() + sepY.get());
    clampX.set(0);
    clampY.set(0);
    sepX.set(0);
    sepY.set(0);

    const run = async () => {
      await new Promise((resolve) => requestAnimationFrame(resolve));
      if (cancelled) return;
      const body = bodyRef.current;
      const win = body?.closest(".stage")?.querySelector(".window-hit");
      if (body && win) {
        const from = body.getBoundingClientRect();
        const to = win.getBoundingClientRect();
        const dx = to.left + to.width / 2 - (from.left + from.width / 2);
        const dy = to.top + to.height / 2 - (from.top + from.height / 2);
        await Promise.all([
          animate(x, x.get() + dx, { duration: 0.9, ease: "easeInOut" }),
          animate(y, y.get() + dy, { duration: 0.9, ease: "easeInOut" }),
        ]);
      }
      if (cancelled) return;
      await finishThroughWindow();
      onGuided?.();
    };
    void run();
    return () => {
      cancelled = true;
    };
    // Run once when this taskie is chosen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [guideToWindow]);

  useEffect(() => {
    if (dragging || exiting || guiding) return;
    let raf = 0;
    const tick = () => {
      const body = bodyRef.current;
      if (body && !body.closest(".taskie-wander")?.classList.contains("guiding")) {
        redirectInsideStage(body, clampX, clampY);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [dragging, exiting, guiding, clampX, clampY]);

  function reportNear(near: boolean) {
    if (near === wasNear.current) return;
    wasNear.current = near;
    onNearWindow?.(near);
  }

  // Fold the nudges into the drag offset so the creature doesn't jump. This has
  // to run before dragControls.start: Motion records x/y before onDragStart.
  function foldNudges() {
    x.set(x.get() + clampX.get() + sepX.get());
    y.set(y.get() + clampY.get() + sepY.get());
    clampX.set(0);
    clampY.set(0);
    sepX.set(0);
    sepY.set(0);
  }

  async function finishThroughWindow() {
    if (exiting || !onRelease) return;
    setExiting(true);
    setShowBright(true);
    reportNear(true);
    const body = bodyRef.current;
    await Promise.all([
      animate(y, y.get() - 36, { duration: 0.45 }),
      body
        ? animate(body, { scale: 0.55, opacity: 0.85 }, { duration: 0.45 })
        : Promise.resolve(),
    ]);
    onRelease(task.id);
    reportNear(false);
  }

  return (
    <>
    <div
      className={[
        "taskie-wander",
        dragging ? "dragging" : "",
        guiding ? "guiding" : "",
        exiting ? "exiting" : "",
        spotlight ? "spotlight" : "",
        newborn ? "newborn" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      onPointerEnter={() => {
        setHovered(true);
        onHover?.(task.id);
      }}
      onPointerLeave={() => {
        setHovered(false);
        onHover?.(null);
      }}
    >
      {/* Clamp stays on stage; sep slides overlaps apart. Drag offsets stay on the body. */}
      <motion.div className="taskie-clamp" style={{ x: clampX, y: clampY }}>
        <motion.div className="taskie-sep" style={{ x: sepX, y: sepY }}>
        {/* Drag only from the circle (sprite) or the name box, not the empty frame. */}
        <motion.div
          ref={bodyRef}
          className="taskie-body"
          style={{ x, y }}
          drag={canDrag}
          dragControls={dragControls}
          dragListener={false}
          dragConstraints={dragConstraintsRef}
          dragMomentum={false}
          dragElastic={0}
          onDoubleClick={() => {
            if (!canDrag || !onRemove || dragging) return;
            setConfirmingRemove(true);
          }}
          onDragStart={() => {
            setConfirmingRemove(false);
            heldRef.current = true;
            setDragging(true);
          }}
          onDrag={() => {
            if (!outside && onRelease) reportNear(nearWindow(bodyRef.current));
          }}
          onDragEnd={async () => {
            setDragging(false);
            if (!outside && onRelease && nearWindow(bodyRef.current)) {
              await finishThroughWindow();
              return;
            }
            if (!outside) reportNear(false);
            if (bodyRef.current) nudgeClearOfUi(bodyRef.current, x, y);
            onMove?.(task.id, { x: x.get(), y: y.get() });
          }}
        >
          {/* Filter on this wrap (not the clipped img) so the glow isn't cropped off-center.
              Keep the popup/name outside so they don't shift the glow matte. */}
          <div
            className={[
              "taskie-sprite",
              spotlight ? "spotlight-glow" : "",
              outside ? "outside" : "",
            ]
              .filter(Boolean)
              .join(" ")}
          >
            <img
              className={`taskie-img ${outside || showBright ? `color-${task.color}` : ""}`}
              src={outside || showBright ? BRIGHT[task.color] : WALL[task.moss]}
              alt=""
              draggable={false}
              onDragStart={(e) => e.preventDefault()}
              onPointerDown={(e) => {
                if (!canDrag || e.button !== 0) return;
                // Brave/Chrome otherwise start a native image drag and cancel Motion.
                e.preventDefault();
                foldNudges();
                dragControls.start(e);
              }}
            />
            {/* Same anchor as return-hint: tucked above the fluff. */}
            {spotlight && !dragging && (
              <div className="complete-popup" aria-live="polite">
                Complete this task!
              </div>
            )}
            {/* Inside the sprite so it sits on the fluff; ::after bridges the hover gap. */}
            {outside && onReturn && hovered && !dragging && (
              <button
                type="button"
                className="return-hint"
                onPointerDown={(e) => {
                  // Keep the click; do not start a drag from the button.
                  e.stopPropagation();
                  e.preventDefault();
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  onReturn(task.id);
                }}
              >
                Move back to Wall
              </button>
            )}
          </div>
          <span
            className="taskie-name"
            onPointerDown={(e) => {
              if (!canDrag || e.button !== 0) return;
              e.preventDefault();
              foldNudges();
              dragControls.start(e);
            }}
          >
            {task.name}
          </span>
        </motion.div>
        </motion.div>
      </motion.div>
    </div>
    {confirmingRemove &&
      createPortal(
        <div
          className="remove-confirm-backdrop"
          onClick={() => setConfirmingRemove(false)}
        >
          <div
            className="remove-confirm"
            role="dialog"
            aria-modal="true"
            aria-labelledby={removeTitleId}
            onClick={(e) => e.stopPropagation()}
          >
            <p id={removeTitleId} className="remove-confirm-title">
              Remove this taskie?
            </p>
            <p className="remove-confirm-name">{task.name}</p>
            <div className="remove-confirm-actions">
              <button
                type="button"
                onClick={() => onRemove?.(task.id)}
              >
                Remove
              </button>
              <button
                type="button"
                onClick={() => setConfirmingRemove(false)}
              >
                Keep
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
