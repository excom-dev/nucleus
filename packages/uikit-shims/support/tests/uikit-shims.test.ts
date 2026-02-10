import { requestIdleCb } from "../../index";
import {
  describe,
  expect,
  it,
  vi,
} from "@excom-dev/heft-rig/node_modules/vitest";

describe("requestIdleCb", () => {
  it("falls back to setTimeout when requestIdleCallback is missing", () => {
    // falls back to setTimeout when requestIdleCallback is missing
    vi.useFakeTimers();
    const cb = vi.fn();
    const id = requestIdleCb(cb, 10);
    expect(id).toBeTruthy();
    vi.advanceTimersByTime(10);
    expect(cb).toHaveBeenCalled();
    vi.useRealTimers();
  });
});
