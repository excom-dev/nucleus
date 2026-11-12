import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { formatPackageJson } from "../../scripts/format-package-json.mjs";

const SCRIPT = path.resolve(__dirname, "../../scripts/format-package-json.mjs");
const originalArgv = process.argv;

let root: string;

beforeAll(async () => {
  root = await mkdtemp(path.join(os.tmpdir(), "heft-rig-format-pkg-"));
});

afterAll(async () => {
  await rm(root, { recursive: true, force: true });
});

afterEach(() => {
  process.argv = originalArgv;
  vi.restoreAllMocks();
});

const isBalanced = (script: string) =>
  ['"', "'"].every((quote) => script.split(quote).length % 2 === 1);

let counter = 0;
/**
 * Formats `pkg` as a package of a fixture repository whose docs site
 * (`packages/docs-site/package.json`) is `site`; `outside` formats it against
 * another repository instead, as a package that only links the rig.
 */
const run = async (
  pkg: object,
  { site = {}, outside = false }: { site?: object | null; outside?: boolean } = {},
) => {
  const repoRoot = path.join(root, `repo-${counter++}`);
  const dir = path.join(repoRoot, "packages/pkg");
  await mkdir(dir, { recursive: true });
  if (site) {
    await mkdir(path.join(repoRoot, "packages/docs-site"), { recursive: true });
    await writeFile(
      path.join(repoRoot, "packages/docs-site/package.json"),
      JSON.stringify(site),
    );
  }
  await writeFile(path.join(dir, "package.json"), JSON.stringify(pkg));
  const format = () =>
    formatPackageJson(dir, {
      repoRoot: outside ? path.join(root, "another-repository") : repoRoot,
    });
  await format();
  const text = await readFile(path.join(dir, "package.json"), "utf8");
  const json = JSON.parse(text);
  for (const script of Object.values<string>(json.scripts ?? {})) {
    expect(isBalanced(script), `unbalanced quotes: ${script}`).toBe(true);
  }
  return { json, text, dir, format };
};

const DOCS = "https://nucleus.excom.dev";
const GITHUB_README = (name: string) =>
  `https://github.com/excom-dev/nucleus/tree/main/packages/${name}/support/docs/README.md`;

const RIG_SCRIPTS = {
  build: "node node_modules/@excom/heft-rig/scripts/vite-build.mjs",
  "build:watch": "node node_modules/@excom/heft-rig/scripts/vite-build-watch.mjs",
  format: "node node_modules/@excom/heft-rig/scripts/format.mjs",
  test: "node node_modules/@excom/heft-rig/scripts/vitest.mjs",
  coverage: "node node_modules/@excom/heft-rig/scripts/coverage.mjs",
};
const DEV_SCRIPTS = {
  dev: "node node_modules/@excom/heft-rig/scripts/vite-dev.mjs",
  preview: "node node_modules/@excom/heft-rig/scripts/vite-preview.mjs",
};

