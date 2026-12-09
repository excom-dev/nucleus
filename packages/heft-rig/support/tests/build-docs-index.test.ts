import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { marked } from "marked";
import { buildDocs } from "../../scripts/build-docs.mjs";
import {
  buildDocsIndex,
  exampleAppLine,
  linkExampleApps,
  mirrorFile,
  readExampleApps,
  rewriteOfflineLinks,
} from "../../scripts/build-docs-index.mjs";
import { linkNodeModule, makeTempDir, packageJson, removeDir, writeFiles } from "./docs-pipeline-fixtures";

const read = (root: string, rel: string) => readFileSync(path.join(root, rel), "utf8");

/** Makes `packages/<name>` a package the site shows: a dependency of the site with a package meta. */
const showOnSite = (repo: string, ...names: string[]) => {
  for (const name of names) {
    writeFiles(repo, { [`packages/${name}/support/package-meta.json`]: "{}" });
    linkNodeModule(path.join(repo, "packages/docs-site"), `@excom/${name}`, path.join(repo, "packages", name));
  }
};

/** Every file under `dir`, as paths from it. */
const walk = (dir: string): string[] =>
  (readdirSync(dir, { recursive: true, withFileTypes: true }) as import("node:fs").Dirent[])
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(dir, path.join(entry.parentPath, entry.name)))
    .sort();

/** The link and image targets of a Markdown document, as a Markdown parser reads them: none in code. */
const linkTargets = (md: string) => {
  const targets: string[] = [];
  marked.walkTokens(marked.lexer(md), (token) => {
    if (token.type === "link" || token.type === "image") targets.push(token.href);
  });
  return targets;
};

/**
 * The links of every Markdown file and of both llms files under `mirror`:
 * `broken` are the relative ones that lead to no file there, `rooted` the
 * ones left as site paths.
 */
