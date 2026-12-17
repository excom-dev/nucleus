import "@excom/quark-sheet";
import "../../index";
import {
  afterEach,
  describe,
  expect,
  it,
  readDemo,
  vi,
  wait,
} from "@excom/nucleus-test";
import { flush, mountView } from "@excom/quark/support/tests/view-helpers";
import { lastStatus, resetPermissions, stubPermissions } from "./fake-permissions";

describe("simple view", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
    resetPermissions();
  });

  it("prints the notification permission and follows its change", async () => {
    stubPermissions({ notifications: "prompt" });
    const { root } = await mountView(readDemo(import.meta.url, "simple"));
    const output = root.querySelector("output")!;
    await wait(0);
    await flush();
    expect(output.textContent).toBe("prompt");

    lastStatus().flip("granted");
    await flush();
    expect(output.textContent).toBe("granted");
  });

  it("prints unknown when the permission cannot be read", async () => {
    stubPermissions({}, ["notifications"]);
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { root } = await mountView(readDemo(import.meta.url, "simple"));
    await wait(0);
    await flush();
    expect(root.querySelector("output")!.textContent).toBe("unknown");
  });
});
