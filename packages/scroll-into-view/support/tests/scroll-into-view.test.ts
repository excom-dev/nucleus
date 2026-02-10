import "../../index";
import {
  afterEach,
  describe,
  expect,
  it,
} from "@excom-dev/heft-rig/node_modules/vitest";
import { wait } from "@excom-dev/heft-rig/profiles/default/config/test-utils";

describe("scroll-into-view", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("invokes the action handler without errors", async () => {
    const el = document.createElement("scroll-into-view");
    document.body.appendChild(el);
    el.actionHandler();
    await wait(0);
    expect(true).toBe(true);
  });
});
