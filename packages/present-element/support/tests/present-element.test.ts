import {
  afterEach,
  describe,
  expect,
  fixture,
  it,
  vi,
  wait,
} from "@excom-dev/heft-rig/profiles/default/config/test-utils";
import "../../index";

describe("present-element", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  it("renders the target element markup", async () => {
    const target = document.createElement("div");
    target.id = "target";
    target.setAttribute("data-test", "ok");
    document.body.appendChild(target);

    const el = fixture<HTMLPresentElementElement>(
      `<present-element target-ref="#target"></present-element>`,
    );

    await wait(0);
    expect(el.innerHTML).toContain("d-tag");
    expect(el.innerHTML).toContain("data-test");
  });
});
