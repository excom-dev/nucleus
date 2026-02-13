import "../../index";
import {
  afterEach,
  describe,
  expect,
  it,
} from "@excom-dev/heft-rig/node_modules/vitest";
import { wait } from "@excom-dev/heft-rig/profiles/default/config/test-utils";

describe("detect-features", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("detects feature support status", async () => {
    const el = document.createElement("detect-features");
    document.body.appendChild(el);
    await wait(0);
    expect(Array.isArray(el.fullSupport)).toBe(true);
    expect(Array.isArray(el.noSupport)).toBe(true);
  });
});
