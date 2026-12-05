import "@excom/quark-sheet";
import "../../index";
import {
  afterEach,
  describe,
  expect,
  it,
  readDemo,
  vi,
} from "@excom/nucleus-test";
import { click, flush, mountView } from "@excom/quark/support/tests/view-helpers";
import { resetClipboard, stubClipboard } from "./fake-clipboard";

describe("simple view", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
    resetClipboard();
  });

  it("copies the command from the button, flags did-copy, says Copied!", async () => {
    const writeText = stubClipboard();
    const { root } = await mountView(readDemo(import.meta.url, "simple"));
    const el = root.querySelector("clipboard-copy")!;
    expect(el.hasAttribute("did-copy")).toBe(false);

    click(root.querySelector("button"));
    await flush();

    expect(writeText).toHaveBeenCalledWith("npm install @excom/nucleus-kit");
    expect(el.hasAttribute("did-copy")).toBe(true);
    expect(root.querySelector("button")!.textContent).toBe("Copied!");
  });
});
