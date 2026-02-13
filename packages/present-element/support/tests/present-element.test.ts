import "../../index";
import {
  afterEach,
  describe,
  expect,
  it,
} from "@excom-dev/heft-rig/node_modules/vitest";
import { wait } from "@excom-dev/heft-rig/profiles/default/config/test-utils";

describe("present-element", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("renders the target element markup", async () => {
    const target = document.createElement("div");
    target.id = "target";
    target.setAttribute("data-test", "ok");
    document.body.appendChild(target);

    const el = document.createElement("present-element");
    el.setAttribute("target-ref", "#target");
    document.body.appendChild(el);

    await wait(0);
    expect(el.innerHTML).toContain("d-tag");
    expect(el.innerHTML).toContain("data-test");
  });
});
