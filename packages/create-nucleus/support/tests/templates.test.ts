import { expandIncludes } from "../../../heft-rig/scripts/doc-includes.mjs";
import { scaffold } from "../../index.mjs";
import { installFromWorkspace } from "./install-shaped.mjs";
import { afterAll, beforeAll, describe, expect, it } from "@excom/nucleus-test";
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const PACKAGE = path.resolve(import.meta.dirname, "../..");
const REPO = path.resolve(PACKAGE, "../..");
const readJson = (file: string) => JSON.parse(readFileSync(file, "utf8"));

/**
 * The vite template installs the stack's builds, and the cdn page names the
 * kit's: without them (CI's coverage job builds nothing) both tests skip. `rush build`, then `rush test`
 * (`.claude/scripts/verify-all.sh`) runs it.
 */
const UNBUILT = [
  "nucleus-kit/dist/server.js",
  "nucleus-ssr/dist/cli.js",
].filter((file) => !existsSync(path.join(REPO, "packages", file)));

describe("templates", () => {
  let tmp: string;
  beforeAll(() => {
    tmp = mkdtempSync(
      path.join(realpathSync(tmpdir()), "create-nucleus-templates-")
    );
  });
  afterAll(() => rmSync(tmp, { recursive: true, force: true }));

  it.skipIf(UNBUILT.length)(
    `vite: installs from the workspace's builds, builds and prerenders every route${UNBUILT.length ? ` (skipped: no ${UNBUILT.join(", ")})` : ""}`,
    () => {
      const { dir } = scaffold({
        dir: path.join(tmp, "app"),
        template: "vite",
      });
      installFromWorkspace(dir, { repoRoot: REPO, from: PACKAGE });

      const build = spawnSync(
        "npm",
        ["run", "build", "--", "--concurrency", "1"],
        {
          cwd: dir,
          encoding: "utf8",
          env: { ...process.env, npm_config_update_notifier: "false" },
        }
      );
      expect(build.status, `${build.stdout}\n${build.stderr}`).toBe(0);
      expect(build.stdout).toMatch(/prerender: 3 rendered, .* 0 failed/);

      const page = (file: string) =>
        readFileSync(path.join(dir, "dist", file), "utf8");
      for (const file of ["index.html", "about.html", "404.html"]) {
        expect(page(file)).toMatch(/^<!doctype html><html lang="en" n-ssr="">/);
        expect(page(file)).toContain(
          '<script type="application/json" id="nucleus-hydration">'
        );
      }
      // the list Home fetches is in the page, as rows the browser adopts by key
      for (const { title, href } of readJson(
        path.join(dir, "public/data/links.json")
      )) {
        expect(page("index.html")).toContain(
          `<li q-key="${href}"><a href="${href}">${title}</a></li>`
        );
      }
      expect(page("about.html")).toContain(
        "<title>About · Nucleus app</title>"
      );
      expect(page("404.html")).toContain("<h1>Page not found</h1>");
    },
    120_000
  );

  it.skipIf(UNBUILT.length)("cdn: loads only files the kit build has", () => {
    const { dir } = scaffold({ dir: path.join(tmp, "page"), template: "cdn" });
    const urls = [
      ...readFileSync(path.join(dir, "index.html"), "utf8").matchAll(
        /https:\/\/unpkg\.com\/@excom\/nucleus-kit@([^/]+)\/([^"]+)/g
      ),
    ];
    expect(urls.map(([, , file]) => file)).toEqual([
      "dist/basic.min.css",
      "dist/index.umd.min.js",
    ]);
    const kit = path.join(PACKAGE, "node_modules/@excom/nucleus-kit");
    for (const [, version, file] of urls) {
      expect(version).toBe(readJson(path.join(kit, "package.json")).version);
      expect(existsSync(path.join(kit, file)), file).toBe(true);
    }
  });

  it("the copy StackBlitz opens names the newest stack releases and the plugin's Vite", () => {
    const { dependencies, devDependencies } = readJson(
      path.join(PACKAGE, "templates/vite/package.json")
    );
    const plugin = readJson(
      path.join(REPO, "packages/vite-plugin-nucleus/package.json")
    );
    expect({ ...dependencies, ...devDependencies }).toEqual({
      "@excom/nucleus-kit": "latest",
      "@excom/nucleus-ssr": "latest",
      "@excom/vite-plugin-nucleus": "latest",
      vite: plugin.peerDependencies.vite,
    });
  });

  it("the Quick Start shows the cdn template's files", () => {
    const guide = path.join(
      REPO,
      "packages/docs-site/support/docs/QUICK_START.md"
    );
    const expanded = expandIncludes(readFileSync(guide, "utf8"), guide);
    const sheet = readFileSync(
      path.join(PACKAGE, "templates/cdn/todo-app.quark"),
      "utf8"
    ).trim();
    expect(expanded).toContain(`\`\`\`quark\n${sheet}\n\`\`\``);
    expect(expanded).toContain("```html\n<article>\n");
  });
});
