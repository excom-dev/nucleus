import type { PaintFn } from "./types";
import { QuarkLogger } from "./utils";

let callbacksToRun: Array<() => void> = [];
export const reqFrame = (cb: () => void) => {
  if (!callbacksToRun.includes(cb)) {
    callbacksToRun.push(cb);
    return requestAnimationFrame(() => {
      cb?.();
      callbacksToRun = callbacksToRun.filter((c) => c !== cb);
    });
  }
};

/*
 * Paint queues are used to schedule paint operations.
 * They are processed in a debounced manner to avoid excessive reflows and mutation observer triggers.
 * The first queue is for "high priority" paints, the second for "lower priority".
 * An example of a "high priority" paint is adding dom nodes, and "low priority" is setting attributes.
 * The scenario that made necessary this priority design is: when setting an attribute on a custom element
 * triggers a query selector. If the attribute is set before the children are added to the custom element,
 * the query selector will not find the children.
 */
export const PAINT_QUEUES: [Set<PaintFn>, Set<PaintFn>] = [
  new Set(),
  new Set(),
];
// TODO consider making each queue a Map with unique attr keys to prevent duplicate paints

const paint = () =>
  PAINT_QUEUES.forEach((_queue, priority) => {
    const queue = Array.from(_queue);
    if (queue.length) {
      QuarkLogger.info({
        method: `triggerPaint(${priority})`,
        numberOfPaints: queue.length,
      });
    }
    queue.forEach((cb) => {
      cb();
      _queue.delete(cb);
    });
  });

export const schedulePaint = (action: PaintFn, priority: number = 1) => {
  PAINT_QUEUES[priority].add(action);
  reqFrame(paint);
};
