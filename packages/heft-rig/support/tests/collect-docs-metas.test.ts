import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { existsSync, mkdirSync, readFileSync, readdirSync, symlinkSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  collectDocsMetas,
  listSitePackages,
  prepareSiteDocs,
  topoPackageRoots,
} from "../../scripts/collect-docs-metas.mjs";
import {
  linkNodeModule,
  makeTempDir,
  packageJson,
  removeDir,
  writeFiles,
} from "./docs-pipeline-fixtures";

const readJson = (p: string) => JSON.parse(readFileSync(p, "utf8"));

const meta = (shortName: string | undefined, extra: Record<string, unknown> = {}) =>
  JSON.stringify({
    ...(shortName ? { shortName } : {}),
    package: { version: "0.0.1", excom: { packageType: "kit-element" } },
    elementApis: [],
    ...extra,
  });

describe("collectDocsMetas", () => {
  let tmp: string;
  beforeAll(() => {
    tmp = makeTempDir("heft-rig-collect-");
  });
  afterAll(() => removeDir(tmp));
  afterEach(() => vi.restoreAllMocks());

  it("writes an empty index when there are no workspace packages", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const root = path.join(tmp, "empty-site");
    writeFiles(root, { "public/package-metas/stale.json": "{}" });
    const outDir = await collectDocsMetas(root);
    expect(outDir).toBe(path.join(root, "public/package-metas"));
    expect(readdirSync(outDir).sort()).toEqual(["index.json", "search-docs.json"]);
    expect(readJson(path.join(outDir, "index.json"))).toEqual({ packages: [], docs: [] });
    expect(readJson(path.join(outDir, "search-docs.json"))).toEqual({ version: 1, docs: [] });
    expect(log).toHaveBeenCalledWith(expect.stringContaining("No @excom packages"));
  });

  it("aggregates package metas, the local site meta and the search corpus", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const root = path.join(tmp, "site");
    writeFiles(root, {
      "node_modules/@excom/zeta/support/package-meta.json": meta("zeta"),
      "node_modules/@excom/alpha/support/package-meta.json": meta("alpha", {
        readme: "<h1>Alpha</h1><p>Alpha intro.</p>",
      }),
      "node_modules/@excom/no-name/support/package-meta.json": meta(undefined),
      "node_modules/@excom/dup/support/package-meta.json": meta("alpha"),
      "node_modules/@excom/no-meta/package.json": "{}",
      "node_modules/@excom/file.txt": "not a dir",
      "support/package-meta.json": JSON.stringify({
        shortName: "site",
        package: { version: "9", excom: { packageType: "site" } },
        docs: { quick_start: "<h1>Quick Start</h1><p>Go.</p>", zz_no_title: "<p>Body</p>" },
      }),
    });
    writeFiles(tmp, { "linked/support/package-meta.json": meta("linked") });
    linkNodeModule(root, "@excom/linked", path.join(tmp, "linked"));

    const outDir = await collectDocsMetas(root);
    expect(readdirSync(outDir).sort()).toEqual([
      "alpha.json",
      "index.json",
      "linked.json",
      "no-name.json",
      "search-docs.json",
      "site.json",
      "zeta.json",
    ]);
    expect(readJson(path.join(outDir, "index.json"))).toEqual({
      packages: [
        { shortName: "alpha", packageType: "kit-element", version: "0.0.1" },
        { shortName: "linked", packageType: "kit-element", version: "0.0.1" },
        { shortName: "no-name", packageType: "kit-element", version: "0.0.1" },
        { shortName: "zeta", packageType: "kit-element", version: "0.0.1" },
      ],
      docs: [
        { name: "quick_start", title: "Quick Start" },
        { name: "zz_no_title", title: "Zz No Title" },
      ],
    });
    const search = readJson(path.join(outDir, "search-docs.json"));
    expect(search.version).toBe(1);
    // A meta without `shortName` keeps its fallback name only for the
    // catalog / file name; the search corpus reads `meta.shortName` as-is.
    expect(search.docs.map((d: any) => `${d.kind}:${d.package}`)).toEqual([
      "package:undefined",
      "package:alpha",
      "package:linked",
      "doc:quick_start",
      "doc:zz_no_title",
      "package:zeta",
    ]);
    expect(search.docs[1].text).toBe("Alpha intro.");
    expect(log).toHaveBeenCalledWith(expect.stringContaining("Wrote 4 package metas + 2 site docs"));
    expect(log).toHaveBeenCalledWith(expect.stringContaining("search-docs.json ("));
  });

  it("copies a site meta without docs and no-name metas without crashing on sort", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const root = path.join(tmp, "site2");
    writeFiles(root, {
      "node_modules/@excom/only/support/package-meta.json": meta(undefined),
      "support/package-meta.json": JSON.stringify({ package: { excom: { packageType: "site" } } }),
    });
    const outDir = await collectDocsMetas(root);
    expect(readJson(path.join(outDir, "index.json"))).toEqual({
      packages: [{ shortName: "only", packageType: "kit-element", version: "0.0.1" }],
      docs: [],
    });
  });

  it("prepareSiteDocs generates missing metas (bases first) then collects", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const root = path.join(tmp, "gen-site");
    const base = path.join(tmp, "gen-base");
    const child = path.join(tmp, "gen-child");
    writeFiles(base, {
      "package.json": packageJson("@excom/gen-base", {
        excom: { packageType: "library" },
      }),
      "support/docs/README.md": "# Gen Base\n\nBase intro.",
    });
    writeFiles(child, {
      "package.json": packageJson("@excom/gen-child", {
        dependencies: { "@excom/gen-base": "workspace:^" },
        excom: { packageType: "library" },
      }),
      "support/docs/README.md": "# Gen Child\n\nChild intro.",
    });
    writeFiles(root, {
      "package.json": packageJson("@excom/docs-site", {
        excom: { documented: false, packageType: "site" },
      }),
      "support/docs/INTRO.md": "# Intro\n\nHi.",
    });
    linkNodeModule(root, "@excom/gen-child", child);
    linkNodeModule(root, "@excom/gen-base", base);

    const outDir = await prepareSiteDocs(root);
    expect(existsSync(path.join(base, "support/package-meta.json"))).toBe(true);
    expect(existsSync(path.join(child, "support/package-meta.json"))).toBe(true);
    expect(existsSync(path.join(root, "support/package-meta.json"))).toBe(true);
    expect(readdirSync(outDir).sort()).toEqual([
      "docs-site.json",
      "gen-base.json",
      "gen-child.json",
      "index.json",
      "search-docs.json",
    ]);
    expect(readJson(path.join(outDir, "index.json")).docs).toEqual([
      { name: "intro", title: "Intro" },
    ]);
  });

  it("carries a package's docSections into the index catalog", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const root = path.join(tmp, "sections-site");
    const docSections = [
      { id: "define", title: "Defining", docs: [{ name: "props", title: "Props" }] },
    ];
    writeFiles(root, {
      "node_modules/@excom/paged/support/package-meta.json": meta("paged", {
        docs: { readme: "<h1>paged</h1>", props: "<h1>Props</h1>" },
        docSections,
      }),
      "node_modules/@excom/flat/support/package-meta.json": meta("flat", { docSections: [] }),
    });
    const outDir = await collectDocsMetas(root);
    expect(readJson(path.join(outDir, "index.json")).packages).toEqual([
      { shortName: "flat", packageType: "kit-element", version: "0.0.1" },
      { shortName: "paged", packageType: "kit-element", version: "0.0.1", docSections },
    ]);
  });

  it("carries a package's navGroup into the index catalog", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const root = path.join(tmp, "nav-group-site");
    const inGroup = (shortName: string, packageType: string) =>
      JSON.stringify({
        shortName,
        package: { version: "0.0.1", excom: { packageType, navGroup: "libraries" } },
      });
    writeFiles(root, {
      "node_modules/@excom/grouped-lib/support/package-meta.json": inGroup("grouped-lib", "library"),
      "node_modules/@excom/grouped-tool/support/package-meta.json": inGroup("grouped-tool", "tool"),
      "node_modules/@excom/plain-lib/support/package-meta.json": meta("plain-lib"),
    });
    const outDir = await collectDocsMetas(root);
    expect(readJson(path.join(outDir, "index.json")).packages).toEqual([
      { shortName: "grouped-lib", packageType: "library", version: "0.0.1", navGroup: "libraries" },
      { shortName: "grouped-tool", packageType: "tool", version: "0.0.1", navGroup: "libraries" },
      { shortName: "plain-lib", packageType: "kit-element", version: "0.0.1" },
    ]);
    const plain = readJson(path.join(outDir, "index.json")).packages[2];
    expect("navGroup" in plain).toBe(false);
  });

  it("lists the README sections the sidebar can link as the package's anchors", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const root = path.join(tmp, "anchors-site");
    const heading = (id: string) => `<h2 id="md-${id}">${id}</h2>`;
    writeFiles(root, {
      "node_modules/@excom/full/support/package-meta.json": meta("full", {
        readme: ["features", "examples", "installation", "usage", "api-reference"].map(heading).join(""),
      }),
      "node_modules/@excom/partial/support/package-meta.json": meta("partial", {
        readme: `${heading("installation")}<p>See <a href="#md-usage">usage</a>.</p>`,
      }),
      "node_modules/@excom/without/support/package-meta.json": meta("without", { readme: "<h1>without</h1>" }),
    });
    const outDir = await collectDocsMetas(root);
    const { packages } = readJson(path.join(outDir, "index.json"));
    expect(packages.map((p: any) => [p.shortName, p.anchors])).toEqual([
      ["full", ["md-installation", "md-usage", "md-api-reference", "md-examples"]],
      ["partial", ["md-installation"]],
      ["without", undefined],
    ]);
  });

  it("keeps the site package out of `packages` while still writing its meta", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const root = path.join(tmp, "site-hidden");
    const docSections = [
      {
        id: "getting-started",
        title: "Getting Started",
        docs: [{ name: "introduction", title: "Introduction" }],
      },
    ];
    writeFiles(root, {
      "node_modules/@excom/quark/support/package-meta.json": meta("quark"),
      "support/package-meta.json": JSON.stringify({
        shortName: "docs-site",
        package: { version: "1", excom: { packageType: "site" } },
        docs: { introduction: "<h1>Introduction</h1><p>Hi.</p>" },
        docSections,
      }),
    });
    const outDir = await collectDocsMetas(root);

    // the guides read `docs-site.json`, so the meta itself is still emitted
    expect(existsSync(path.join(outDir, "docs-site.json"))).toBe(true);
    expect(readJson(path.join(outDir, "docs-site.json")).docSections).toEqual(docSections);

    const index = readJson(path.join(outDir, "index.json"));
    expect(index.packages.map((p: any) => p.shortName)).toEqual(["quark"]);
    expect(index.docs).toEqual([{ name: "introduction", title: "Introduction" }]);

    // ... and the corpus routes its docs as guides, not as package pages
    const search = readJson(path.join(outDir, "search-docs.json"));
    expect(search.docs.some((d: any) => d.package === "docs-site")).toBe(false);
    expect(search.docs.filter((d: any) => d.kind === "doc")).toEqual([
      { kind: "doc", package: "introduction", title: "Introduction", text: "Introduction Hi." },
    ]);
  });

  it("takes a package linked twice once, and skips a dead link and a folder with no package.json", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const root = path.join(tmp, "links-site");
    const shared = path.join(tmp, "links-shared");
    writeFiles(shared, {
      "package.json": packageJson("@excom/shared", { excom: { packageType: "library" } }),
      "support/docs/README.md": "# Shared\n\nShared intro.",
    });
    writeFiles(root, {
      "package.json": packageJson("@excom/docs-site", { excom: { documented: false, packageType: "site" } }),
      "node_modules/@excom/no-package/readme.txt": "a folder that is no package",
      "support/docs/INTRO.md": "# Intro\n\nHi.",
    });
    linkNodeModule(root, "@excom/shared-a", shared);
    linkNodeModule(root, "@excom/shared-b", shared);
    symlinkSync(path.join(tmp, "nowhere"), path.join(root, "node_modules/@excom/dead"), "dir");

    const outDir = await prepareSiteDocs(root);
    expect(readdirSync(outDir).sort()).toEqual(["docs-site.json", "index.json", "search-docs.json", "shared.json"]);
    expect(existsSync(path.join(shared, "support/package-meta.json"))).toBe(true);
  });

  it("generates the site's own meta but collects an empty index when no @excom package is linked", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const root = path.join(tmp, "unlinked-site");
    writeFiles(root, {
      "package.json": packageJson("@excom/docs-site", { excom: { documented: false, packageType: "site" } }),
      "support/docs/INTRO.md": "# Intro\n\nHi.",
    });
    const outDir = await prepareSiteDocs(root);
    expect(existsSync(path.join(root, "support/package-meta.json"))).toBe(true);
    expect(readdirSync(outDir).sort()).toEqual(["index.json", "search-docs.json"]);
    expect(readJson(path.join(outDir, "index.json"))).toEqual({ packages: [], docs: [] });
  });

  it("lists a meta that names neither a package nor its type, under its folder's name", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const root = path.join(tmp, "bare-meta-site");
    writeFiles(root, { "node_modules/@excom/bare/support/package-meta.json": "{}" });
    const outDir = await collectDocsMetas(root);
    expect(readJson(path.join(outDir, "index.json"))).toEqual({ packages: [{ shortName: "bare" }], docs: [] });
    expect(readdirSync(outDir)).toContain("bare.json");
  });

  it("listSitePackages names the site's dependencies that have a meta, then the site itself", async () => {
    const root = path.join(tmp, "listed-site");
    writeFiles(root, {
      "node_modules/@excom/with-meta/support/package-meta.json": meta("with-meta"),
      "node_modules/@excom/no-meta/package.json": "{}",
      "node_modules/@excom/file.txt": "not a dir",
      "node_modules/other/support/package-meta.json": meta("other"),
      "support/package-meta.json": meta("listed-site"),
    });
    writeFiles(tmp, { "listed-link/support/package-meta.json": meta("listed-link") });
    linkNodeModule(root, "@excom/linked", path.join(tmp, "listed-link"));
    const at = (...parts: string[]) => path.join(root, ...parts);
    expect((await listSitePackages(root)).sort((a, b) => a.name.localeCompare(b.name))).toEqual([
      { name: "linked", root: at("node_modules/@excom/linked"), metaPath: at("node_modules/@excom/linked/support/package-meta.json") },
      { name: "listed-site", root, metaPath: at("support/package-meta.json") },
      { name: "with-meta", root: at("node_modules/@excom/with-meta"), metaPath: at("node_modules/@excom/with-meta/support/package-meta.json") },
    ]);
    // the site last: a dependency of the same short name wins
    expect((await listSitePackages(root)).at(-1)!.root).toBe(root);
    // no dependencies: the site alone, or nothing; a folder that is not there has none
    const bare = path.join(tmp, "listed-bare");
    writeFiles(bare, { "support/package-meta.json": meta("listed-bare") });
    expect((await listSitePackages(bare)).map(({ name }) => name)).toEqual(["listed-bare"]);
    expect(await listSitePackages(path.join(tmp, "listed-nowhere"))).toEqual([]);
  });

  it("keeps listSitePackages in a module of Node built-ins only: the docs index loads no builder with it", () => {
    const scripts = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../scripts");
    const imports = (file: string) =>
      [...readFileSync(path.join(scripts, file), "utf8").matchAll(/^import\b[^;]*?from\s+"([^"]+)";/gm)].map(([, from]) => from!);
    expect(imports("site-packages.mjs").filter((from) => !from.startsWith("node:"))).toEqual([]);
    expect(imports("build-docs-index.mjs")).toContain("./site-packages.mjs");
    expect(imports("build-docs-index.mjs")).not.toContain("./collect-docs-metas.mjs");
  });

  it("topoPackageRoots visits dependencies before dependents and ignores cycles", () => {
    const a = { root: "/a", name: "@excom/a", deps: ["@excom/b"] };
    const b = { root: "/b", name: "@excom/b", deps: ["@excom/c"] };
    const c = { root: "/c", name: "@excom/c", deps: ["@excom/a"] };
    const lone = { root: "/z", name: "@excom/z", deps: ["@excom/missing"] };
    expect(topoPackageRoots([a, b, c, lone])).toEqual(["/c", "/b", "/a", "/z"]);
  });
});

