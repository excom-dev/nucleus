import "../../index";
import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from "@excom-dev/heft-rig/node_modules/vitest";

describe("web-authn", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("logs an error when required attributes are missing", () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const el = document.createElement("web-authn");
    el.innerHTML = "<form></form>";
    document.body.appendChild(el);

    const form = el.querySelector("form")!;
    form.dispatchEvent(
      new Event("submit", { cancelable: true, bubbles: true })
    );

    expect(errorSpy).toHaveBeenCalled();
    errorSpy.mockRestore();
  });
});
