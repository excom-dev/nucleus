import "../../index";
import { afterEach, describe, expect, it, readDemo } from "@excom/nucleus-test";
import { flush, mountView } from "@excom/quark/support/tests/view-helpers";
import { load } from "./fake-image";

describe("simple view", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("is loading until the slow image loads, then sets did-load and the ratio", async () => {
    const { root } = await mountView(readDemo(import.meta.url, "simple"));
    const el = root.querySelector("super-img")!;
    const [image, placeholder] = el.querySelectorAll("img");
    expect(image.getAttribute("src")).toBe("/api/img/slow?delay-ms=2500");
    expect(placeholder.getAttribute("slot")).toBe("placeholder");
    expect(el.hasAttribute("is-loading")).toBe(true);

    load(image, 480, 320);
    await flush();
    expect(el.hasAttribute("did-load")).toBe(true);
    expect(el.style.getPropertyValue("--super-img-ratio")).toBe("1.5");
  });
});
