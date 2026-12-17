import "@excom/quark-sheet";
import "../../index";
import { afterEach, describe, expect, it, readDemo } from "@excom/nucleus-test";
import {
  expectComplexity,
  flush,
  measureComplexity,
  mountView,
} from "@excom/quark/support/tests/view-helpers";

// The save itself is `provider-fetch`'s: these assert super-form's facts only
describe("simple view", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("enables Save once the name changes and disables it when changed back", async () => {
    const { root, quark } = await mountView(
      readDemo(import.meta.url, "simple"),
    );
    const superForm = root.querySelector("super-form")!;
    const input = root.querySelector<HTMLInputElement>('input[name="name"]')!;
    const save = root.querySelector("button")!;
    expect(save.disabled).toBe(true);

    const meter = measureComplexity(quark!);
    input.value = "Grace";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    await flush();
    const budget = meter.take();
    meter.stop();
    expect(superForm.hasAttribute("is-dirty")).toBe(true);
    expect(save.disabled).toBe(false);
    expectComplexity(budget);

    input.value = "Ada";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    await flush();
    expect(superForm.hasAttribute("is-dirty")).toBe(false);
    expect(save.disabled).toBe(true);
  });

  it("goes clean when the saved value becomes the default", async () => {
    const { root } = await mountView(readDemo(import.meta.url, "simple"));
    const input = root.querySelector<HTMLInputElement>('input[name="name"]')!;
    input.value = "Grace";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    await flush();
    // what the `provider-fetch[is-success]` rule writes
    input.setAttribute("value", "Grace");
    await flush();
    expect(root.querySelector("super-form")!.hasAttribute("is-dirty")).toBe(
      false,
    );
    expect(root.querySelector("button")!.disabled).toBe(true);
  });
});