describe("formatPackageJson", () => {
  it("requires name and version", async () => {
    await expect(run({ name: "@excom/x" })).rejects.toThrow(
      "Package name and version are required",
    );
    await expect(run({ version: "1.0.0" })).rejects.toThrow(
      "Package name and version are required",
    );
  });

  it("rejects unknown package types", async () => {
    await expect(
      run({ name: "@excom/x", version: "1.0.0", excom: { packageType: "nope" } }),
    ).rejects.toThrow("Invalid package type: nope");
  });

  it("writes packages without excom metadata back unchanged", async () => {
    const { json, text } = await run({
      version: "1.0.0",
      name: "plain",
      scripts: { x: "y" },
    });
    expect(json).toEqual({ version: "1.0.0", name: "plain", scripts: { x: "y" } });
    expect(text).toBe(JSON.stringify(json, null, 2) + "\n");
  });

  it("applies kit-element defaults", async () => {
    const { json } = await run({
      name: "@excom/super-input",
      version: "2.0.0",
      excom: { packageType: "kit-element", documented: true },
      keywords: ["super-input", "extra"],
    });
    expect(json.description).toBe("<super-input> custom element");
    expect(json.license).toBe("MIT");
    expect(json.engines).toEqual({ node: ">=24.13.0" });
    expect(json.type).toBe("module");
    expect(json.scripts).toEqual({ ...RIG_SCRIPTS, ...DEV_SCRIPTS });
    expect(json.dependencies).toEqual({ "@excom/neutron": "workspace:^" });
    expect(json.peerDependencies).toEqual({});
    expect(json.devDependencies).toEqual({ "@excom/heft-rig": "workspace:^" });
    expect(json.repository).toEqual({
      url: "excom-dev/nucleus",
      directory: "packages/super-input",
    });
    // the docs site does not list it: no page, so the docs home and no discovery keywords
    expect(json.homepage).toBe(`${DOCS}/`);
    expect(json.bugs).toBe("https://github.com/excom-dev/nucleus/issues");
    expect(json.keywords).toEqual([
      "super-input",
      "neutron",
      "custom-elements",
      "extra",
    ]);
    expect(json.excom).toEqual({ documented: true, packageType: "kit-element" });
    expect(Object.keys(json.excom)).toEqual(["documented", "packageType"]);
    expect("private" in json).toBe(false);
  });

  it("keeps the coverage opt-out in a stable alphabetical position", async () => {
    const { json } = await run({
      name: "@excom/super-input",
      version: "2.0.0",
      excom: { packageType: "kit-element", documented: false, coverageThreshold: false },
    });
    expect(json.excom).toEqual({
      coverageThreshold: false,
      documented: false,
      packageType: "kit-element",
    });
    expect(Object.keys(json.excom)).toEqual(["coverageThreshold", "documented", "packageType"]);
  });

  it("accepts the libraries nav group and keeps it in sorted position", async () => {
    const { json } = await run({
      name: "@excom/nucleus-dom",
      version: "1.0.0",
      excom: { packageType: "library", navGroup: "libraries", documented: true },
    });
    expect(json.excom).toEqual({
      documented: true,
      navGroup: "libraries",
      packageType: "library",
    });
    expect(Object.keys(json.excom)).toEqual(["documented", "navGroup", "packageType"]);
  });

  it("rejects a nav group the docs site does not know", async () => {
    for (const navGroup of ["tools", "", null, 1]) {
      await expect(
        run({ name: "@excom/x", version: "1.0.0", excom: { packageType: "library", navGroup } }),
      ).rejects.toThrow(`Invalid navGroup: ${navGroup} (allowed: libraries)`);
    }
  });

  it("applies element-base defaults with a PascalCase name", async () => {
    const { json } = await run({
      name: "@excom/fetchable-element",
      version: "1.0.0",
      excom: { packageType: "element-base" },
    });
    expect(json.description).toBe("FetchableElement base for Neutron elements");
    expect(json.keywords).toEqual([
      "FetchableElement",
      "fetchable-element",
      "neutron",
      "kit-element-base",
      "custom-elements",
    ]);
    expect(json.scripts).toEqual({ ...RIG_SCRIPTS, ...DEV_SCRIPTS });
  });

  it("applies library defaults", async () => {
    const { json } = await run({
      name: "@excom/quark",
      version: "1.0.0",
      excom: { packageType: "library" },
    });
    expect(json.description).toBe("quark library");
    expect(json.scripts).toEqual(RIG_SCRIPTS);
    expect(json.dependencies).toEqual({});
    expect(json.keywords).toEqual(["quark"]);
  });

  it("applies tool defaults (library shape, no dev/preview) and keeps package scripts", async () => {
    const { json } = await run({
      name: "@excom/nucleus-devtools",
      version: "1.0.0",
      excom: { packageType: "tool" },
      scripts: { build: "wxt build", dev: "wxt" },
    });
    expect(json.description).toBe("nucleus-devtools tool");
    expect(json.scripts).toEqual({ ...RIG_SCRIPTS, build: "wxt build", dev: "wxt" });
    expect(json.keywords).toEqual(["nucleus-devtools", "tool"]);
    expect(json.dependencies).toEqual({});
    expect(json.devDependencies).toEqual({ "@excom/heft-rig": "workspace:^" });
  });

  it("applies site defaults", async () => {
    const { json } = await run({
      name: "@excom/docs-site",
      version: "1.0.0",
      excom: { packageType: "site" },
    });
    expect(json.description).toBe("docs-site site");
    expect(json.scripts).toEqual({ ...RIG_SCRIPTS, ...DEV_SCRIPTS });
    expect(json.keywords).toEqual(["docs-site", "site"]);
  });

  it("applies app defaults (no build output, nothing published)", async () => {
    const { json } = await run({
      name: "@excom/shop",
      version: "1.0.0",
      excom: { packageType: "app" },
    });
    expect(json.description).toBe("shop app");
    expect(json.files).toEqual([]);
    expect(json.scripts).toEqual({
      build: `node -e "console.log('shop: no build output')"`,
      format: RIG_SCRIPTS.format,
      test: RIG_SCRIPTS.test,
      coverage: RIG_SCRIPTS.coverage,
    });
    expect(json.devDependencies).toEqual({ "@excom/heft-rig": "workspace:^" });
    expect(json.keywords).toEqual(["shop", "app"]);
  });

  it("derives the short name from an unscoped package name", async () => {
    const { json, text } = await run({
      name: "plain-lib",
      version: "1.0.0",
      excom: { packageType: "library" },
    });
    expect(json.description).toBe("plain-lib library");
    expect(json.keywords).toEqual(["plain-lib"]);
    expect(json.repository.directory).toBe("packages/plain-lib");
    expect(text).not.toContain("undefined");
  });

  it("applies heft-rig defaults and honours private packages", async () => {
    const { json } = await run({
      name: "@excom/heft-rig",
      private: true,
      version: "1.0.0",
      excom: { packageType: "heft-rig" },
      files: ["scripts/**"],
    });
    expect(Object.keys(json).slice(0, 3)).toEqual(["name", "private", "version"]);
    expect(json.private).toBe(true);
    expect(json.description).toBe("Heft Rig for Monorepo");
    expect(json.scripts).toEqual({
      build: `node -e "console.log('heft-rig: no build output')"`,
      "build:watch": `node -e "console.log('heft-rig: no build watch')"`,
      format: `node -e "console.log('heft-rig: no format')"`,
      test: "node scripts/vitest.mjs",
      coverage: "node scripts/coverage.mjs",
    });
    expect(json.devDependencies).toEqual({});
    expect(json.keywords).toEqual([]);
    expect("repository" in json).toBe(false);
    expect("homepage" in json).toBe(false);
    // no default issue tracker either: a private package may live in another repository
    expect("bugs" in json).toBe(false);
    expect(json.files).toEqual(["scripts/**"]);
  });

  it("falls back to `other` defaults when excom has no packageType", async () => {
    const { json } = await run({
      name: "@excom/misc",
      version: "3.1.0",
      excom: {},
      engines: { pnpm: ">=9", node: ">=20" },
    });
    expect(json.description).toBe("Package misc");
    expect(json.engines).toEqual({ node: ">=20", pnpm: ">=9" });
    expect(Object.keys(json.engines)).toEqual(["node", "pnpm"]);
    expect("type" in json).toBe(false);
    expect(json.scripts).toEqual({
      build: `node -e "console.log('misc: no build output')"`,
      "build:watch": `node -e "console.log('misc: no build watch')"`,
      format: `node -e "console.log('misc: no format')"`,
      test: `node -e "console.log('misc: no tests')"`,
      coverage: `node -e "console.log('misc: no coverage')"`,
    });
    expect(json.devDependencies).toEqual({ "@excom/heft-rig": "workspace:^" });
    expect(json.keywords).toEqual(["misc"]);
  });

  it("keeps explicit fields, sorts dependency maps and dedupes keywords", async () => {
    const { json } = await run({
      name: "@excom/quark",
      version: "1.0.0",
      displayName: "Quark",
      description: "Custom",
      license: "Apache-2.0",
      type: "commonjs",
      repository: { url: "x" },
      homepage: "https://example.test",
      bugs: "https://bugs.test",
      keywords: ["quark", "b", "a"],
      dependencies: { zeta: "1", alpha: "2" },
      peerDependencies: { b: "1", a: "1" },
      devDependencies: { "@excom/heft-rig": "workspace:*", aaa: "1" },
      excom: { packageType: "library" },
      zz: 1,
      aa: 2,
    });
    expect(json.displayName).toBe("Quark");
    expect(json.description).toBe("Custom");
    expect(json.license).toBe("Apache-2.0");
    expect(json.type).toBe("commonjs");
    expect(json.repository).toEqual({ url: "x" });
    expect(json.homepage).toBe("https://example.test");
    expect(json.bugs).toBe("https://bugs.test");
    expect(json.keywords).toEqual(["quark", "b", "a"]);
    expect(Object.keys(json.dependencies)).toEqual(["alpha", "zeta"]);
    expect(Object.keys(json.peerDependencies)).toEqual(["a", "b"]);
    expect(json.devDependencies).toEqual({
      "@excom/heft-rig": "workspace:*",
      aaa: "1",
    });
    const keys = Object.keys(json);
    expect(keys.indexOf("aa")).toBeLessThan(keys.indexOf("zz"));
    expect(keys.indexOf("excom")).toBeLessThan(keys.indexOf("aa"));
  });

  describe("published files allowlist", () => {
    it("ships dist only, for every published package type", async () => {
      for (const packageType of [
        "kit-element",
        "element-base",
        "library",
        "tool",
        "site",
      ]) {
        const { json } = await run({
          name: "@excom/thing",
          version: "1.0.0",
          excom: { packageType },
        });
        expect(json.files).toEqual(["dist"]);
      }
    });

    it("ships dist only when excom declares no package type", async () => {
      const { json } = await run({
        name: "@excom/misc",
        version: "1.0.0",
        excom: {},
      });
      expect(json.files).toEqual(["dist"]);
    });

    it("keeps the extras a package declares, without duplicating dist", async () => {
      const { json } = await run({
        name: "@excom/nucleus-quark-highlighter",
        version: "1.0.0",
        excom: { packageType: "tool" },
        files: [
          "dist",
          "icons",
          "quark.configuration.json",
          "shiki.mjs",
          "syntaxes",
        ],
      });
      expect(json.files).toEqual([
        "dist",
        "icons",
        "quark.configuration.json",
        "shiki.mjs",
        "syntaxes",
      ]);
    });

    it("adds dist to a package that declares extras only", async () => {
      const { json } = await run({
        name: "@excom/nucleus-quark-highlighter",
        version: "1.0.0",
        excom: { packageType: "tool" },
        files: ["syntaxes"],
      });
      expect(json.files).toEqual(["dist", "syntaxes"]);
    });

    it("leaves a private package without an allowlist alone", async () => {
      const { json } = await run({
        name: "@excom/docs-site",
        private: true,
        version: "1.0.0",
        excom: { packageType: "site" },
      });
      expect("files" in json).toBe(false);
    });

    it("never overrides a private package's own allowlist", async () => {
      const { json } = await run({
        name: "@excom/docs-site",
        private: true,
        version: "1.0.0",
        excom: { packageType: "site" },
        files: ["public/**"],
      });
      expect(json.files).toEqual(["public/**"]);
    });

    it("declares the allowlist before the scripts", async () => {
      const { json } = await run({
        name: "@excom/quark",
        version: "1.0.0",
        excom: { packageType: "library" },
      });
      const keys = Object.keys(json);
      expect(keys.indexOf("files")).toBeLessThan(keys.indexOf("scripts"));
    });
  });

  describe("discovery: keywords and homepage follow the docs page", () => {
    const element = {
      name: "@excom/spa-route",
      version: "1.0.0",
      excom: { packageType: "kit-element" },
    };
    const listed = (name: string) => ({ devDependencies: { [name]: "workspace:^" } });

    it("gives an element with a docs page the discovery keywords, before its own", async () => {
      const { json } = await run(
        { ...element, keywords: ["spa-route", "neutron", "custom-elements", "router"] },
        { site: listed("@excom/spa-route") },
      );
      expect(json.keywords).toEqual([
        "spa-route",
        "web-components",
        "web-component",
        "custom-elements",
        "nucleus-stack",
        "neutron",
        "router",
      ]);
      expect(json.homepage).toBe(`${DOCS}/packages/spa-route`);
    });

    it("gives a base with a docs page the same discovery keywords", async () => {
      const { json } = await run(
        { name: "@excom/fetchable-element", version: "1.0.0", excom: { packageType: "element-base" } },
        { site: { dependencies: { "@excom/fetchable-element": "workspace:^" } } },
      );
      expect(json.keywords).toEqual([
        "FetchableElement",
        "fetchable-element",
        "web-components",
        "web-component",
        "custom-elements",
        "nucleus-stack",
        "neutron",
        "kit-element-base",
      ]);
      expect(json.homepage).toBe(`${DOCS}/packages/fetchable-element`);
    });

    it("gives a library and a tool with a docs page the stack keyword only", async () => {
      const library = await run(
        { name: "@excom/quark", version: "1.0.0", excom: { packageType: "library" } },
        { site: listed("@excom/quark") },
      );
      expect(library.json.keywords).toEqual(["quark", "nucleus-stack"]);
      const tool = await run(
        { name: "@excom/quark-formatter", version: "1.0.0", excom: { packageType: "tool" } },
        { site: listed("@excom/quark-formatter") },
      );
      expect(tool.json.keywords).toEqual(["quark-formatter", "tool", "nucleus-stack"]);
      expect(tool.json.homepage).toBe(`${DOCS}/packages/quark-formatter`);
    });

    it("does not promote an undocumented package, even when the site lists it", async () => {
      const { json } = await run(
        { ...element, excom: { packageType: "kit-element", documented: false } },
        { site: listed("@excom/spa-route") },
      );
      expect(json.keywords).toEqual(["spa-route", "neutron", "custom-elements"]);
      expect(json.homepage).toBe(`${DOCS}/`);
    });

    it("counts no page when the repository has no docs site", async () => {
      const { json } = await run(element, { site: null });
      expect(json.keywords).toEqual(["spa-route", "neutron", "custom-elements"]);
      expect(json.homepage).toBe(`${DOCS}/`);
    });

    it("replaces a homepage it generated and keeps one the package set", async () => {
      const site = listed("@excom/spa-route");
      const fromGithub = await run({ ...element, homepage: GITHUB_README("spa-route") }, { site });
      expect(fromGithub.json.homepage).toBe(`${DOCS}/packages/spa-route`);
      // the page is gone: the generated page URL falls back to the docs home
      const pageGone = await run({ ...element, homepage: `${DOCS}/packages/spa-route` });
      expect(pageGone.json.homepage).toBe(`${DOCS}/`);
      // the page arrived: the generated docs home becomes the page
      const pageNew = await run({ ...element, homepage: `${DOCS}/` }, { site });
      expect(pageNew.json.homepage).toBe(`${DOCS}/packages/spa-route`);
      const own = await run({ ...element, homepage: "https://example.test/spa" }, { site });
      expect(own.json.homepage).toBe("https://example.test/spa");
      // another package's page is not a value this script wrote for this package
      const foreignPage = await run({ ...element, homepage: `${DOCS}/packages/quark` }, { site });
      expect(foreignPage.json.homepage).toBe(`${DOCS}/packages/quark`);
    });

    it("leaves a private package without a homepage and without discovery keywords", async () => {
      const { json } = await run(
        { name: "@excom/nucleus-devtools", private: true, version: "1.0.0", excom: { packageType: "tool" } },
        { site: listed("@excom/nucleus-devtools") },
      );
      expect("homepage" in json).toBe(false);
      expect(json.keywords).toEqual(["nucleus-devtools", "tool"]);
    });

    it("writes neither for a package of another repository", async () => {
      const bare = await run(element, { site: listed("@excom/spa-route"), outside: true });
      expect("homepage" in bare.json).toBe(false);
      expect(bare.json.keywords).toEqual(["spa-route", "neutron", "custom-elements"]);
      const kept = await run(
        { ...element, homepage: GITHUB_README("spa-route") },
        { site: listed("@excom/spa-route"), outside: true },
      );
      expect(kept.json.homepage).toBe(GITHUB_README("spa-route"));
    });

    it("changes nothing on a second run, and ends the file with a newline", async () => {
      const { text, dir, format } = await run(
        { ...element, keywords: ["router"], homepage: GITHUB_README("spa-route") },
        { site: listed("@excom/spa-route") },
      );
      expect(text.endsWith("}\n")).toBe(true);
      await format();
      expect(await readFile(path.join(dir, "package.json"), "utf8")).toBe(text);
    });
  });

  it("defaults the package root to the current working directory", async () => {
    const dir = path.join(root, "cwd");
    await mkdir(dir, { recursive: true });
    await writeFile(
      path.join(dir, "package.json"),
      JSON.stringify({ name: "@excom/cwd", version: "1.0.0", excom: {} }),
    );
    const cwd = process.cwd();
    process.chdir(dir);
    try {
      await formatPackageJson();
    } finally {
      process.chdir(cwd);
    }
    const json = JSON.parse(await readFile(path.join(dir, "package.json"), "utf8"));
    expect(json.description).toBe("Package cwd");
  });

  describe("main guard", () => {
    const prepare = async (name: string) => {
      const dir = path.join(root, name);
      await mkdir(dir, { recursive: true });
      await writeFile(
        path.join(dir, "package.json"),
        JSON.stringify({ name: `@excom/${name}`, version: "1.0.0", excom: {} }),
      );
      vi.spyOn(process, "cwd").mockReturnValue(dir);
      return dir;
    };
    const read = async (dir: string) =>
      JSON.parse(await readFile(path.join(dir, "package.json"), "utf8"));

    it("formats the current directory when executed directly", async () => {
      const dir = await prepare("main");
      process.argv = [process.execPath, SCRIPT];
      vi.resetModules();
      await import("../../scripts/format-package-json.mjs");
      expect((await read(dir)).description).toBe("Package main");
    });

    it("stays idle when imported or when argv[1] cannot be resolved", async () => {
      const dir = await prepare("idle");
      for (const argv of [[process.execPath], [process.execPath, "missing.mjs"], [process.execPath, "/elsewhere.mjs"]]) {
        process.argv = argv;
        vi.resetModules();
        await import("../../scripts/format-package-json.mjs");
      }
      expect((await read(dir)).description).toBeUndefined();
    });
  });
});