describe("collect-docs-metas.mjs run as a script", () => {
  const SCRIPT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../scripts/collect-docs-metas.mjs");
  const originalArgv = process.argv;
  let tmp: string;
  beforeAll(() => {
    tmp = makeTempDir("heft-rig-collect-main-");
  });
  afterAll(() => removeDir(tmp));
  afterEach(() => {
    process.argv = originalArgv;
    vi.restoreAllMocks();
    vi.resetModules();
  });

  const importWith = async (argv: string[], root: string) => {
    vi.resetModules();
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(process, "cwd").mockReturnValue(root);
    process.argv = argv;
    await import("../../scripts/collect-docs-metas.mjs");
  };

  it("collects the metas of the site it runs in when it is the script Node started", async () => {
    const root = path.join(tmp, "run-site");
    mkdirSync(root, { recursive: true });
    await importWith([process.execPath, SCRIPT], root);
    expect(readJson(path.join(root, "public/package-metas/index.json"))).toEqual({ packages: [], docs: [] });
  });

  it("collects nothing when imported, with no script given, or with one that does not exist", async () => {
    const root = path.join(tmp, "not-run-site");
    mkdirSync(root, { recursive: true });
    for (const argv of [[process.execPath, "/elsewhere.mjs"], [process.execPath]]) await importWith(argv, root);
    expect(existsSync(path.join(root, "public"))).toBe(false);
  });
});
