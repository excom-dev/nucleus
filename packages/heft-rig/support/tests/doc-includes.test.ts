import { buildDocs } from "../../scripts/build-docs.mjs";
import { buildNpmReadmes } from "../../scripts/build-npm-readmes.mjs";
import { buildPackageMetas } from "../../scripts/build-package-metas.mjs";
import { expandIncludes } from "../../scripts/doc-includes.mjs";
import {
  makeTempDir,
  packageJson,
  removeDir,
  writeFiles,
} from "./docs-pipeline-fixtures";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";

/** A template a guide shows part by part: regions in each comment syntax, one nested. */
const PAGE = `<!-- #region head -->
<!doctype html>
<html lang="en">
  <head>
    <title>Page</title>
  </head>
<!-- #endregion head -->
  <body>
    <main>
      <!-- #region article -->
      <article>
        <!-- #region heading -->
        <h1>Hello</h1>
        <!-- #endregion heading -->
        <p>World</p>
      </article>
      <!-- #endregion article -->
      <!-- #region nothing -->
      <!-- #endregion nothing -->
    </main>
  </body>
</html>
`;
const SHEET =
  "/* #region rule */\narticle {\n  color: red;\n}\n/* #endregion */\n";
const MODULE =
  "// #region double\nexport const double = (n) => n * 2;\n// #endregion double\nexport const half = (n) => n / 2;\n";

describe("expandIncludes", () => {
  let tmp: string;
  let page: string;
  beforeAll(() => {
    tmp = makeTempDir("heft-rig-includes-");
    writeFiles(tmp, {
      "template/index.html": PAGE,
      "template/sheet.css": SHEET,
      "template/module.js": MODULE,
      "template/fences.md": "Use:\n\n```js\nrun();\n```\n",
      "template/windows.css":
        "/* #region v1.2 the rule */\r\na {\r\n  color: red;\r\n}\r\n/* #endregion */\r\n",
    });
    page = path.join(tmp, "docs/GUIDE.md");
  });
  afterAll(() => removeDir(tmp));

  const expand = (markdown: string) => expandIncludes(markdown, page);

  it("shows a whole file without its region markers, in the language written", () => {
    expect(
      expand('Intro\n\n```js include="../template/module.js"\n```\n\nAfter\n')
    ).toBe(
      "Intro\n\n```js\nexport const double = (n) => n * 2;\nexport const half = (n) => n / 2;\n```\n\nAfter\n"
    );
  });

  it("shows a region, dedented, its nested markers dropped", () => {
    expect(
      expand('```html include="../template/index.html#article"\n```')
    ).toBe(
      "```html\n<article>\n  <h1>Hello</h1>\n  <p>World</p>\n</article>\n```"
    );
    expect(expand('```html include="../template/index.html#head"\n```')).toBe(
      '```html\n<!doctype html>\n<html lang="en">\n  <head>\n    <title>Page</title>\n  </head>\n```'
    );
  });

  it("reads regions marked in CSS and JS comments, with or without a name on the end marker", () => {
    expect(expand('```css include="../template/sheet.css#rule"\n```')).toBe(
      "```css\narticle {\n  color: red;\n}\n```"
    );
    expect(expand('~~~js include="../template/module.js#double"\n~~~')).toBe(
      "~~~js\nexport const double = (n) => n * 2;\n~~~"
    );
  });

  it("indents the text as the block is indented, and fences it longer than any fence inside", () => {
    expect(
      expand(
        '- Step\n\n  ```html include="../template/index.html#heading"\n  ```'
      )
    ).toBe("- Step\n\n  ```html\n  <h1>Hello</h1>\n  ```");
    expect(expand('```md include="../template/fences.md"\n```')).toBe(
      "````md\nUse:\n\n```js\nrun();\n```\n````"
    );
  });

  it("leaves other blocks alone, and an include shown inside a longer fence", () => {
    const markdown =
      '```html\n<p>as written</p>\n```\n\n````md\n```html include="../template/missing.html"\n```\n````\n';
    expect(expand(markdown)).toBe(markdown);
  });

  it("takes no language, a longer closing fence, CRLF files and dotted region names", () => {
    expect(expand('``` include="../template/module.js#double"\n````')).toBe(
      "```\nexport const double = (n) => n * 2;\n```"
    );
    expect(expand('```css include="../template/windows.css#v1.2"\n```')).toBe(
      "```css\na {\n  color: red;\n}\n```"
    );
  });

  it("fails on an include= it cannot read, so a mistyped include never ships empty", () => {
    for (const info of [
      'html title="x" include="../template/index.html"',
      "html include='../template/index.html'",
      'html include="../template/index.html#bad region"',
    ]) {
      expect(() => expand(`\`\`\`${info}\n\`\`\``), info).toThrow(
        `"${info}" is not an include: write <lang> include="<file>[#region]"`
      );
    }
  });

  it("fails on a missing file, a missing or empty region, and an include block with text", () => {
    expect(() =>
      expand('```html include="../template/missing.html"\n```')
    ).toThrow(
      'docs/GUIDE.md: include "../template/missing.html": no such file'
    );
    expect(() =>
      expand('```html include="../template/index.html#footer"\n```')
    ).toThrow(
      'include "../template/index.html#footer": the file has no region "footer"'
    );
    expect(() =>
      expand('```html include="../template/index.html#nothing"\n```')
    ).toThrow('include "../template/index.html#nothing" is empty');
    expect(() =>
      expand('```html include="../template/index.html"\n<p>stale copy</p>\n```')
    ).toThrow(
      'include "../template/index.html" must be an empty block, its text comes from the file'
    );
  });
});

