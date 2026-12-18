import { describe, expect, it } from "@excom/nucleus-test";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const read = (file: string) => readFileSync(join(ROOT, file), "utf8");
const parse = (file: string) => {
  const template = document.createElement("template");
  template.innerHTML = read(file);
  return template.content;
};

// `spa-a` is `display: contents` around an author-written `<a>`: the link is the grid or flex item, one level
// below where the old `spa-a` stood. A child combinator that addressed the link's attributes must step through
// `spa-a`. Each case asserts the selector is written in the stylesheet and matches the real view markup.
describe("home hero", () => {
  const css = read("public/views/home/home.css");
  const hero = parse("public/views/home/home.html").querySelector("[bind-hero]")!;

  it("selects the image link through its spa-a, in both places", () => {
    expect(css.match(/> spa-a > \[aria-hidden\] \{/g)).toHaveLength(2);
    expect(hero.querySelectorAll(":scope > spa-a > [aria-hidden]")).toHaveLength(1);
  });

  it("selects the button link through its spa-a", () => {
    expect(css).toContain('> spa-a > [role="button"] {');
    const [button, ...rest] = hero.querySelectorAll(':scope > spa-a > [role="button"]');
    expect(rest).toHaveLength(0);
    expect(button.textContent).toContain("View the piece");
  });
});

describe("shop active-filter row", () => {
  const css = read("public/views/shop/shop.css");
  const markup = parse("public/views/shop/shop.html");
  const row = markup.querySelector('nav[aria-label="Active filters"]')!;
  const SELECTOR = "nav:not(:has(> spa-a > :not([hidden])))";

  it("hides when every link is hidden and shows when one is not", () => {
    expect(css).toContain(`${SELECTOR} {`);
    row.querySelectorAll("[bind-active], [bind-clear]").forEach((link) => link.setAttribute("hidden", ""));
    expect(row.matches(SELECTOR)).toBe(true);
    row.querySelector("[bind-active='era']")!.removeAttribute("hidden");
    expect(row.matches(SELECTOR)).toBe(false);
  });

  it("keeps the category row visible", () => {
    expect(markup.querySelector('nav[aria-label="Categories"]')!.matches(SELECTOR)).toBe(false);
  });
});

describe("old shapes", () => {
  it("no longer appear", () => {
    const home = read("public/views/home/home.css");
    expect(home).not.toMatch(/(?<!spa-a )> \[aria-hidden\]/);
    expect(home.replace(/spa-a > \[role="button"\]/g, "")).not.toContain('> [role="button"]');
    expect(read("public/views/shop/shop.css")).not.toContain("nav:not(:has(> :not([hidden])))");
  });
});
