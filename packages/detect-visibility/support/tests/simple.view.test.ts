import "../../index";
import {
  afterEach,
  describe,
  expect,
  it,
  readDemo,
  vi,
} from "@excom/nucleus-test";
import { flush, mountView } from "@excom/quark/support/tests/view-helpers";
import {
  lastFake,
  resetFakes,
  stubIntersectionObserver,
} from "./fake-intersection-observer";

describe("simple view", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
    resetFakes();
  });

  it("marks the card visible when scrolled in and stops watching", async () => {
    stubIntersectionObserver();
    const { root } = await mountView(readDemo(import.meta.url, "simple"));
    const el = root.querySelector("detect-visibility")!;

    expect(el.hasAttribute("observe-once")).toBe(true);
    expect(el.hasAttribute("is-visible")).toBe(false);
    expect(lastFake().targets).toEqual([root.querySelector("article")]);

    lastFake().report(true);
    await flush();
    expect(el.hasAttribute("is-visible")).toBe(true);
    expect(lastFake().disconnect).toHaveBeenCalledTimes(1);
  });
});
