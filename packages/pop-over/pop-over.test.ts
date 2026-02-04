// @vitest-environment happy-dom
import { describe, it, expect, afterEach } from "@excom-dev/heft-rig/node_modules/vitest";
import "./index";

describe("pop-over", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });
  it("opens, closes, and toggles via event", async () => {
    document.body.innerHTML = `<pop-over></pop-over>`;
    const popOver = document.querySelector("pop-over")!;
    expect(popOver.isOpen).toBe(false);
    popOver.dispatchEvent(new CustomEvent("pop-over-open"));
    expect(popOver.isOpen).toBe(true);
    popOver.dispatchEvent(new CustomEvent("pop-over-close"));
    expect(popOver.isOpen).toBe(false);
    popOver.dispatchEvent(new CustomEvent("pop-over-toggle"));
    expect(popOver.isOpen).toBe(true);
    popOver.dispatchEvent(new CustomEvent("pop-over-toggle"));
    expect(popOver.isOpen).toBe(false);
  });
});
