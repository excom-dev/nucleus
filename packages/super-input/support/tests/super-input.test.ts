import "../../index";
import {
  afterEach,
  describe,
  expect,
  it,
} from "@excom-dev/heft-rig/node_modules/vitest";
import { wait } from "@excom-dev/heft-rig/profiles/default/config/test-utils";

describe("super-input", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("reflects input value when enabled", async () => {
    const el = document.createElement("super-input");
    el.innerHTML = "<input />";
    document.body.appendChild(el);
    el.reflectsValue = true;

    const input = el.querySelector("input") as HTMLInputElement;
    input.value = "hello";
    input.dispatchEvent(new Event("input"));
    await wait(0);
    expect(el.currentValue).toBe("hello");
  });

  it("increments input value on custom event", async () => {
    const el = document.createElement("super-input");
    el.innerHTML = '<input value="1" step="2" />';
    document.body.appendChild(el);
    el.dispatchEvent(new CustomEvent("super-input-increment"));
    await wait(0);
    const input = el.querySelector("input") as HTMLInputElement;
    expect(input.value).toBe("3");
  });
});
