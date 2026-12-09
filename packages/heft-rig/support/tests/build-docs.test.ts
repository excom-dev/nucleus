import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { buildDocs } from "../../scripts/build-docs.mjs";
import { changelogJson, makeTempDir, packageJson, removeDir, writeFiles } from "./docs-pipeline-fixtures";

const read = (root: string, rel: string) => readFileSync(path.join(root, rel), "utf8");

const fullCem = {
  schemaVersion: "1.0.0",
  modules: [
    {
      path: "fx-el.ts",
      declarations: [
        {
          kind: "class",
          customElement: true,
          tagName: "fx-el",
          name: "FxEl",
          summary: "Primary summary.",
          attributes: [
            {
              name: "count",
              type: { text: "number" },
              description: "Count | with pipe\nand newline.",
              fieldName: "count",
              default: "3",
              values: [1, "", "two words", "1.5"],
            },
            { name: "on", type: { text: "boolean" }, fieldName: "on", default: "true" },
            { name: "off", type: { text: "boolean" }, fieldName: "off", default: "false" },
            { name: "odd", type: { text: "boolean" }, fieldName: "odd", default: "maybe" },
            { name: "n", type: "number", fieldName: "n", default: "nope" },
            { name: "raw", type: { expanded: "x" }, fieldName: "raw", default: 7 },
            { name: "shape", type: { text: "Shape", expanded: "{ a: 1 }" }, fieldName: "shape" },
            { name: "no-field" },
            { name: "st", fieldName: "st" },
            { name: "hy", fieldName: "hy" },
          ],
          members: [
            { kind: "field", name: "count", _neutron: { surface: "option" } },
            { kind: "field", name: "st", readonly: true },
            { kind: "field", name: "hy", _neutron: { surface: "hybrid" } },
            { kind: "method", name: "raw" },
          ],
          events: [{ name: "{tag}-change", description: "Changed on {tag}.", type: { text: "E", expanded: "CustomEvent & {}" } }],
          slots: [{ name: "-", description: "Default." }],
          cssProperties: [{ name: "--b", syntax: "<color>", default: "red", description: "B." }, { name: "--a" }],
          _neutron: {
            listens: [{ name: "submit", type: "SubmitEvent" }],
            commands: [{ name: "--go", description: "Goes." }],
            defaultActions: [{ name: "{tag}-change", description: "Applies." }],
            expectedChildren: [{ relationship: "child", selector: "template", required: true, description: "T." }, { relationship: "descendant", selector: "button", required: false }],
            cssClasses: [{ name: "raised", description: "R." }],
            cssAliases: [{ name: ":--fx-el", selectors: ["fx-el", ".fx"] }, { name: ":--fx-el--on", kind: "state" }],
            provisions: [{ name: "provision", type: { text: "P" }, description: "Payload." }],
          },
          mixins: [
            { name: "BaseEl", package: "@excom/base-el" },
            { name: "Local" },
            { name: "Missing", package: "@excom/missing" },
            { name: "Corrupt", package: "@excom/corrupt" },
          ],
        },
      ],
    },
    {
      path: "helper-mixin.ts",
      declarations: [{ kind: "mixin", name: "HelperMixin", summary: "Helper.", events: [{ name: "{tag}-x" }] }],
    },
    { path: "empty.ts", declarations: [{ kind: "class", customElement: true, tagName: "empty-el", name: "EmptyEl" }] },
  ],
};

const baseCem = {
  schemaVersion: "1.0.0",
  modules: [
    {
      path: "base-el.ts",
      declarations: [
        {
          kind: "mixin",
          name: "BaseEl",
          attributes: [
            { name: "count", type: { text: "number" }, fieldName: "count" },
            { name: "inherited", type: { text: "string" }, fieldName: "inherited", default: "x" },
          ],
          members: [{ kind: "field", name: "inherited" }],
          events: [{ name: "{tag}-base", description: "From base." }],
          slots: [{ name: "base-slot" }],
          cssProperties: [{ name: "--base" }],
          _neutron: {
            listens: [{ name: "base-listen" }],
            cssClasses: [{ name: "base-class" }],
            expectedChildren: [
              { relationship: "child", selector: "template", required: false },
              { relationship: "child", selector: "base-child", required: true },
            ],
          },
          mixins: [
            { name: "Deep", package: "@excom/deep" },
            { name: "FxEl", package: "@excom/fx-el" },
          ],
        },
      ],
    },
  ],
};

