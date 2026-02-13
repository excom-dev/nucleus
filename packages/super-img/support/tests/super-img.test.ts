import "../../index";
import {
  afterEach,
  describe,
  expect,
  it,
} from "@excom-dev/heft-rig/node_modules/vitest";
import { wait } from "@excom-dev/heft-rig/profiles/default/config/test-utils";

describe("super-img", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("captures the inner image element on connect", async () => {
    const el = document.createElement("super-img");
    const img = document.createElement("img");
    el.appendChild(img);
    document.body.appendChild(el);

    await wait(0);
    expect(el.imgElement).toBe(img);
  });
});