describe("include blocks in every docs output", () => {
  let repo: string;
  let broken: string;
  const GUIDE =
    'Step one:\n\n```html include="../../../template/index.html#article"\n```\n';
  const ARTICLE = "<article>\n  <h1>Hello</h1>\n  <p>World</p>\n</article>";
  const FENCED = `\`\`\`html\n${ARTICLE}\n\`\`\``;

  beforeAll(() => {
    repo = makeTempDir("heft-rig-includes-outputs-");
    writeFiles(repo, {
      "rush.json": "{}",
      "packages/template/index.html": PAGE,
      "packages/site/package.json": packageJson("@excom/site", {
        excom: { documented: false, packageType: "site" },
      }),
      "packages/site/support/docs/GUIDE.md": `# Guide\n\n${GUIDE}`,
      "packages/lib/package.json": packageJson("@excom/lib", {
        excom: { documented: true, packageType: "library" },
      }),
      "packages/lib/support/docs/README.md": `# lib\n\n${GUIDE}`,
    });
    broken = makeTempDir("heft-rig-includes-broken-");
    writeFiles(broken, {
      "rush.json": "{}",
      "packages/lib/package.json": packageJson("@excom/lib", {
        excom: { documented: true, packageType: "library" },
      }),
      "packages/lib/support/docs/README.md":
        '# lib\n\n```html include="../../../template/gone.html"\n```\n',
    });
  });
  afterAll(() => {
    removeDir(repo);
    removeDir(broken);
  });
  afterEach(() => vi.restoreAllMocks());

  const read = (file: string) =>
    readFileSync(path.join(repo, "packages", file), "utf8");

  it("expands them in the site's metas, the Markdown mirror and the npm README", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    await buildPackageMetas(path.join(repo, "packages/site"));
    await buildPackageMetas(path.join(repo, "packages/lib"));
    const escaped = ARTICLE.replaceAll("<", "&lt;").replaceAll(">", "&gt;");
    expect(
      JSON.parse(read("site/support/package-meta.json")).docs.guide
    ).toContain(escaped);
    expect(JSON.parse(read("lib/support/package-meta.json")).readme).toContain(
      escaped
    );

    await buildDocs(path.join(repo, "packages/site"));
    await buildDocs(path.join(repo, "packages/lib"));
    expect(read("site/support/dist-docs/docs/guide.md")).toContain(FENCED);
    expect(read("lib/support/dist-docs/lib.md")).toContain(FENCED);

    await buildNpmReadmes(repo);
    expect(read("lib/README.md")).toContain(FENCED);
  });

  it("fails each build on an include it cannot resolve", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const lib = path.join(broken, "packages/lib");
    await expect(buildPackageMetas(lib)).rejects.toThrow(
      'include "../../../template/gone.html": no such file'
    );
    await expect(buildDocs(lib)).rejects.toThrow("no such file");
    await expect(buildNpmReadmes(broken)).rejects.toThrow("no such file");
  });
});
