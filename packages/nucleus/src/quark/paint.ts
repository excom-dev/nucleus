import { debounce } from "throttle-debounce";
import type { PaintFn } from "./types";

// TODO consider making this PAINT_QUEUE a Map with unique keys, to prevent duplicate paints
export const PAINT_QUEUE: Set<PaintFn> = new Set();

// TODO determine why requestAnimationFrame is not working
// TODO lower debounce or replace with requestAnimationFrame
export const triggerPaint = debounce(10, () => {
//   console.log("triggerPaint", PAINT_QUEUE);
  const _queue = Array.from(PAINT_QUEUE)
  _queue.forEach((cb) => {
    cb();
    PAINT_QUEUE.delete(cb);
  });
});
// interface PaintAction {
//   element: QuarkHtmlElement;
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