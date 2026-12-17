/**
 * The progressive entry as it ships: built here with the package's own build
 * modes, then loaded from disk. The prebuilt `.min.js` fetches its packages
 * as chunks (and preloads their imports); the bundler `.js` keeps its
 * `@excom/*` imports and the bare export key points at it.
 */
import { KitLogger } from "@excom/kit-logger";
import { buildExports } from "@excom/heft-rig/scripts/build-exports.mjs";
import { createRigViteConfig } from "@excom/heft-rig/scripts/vite-config.mjs";
import { build } from "@excom/heft-rig/node_modules/vite";
import { readFile, rename, rm, rmdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { afterAll, beforeAll, describe, expect, it, vi } from "@excom/nucleus-test";

type Entry = typeof import("../../nucleus-kit.progressive");

const PACKAGE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
// ignored by git (`.cache`) and outside `node_modules`, so Vitest transforms it
const OUT = path.join(PACKAGE, ".cache/progressive-built");
const DIST = path.join(OUT, "dist");
const entry = { name: "nucleus-kit.progressive", type: "ts", path: path.join(PACKAGE, "nucleus-kit.progressive.ts") };

const built = (file: string): Promise<Entry> => import(/* @vite-ignore */ pathToFileURL(path.join(DIST, file)).href);

describe("nucleus-kit progressive entry, built", () => {
  beforeAll(async () => {
    await rm(OUT, { recursive: true, force: true });
    for (const mode of ["build-js-progressive", "build-js"]) {
      const config = await createRigViteConfig({ mode, root: PACKAGE, packageRoot: PACKAGE, entry });
      await build({ ...config, logLevel: "silent", build: { ...config.build, outDir: DIST } });
    }
    await buildExports(OUT);
  }, 120_000);

  afterAll(async () => {
    document.body.innerHTML = "";
    await rm(OUT, { recursive: true, force: true });
    await rmdir(path.dirname(OUT)).catch(() => {});
  });

  it("exports the bundler build under the bare key, the prebuilt one under .min", async () => {
    const exports = JSON.parse(await readFile(path.join(DIST, "exports.generated.json"), "utf8"));
    expect(exports["./nucleus-kit.progressive"].import).toBe("./dist/nucleus-kit.progressive.js");
    expect(exports["./nucleus-kit.progressive.min"].import).toBe("./dist/nucleus-kit.progressive.min.js");
    expect(exports["./dist/nucleus-kit.progressive.min.js"].import).toBe("./dist/nucleus-kit.progressive.min.js");
  });

  it("prebuilt: loads each package's chunk on first sight, its imports preloaded in parallel", async () => {
    const kit = await built("nucleus-kit.progressive.min.js");
    expect(Object.isFrozen(kit.PROGRESSIVE_TAGS)).toBe(true);
    await expect(kit.elementsReady).resolves.toBeUndefined();

    document.body.innerHTML = `<quark-sheet></quark-sheet><content-drawer></content-drawer>`;
    await Promise.all(["quark-sheet", "content-drawer"].map(kit.loadElement));
    expect(customElements.get("quark-sheet")).toBeDefined();
    expect(customElements.get("content-drawer")).toBeDefined();

    // quark-sheet → quark → quark-parser was three sequential fetches
    const preloaded = [...document.head.querySelectorAll<HTMLLinkElement>("link[as=script]")].map((link) =>
      link.href.replace(/^.*\/dist\//, "")
    );
    expect(preloaded).toEqual(
      expect.arrayContaining(["progressive/quark-sheet.min.js", "progressive/quark.min.js", "progressive/quark-parser.min.js"])
    );
    // its own copy: a direct `@excom/*` import would be a second one
    expect((kit as { KitLogger: unknown }).KitLogger).not.toBe(KitLogger);
  });

  it("prebuilt: retries a chunk that failed to arrive under a new URL", async () => {
    const kit = await built("nucleus-kit.progressive.min.js");
    const chunk = path.join(DIST, "progressive/super-img.min.js");
    await rename(chunk, `${chunk}.away`);
    // browsers keep a failed module fetch per URL (Vitest does not): record the URLs the retry builds
    const urls: string[] = [];
    vi.stubGlobal(
      "URL",
      class extends URL {
        constructor(...args: ConstructorParameters<typeof URL>) {
          super(...args);
          urls.push(this.href);
        }
      }
    );
    const failed = new Promise((resolve) => window.addEventListener("vite:preloadError", resolve, { once: true }));
    const loading = kit.loadElement("super-img")!;
    await failed;
    await rename(`${chunk}.away`, chunk);
    await expect(loading).resolves.toBeUndefined();
    vi.unstubAllGlobals();
    expect(urls.filter((url) => url.includes("?retry="))).toEqual([`${pathToFileURL(chunk).href}?retry=1`]);
    expect(customElements.get("super-img")).toBeDefined();
  }, 10_000);

  it("bundler: keeps the @excom/* imports, so the app's own import is the same module", async () => {
    const source = await readFile(path.join(DIST, "nucleus-kit.progressive.js"), "utf8");
    expect(source).toContain('import("@excom/content-drawer")');
    expect(source).not.toMatch(/import\(\s*["'`]\.\/progressive\//);
    const kit = await built("nucleus-kit.progressive.js");
    expect((kit as { KitLogger: unknown }).KitLogger).toBe(KitLogger);
  });
});
