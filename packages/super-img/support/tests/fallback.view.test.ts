import "@excom/quark-sheet";
import "../../index";
import { afterEach, describe, expect, it, readDemo, vi } from "@excom/nucleus-test";
import { click, flush, mountView } from "@excom/quark/support/tests/view-helpers";
import { fail, load, settle } from "./fake-image";

describe("fallback view", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.useRealTimers();
  });

  it("retries twice, shows the fallback, recovers on Reload", async () => {
    const { root } = await mountView(readDemo(import.meta.url, "fallback"));
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"], shouldAdvanceTime: true });
    const el = root.querySelector("super-img")!;
    const image = el.querySelector("img")!;
    const status = () => root.querySelector("[bind-status]")!.textContent;
    expect(el.querySelector('[slot="fallback"]')).not.toBeNull();
    expect(status()).toBe("Loading…");

    for (const _ of [1, 2]) {
      fail(image);
      vi.advanceTimersByTime(800);
      await settle();
    }
    fail(image);
    await flush();
    expect(el.hasAttribute("is-error")).toBe(true);
    expect(status()).toBe("Failed after 3 attempts");

    click(root.querySelector("button"));
    await flush();
    expect(status()).toBe("Loading…");
    load(image);
    await flush();
    expect(status()).toBe("Loaded");
  });
});
