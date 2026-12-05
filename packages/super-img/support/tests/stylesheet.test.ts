import { describe, expect, it } from "@excom/nucleus-test";
import { readFileSync } from "node:fs";

// the runner stubs CSS imports, so the source is read as text (run from the package)
const css = readFileSync("src/super-img.css", "utf8");

describe("super-img stylesheet", () => {
  it("hides the image before load only when a placeholder is present", () => {
    const rule = css.match(/super-img:defined[^{]*\{\s*opacity: 0;/)?.[0] ?? "";
    expect(rule).toContain(':has(> [slot="placeholder"])');
    expect(rule).toContain(":is(img, picture):not([slot])");
  });

  it("targets only an <img> / <picture> as the primary", () => {
    expect(css).not.toMatch(/>\s*:not\(\[slot\]\)/);
  });
});