const checkLinks = (mirror: string) => {
  const report = { checked: 0, broken: [] as string[], rooted: [] as string[] };
  for (const file of walk(mirror).filter((f) => /(\.md|^llms(-full)?\.txt)$/.test(f))) {
    for (const target of linkTargets(read(mirror, file))) {
      if (/^([a-z][a-z0-9+.-]*:|#)/i.test(target)) continue;
      if (target.startsWith("/")) {
        report.rooted.push(`${file} -> ${target}`);
        continue;
      }
      report.checked += 1;
      const to = path.join(mirror, path.dirname(file), target.split("#")[0]!);
      if (!existsSync(to)) report.broken.push(`${file} -> ${target}`);
    }
  }
  return report;
};

const TODO_LINE =
  "[Open the Todo App example app](./examples/todo-app/todo-app.html) — source: " +
  "[HTML](./examples/todo-app/todo-app.html) · [Quark](./examples/todo-app/todo-app.quark) · " +
  "[CSS](./examples/todo-app/todo-app.css)";
/** `TODO_LINE` from the mirror root: in `llms.txt` and `llms-full.txt`. */
const ROOT_TODO_LINE = TODO_LINE.replaceAll("](./examples/", "](./docs/examples/");
const COUNTER_LINE =
  "[Open the Counter example app](./examples/counter-app/counter-app.html) — source: " +
  "[HTML](./examples/counter-app/counter-app.html) · [Quark](./examples/counter-app/counter-app.quark)";

/** A docs-site `index.html` sidebar + route table, and the example view folders. */
const SITE_FIXTURE = {
  "packages/docs-site/index.html": [
    // a long name wraps in the sidebar's markup
    '<spa-a route-href="/examples/todos" role="link" class="secondary">Todo\n                    App</spa-a>',
    '<spa-a route-href="/examples/counter" role="link"> Counter </spa-a>',
    '<spa-a route-href="/examples/counter" role="link">Second link</spa-a>',
    '<spa-route route-href="/docs/:name" template-ref="/views/package/package.html"></spa-route>',
    '<!-- <spa-route route-href="/examples/old" data-app="todo-app"></spa-route> -->',
    '<spa-route route-href="/examples/todos" template-ref="/views/live-app/live-app.html"',
    '  data-app="todo-app" data-files="html quark css"></spa-route>',
    '<spa-route route-href="/examples/counter" template-ref="/views/live-app/live-app.html"',
    '  data-app="counter-app" data-files="html quark"></spa-route>',
    '<spa-route route-href="/examples/cells" data-app="cells-app"></spa-route>',
    '<spa-route route-href="/examples/ghost" data-app="ghost-app"></spa-route>',
    '<spa-route route-href="/examples/bare"></spa-route>',
    '<spa-route route-href="/demo" data-app="demo-app"></spa-route>',
  ].join("\n"),
  "packages/docs-site/public/views/todo-app/todo-app.html": "<h1>todos</h1>",
  "packages/docs-site/public/views/todo-app/todo-app.quark": "h1 { content: 'x'; }",
  "packages/docs-site/public/views/todo-app/todo-app.css": "h1 { color: red; }",
  "packages/docs-site/public/views/counter-app/counter-app.html": "<p>0</p>",
  "packages/docs-site/public/views/counter-app/counter-app.quark": "p { content: 1; }",
  "packages/docs-site/public/views/cells-app/cells-app.html": "<table></table>",
  "packages/docs-site/public/views/cells-app/cells-app.js": "export {};",
  "packages/docs-site/public/views/ghost-app/ghost-app.css": "",
  "packages/docs-site/public/views/live-app/live-app.html": "<div></div>",
  "packages/docs-site/public/views/demo-app/demo-app.html": "<div></div>",
};

describe("buildDocsIndex", () => {
  let tmp: string;
  let repo: string;
  const cwd = process.cwd();

  beforeAll(() => {
    tmp = makeTempDir("heft-rig-index-");
    repo = path.join(tmp, "repo");
    writeFiles(repo, {
      "rush.json": "{}",
      "dist-docs/stale.md": "stale",
      "packages/a/support/dist-docs/a-el.md": "# a-el\n\nA body.",
      "packages/a/support/dist-docs/notes.txt": "skip",
      "packages/a/support/custom-elements.json": JSON.stringify({
        modules: [
          { path: "no-declarations.ts" },
          {
            declarations: [
              { kind: "class", tagName: "a-el", name: "AEl", summary: "A summary." },
              { kind: "mixin", name: "NoSummary" },
              { kind: "mixin", name: "HelperMixin", summary: "Helper summary." },
            ],
          },
        ],
      }),
      "packages/b/support/dist-docs/helper-mixin.md": "# HelperMixin",
      "packages/b/support/dist-docs/zed.md": "# zed",
      "packages/c/package.json": "{}",
      "packages/docs-site/support/docs-sections.json": JSON.stringify({
        sections: [
          { id: "start", title: "Getting Started", docs: ["intro", "missing_doc"] },
          { id: "empty", title: "Empty", docs: ["gone"] },
        ],
      }),
      "packages/docs-site/support/dist-docs/docs/intro.md":
        "# Introduction\n\n> Quoted *first* sentence. Second one.\n\n" +
        "See [guide](/docs/extra) and [pkg](/packages/a-el).\n\n" +
        '<include-content is-active template-ref="/views/live-app/live-app.html" data-app="todo-app"' +
        ' data-files="html quark css" data-mini></include-content>\n\n' +
        "Try the [counter](/examples/counter).\n\n" +
        '<include-content data-app="counter-app" />\n',
      ...SITE_FIXTURE,
      "packages/docs-site/support/dist-docs/docs/extra.md": "No heading here\n\nMore.",
      "packages/docs-site/support/dist-docs/docs/blank.md": "",
      "packages/docs-site/support/dist-docs/docs/skip.txt": "x",
    });
    showOnSite(repo, "a", "b");
  });

  afterAll(() => {
    process.chdir(cwd);
    removeDir(tmp);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    process.chdir(cwd);
  });

  it("mirrors element docs and guides, and writes llms indexes", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    await buildDocsIndex(repo);
    const out = path.join(repo, "dist-docs");
    expect(readdirSync(out).sort()).toEqual([
      "a-el.md",
      "docs",
      "helper-mixin.md",
      "llms-full.txt",
      "llms.txt",
      "zed.md",
    ]);
    expect(readdirSync(path.join(out, "docs")).sort()).toEqual([
      "blank.md",
      "examples",
      "extra.md",
      "intro.md",
    ]);
    expect(read(out, "docs/intro.md")).toContain("[guide](./extra.md) and [pkg](../a-el.md)");

    expect(read(out, "llms.txt")).toBe(
      [
        "# @excom",
        "",
        "> Nucleus Stack. Guides first, then each library and tool (one file, plus one per page), each element or mixin reference (API, prose, demo source), and the example apps.",
        "",
        "## Docs",
        "",
        "### Getting Started",
        "",
        "- [Introduction](./docs/intro.md) — Quoted first sentence.",
        "",
        "### More",
        "",
        "- [blank](./docs/blank.md)",
        "- [extra](./docs/extra.md) — No heading here",
        "",
        "## Elements",
        "",
        "- [a-el](./a-el.md) — A summary.",
        "- [helper-mixin](./helper-mixin.md)",
        "- [zed](./zed.md)",
        "",
        // the guides' lines, their links from the root
        "## Examples",
        "",
        `- ${ROOT_TODO_LINE}`,
        "- [Open the Counter example app](./docs/examples/counter-app/counter-app.html) — source: " +
          "[HTML](./docs/examples/counter-app/counter-app.html) · [Quark](./docs/examples/counter-app/counter-app.quark)",
        "- [Open the Cells example app](./docs/examples/cells-app/cells-app.html) — source: " +
          "[HTML](./docs/examples/cells-app/cells-app.html) · [JS](./docs/examples/cells-app/cells-app.js)",
        "",
      ].join("\n"),
    );
    const full = read(out, "llms-full.txt");
    expect(full.startsWith("# Introduction")).toBe(true);
    expect(full).toContain("\n---\n");
    expect(full).toContain("# a-el\n\nA body.");
    expect(full.trim().endsWith("---")).toBe(true);
    expect(full).not.toContain("<include-content");
    // at the root, a guide's links start there
    expect(full).toContain(ROOT_TODO_LINE);
    expect(full).toContain("See [guide](./docs/extra.md) and [pkg](./a-el.md).");
    expect(full).toContain("Try the [counter](./docs/examples/counter-app/counter-app.html).");
    expect(full).not.toContain("](./examples/");
    expect(log).toHaveBeenCalledWith(expect.stringContaining("Indexed 3 element docs + 3 site docs"));
  });

  it("replaces example-app playgrounds in guides with links to the copied sources", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    await buildDocsIndex(repo);
    const intro = read(repo, "dist-docs/docs/intro.md");
    expect(intro).not.toContain("<include-content");
    // Playground with a CSS file, then a self-closing one without.
    expect(intro).toContain(`\n\n${TODO_LINE}\n\n`);
    expect(intro.trimEnd().endsWith(COUNTER_LINE)).toBe(true);
    // Example routes now have an offline file too.
    expect(intro).toContain("Try the [counter](./examples/counter-app/counter-app.html).");
  });

  it("copies every routed example app's view folder into dist-docs/docs/examples", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    await buildDocsIndex(repo);
    const examples = path.join(repo, "dist-docs/docs/examples");
    // Not the playground chrome, not a non-example route, not an app without HTML.
    expect(readdirSync(examples).sort()).toEqual(["cells-app", "counter-app", "todo-app"]);
    expect(readdirSync(path.join(examples, "todo-app")).sort()).toEqual([
      "todo-app.css",
      "todo-app.html",
      "todo-app.quark",
    ]);
    expect(read(examples, "cells-app/cells-app.js")).toBe("export {};");
  });

  it("omits the Docs block when the site has no guides", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const bare = path.join(tmp, "bare-repo");
    writeFiles(bare, {
      "rush.json": "{}",
      "packages/x/support/dist-docs/x-el.md": "# x",
    });
    showOnSite(bare, "x");
    await buildDocsIndex(bare);
    const llms = read(bare, "dist-docs/llms.txt");
    expect(llms).not.toContain("## Docs");
    // nor the blocks of what it has none of
    expect(llms).not.toContain("## Libraries and tools");
    expect(llms).not.toContain("## Examples");
    expect(llms).toContain("- [x-el](./x-el.md)\n");
    expect(existsSync(path.join(bare, "dist-docs/docs"))).toBe(false);
  });

  it("says that the mirror holds guides only when the site shows no package, and not otherwise", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const said = () => log.mock.calls.filter(([line]) => String(line).startsWith("No package to mirror"));
    // built docs, but no package meta and no dependency of the site
    const unshown = path.join(tmp, "unshown-repo");
    writeFiles(unshown, {
      "rush.json": "{}",
      "packages/x/support/dist-docs/x-el.md": "# x",
      "packages/docs-site/support/dist-docs/docs/intro.md": "# Introduction",
    });
    await buildDocsIndex(unshown);
    expect(said()).toEqual([
      [
        "No package to mirror: packages/docs-site/node_modules/@excom holds none with a support/package-meta.json " +
          "(install, then run build:package-metas and build:docs). The mirror holds the guides only.",
      ],
    ]);
    expect(readdirSync(path.join(unshown, "dist-docs")).sort()).toEqual(["docs", "llms-full.txt", "llms.txt"]);
    expect(read(unshown, "dist-docs/llms.txt")).toContain("- [Introduction](./docs/intro.md)");

    log.mockClear();
    await buildDocsIndex(repo);
    expect(said()).toEqual([]);
  });

  it("fails when the built site lists packages and none was mirrored, before it touches dist-docs", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const dropped = path.join(tmp, "dropped-repo");
    const indexFile = "packages/docs-site/dist/package-metas/index.json";
    const index = (...names: string[]) => JSON.stringify({ packages: names.map((shortName) => ({ shortName })), docs: [] });
    writeFiles(dropped, {
      "rush.json": "{}",
      "dist-docs/kept.md": "the last good mirror",
      "packages/docs-site/support/dist-docs/docs/intro.md": "# Introduction",
      [indexFile]: index("x", "y"),
      // shown, but `build:docs` has not run
      "packages/x/package.json": packageJson("@excom/x"),
    });
    showOnSite(dropped, "x");
    await expect(buildDocsIndex(dropped)).rejects.toThrow(
      "packages/docs-site/dist/package-metas/index.json lists 2 package(s), but no package was mirrored: " +
        "no package the site shows has a build:docs output (support/dist-docs/*.md). " +
        "Run build:package-metas and build:docs before build:docs-index.",
    );
    expect(read(dropped, "dist-docs/kept.md")).toBe("the last good mirror");
    expect(existsSync(path.join(dropped, "packages/docs-site/dist/llms.txt"))).toBe(false);

    // one package mirrored is enough
    writeFiles(dropped, { "packages/x/support/dist-docs/x.md": "# x" });
    await buildDocsIndex(dropped);
    expect(read(dropped, "packages/docs-site/dist/x.md")).toBe("# x");

    // a built site that lists no package has none to lose: said, not thrown
    const empty = path.join(tmp, "dropped-empty-repo");
    writeFiles(empty, {
      "rush.json": "{}",
      "packages/docs-site/support/dist-docs/docs/intro.md": "# Introduction",
      [indexFile]: index(),
    });
    log.mockClear();
    await buildDocsIndex(empty);
    expect(log).toHaveBeenCalledWith(expect.stringContaining("No package to mirror"));
    expect(read(empty, "packages/docs-site/dist/docs/intro.md")).toBe("# Introduction");
  });

  it("finds the repo root from cwd when no root is passed", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    process.chdir(path.join(repo, "packages", "a"));
    await buildDocsIndex();
    expect(existsSync(path.join(repo, "dist-docs/llms.txt"))).toBe(true);
  });

  it("throws when no rush.json is found above cwd", async () => {
    const orphan = path.join(tmp, "orphan");
    writeFiles(orphan, { "x.txt": "" });
    process.chdir(orphan);
    await expect(buildDocsIndex()).rejects.toThrow(/Could not find rush.json/);
  });

  it("rewriteOfflineLinks maps site routes to sibling files, leaves the rest", () => {
    expect(rewriteOfflineLinks("[g](/docs/styling)")).toBe("[g](./styling.md)");
    expect(rewriteOfflineLinks("[p](/packages/quark-sheet)")).toBe(
      "[p](../quark-sheet.md)",
    );
    expect(rewriteOfflineLinks("[home](/)")).toBe("[home](./introduction.md)");
    // a package's doc page has its own file, in the package's folder
    expect(rewriteOfflineLinks("[s](/packages/quark/modules)")).toBe(
      "[s](../quark/modules.md)",
    );
    // the hash stays, on any route
    expect(
      rewriteOfflineLinks("[h](/#md-why) [g](/docs/styling#md-a#b) [p](/packages/quark/use#md-x) [t](/docs/styling \"Title\")"),
    ).toBe('[h](./introduction.md#md-why) [g](./styling.md#md-a#b) [p](../quark/use.md#md-x) [t](./styling.md "Title")');
    // No offline file: examples not known, and non-route paths stay put.
    expect(rewriteOfflineLinks("[e](/examples/todos)")).toBe(
      "[e](/examples/todos)",
    );
    // the Markdown mirror, an empty target, a deeper path and the old address are no routes
    for (const md of [
      "[m](/docs/styling.md)",
      "[none]()",
      "[deep](/docs/a/b)",
      "[deep](/packages/a/b/c)",
      "[img](/img/logo.svg)",
      "[old](/nucleus/docs/styling)",
      "[old](/nucleus)",
    ]) {
      expect(rewriteOfflineLinks(md)).toBe(md);
    }
    // code shows a route, it does not link one
    const code = "`[g](/docs/styling)`\n\n```md\n[g](/docs/styling)\n```\n\n  ~~~\n  [g](/docs/styling)\n  ~~~\n";
    expect(rewriteOfflineLinks(code)).toBe(code);
    // With the example apps known, their routes map to the copied HTML.
    const todo = { app: "todo-app", route: "/examples/todos", name: "Todo App", files: [] };
    expect(rewriteOfflineLinks("[e](/examples/todos) [f](/examples/todos)", [todo])).toBe(
      "[e](./examples/todo-app/todo-app.html) [f](./examples/todo-app/todo-app.html)",
    );
    expect(rewriteOfflineLinks("[x](/examples/timer)", [todo])).toBe(
      "[x](/examples/timer)",
    );
  });

  it("rewriteOfflineLinks links from the file it is given, and only to the files it is given", () => {
    const md = "[g](/docs/styling#md-a) [p](/packages/quark) [s](/packages/quark/use) [e](/examples/todos) [home](/)";
    const todo = { app: "todo-app", route: "/examples/todos", name: "Todo App", files: [] };
    // a file at the root, and a library's page
    expect(rewriteOfflineLinks(md, [todo], { file: "quark.md" })).toBe(
      "[g](./docs/styling.md#md-a) [p](./quark.md) [s](./quark/use.md) [e](./docs/examples/todo-app/todo-app.html) [home](./docs/introduction.md)",
    );
    expect(rewriteOfflineLinks(md, [todo], { file: "quark/on.md" })).toBe(
      "[g](../docs/styling.md#md-a) [p](../quark.md) [s](./use.md) [e](../docs/examples/todo-app/todo-app.html) [home](../docs/introduction.md)",
    );
    // a route whose file is not in the mirror stays a route
    const files = new Set(["docs/styling.md", "quark/use.md"]);
    expect(rewriteOfflineLinks(md, [todo], { file: "quark.md", files })).toBe(
      "[g](./docs/styling.md#md-a) [p](/packages/quark) [s](./quark/use.md) [e](/examples/todos) [home](/)",
    );
  });

  it("mirrorFile maps a site route to its file from the mirror root", () => {
    const todo = { app: "todo-app", route: "/examples/todos" };
    expect(mirrorFile("/")).toBe("docs/introduction.md");
    expect(mirrorFile("/docs/quick_start")).toBe("docs/quick_start.md");
    expect(mirrorFile("/packages/spa-route")).toBe("spa-route.md");
    expect(mirrorFile("/packages/quark/js_api")).toBe("quark/js_api.md");
    expect(mirrorFile("/examples/todos", [todo])).toBe("docs/examples/todo-app/todo-app.html");
    for (const route of ["", "/docs", "/docs/a/b", "/packages/", "/packages/a/b/c", "/examples/todos", "/other", "/docs/a.md", "docs/a"]) {
      expect(mirrorFile(route), route).toBeUndefined();
    }
  });

  describe("example apps", () => {
    const todo = {
      app: "todo-app",
      route: "/examples/todos",
      name: "Todo App",
      files: ["todo-app.css", "todo-app.html", "todo-app.quark", "notes.txt"],
    };
    const cells = {
      app: "cells-app",
      route: "/examples/cells",
      name: "Cells",
      files: ["cells-app.css", "cells-app.html", "cells-app.js", "cells-app.quark"],
    };

    it("exampleAppLine links the HTML plus each source file that exists", () => {
      expect(exampleAppLine(todo)).toBe(TODO_LINE);
      expect(exampleAppLine({ ...todo, files: ["todo-app.html"] })).toBe(
        "[Open the Todo App example app](./examples/todo-app/todo-app.html) — source: " +
          "[HTML](./examples/todo-app/todo-app.html)",
      );
      expect(exampleAppLine(cells)).toBe(
        "[Open the Cells example app](./examples/cells-app/cells-app.html) — source: " +
          "[HTML](./examples/cells-app/cells-app.html) · [Quark](./examples/cells-app/cells-app.quark) · " +
          "[CSS](./examples/cells-app/cells-app.css) · [JS](./examples/cells-app/cells-app.js)",
      );
    });

    it("linkExampleApps replaces known playgrounds only, and never inside code", () => {
      const md = [
        '<include-content is-active data-app="todo-app" data-mini></include-content>',
        '<include-content data-app="cells-app"/>',
        '<include-content data-app="nope-app"></include-content>',
        '<include-content template-ref="/views/x.html"></include-content>',
        '<include-content x-data-app="todo-app"></include-content>',
        '<include-content data-app="todo-app"><template>body</template></include-content>',
        'Inline: `<include-content data-app="todo-app"></include-content>`.',
        "```html",
        '<include-content data-app="todo-app"></include-content>',
        "```",
        "~~~",
        '<include-content data-app="cells-app" />',
        "~~~",
      ].join("\n");
      const out = linkExampleApps(md, [todo, cells]).split("\n");
      expect(out[0]).toBe(TODO_LINE);
      expect(out[1]).toBe(exampleAppLine(cells));
      expect(out.slice(2)).toEqual(md.split("\n").slice(2));
      expect(linkExampleApps(md, [])).toBe(md);
    });

    it("readExampleApps derives apps, routes and names from the site index.html", async () => {
      const site = path.join(tmp, "examples-repo");
      writeFiles(site, SITE_FIXTURE);
      expect(await readExampleApps(site)).toEqual([
        {
          app: "todo-app",
          route: "/examples/todos",
          name: "Todo App",
          files: ["todo-app.css", "todo-app.html", "todo-app.quark"],
        },
        {
          app: "counter-app",
          route: "/examples/counter",
          name: "Counter",
          files: ["counter-app.html", "counter-app.quark"],
        },
        // No sidebar link: named from the app.
        {
          app: "cells-app",
          route: "/examples/cells",
          name: "Cells",
          files: ["cells-app.html", "cells-app.js"],
        },
      ]);
      expect(await readExampleApps(path.join(tmp, "no-such-repo"))).toEqual([]);
    });
  });

  it("skips the docs-site copy when dist/ does not exist", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const nodist = path.join(tmp, "nodist-repo");
    writeFiles(nodist, {
      "rush.json": "{}",
      "packages/x/support/dist-docs/x-el.md": "# x",
      "packages/docs-site/support/dist-docs/docs/intro.md": "# Introduction",
    });
    await buildDocsIndex(nodist);
    expect(existsSync(path.join(nodist, "dist-docs/llms.txt"))).toBe(true);
    expect(existsSync(path.join(nodist, "packages/docs-site/dist"))).toBe(false);
    expect(existsSync(path.join(nodist, "packages/docs-site/dist/sitemap.xml"))).toBe(false);
  });

  it("copies llms files and the markdown mirror into docs-site/dist when that folder exists", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    writeFiles(repo, {
      "packages/docs-site/dist/.keep": "",
      "packages/docs-site/dist/docs/examples/stale-app/stale-app.html": "stale",
    });
    await buildDocsIndex(repo);
    const dist = path.join(repo, "packages/docs-site/dist");
    expect(read(repo, "packages/docs-site/dist/llms.txt")).toContain("# @excom");
    expect(read(repo, "packages/docs-site/dist/llms-full.txt")).toContain("# Introduction");
    // Element docs land beside llms.txt; guides under dist/docs/ — both match
    // the relative links the index writes.
    expect(readdirSync(dist).sort()).toEqual([
      ".keep",
      "a-el.md",
      "docs",
      "helper-mixin.md",
      "llms-full.txt",
      "llms.txt",
      "sitemap.xml",
      "zed.md",
    ]);
    expect(readdirSync(path.join(dist, "docs")).sort()).toEqual([
      "blank.md",
      "examples",
      "extra.md",
      "intro.md",
    ]);
    // The guides' `./examples/<app>/…` links resolve beside them; stale apps go.
    expect(readdirSync(path.join(dist, "docs/examples")).sort()).toEqual([
      "cells-app",
      "counter-app",
      "todo-app",
    ]);
    expect(read(dist, "docs/examples/todo-app/todo-app.quark")).toBe("h1 { content: 'x'; }");
    expect(read(repo, "packages/docs-site/dist/a-el.md")).toBe("# a-el\n\nA body.");
    expect(read(repo, "packages/docs-site/dist/docs/intro.md")).toContain(
      "[guide](./extra.md) and [pkg](../a-el.md)",
    );
    expect(log).toHaveBeenCalledWith(
      expect.stringContaining(
        "Copied 2 llms file(s) + 6 markdown file(s) + 3 example app(s) → packages/docs-site/dist",
      ),
    );
    // No `dist/package-metas/index.json` here: no package URLs.
    expect(read(dist, "sitemap.xml")).toBe(
      [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        // the docs home, once: `/`, not a second entry without the slash
        "  <url><loc>https://nucleus.excom.dev/</loc></url>",
        "  <url><loc>https://nucleus.excom.dev/docs/intro</loc></url>",
        "  <url><loc>https://nucleus.excom.dev/docs/blank</loc></url>",
        "  <url><loc>https://nucleus.excom.dev/docs/extra</loc></url>",
        "  <url><loc>https://nucleus.excom.dev/examples/todos</loc></url>",
        "  <url><loc>https://nucleus.excom.dev/examples/counter</loc></url>",
        "  <url><loc>https://nucleus.excom.dev/examples/cells</loc></url>",
        "</urlset>",
        "",
      ].join("\n"),
    );
  });

  it("flags the packages whose own markdown file it mirrored in the site's package index", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const site = path.join(tmp, "flag-repo");
    const indexFile = "packages/docs-site/dist/package-metas/index.json";
    writeFiles(site, {
      "rush.json": "{}",
      "packages/a/support/dist-docs/a-el.md": "# a-el",
      // a mixin named for no package, and a guide named for one: not their own
      "packages/b/support/dist-docs/helper-mixin.md": "# HelperMixin",
      "packages/docs-site/support/dist-docs/docs/quark.md": "# Quark",
      [indexFile]: JSON.stringify({
        packages: [
          { shortName: "a-el", packageType: "kit-element", version: "1.0.0" },
          { shortName: "helper", packageType: "element-base", version: "1.0.0" },
          { shortName: "quark", packageType: "library", docSections: [{ id: "a", title: "A" }] },
        ],
        docs: [{ name: "quark", title: "Quark" }],
      }),
    });
    showOnSite(site, "a", "b");
    await buildDocsIndex(site);
    expect(JSON.parse(read(site, indexFile))).toEqual({
      packages: [
        { shortName: "a-el", packageType: "kit-element", version: "1.0.0", markdown: true },
        { shortName: "helper", packageType: "element-base", version: "1.0.0" },
        { shortName: "quark", packageType: "library", docSections: [{ id: "a", title: "A" }] },
      ],
      docs: [{ name: "quark", title: "Quark" }],
    });
    expect(read(site, indexFile).endsWith("}\n")).toBe(true);
  });

  it("leaves a package index without packages as it is", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const site = path.join(tmp, "flag-empty-repo");
    const indexFile = "packages/docs-site/dist/package-metas/index.json";
    writeFiles(site, {
      "rush.json": "{}",
      "packages/a/support/dist-docs/a-el.md": "# a-el",
      "packages/docs-site/support/dist-docs/docs/intro.md": "# Introduction",
      [indexFile]: "[]",
    });
    await buildDocsIndex(site);
    expect(read(site, indexFile)).toBe("[]");
  });

  describe("the mirror of a site with libraries", () => {
    let site: string;
    let out: string;
    let log: string[];
    /** Links that are final wherever the file sits: another site, a scheme, the same page, a site path that is no page. */
    const ELSEWHERE =
      "Read [the spec](https://example.com/a/b.md#x), ask [us](mailto:hi@example.com), jump [down](#md-top) or see the [logo](/img/logo.svg).\n";
    const elementCem = (tagName: string) =>
      JSON.stringify({
        modules: [{ declarations: [{ kind: "class", customElement: true, tagName, name: "X", summary: `The ${tagName}.` }] }],
      });

    beforeAll(async () => {
      site = path.join(tmp, "mirror-repo");
      out = path.join(site, "dist-docs");
      writeFiles(site, {
        "rush.json": "{}",
        ...SITE_FIXTURE,
        "packages/docs-site/package.json": packageJson("@excom/docs-site", { excom: { packageType: "site", documented: false } }),
        "packages/docs-site/support/docs-sections.json": JSON.stringify({
          sections: [{ id: "start", title: "Start", docs: ["introduction", "quick_start"] }],
        }),
        "packages/docs-site/support/docs/INTRODUCTION.md":
          "# The Stack\n\nStart [here](./QUICK_START.md). Libraries: [lib](/packages/lib), [its guide](/packages/lib/guide#md-setup), [solo](/packages/solo). " +
          "Elements: [el](/packages/el-tag). Not mirrored: [hidden](/packages/hidden-el), [unlisted](/packages/unlisted-el), [no page](/packages/lib/nope). " +
          "Try the [todos](/examples/todos).\n\n" +
          '<include-content data-app="todo-app"></include-content>\n',
        "packages/docs-site/support/docs/QUICK_START.md":
          "# Quick Start\n\nGo [home](/#md-top), the [same](./INTRODUCTION.md).\n\n" + ELSEWHERE,
        "packages/docs-site/dist/package-metas/index.json": JSON.stringify({
          packages: ["el-tag", "hidden-el", "lib", "solo"].map((shortName) => ({ shortName })),
          docs: [],
        }),

        // a library of three pages
        "packages/lib/package.json": packageJson("@excom/lib", { excom: { packageType: "library" } }),
        "packages/lib/support/docs-sections.json": JSON.stringify({
          sections: [{ id: "a", title: "A", docs: ["zed", "guide"] }],
        }),
        "packages/lib/support/docs/README.md":
          "# lib\n\nThe `lib.css` of things. More.\n\nSee [Guide](./GUIDE.md), [start](/docs/quick_start), [el](/packages/el-tag), [Zed](/packages/lib/zed) and [home](/).\n",
        "packages/lib/support/docs/GUIDE.md":
          "# Guide\n\nHow to. Then more.\n\n## Setup\n\nBack to [lib](./README.md), on to [Zed](./ZED.md#md-end), [start](/docs/quick_start#md-x), [solo](/packages/solo), " +
          "[hidden](/packages/hidden-el), the [todos](/examples/todos).\n",
        // prose comes after code, a table and a list
        "packages/lib/support/docs/ZED.md":
          "# Zed\n\n```js\nconst a = 1; // Not prose.\n\nconst b = 2;\n```\n\n| a | b |\n| --- | --- |\n\n- An item.\n\n1. A step.\n\nThe last page.\n\n## End\n",
        // no title, no prose
        "packages/lib/support/docs/NOTES.md": "- Renamed `a`.\n- Removed `b`.\n",
        "packages/lib/support/docs/INTERNAL.md": "# notes",

        // a library of one page
        "packages/solo/package.json": packageJson("@excom/solo", { excom: { packageType: "tool" } }),
        "packages/solo/support/docs/README.md": "# solo\n\nOne page: see [the guide](/packages/lib/guide).\n",

        "packages/el-tag/package.json": packageJson("@excom/el-tag", { excom: { packageType: "kit-element" } }),
        "packages/el-tag/support/custom-elements.json": elementCem("el-tag"),
        "packages/el-tag/support/docs/README.md":
          "# el-tag\n\nSee [start](/docs/quick_start), [the guide](/packages/lib/guide#md-setup) and [hidden](/packages/hidden-el).\n",

        // shown by a stale meta, but no longer documented
        "packages/hidden-el/package.json": packageJson("@excom/hidden-el", { excom: { packageType: "kit-element", documented: false } }),
        "packages/hidden-el/support/custom-elements.json": elementCem("hidden-el"),
        // documented, but no dependency of the site
        "packages/unlisted-el/package.json": packageJson("@excom/unlisted-el", { excom: { packageType: "kit-element" } }),
        "packages/unlisted-el/support/custom-elements.json": elementCem("unlisted-el"),
        "packages/unlisted-el/support/package-meta.json": "{}",
        // a dependency of the site without a meta: the site shows none of it
        "packages/no-meta-el/package.json": packageJson("@excom/no-meta-el", { excom: { packageType: "kit-element" } }),
        "packages/no-meta-el/support/custom-elements.json": elementCem("no-meta-el"),
      });
      showOnSite(site, "lib", "solo", "el-tag", "hidden-el");
      linkNodeModule(path.join(site, "packages/docs-site"), "@excom/no-meta-el", path.join(site, "packages/no-meta-el"));
      // the site's own meta: it is listed with the packages it shows, and is none of them
      writeFiles(site, { "packages/docs-site/support/package-meta.json": "{}" });
      for (const name of ["docs-site", "lib", "solo", "el-tag", "hidden-el", "unlisted-el", "no-meta-el"]) {
        await buildDocs(path.join(site, "packages", name));
      }
      const spy = vi.spyOn(console, "log").mockImplementation(() => {});
      await buildDocsIndex(site);
      log = spy.mock.calls.map(([line]) => String(line));
    });

    it("holds the guides, each library's one file and pages, and the elements the site shows", () => {
      expect(walk(out).filter((file) => !file.startsWith("docs/examples/"))).toEqual([
        "docs/introduction.md",
        "docs/quick_start.md",
        "el-tag.md",
        "lib.md",
        "lib/guide.md",
        "lib/notes.md",
        "lib/zed.md",
        "llms-full.txt",
        "llms.txt",
        "solo.md",
      ]);
      expect(log[0]).toContain("Indexed 1 element docs + 2 site docs + 2 library docs (3 pages) into dist-docs");
    });

    it("leaves out an undocumented package, and one the site does not show", () => {
      // built, each in its own package
      for (const name of ["hidden-el", "unlisted-el", "no-meta-el"]) {
        expect(existsSync(path.join(site, "packages", name, `support/dist-docs/${name}.md`)), name).toBe(true);
        for (const file of ["llms.txt", "llms-full.txt"]) expect(read(out, file), `${name} in ${file}`).not.toContain(`# \`<${name}>\``);
        expect(read(out, "llms.txt"), name).not.toContain(`${name}.md`);
        expect(existsSync(path.join(out, `${name}.md`)), name).toBe(false);
        expect(existsSync(path.join(site, `packages/docs-site/dist/${name}.md`)), name).toBe(false);
      }
    });

    it("lists the libraries and tools with their pages, and the examples, in llms.txt", () => {
      expect(read(out, "llms.txt")).toBe(
        [
          "# @excom",
          "",
          "> Nucleus Stack. Guides first, then each library and tool (one file, plus one per page), each element or mixin reference (API, prose, demo source), and the example apps.",
          "",
          "## Docs",
          "",
          "### Start",
          "",
          "- [The Stack](./docs/introduction.md) — Start here.",
          "- [Quick Start](./docs/quick_start.md) — Go home, the same.",
          "",
          "## Libraries and tools",
          "",
          // plain text: a link is its text, and the dot inside a word ends no sentence
          "- [lib](./lib.md) — The lib.css of things.",
          // docs-sections order
          "  - [Zed](./lib/zed.md) — The last page.",
          "  - [Guide](./lib/guide.md) — How to.",
          // not in a section: last. No title: named from its key. A list alone: no summary
          "  - [Notes](./lib/notes.md)",
          "- [solo](./solo.md) — One page: see the guide.",
          "",
          "## Elements",
          "",
          "- [el-tag](./el-tag.md) — The el-tag.",
          "",
          "## Examples",
          "",
          `- ${ROOT_TODO_LINE}`,
          "- [Open the Counter example app](./docs/examples/counter-app/counter-app.html) — source: " +
            "[HTML](./docs/examples/counter-app/counter-app.html) · [Quark](./docs/examples/counter-app/counter-app.quark)",
          "- [Open the Cells example app](./docs/examples/cells-app/cells-app.html) — source: " +
            "[HTML](./docs/examples/cells-app/cells-app.html) · [JS](./docs/examples/cells-app/cells-app.js)",
          "",
        ].join("\n"),
      );
    });

    it("links every route that has a file, relative to the file the link is in", () => {
      // a guide, in docs/
      expect(read(out, "docs/introduction.md")).toContain(
        "Start [here](./quick_start.md). Libraries: [lib](../lib.md), [its guide](../lib/guide.md#md-setup), [solo](../solo.md). " +
          "Elements: [el](../el-tag.md). " +
          // no file in the mirror: the route stays
          "Not mirrored: [hidden](/packages/hidden-el), [unlisted](/packages/unlisted-el), [no page](/packages/lib/nope). " +
          "Try the [todos](./examples/todo-app/todo-app.html).",
      );
      expect(read(out, "docs/quick_start.md")).toBe(
        "# Quick Start\n\nGo [home](./introduction.md#md-top), the [same](./introduction.md).\n\n" + ELSEWHERE,
      );
      // a library's one file, at the root: its README, then a page
      const whole = read(out, "lib.md");
      expect(whole).toContain(
        "See [Guide](./lib/guide.md), [start](./docs/quick_start.md), [el](./el-tag.md), [Zed](./lib/zed.md) and [home](./docs/introduction.md).",
      );
      expect(whole).toContain(
        "### Setup\n\nBack to [lib](./lib.md), on to [Zed](./lib/zed.md#md-end), [start](./docs/quick_start.md#md-x), [solo](./solo.md), " +
          "[hidden](/packages/hidden-el), the [todos](./docs/examples/todo-app/todo-app.html).",
      );
      // the same page in its own file, in the library's folder
      expect(read(out, "lib/guide.md")).toBe(
        "# Guide\n\nHow to. Then more.\n\n## Setup\n\nBack to [lib](../lib.md), on to [Zed](./zed.md#md-end), [start](../docs/quick_start.md#md-x), [solo](../solo.md), " +
          "[hidden](/packages/hidden-el), the [todos](../docs/examples/todo-app/todo-app.html).\n",
      );
      expect(read(out, "solo.md")).toBe("# solo\n\nOne page: see [the guide](./lib/guide.md).\n");
    });

    it("changes nothing in an element's file but its links", () => {
      const built = read(site, "packages/el-tag/support/dist-docs/el-tag.md");
      expect(built).toContain("## Installation");
      expect(read(out, "el-tag.md")).toBe(
        built
          .replace("](/docs/quick_start)", "](./docs/quick_start.md)")
          .replace("](/packages/lib/guide#md-setup)", "](./lib/guide.md#md-setup)"),
      );
      expect(read(out, "el-tag.md")).toContain("[hidden](/packages/hidden-el)");
    });

    it("joins the guides, the libraries, then the elements into llms-full.txt, every link from the root", () => {
      const full = read(out, "llms-full.txt");
      const parts = full.split("\n\n---\n").map((part) => part.trim().split("\n")[0]);
      expect(parts).toEqual(["# The Stack", "# Quick Start", "# lib", "# solo", "# el-tag", ""]);
      // a guide's links, re-based
      expect(full).toContain(
        "Start [here](./docs/quick_start.md). Libraries: [lib](./lib.md), [its guide](./lib/guide.md#md-setup), [solo](./solo.md). " +
          "Elements: [el](./el-tag.md). Not mirrored: [hidden](/packages/hidden-el), [unlisted](/packages/unlisted-el), [no page](/packages/lib/nope). " +
          "Try the [todos](./docs/examples/todo-app/todo-app.html).",
      );
      expect(full).toContain(`\n\n${ROOT_TODO_LINE}\n`);
      expect(full).toContain("Go [home](./docs/introduction.md#md-top), the [same](./docs/introduction.md).");
      // what is final stays as written: only a relative link is re-based
      expect(full).toContain(`\n\n${ELSEWHERE}`);
      // the page without a title is a section of its library's file
      expect(full).toContain("\n\n## Notes\n\n- Renamed `a`.\n- Removed `b`.\n");
      // the files at the root, as they are
      expect(full).toContain(read(out, "lib.md"));
      expect(full).toContain(read(out, "el-tag.md"));
      expect(full).not.toMatch(/\]\(\.\.\//);
      // a library's pages are in its one file, not joined a second time
      expect(full.match(/^#+ Guide$/gm)).toEqual(["## Guide"]);
    });

    it("leaves no relative link that leads to no file, in dist-docs and in the site's dist", () => {
      const rooted = [
        "docs/introduction.md -> /packages/hidden-el",
        "docs/introduction.md -> /packages/unlisted-el",
        "docs/introduction.md -> /packages/lib/nope",
        "docs/quick_start.md -> /img/logo.svg",
        "el-tag.md -> /packages/hidden-el",
        "lib.md -> /packages/hidden-el",
        "lib/guide.md -> /packages/hidden-el",
        // the three files the two llms files join
        "llms-full.txt -> /packages/hidden-el",
        "llms-full.txt -> /packages/unlisted-el",
        "llms-full.txt -> /packages/lib/nope",
        "llms-full.txt -> /img/logo.svg",
        "llms-full.txt -> /packages/hidden-el",
        "llms-full.txt -> /packages/hidden-el",
      ];
      for (const mirror of [out, path.join(site, "packages/docs-site/dist")]) {
        const links = checkLinks(mirror);
        expect(links.broken, mirror).toEqual([]);
        // only the routes with no file are left as routes
        expect(links.rooted.sort(), mirror).toEqual([...rooted].sort());
        // every relative link the fixture writes: 30 in the Markdown files, 18 in llms.txt, 25 in llms-full.txt
        expect(links.checked, mirror).toBe(73);
      }
    });

    it("mirrors the libraries' files into the site's dist and flags their packages", () => {
      const dist = path.join(site, "packages/docs-site/dist");
      expect(walk(dist).filter((file) => file.endsWith(".md"))).toEqual([
        "docs/introduction.md",
        "docs/quick_start.md",
        "el-tag.md",
        "lib.md",
        "lib/guide.md",
        "lib/notes.md",
        "lib/zed.md",
        "solo.md",
      ]);
      expect(read(dist, "lib/guide.md")).toBe(read(out, "lib/guide.md"));
      expect(log).toContain("Copied 2 llms file(s) + 8 markdown file(s) + 3 example app(s) → packages/docs-site/dist");
      expect(JSON.parse(read(dist, "package-metas/index.json")).packages).toEqual([
        { shortName: "el-tag", markdown: true },
        { shortName: "hidden-el" },
        { shortName: "lib", markdown: true },
        { shortName: "solo", markdown: true },
      ]);
    });
  });

  it("writes a sitemap of the docs home, guides, packages with their doc pages, and examples", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const site = path.join(tmp, "sitemap-repo");
    const meta = (...pages: string[]) =>
      JSON.stringify({ docs: Object.fromEntries(pages.map((page) => [page, `<h1>${page}</h1>`])) });
    writeFiles(site, {
      "rush.json": "{}",
      ...SITE_FIXTURE,
      "packages/docs-site/support/docs-sections.json": JSON.stringify({
        sections: [{ id: "start", title: "Start", docs: ["introduction", "styling"] }],
      }),
      "packages/docs-site/support/dist-docs/docs/introduction.md": "# The Nucleus Stack",
      "packages/docs-site/support/dist-docs/docs/styling.md": "# Styling",
      "packages/docs-site/dist/index.html": "<html></html>",
      "packages/docs-site/dist/package-metas/index.json": JSON.stringify({
        packages: [
          { shortName: "content-tabs", packageType: "kit-element" },
          // no docs-sections.json: its one extra page is in no section
          { shortName: "nucleus-kit", packageType: "library" },
          {
            shortName: "quark",
            packageType: "library",
            docSections: [
              { id: "a", title: "A", docs: [{ name: "readme" }, { name: "sheets" }, { name: "syntax" }] },
              { id: "b", title: "B" },
              { id: "c", title: "C", docs: [{ name: "sheets" }, { name: "js_api" }] },
            ],
          },
          // no meta of its own: the sections alone
          { shortName: "neutron", packageType: "library", docSections: [{ docs: [{ name: "props" }] }] },
        ],
        docs: [],
      }),
      "packages/docs-site/dist/package-metas/content-tabs.json": meta("readme"),
      // the built site lists packages: one of them at least has to be mirrored
      "packages/content-tabs/support/dist-docs/content-tabs.md": "# content-tabs",
      "packages/docs-site/dist/package-metas/nucleus-kit.json": meta("readme", "breaking_changes"),
      "packages/docs-site/dist/package-metas/quark.json": meta("syntax", "readme", "sheets", "js_api", "faq"),
    });
    showOnSite(site, "content-tabs");
    await buildDocsIndex(site);
    expect(read(site, "packages/docs-site/dist/sitemap.xml")).toBe(
      [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        // the docs home, once: `/`, not a second entry without the slash
        "  <url><loc>https://nucleus.excom.dev/</loc></url>",
        // `introduction` is the docs home, not `/docs/introduction`.
        "  <url><loc>https://nucleus.excom.dev/docs/styling</loc></url>",
        "  <url><loc>https://nucleus.excom.dev/packages/content-tabs</loc></url>",
        "  <url><loc>https://nucleus.excom.dev/packages/nucleus-kit</loc></url>",
        "  <url><loc>https://nucleus.excom.dev/packages/nucleus-kit/breaking_changes</loc></url>",
        "  <url><loc>https://nucleus.excom.dev/packages/quark</loc></url>",
        // the sidebar's order, then the pages no section lists
        "  <url><loc>https://nucleus.excom.dev/packages/quark/sheets</loc></url>",
        "  <url><loc>https://nucleus.excom.dev/packages/quark/syntax</loc></url>",
        "  <url><loc>https://nucleus.excom.dev/packages/quark/js_api</loc></url>",
        "  <url><loc>https://nucleus.excom.dev/packages/quark/faq</loc></url>",
        "  <url><loc>https://nucleus.excom.dev/packages/neutron</loc></url>",
        "  <url><loc>https://nucleus.excom.dev/packages/neutron/props</loc></url>",
        "  <url><loc>https://nucleus.excom.dev/examples/todos</loc></url>",
        "  <url><loc>https://nucleus.excom.dev/examples/counter</loc></url>",
        "  <url><loc>https://nucleus.excom.dev/examples/cells</loc></url>",
        "</urlset>",
        "",
      ].join("\n"),
    );
    expect(log).toHaveBeenCalledWith("Wrote 15 URL(s) → packages/docs-site/dist/sitemap.xml");
    // each page once, and every one a path on the docs origin
    const locs = [...read(site, "packages/docs-site/dist/sitemap.xml").matchAll(/<loc>([^<]*)<\/loc>/g)].map(
      ([, loc]) => loc,
    );
    expect(new Set(locs).size).toBe(locs.length);
    expect(locs.every((loc) => loc!.startsWith("https://nucleus.excom.dev/"))).toBe(true);
  });
});
