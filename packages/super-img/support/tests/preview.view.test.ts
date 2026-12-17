import "../../index";
import { afterEach, describe, expect, it, readDemo, vi } from "@excom/nucleus-test";
import { click, flush, mountView } from "@excom/quark/support/tests/view-helpers";
import { pick } from "./fake-image";

describe("preview view", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  it("previews the picked photo; Reset clears it", async () => {
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:photo");
    const revoke = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    const { root } = await mountView(readDemo(import.meta.url, "preview"));
    const el = root.querySelector("super-img")!;
    const outlet = el.querySelector<HTMLImageElement>('[slot="preview"]')!;
    const input = root.querySelector<HTMLInputElement>("input[type=file]")!;

    pick(input, [new File(["x"], "me.png", { type: "image/png" })]);
    expect(outlet.getAttribute("src")).toBe("blob:photo");
    expect(el.hasAttribute("is-previewing")).toBe(true);

    Object.defineProperty(input, "files", { configurable: true, value: [] });
    click(root.querySelector('button[type="reset"]'));
    await flush();
    await new Promise((resolve) => setTimeout(resolve));
    expect(revoke).toHaveBeenCalledWith("blob:photo");
    expect(el.hasAttribute("is-previewing")).toBe(false);
  });
});
