import "../../index";
import {
  afterEach,
  describe,
  expect,
  it,
} from "@excom-dev/heft-rig/node_modules/vitest";
import { wait } from "@excom-dev/heft-rig/profiles/default/config/test-utils";

describe("detect-browser", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("populates browser metadata", async () => {
    const el = document.createElement("detect-browser");
    document.body.appendChild(el);
    await wait(0);
    expect(el.data).toBeTruthy();
    expect(typeof el.data?.userAgent).toBe("string");
  });
});
