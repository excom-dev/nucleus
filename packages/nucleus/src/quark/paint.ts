import { debounce } from "throttle-debounce";
import type { PaintFn } from "./types";
import { QuarkLogger } from "./utils";
import { QUARK_HEARTBEAT_MS } from "./constants";

// TODO consider making this PAINT_QUEUE a Map with unique keys, to prevent duplicate paints
export const PAINT_QUEUE: Set<PaintFn> = new Set();
// TODO lower debounce or replace with requestAnimationFrame
export const triggerPaint = debounce(QUARK_HEARTBEAT_MS, () => {
  const _queue = Array.from(PAINT_QUEUE);
  QuarkLogger.info({
    method: "triggerPaint",
    numberOfPaints: _queue.length,
  });
  _queue.forEach((cb) => {
    cb();
    PAINT_QUEUE.delete(cb);
  });
});
// interface PaintAction {
//   element: TQuarkElement;
//   key: string;
//   value: string | null;
//   cb: PaintFn;
// }
// const areObjectsIdentical = (a: PaintAction, b: PaintAction): boolean =>
//   a.element === b.element && a.key === b.key && a.value === b.value;
// PAINT_QUEUE.every((p) => !areObjectsIdentical(p, action))

export const schedulePaint = (action: PaintFn) => {
  PAINT_QUEUE.add(action);
  triggerPaint();
};