const deepCem = {
  schemaVersion: "1.0.0",
  modules: [
    {
      path: "deep.ts",
      declarations: [
        {
          kind: "mixin",
          name: "Deep",
          attributes: [{ name: "deep-attr", fieldName: "deepAttr" }],
          mixins: [{ name: "BaseEl", package: "@excom/base-el" }],
        },
      ],
    },
  ],
};

const README = `# fx-el

Intro with inline \`<include-content>\` code.

<include-content data-demo="basic"></include-content>

<live-demo src="fx-el/second/"></live-demo>

<live-demo src="fx-el/missing"/>

<include-content template-ref="/views/install-section/install-section.html"></include-content>

### API Reference

<include-content template-ref="/views/api-reference/api-reference.html"/>

<include-content template-ref="/views/unknown/unknown.html"></include-content>
`;

describe("buildDocs", () => {
  let tmp: string;
  beforeAll(() => {
    tmp = makeTempDir("heft-rig-docs-");
  });
  afterAll(() => removeDir(tmp));

  it("renders README-skeleton docs for the primary element and plain docs for the rest", async () => {
    const root = path.join(tmp, "fx-el");
    writeFiles(root, {
      "package.json": packageJson("@excom/fx-el", {
        excom: { packageType: "kit-element" },
        peerDependencies: { "@excom/neutron": "^1" },
      }),
      "fx-el.css": ":host {}",
      "support/custom-elements.json": JSON.stringify(fullCem),
      "support/docs/README.md": README,
      "support/demos/basic.html": "<fx-el></fx-el>\n",
      "support/demos/second.html": "<fx-el second></fx-el>",
      "support/demos/third.html": "<fx-el third></fx-el>",
      "support/demos/index.html": "<html></html>",
      "support/demos/notes.txt": "x",
      "support/dist-docs/stale.md": "stale",
      "node_modules/@excom/base-el/support/custom-elements.json": JSON.stringify(baseCem),
      "node_modules/@excom/deep/support/custom-elements.json": JSON.stringify(deepCem),
      "node_modules/@excom/corrupt/support/custom-elements.json": "{ nope",
    });

    await buildDocs(root);
    const outDir = path.join(root, "support/dist-docs");
    expect(readdirSync(outDir).sort()).toEqual(["empty-el.md", "fx-el.md", "helper-mixin.md"]);

    const md = read(root, "support/dist-docs/fx-el.md");
    expect(md).toContain("Intro with inline `<include-content>` code.");
    expect(md).toContain("```html\n<fx-el></fx-el>\n```");
    expect(md).toContain("```html\n<fx-el second></fx-el>\n```");
    expect(md).toContain('<live-demo src="fx-el/missing"/>');
    expect(md).toContain('<include-content template-ref="/views/unknown/unknown.html"></include-content>');
    expect(md).toContain("`@excom/fx-el` v1.2.3");
    expect(md).toContain("pnpm add @excom/fx-el");
    expect(md).toContain('@import "@excom/fx-el/fx-el.css";');
    expect(md).toContain("| `@excom/neutron` | `^1` |");
    expect(md).not.toContain("\n## Installation\n");
    expect(md).not.toContain("\n## API\n");
    expect(md).toContain("### API Reference\n\n\n#### Attributes");
    expect(md).toContain(
      '| `count` | option | `number` | `3` | `1` \\| `""` \\| `two words` \\| `"1.5"` | Count \\| with pipe and newline. |  |',
    );
    expect(md).toContain("| `on` | option | `boolean` | `true` |");
    expect(md).toContain("| `off` | option | `boolean` | `false` |");
    expect(md).toContain("| `odd` | option | `boolean` | `\"maybe\"` |");
    expect(md).toContain("| `n` | option | `number` | `\"nope\"` |");
    expect(md).toContain("| `raw` | option |  | `7` |");
    expect(md).toContain("| `shape` | option | `Shape` (`{ a: 1 }`) |");
    expect(md).toContain("| `st` | state |");
    expect(md).toContain("| `hy` | hybrid |");
    expect(md).toContain("| `inherited` | option | `string` | `\"x\"` |  |  | `@excom/base-el` |");
    // Transitive ancestors collapse to the nearest ancestor that re-exposed them.
    expect(md).toContain("| `deep-attr` | option |  |  |  |  | `@excom/base-el` |");
    expect(md).toContain("| `fx-el-change` | `E` (`CustomEvent & {}`) | Changed on fx-el. |");
    expect(md).toContain("| `fx-el-base` |  | From base. | `@excom/base-el` |");
    expect(md).toContain("| `submit` | `SubmitEvent` |  |");
    expect(md).toContain("| `fx-el-change` | Applies. |");
    expect(md).toContain("| `template` | child | yes | T. |");
    expect(md).toContain("| `button` | descendant | no |  |");
    expect(md).toContain("| `base-child` | child | yes |  | `@excom/base-el` |");
    expect(md).toContain("| `--b` | `<color>` | `red` | B. |");
    expect(md).toContain("| `.raised` | R. |");
    expect(md).toContain("| `:--fx-el` | element | `fx-el`, `.fx` |  |");
    expect(md).toContain("| `:--fx-el--on` | state |  |  |");
    expect(md).toContain("| `provision` | `P` | Payload. |");
    expect(md).toContain("### Commands\n\n| Command | Action |\n| --- | --- |\n| `--go` | Goes. |");
    expect(md).toContain("## Demo sources\n\n### third\n\n```html\n<fx-el third></fx-el>\n```");
    expect(md).not.toContain("### second");

    const helper = read(root, "support/dist-docs/helper-mixin.md");
    expect(helper).toBe(
      [
        "# HelperMixin",
        "",
        "> Helper.",
        "",
        "**Kind:** Neutron mixin (composition base — not a registered element).",
        "",
        "## API",
        "",
        "### Fires",
        "",
        "| Name | Type | Description |",
        "| --- | --- | --- |",
        "| `{tag}-x` |  |  |",
        "",
      ].join("\n"),
    );

    expect(read(root, "support/dist-docs/empty-el.md")).toBe(
      "# `<empty-el>`\n\n**Tag:** `<empty-el>`\n",
    );
  });

  it("renders the generated skeleton when there is no README", async () => {
    const root = path.join(tmp, "plain");
    writeFiles(root, {
      "package.json": packageJson("@excom/plain", { excom: { packageType: "library" } }),
      "support/custom-elements.json": JSON.stringify({
        modules: [
          {
            declarations: [
              { kind: "class", customElement: true, tagName: "plain-el", name: "PlainEl", summary: "S.", slots: [{ name: "x" }] },
            ],
          },
        ],
      }),
      "support/demos/demo.html": "  <plain-el></plain-el>  ",
    });
    await buildDocs(root);
    const md = read(root, "support/dist-docs/plain-el.md");
    expect(md).toBe(
      [
        "# `<plain-el>`",
        "",
        "> S.",
        "",
        "**Tag:** `<plain-el>`",
        "",
        "## Installation",
        "",
        "`@excom/plain` v1.2.3",
        "",
        "```bash",
        "pnpm add @excom/plain",
        "```",
        "",
        "```bash",
        "npm install @excom/plain",
        "```",
        "",
        "```bash",
        "yarn add @excom/plain",
        "```",
        "",
        "### Import",
        "",
        "```ts",
        'import { /* … */ } from "@excom/plain";',
        "```",
        "",
        "## API",
        "",
        "### Slots",
        "",
        "| Name | Description |",
        "| --- | --- |",
        "| `x` |  |",
        "",
        "## Demo sources",
        "",
        "### demo",
        "",
        "```html",
        "<plain-el></plain-el>",
        "```",
        "",
      ].join("\n"),
    );
  });

  it("appends install / API sections when the README does not include them", async () => {
    const root = path.join(tmp, "no-includes");
    writeFiles(root, {
      "package.json": packageJson("@excom/no-includes", { excom: { packageType: "kit-element" } }),
      "support/custom-elements.json": JSON.stringify({
        modules: [{ declarations: [{ kind: "class", customElement: true, tagName: "other-tag", name: "X", attributes: [{ name: "a" }], members: [] }] }],
      }),
      "support/docs/README.md": "# Title\n\nBody.\n\n<include-content template-ref=\"/views/api-reference/api-reference.html\"></include-content>\n",
    });
    await buildDocs(root);
    const md = read(root, "support/dist-docs/other-tag.md");
    expect(md).toContain("## Installation");
    expect(md).toContain('import "@excom/no-includes";');
    expect(md).toContain("#### Attributes");
    expect(md).not.toContain("\n## API\n");
    expect(md).not.toContain("Demo sources");
  });

  it("adds the three newest releases to the primary element's docs, with a link to the older ones", async () => {
    const name = "@excom/noted-el";
    const root = path.join(tmp, "noted-el");
    const releases = [
      { version: "0.4.0", date: "Thu, 01 Oct 2026 23:59:59 GMT", comments: { minor: ["Add `x`"], dependency: ["Bump `@excom/other`"] } },
      { version: "0.3.0", comments: { patch: ["Fix `y`", "Fix `z`"] } },
      { version: "0.2.1", comments: { none: ["Tidy"] } },
      { version: "0.2.0", comments: { hotfix: ["Revert `w`"] } },
      { version: "0.1.0", comments: { major: ["First release"] } },
    ];
    writeFiles(root, {
      "package.json": packageJson(name, { excom: { packageType: "kit-element" } }),
      "support/custom-elements.json": JSON.stringify({
        modules: [
          {
            declarations: [
              { kind: "class", customElement: true, tagName: "side-el", name: "SideEl" },
              { kind: "class", customElement: true, tagName: "noted-el", name: "NotedEl", attributes: [{ name: "a" }], members: [] },
            ],
          },
        ],
      }),
      "support/docs/README.md": "# noted-el\n\nBody.",
      "support/demos/basic.html": "<noted-el></noted-el>",
      "CHANGELOG.json": changelogJson(name, releases),
    });
    await buildDocs(root);

    const md = read(root, "support/dist-docs/noted-el.md");
    expect(md.match(/^## .*/gm)).toEqual(["## Installation", "## API", "## Release notes", "## Demo sources"]);
    expect(md).toContain(
      [
        "## Release notes",
        "",
        "### 0.4.0 (2026-10-01)",
        "",
        "- Add `x`",
        "",
        "### 0.3.0 (2026-09-30)",
        "",
        "- Fix `y`",
        "- Fix `z`",
        "",
        "### 0.2.0 (2026-09-30)",
        "",
        "- Revert `w`",
        "",
        "Older releases: https://nucleus.excom.dev/packages/noted-el",
        "",
        "## Demo sources",
      ].join("\n"),
    );
    expect(md).not.toContain("0.1.0");
    expect(md).not.toContain("Bump");
    expect(read(root, "support/dist-docs/side-el.md")).not.toContain("Release notes");
  });

  it("lists every release without an older-releases link up to the cap, undated ones by version, before the demos of a README-less package", async () => {
    const name = "@excom/short-notes";
    const root = path.join(tmp, "short-notes");
    writeFiles(root, {
      "package.json": packageJson(name, { excom: { packageType: "kit-element" } }),
      "support/custom-elements.json": JSON.stringify({
        modules: [{ declarations: [{ kind: "class", customElement: true, tagName: "short-notes", name: "X" }] }],
      }),
      "support/demos/basic.html": "<short-notes></short-notes>",
      "CHANGELOG.json": JSON.stringify({
        name,
        entries: [
          { version: "0.2.0", comments: { minor: [{ comment: "Two" }] } },
          { version: "0.1.0", date: "soon", comments: { minor: [{ comment: "One" }] } },
        ],
      }),
    });
    await buildDocs(root);

    const md = read(root, "support/dist-docs/short-notes.md");
    expect(md).toContain("## Release notes\n\n### 0.2.0\n\n- Two\n\n### 0.1.0\n\n- One\n");
    expect(md.match(/^## .*/gm)).toEqual(["## Installation", "## Release notes", "## Demo sources"]);
    expect(md).not.toContain("Older releases");
  });

  it("adds no Release notes section when nothing survives the filter", async () => {
    const name = "@excom/quiet-el";
    const root = path.join(tmp, "quiet-el");
    writeFiles(root, {
      "package.json": packageJson(name, { excom: { packageType: "kit-element" } }),
      "support/custom-elements.json": JSON.stringify({
        modules: [{ declarations: [{ kind: "class", customElement: true, tagName: "quiet-el", name: "X" }] }],
      }),
      "CHANGELOG.json": changelogJson(name, [{ version: "0.1.0", comments: { dependency: ["Bump `@excom/other`"] } }]),
    });
    await buildDocs(root);
    expect(read(root, "support/dist-docs/quiet-el.md")).not.toContain("Release notes");
  });

  it("leaves a README empty of API when the declaration has none", async () => {
    const root = path.join(tmp, "empty-api");
    writeFiles(root, {
      "package.json": packageJson("@excom/empty-api", { excom: { packageType: "kit-element" } }),
      "support/custom-elements.json": JSON.stringify({
        modules: [{ declarations: [{ kind: "class", customElement: true, tagName: "empty-api", name: "X" }] }],
      }),
      "support/docs/README.md": "# T\n\n<include-content template-ref=\"/views/api-reference/api-reference.html\"/>",
    });
    await buildDocs(root);
    const md = read(root, "support/dist-docs/empty-api.md");
    expect(md).toBe("# T\n\n## Installation\n\n`@excom/empty-api` v1.2.3\n\n```bash\npnpm add @excom/empty-api\n```\n\n```bash\nnpm install @excom/empty-api\n```\n\n```bash\nyarn add @excom/empty-api\n```\n\n### Import\n\n```ts\nimport \"@excom/empty-api\";\n```\n");
  });

  it("copies support/docs for a site package", async () => {
    const root = path.join(tmp, "site");
    writeFiles(root, {
      "package.json": packageJson("@excom/site", { excom: { packageType: "site" } }),
      "support/docs/QUICK_START.md": "# Quick",
      "support/docs/Other.md": "# Other",
      "support/docs/INTERNAL.md": "# contributor notes, never copied",
      "support/docs/notes.txt": "x",
      "support/dist-docs/stale.md": "stale",
    });
    await buildDocs(root);
    expect(readdirSync(path.join(root, "support/dist-docs"))).toEqual(["docs"]);
    expect(readdirSync(path.join(root, "support/dist-docs/docs")).sort()).toEqual(["other.md", "quick_start.md"]);
    expect(read(root, "support/dist-docs/docs/quick_start.md")).toBe("# Quick");
  });

  it("does nothing for packages without a CEM or docs, or with a corrupt / empty CEM", async () => {
    const none = path.join(tmp, "none");
    writeFiles(none, { "package.json": packageJson("@excom/none") });
    await buildDocs(none);
    expect(existsSync(path.join(none, "support"))).toBe(false);

    const noMd = path.join(tmp, "no-md");
    writeFiles(noMd, { "package.json": packageJson("@excom/no-md"), "support/docs/x.txt": "x" });
    await buildDocs(noMd);
    expect(existsSync(path.join(noMd, "support/dist-docs"))).toBe(false);

    // a corrupt CEM is no CEM: a site's guides, a library's README
    const corrupt = path.join(tmp, "corrupt");
    writeFiles(corrupt, {
      "package.json": packageJson("@excom/corrupt", { excom: { packageType: "site" } }),
      "support/custom-elements.json": "{ nope",
      "support/docs/A.md": "# A",
    });
    await buildDocs(corrupt);
    expect(read(corrupt, "support/dist-docs/docs/a.md")).toBe("# A");

    const corruptLibrary = path.join(tmp, "corrupt-library");
    writeFiles(corruptLibrary, {
      "package.json": packageJson("@excom/corrupt-library"),
      "support/custom-elements.json": "{ nope",
      "support/docs/README.md": "# R",
    });
    await buildDocs(corruptLibrary);
    expect(read(corruptLibrary, "support/dist-docs/corrupt-library.md")).toBe("# R\n");

    const empty = path.join(tmp, "empty");
    writeFiles(empty, {
      "package.json": packageJson("@excom/empty"),
      "support/custom-elements.json": JSON.stringify({ modules: [{}] }),
    });
    await buildDocs(empty);
    expect(existsSync(path.join(empty, "support/dist-docs"))).toBe(false);
  });

  it("points a site package's links between its guides at their files", async () => {
    const root = path.join(tmp, "site-links");
    writeFiles(root, {
      "package.json": packageJson("@excom/site-links", { excom: { packageType: "site" } }),
      "support/docs/INTRODUCTION.md":
        "# Intro\n\n[Start](./QUICK_START.md#md-install), [same](quick_start.md), [notes](./INTERNAL.md), [route](/docs/quick_start).\n\n`[code](./QUICK_START.md)`\n",
      "support/docs/QUICK_START.md": "# Quick\n\nBack [home](./INTRODUCTION.md).\n",
      "support/docs/INTERNAL.md": "# contributor notes",
    });
    await buildDocs(root);
    expect(read(root, "support/dist-docs/docs/introduction.md")).toBe(
      "# Intro\n\n[Start](./quick_start.md#md-install), [same](./quick_start.md), [notes](./INTERNAL.md), [route](/docs/quick_start).\n\n`[code](./QUICK_START.md)`\n",
    );
    expect(read(root, "support/dist-docs/docs/quick_start.md")).toBe(
      "# Quick\n\nBack [home](./introduction.md).\n",
    );
  });

  describe("a library (no CEM, not a site)", () => {
    const LIB_README = `# lib

Lib does things. Second sentence.

## Installation

<include-content is-active template-ref="/views/install-section/install-section.html"></include-content>

## Usage

See [Guide](./GUIDE.md), [setup](GUIDE.md#md-setup), [Zed](./zed.md), [self](./README.md#md-usage), [notes](./INTERNAL.md), [gone](./GONE.md) and [site](/docs/intro).

\`[code](./GUIDE.md)\`

### API Reference

<include-content is-active template-ref="/views/api-reference/api-reference.html"></include-content>
`;

    const LIB_GUIDE = `# Guide

Lead sentence.

## Setup

Back to [the README](./README.md) or on to [Zed](./ZED.md#md-end).

<include-content data-demo="basic"></include-content>

\`\`\`bash
# not a heading
[not a link](./ZED.md)
\`\`\`

###### Deepest
`;

    const buildLib = async (name: string, files: Record<string, string>) => {
      const root = path.join(tmp, name);
      writeFiles(root, {
        "package.json": packageJson(`@excom/${name}`, { excom: { packageType: "library" } }),
        ...files,
      });
      await buildDocs(root);
      return root;
    };

    const multiPage = () =>
      buildLib("lib", {
        "support/docs/README.md": LIB_README,
        "support/docs/GUIDE.md": LIB_GUIDE,
        "support/docs/ZED.md": "# Zed\n\nLast.\n\n## End\n",
        "support/docs/ALPHA.md": "# Alpha\n\nUnlisted.\n",
        "support/docs/INTERNAL.md": "# contributor notes, never rendered",
        "support/docs/notes.txt": "x",
        // order: zed, guide; `missing` has no page; alpha is in no section
        "support/docs-sections.json": JSON.stringify({
          sections: [
            { id: "a", title: "A", docs: ["zed", "missing"] },
            { id: "empty", title: "Empty" },
            { id: "b", title: "B", docs: ["guide", "zed"] },
          ],
        }),
        "support/demos/basic.html": "<p>demo</p>\n",
        "support/demos/unused.html": "<p>unused</p>",
        "support/dist-docs/stale.md": "stale",
        "support/dist-docs/docs/readme.md": "stale: what the old build wrote",
        "CHANGELOG.json": changelogJson("@excom/lib", [{ version: "0.2.0", comments: { minor: ["Add `x`"] } }]),
      });

    it("writes its whole docs in one file and one file per page", async () => {
      const root = await multiPage();
      const out = path.join(root, "support/dist-docs");
      expect(readdirSync(out).sort()).toEqual(["lib", "lib.md"]);
      // every page but the README and INTERNAL.md, named like its route
      expect(readdirSync(path.join(out, "lib")).sort()).toEqual(["alpha.md", "guide.md", "zed.md"]);
      expect(read(out, "lib/zed.md")).toBe("# Zed\n\nLast.\n\n## End\n");
      expect(read(out, "lib.md")).not.toContain("contributor notes");
    });

    it("orders the one file: README, release notes, then the pages one heading level deeper", async () => {
      const md = read(await multiPage(), "support/dist-docs/lib.md");
      expect(md.match(/^#+ .*/gm)).toEqual([
        "# lib",
        "## Installation",
        "### Import",
        "## Usage",
        "### API Reference",
        "## Release notes",
        "### 0.2.0 (2026-09-30)",
        // docs-sections order, each page once, then the unlisted ones by name
        "## Zed",
        "### End",
        "## Guide",
        "### Setup",
        // code is not a heading
        "# not a heading",
        // no seventh level
        "###### Deepest",
        "## Alpha",
      ]);
      expect(md.match(/^# /gm)).toHaveLength(2);
      expect(md).toContain("- Add `x`\n\n## Zed\n\nLast.\n\n### End\n\n## Guide\n\nLead sentence.");
      expect(md.endsWith("## Alpha\n\nUnlisted.\n")).toBe(true);
    });

    it("leaves a page's headings as written in its own file", async () => {
      const md = read(await multiPage(), "support/dist-docs/lib/guide.md");
      expect(md.match(/^#+ .*/gm)).toEqual(["# Guide", "## Setup", "# not a heading", "###### Deepest"]);
    });

    it("expands the placeholders as the site does, and drops the API one", async () => {
      const root = await multiPage();
      const md = read(root, "support/dist-docs/lib.md");
      expect(md).toContain("## Installation\n\n\n`@excom/lib` v1.2.3\n\n```bash\npnpm add @excom/lib\n```");
      expect(md).toContain('import { /* … */ } from "@excom/lib";');
      // no CEM, no tables: the heading keeps a line that leads to them
      expect(md).toContain(
        "### API Reference\n\n\nSee the [API reference](https://nucleus.excom.dev/packages/lib#md-api-reference) on the site.\n\n## Release notes",
      );
      expect(md).not.toContain("<include-content");
      // a demo shows where a page asks for it: none is appended
      expect(md).toContain("```html\n<p>demo</p>\n```");
      expect(md).not.toContain("unused");
      expect(md).not.toContain("Demo sources");
      expect(md.match(/## Installation/g)).toHaveLength(1);
      expect(read(root, "support/dist-docs/lib/guide.md")).toContain("```html\n<p>demo</p>\n```");
    });

    it("points the links between its pages at their files, from the file each is written in", async () => {
      const root = await multiPage();
      // the README, in the one file
      const whole = read(root, "support/dist-docs/lib.md");
      expect(whole).toContain(
        "See [Guide](./lib/guide.md), [setup](./lib/guide.md#md-setup), [Zed](./lib/zed.md), [self](./lib.md#md-usage), " +
          // no page: as written. A site route too: the index step knows which have a file
          "[notes](./INTERNAL.md), [gone](./GONE.md) and [site](/docs/intro).",
      );
      // a page, in the one file
      expect(whole).toContain("Back to [the README](./lib.md) or on to [Zed](./lib/zed.md#md-end).");
      // the same page, in its own file
      const page = read(root, "support/dist-docs/lib/guide.md");
      expect(page).toContain("Back to [the README](../lib.md) or on to [Zed](./zed.md#md-end).");
      // code is never rewritten
      for (const md of [whole, page]) expect(md).toContain("# not a heading\n[not a link](./ZED.md)\n");
      expect(whole).toContain("`[code](./GUIDE.md)`");
    });

    it("gives a page without a title one from its key, so it is a section of its own under no other", async () => {
      const root = await buildLib("untitled", {
        "support/docs/README.md": "# untitled\n\nLead.\n",
        // a list alone, a title that is not first, a page that starts a level down
        "support/docs/BREAKING_CHANGES.md": "- Renamed `a`\n- Removed `b`\n",
        "support/docs/LATE_TITLE.md": "Before.\n\n# Late\n\nAfter.\n",
        "support/docs/SUB-ONLY.md": "## Sub\n\nText.\n",
        "support/docs/TITLED.md": "# Titled\n\nText.\n",
        "CHANGELOG.json": changelogJson("@excom/untitled", [{ version: "0.2.0", comments: { minor: ["Add `x`"] } }]),
      });
      // README, its release notes, then the pages: none of them under the notes
      expect(read(root, "support/dist-docs/untitled.md")).toBe(
        [
          "# untitled",
          "Lead.",
          "## Release notes",
          "### 0.2.0 (2026-09-30)",
          "- Add `x`",
          "## Breaking Changes",
          "- Renamed `a`\n- Removed `b`",
          "## Late Title",
          "Before.",
          "## Late",
          "After.",
          "## Sub Only",
          "### Sub",
          "Text.",
          "## Titled",
          "Text.",
        ].join("\n\n") + "\n",
      );
      // its own file stays as written
      expect(read(root, "support/dist-docs/untitled/breaking_changes.md")).toBe("- Renamed `a`\n- Removed `b`\n");
    });

    it("is just its README when that is its only page", async () => {
      const root = await buildLib("solo", {
        "support/docs/README.md": "# solo\n\nOne page, [itself](./README.md).\n\n## Usage\n",
        "support/docs/INTERNAL.md": "# notes",
        // a sections file without sections, or one that is no JSON, orders nothing
        "support/docs-sections.json": "{ nope",
      });
      expect(readdirSync(path.join(root, "support/dist-docs"))).toEqual(["solo.md"]);
      expect(read(root, "support/dist-docs/solo.md")).toBe(
        "# solo\n\nOne page, [itself](./solo.md).\n\n## Usage\n",
      );
    });

    it("orders its pages by name without a sections file, or with one of another shape", async () => {
      for (const [name, sections] of [
        ["no-sections", undefined],
        ["odd-sections", JSON.stringify({ sections: "none" })],
        ["null-sections", "null"],
      ] as const) {
        const root = await buildLib(name, {
          "support/docs/README.md": "# r",
          "support/docs/B.md": "# B",
          "support/docs/A.md": "# A",
          ...(sections ? { "support/docs-sections.json": sections } : {}),
        });
        expect(read(root, `support/dist-docs/${name}.md`), name).toBe("# r\n\n## A\n\n## B\n");
      }
    });

    it("writes nothing without a README, and leaves what is there", async () => {
      for (const [name, files] of [
        ["no-readme", { "support/docs/GUIDE.md": "# Guide" }],
        ["empty-readme", { "support/docs/README.md": "", "support/docs/GUIDE.md": "# Guide" }],
        ["no-docs", {}],
      ] as const) {
        const root = await buildLib(name, { ...files, "support/dist-docs/kept.md": "kept" });
        expect(readdirSync(path.join(root, "support/dist-docs")), name).toEqual(["kept.md"]);
      }
    });
  });
});
