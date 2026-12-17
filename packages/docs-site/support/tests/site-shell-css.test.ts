import { describe, expect, it, readFileRelative } from "@excom/nucleus-test";
import { headersOf } from "@excom/vite-plugin-nucleus/host";
import { transformCss } from "@excom/vite-plugin-nucleus/css";

const read = (file: string) =>
  readFileRelative(import.meta.url, `../../${file}`);

const squash = (css: string) => css.replace(/\s+/g, "");

/* Other sites link /shared/site-shell.css as served, unbuilt. */
describe("the shared shell stylesheet", () => {
  it("is already what the build's CSS chain would emit", async () => {
    const source = read("public/shared/site-shell.css");
    const built = await transformCss(source, "public/shared/site-shell.css");
    expect(squash(source)).toBe(squash(built));
  });

  it("needs nothing the build resolves", () => {
    const source = read("public/shared/site-shell.css");
    expect(source).not.toMatch(/@import|@custom-selector|@mixin|:--/);
    expect(source).not.toMatch(/url\((?!["']?data:)/);
  });

  it("leaves only the build's imports in shell.css", () => {
    const rest = read("shell.css")
      .split("\n")
      .filter((line) => line.trim() && !line.startsWith("/*"));
    expect(rest.every((line) => line.startsWith("@import"))).toBe(true);
  });

  it("is bundled last by shell.css (the docs' cascade), and revalidates where sibling sites link it", () => {
    const imports = read("shell.css")
      .split("\n")
      .filter((line) => line.startsWith("@import"));
    expect(imports.at(-1)).toBe('@import "./public/shared/site-shell.css";');
    expect(read("index.html")).not.toContain('href="/shared/site-shell.css"');
    const cache = headersOf(read("public/_headers")).find(
      ({ path }) => path === "/shared/*"
    );
    expect(cache?.set["cache-control"]).toBe(
      "public, max-age=0, must-revalidate"
    );
  });
});
