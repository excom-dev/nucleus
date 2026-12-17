#!/usr/bin/env node
/**
 * The Markdown mirror of the docs site → `<repo>/dist-docs/`: a file per
 * guide, element, library and library page, plus `llms.txt` and
 * `llms-full.txt` for AI consumers. Site routes, and (by `build:docs`) the
 * links between a package's pages, are rewritten to the mirror's files; a
 * source link to a page that does not exist stays as written.
 *
 * Inputs:
 *   - `<repo>/packages/docs-site/node_modules/@excom/*` — which packages: the
 *     ones the site shows (`listSitePackages` in `site-packages.mjs`, the
 *     selection of `collect-docs-metas.mjs`), but any
 *     `excom.documented: false`
 *   - `<package>/support/dist-docs/` — its `build:docs` output: `<element>.md`
 *     files (several for a multi-element package), or a library's
 *     `<shortName>.md` and `<shortName>/<page>.md`
 *   - `<package>/support/custom-elements.json` — summaries for the element
 *     entries; a package without one is a library
 *   - `<package>/support/docs-sections.json` — a library's page order
 *   - `<repo>/packages/docs-site/support/dist-docs/docs/<name>.md` —
 *     top-level guides (docs-site `build:docs`)
 *   - `<repo>/packages/docs-site/support/docs-sections.json` — guide order
 *     (same as the site sidebar)
 *   - `<repo>/packages/docs-site/index.html` — the example apps: every
 *     `<spa-route route-href="/examples/<slug>" data-app="<app>">`,
 *     named by the sidebar `<spa-a><a>` linking the same route; sources from
 *     `packages/docs-site/public/views/<app>/`
 *   - `<repo>/packages/docs-site/dist/package-metas/index.json` and
 *     `<package>.json` — the documented packages, their `docSections` and
 *     doc pages (sitemap), and the entries to flag (see Outputs)
 *
 * Outputs (generated, not committed):
 *   - `<repo>/dist-docs/<element>.md` — flat, by element/mixin name
 *   - `<repo>/dist-docs/<library>.md` — a library's whole docs in one file
 *   - `<repo>/dist-docs/<library>/<page>.md` — one page of a multi-page
 *     library, named like its route (`/packages/<library>/<page>`)
 *   - `<repo>/dist-docs/docs/<name>.md` — guides, each example-app
 *     playground (`<include-content … data-app="<app>">`) replaced by a
 *     Markdown line linking that app's sources
 *   - `<repo>/dist-docs/docs/examples/<app>/` — every example app's view
 *     folder (`.html`, `.quark`, `.css`, `.js`), for reading, not running
 *   - `<repo>/dist-docs/llms.txt` — index: guides, libraries and tools with
 *     their pages, elements, examples
 *   - `<repo>/dist-docs/llms-full.txt` — guides, libraries, then elements
 *     inlined, `---` separated
 *   - `<repo>/packages/docs-site/dist/llms.txt` (and `llms-full.txt`)
 *     when `dist/` exists, for Cloudflare `/llms.txt`
 *   - `<repo>/packages/docs-site/dist/` when it exists — every `.md` above at
 *     the same path, and `docs/examples/<app>/`: the mirror, so the relative
 *     links resolve on the deployed site
 *   - `<repo>/packages/docs-site/dist/package-metas/index.json` when `dist/`
 *     exists — each package entry whose `<shortName>.md` was mirrored gets
 *     `markdown: true` (its pages link their files), the others nothing
 *   - `<repo>/packages/docs-site/dist/sitemap.xml` when `dist/` exists —
 *     the docs home, every guide, package, package doc page and example
 *     route, each once: the routes `build:prerender` writes
 *
 * Links: in every mirrored file a site route (`/docs/<name>`,
 * `/packages/<pkg>[/<page>]`, an example route, the docs home; `#hash` kept)
 * becomes the relative link to its mirror file (`mirrorFile`), so it holds in
 * `dist-docs/` on disk and on the site alike. A route with no file in the
 * mirror (a package the site does not show) stays as written. `llms.txt` and
 * `llms-full.txt` sit at the root: what is joined into them is re-based
 * there.
 *
 * Without package metas the site shows no package: the mirror then holds the
 * guides only, and one line says so. It throws when the built site
 * (`dist/package-metas/index.json`) lists packages and none was mirrored: that
 * deploy would drop every package's file.
 *
 * CI (`publish.yml`, the Release workflow) runs this after the site build. Repo-level only —
 * sibling aggregation doesn't fit a per-package Rush phase. Per-package
 * output is source of truth; this mirrors and indexes.
 */
import { readFile, readdir, mkdir, writeFile, copyFile, cp, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { realpath } from "node:fs/promises";

import { FENCE, mapLinks, orderPages, relativeLink } from "./build-docs.mjs";
import { SITE_ORIGIN } from "./build-npm-readmes.mjs";
import { titleCaseKey } from "./build-search-docs.mjs";
import { listSitePackages } from "./site-packages.mjs";
import { SITE_BASE, SITE_HOME, SITE_HOME_DOC } from "./site-base.mjs";

const SITE_PACKAGE = "packages/docs-site";

/** A guide's place in the mirror: what `exampleAppLine` links from. */
const GUIDE_FILE = `docs/${SITE_HOME_DOC}.md`;

/** `/docs/<name>`, `/packages/<pkg>`, `/packages/<pkg>/<page>`. */
const PAGE_ROUTE = new RegExp(
  `^${SITE_BASE}/(docs|packages)/([a-z0-9_-]+)(?:/([a-z0-9_-]+))?$`,
);

/** Already final: `scheme:`, a root path or `//host`, a same-page `#hash`. */
const NOT_RELATIVE = /^([a-z][a-z0-9+.-]*:|\/|#)/i;

const CODE_BLOCK = new RegExp(FENCE, "gm");

/** A block that is no prose: a heading, a list, a table, markup, an unclosed fence. */
const NOT_PROSE = /^\s*(#{1,6}\s|[-*+]\s|\d+[.)]\s|\||<|`{3}|~{3})/;

export async function buildDocsIndex(repoRoot = findRepoRoot()) {
  const guides = await readGuideSources(repoRoot);
  const packages = await readPackageSources(repoRoot);
  // Said, not thrown: without a built site there is nothing to compare with.
  if (!packages.length) {
    console.log(
      `No package to mirror: ${SITE_PACKAGE}/node_modules/@excom holds none with a support/package-meta.json ` +
        `(install, then run build:package-metas and build:docs). The mirror holds the guides only.`,
    );
  }
  // Thrown: this deploy would drop every package's file, as a page that fails stops the prerender.
  const indexFile = `${SITE_PACKAGE}/dist/package-metas/index.json`;
  const shown = (await readJson(path.resolve(repoRoot, indexFile)))?.packages;
  if (Array.isArray(shown) && shown.length && !packages.some((pkg) => pkg.sources.length)) {
    throw new Error(
      `${indexFile} lists ${shown.length} package(s), but no package was mirrored: ` +
        `no package the site shows has a build:docs output (support/dist-docs/*.md). ` +
        `Run build:package-metas and build:docs before build:docs-index.`,
    );
  }

  const outDir = path.resolve(repoRoot, "dist-docs");
  await rm(outDir, { recursive: true, force: true });
  await mkdir(outDir, { recursive: true });

  const examples = await readExampleApps(repoRoot);
  await copyExampleApps(repoRoot, examples, path.resolve(outDir, "docs/examples"));

  const sources = [...guides, ...packages.flatMap((pkg) => pkg.sources)];
  // Every file of the mirror: a route is only linked to a file that is there.
  const files = new Set([
    ...sources.map(({ file }) => file),
    ...examples.flatMap((example) =>
      example.files.map((name) => `docs/examples/${example.app}/${name}`),
    ),
  ]);

  /** @type {Map<string, string>} mirror path → Markdown as written */
  const mirrored = new Map();
  for (const { file, src, isGuide } of sources) {
    const md = await readFile(src, "utf8");
    const out = rewriteOfflineLinks(
      isGuide ? linkExampleApps(md, examples) : md,
      examples,
      { file, files },
    );
    await mkdir(path.dirname(path.resolve(outDir, file)), { recursive: true });
    await writeFile(path.resolve(outDir, file), out, "utf8");
    mirrored.set(file, out);
  }

  const siteSections = await listGuides(repoRoot, mirrored);
  const siteCount = siteSections.reduce((n, s) => n + s.docs.length, 0);
  const libraries = packages.flatMap((pkg) => (pkg.library ? [pkg.library] : []));
  const elements = packages
    .flatMap((pkg) => pkg.elements)
    .sort((a, b) => a.name.localeCompare(b.name));

  const llmsTxt = [
    "# @excom",
    "",
    "> Nucleus Stack. Guides first, then each library and tool (one file, plus one per page), each element or mixin reference (API, prose, demo source), and the example apps.",
    "",
    ...renderDocsIndex(siteSections),
    ...renderLibrariesIndex(libraries, mirrored),
    "## Elements",
    "",
    ...elements.map((e) => `- ${indexLink(e.name, `./${e.name}.md`, e.summary)}`),
    "",
    ...renderExamplesIndex(examples),
  ].join("\n");
  await writeFile(path.resolve(outDir, "llms.txt"), llmsTxt, "utf8");

  const fullParts = [
    ...siteSections.flatMap((section) => section.docs.map(({ name }) => `docs/${name}.md`)),
    ...libraries.map(({ name }) => `${name}.md`),
    ...elements.map(({ name }) => `${name}.md`),
  ].flatMap((file) => [rebaseLinks(mirrored.get(file), file), "\n---\n"]);
  await writeFile(
    path.resolve(outDir, "llms-full.txt"),
    fullParts.join("\n"),
    "utf8",
  );

  const pageCount = libraries.reduce((n, { pages }) => n + pages.length, 0);
  console.log(
    `Indexed ${elements.length} element docs + ${siteCount} site docs + ${libraries.length} library docs (${pageCount} pages) into ${path.relative(repoRoot, outDir)}\n` +
      `  llms.txt\n` +
      `  llms-full.txt`,
  );

  await copyLlmsToSiteDist(repoRoot, outDir);
  await writeSitemap(repoRoot, { siteSections, examples });
}

/** The guides to mirror: `{ file, src }` per docs-site `build:docs` output. */
async function readGuideSources(repoRoot) {
  const srcDir = path.resolve(repoRoot, SITE_PACKAGE, "support/dist-docs/docs");
  return (await markdownNames(srcDir)).map((name) => ({
    file: `docs/${name}.md`,
    src: path.resolve(srcDir, `${name}.md`),
    isGuide: true,
  }));
}

/**
 * The packages to mirror, by short name: the ones the site shows
 * (`listSitePackages`) but the site itself and any
 * `excom.documented: false`. Each with the `{ file, src }` of its
 * `build:docs` output, its element entries and, for a package without a CEM
 * whose `<shortName>.md` exists, its library entry: that file is the library,
 * any other one an element as before.
 */
async function readPackageSources(repoRoot) {
  const siteRoot = path.resolve(repoRoot, SITE_PACKAGE);
  const packages = [];
  for (const { name, root } of await listSitePackages(siteRoot)) {
    const pkg = await readJson(path.resolve(root, "package.json"));
    if (root === siteRoot || pkg?.excom?.documented === false) continue;

    const mdDir = path.resolve(root, "support/dist-docs");

    const shortName = pkg?.name?.replace(/^@[^/]+\//, "") ?? name;
    const cem = await readJson(path.resolve(root, "support/custom-elements.json"));
    const summaryByName = indexSummaries(cem);
    const names = await markdownNames(mdDir);
    const isLibrary = !cem && names.includes(shortName);
    const { sections } =
      (await readJson(path.resolve(root, "support/docs-sections.json"))) ?? {};
    const pages = isLibrary
      ? orderPages(await markdownNames(path.resolve(mdDir, shortName)), sections)
      : [];

    packages.push({
      shortName,
      library: isLibrary ? { name: shortName, pages } : undefined,
      elements: names
        .filter((n) => !isLibrary || n !== shortName)
        .map((n) => ({ name: n, summary: summaryByName.get(n) })),
      sources: [
        ...names.map((n) => ({ file: `${n}.md`, src: path.resolve(mdDir, `${n}.md`) })),
        ...pages.map((page) => ({
          file: `${shortName}/${page}.md`,
          src: path.resolve(mdDir, shortName, `${page}.md`),
        })),
      ],
    });
  }
  return packages.sort((a, b) => a.shortName.localeCompare(b.shortName));
}

/** Basenames of the `.md` files directly in `dir`; none when it is no folder. */
async function markdownNames(dir) {
  try {
    return (await readdir(dir))
      .filter((file) => file.endsWith(".md"))
      .map((file) => file.replace(/\.md$/, ""));
  } catch {
    return [];
  }
}

/**
 * Copy `llms.txt` / `llms-full.txt` plus the Markdown mirror into the
 * docs-site static build when that `dist/` already exists (deploy builds
 * the site first). No-op otherwise.
 *
 * The links are relative — `./<element>.md`, `./docs/<name>.md`,
 * `./<library>/<page>.md` — so every `.md` has to sit in `dist/` where it
 * sits in `srcDir`, otherwise a link is served the not-found page. The guides
 * link the example apps as `./examples/<app>/<app>.html`, so `docs/examples/`
 * is mirrored too.
 *
 * The site's `package-metas/index.json` then flags the packages whose own
 * `<shortName>.md` was mirrored (an element package's primary file, a
 * library's one file). Not every package has one, and the index is the only
 * list the site's pages load.
 *
 * @param {string} repoRoot
 * @param {string} [srcDir]
 */
export async function copyLlmsToSiteDist(
  repoRoot,
  srcDir = path.resolve(repoRoot, "dist-docs"),
) {
  const destDir = path.resolve(repoRoot, SITE_PACKAGE, "dist");
  if (!existsSync(destDir)) return;
  let copied = 0;
  for (const name of ["llms.txt", "llms-full.txt"]) {
    const src = path.join(srcDir, name);
    if (!existsSync(src)) continue;
    await copyFile(src, path.join(destDir, name));
    copied += 1;
  }
  const markdown = await listMarkdown(srcDir);
  for (const file of markdown) {
    await mkdir(path.dirname(path.join(destDir, file)), { recursive: true });
    await copyFile(path.join(srcDir, file), path.join(destDir, file));
  }
  const mirrored = markdown.length;
  await flagMarkdownPackages(
    destDir,
    new Set(markdown.filter((file) => !file.includes("/"))),
  );
  let apps = 0;
  const examplesFrom = path.join(srcDir, "docs/examples");
  if (existsSync(examplesFrom)) {
    const examplesTo = path.join(destDir, "docs/examples");
    await rm(examplesTo, { recursive: true, force: true });
    await cp(examplesFrom, examplesTo, { recursive: true });
    apps = (await readdir(examplesFrom)).length;
  }
  if (copied || mirrored || apps) {
    console.log(
      `Copied ${copied} llms file(s) + ${mirrored} markdown file(s) + ${apps} example app(s) → ${SITE_PACKAGE}/dist`,
    );
  }
}

/**
 * Every `.md` under `dir`, as paths from it, but the example apps' own
 * (`docs/examples/`: those folders are copied whole). An explicit walk:
 * `readdir`'s `recursive` is ignored by the oldest Node `rush.json` allows.
 */
async function listMarkdown(dir, base = "") {
  if (base === "docs/examples" || !existsSync(dir)) return [];
  const found = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const file = base ? `${base}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      found.push(...(await listMarkdown(path.join(dir, entry.name), file)));
    } else if (entry.name.endsWith(".md")) {
      found.push(file);
    }
  }
  return found;
}

/**
 * `markdown: true` on each package entry of `<distDir>/package-metas/index.json`
 * whose `<shortName>.md` is in `files`. No-op without an index.
 *
 * @param {string} distDir
 * @param {Set<string>} files names of the mirrored root files
 */
async function flagMarkdownPackages(distDir, files) {
  const file = path.join(distDir, "package-metas/index.json");
  const index = await readJson(file);
  if (!index?.packages) return;
  const packages = index.packages.map((entry) =>
    files.has(`${entry.shortName}.md`) ? { ...entry, markdown: true } : entry,
  );
  await writeFile(file, JSON.stringify({ ...index, packages }, null, 2) + "\n", "utf8");
}

// --- Example apps ---------------------------------------------------------

/** Source-link labels, in link order; other files are copied but not linked. */
const EXAMPLE_SOURCES = [
  ["html", "HTML"],
  ["quark", "Quark"],
  ["css", "CSS"],
  ["js", "JS"],
];

/**
 * The example apps the site routes under `SITE_BASE/examples/`, from the
 * docs-site `index.html`: each `<spa-route>` whose `route-href` is an
 * example route and that names its app in `data-app`. The human name is the
 * text of the sidebar `<spa-a><a>` linking the same route. Apps without a
 * `public/views/<app>/<app>.html` are dropped, so the playground chrome
 * (`live-app`, `live-demo`) never counts — it is a `template-ref`, not a
 * `data-app`.
 *
 * @param {string} repoRoot
 * @returns {Promise<{ app: string, route: string, name: string, files: string[] }[]>}
 */
export async function readExampleApps(repoRoot) {
  const siteRoot = path.resolve(repoRoot, SITE_PACKAGE);
  const source = await readIfExists(path.join(siteRoot, "index.html"));
  if (!source) return [];
  const html = source.replace(/<!--[\s\S]*?-->/g, "");

  const linkText = new Map();
  for (const [, attrs, text] of html.matchAll(
    /<spa-a\b[^>]*>\s*<a\b([^>]*)>([^<]*)<\/a>\s*<\/spa-a>/gi,
  )) {
    const href = getAttr(attrs, "href");
    // the sidebar wraps a long name over two lines
    const name = text.replace(/\s+/g, " ").trim();
    if (href && name && !linkText.has(href)) linkText.set(href, name);
  }

  const prefix = `${SITE_BASE}/examples/`;
  const apps = [];
  for (const [, attrs] of html.matchAll(/<spa-route\b([^>]*)>/gi)) {
    const route = getAttr(attrs, "route-href");
    const app = getAttr(attrs, "data-app");
    if (!route?.startsWith(prefix) || !app) continue;
    const dir = path.join(siteRoot, "public/views", app);
    if (!existsSync(path.join(dir, `${app}.html`))) continue;
    apps.push({
      app,
      route,
      name: linkText.get(route) ?? titleFromApp(app),
      files: (await readdir(dir)).sort(),
    });
  }
  return apps;
}

/** `flight-booker-app` → `Flight Booker`, when the sidebar has no link. */
function titleFromApp(app) {
  return app
    .replace(/-app$/, "")
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

/** Each app's whole view folder → `<destDir>/<app>/`. */
async function copyExampleApps(repoRoot, examples, destDir) {
  for (const { app } of examples) {
    await cp(
      path.resolve(repoRoot, SITE_PACKAGE, "public/views", app),
      path.join(destDir, app),
      { recursive: true },
    );
  }
}

/**
 * The Markdown line standing in for an example app's playground, linking the
 * copies beside the guide (`./examples/<app>/…`, relative, so it resolves in
 * `dist-docs/docs/` and under `/docs/` on the site alike).
 */
export function exampleAppLine({ app, name, files }) {
  const href = (ext) => `./examples/${app}/${app}.${ext}`;
  const sources = EXAMPLE_SOURCES.filter(([ext]) => files.includes(`${app}.${ext}`))
    .map(([ext, label]) => `[${label}](${href(ext)})`)
    .join(" · ");
  return `[Open the ${name} example app](${href("html")}) — source: ${sources}`;
}

/*
 * A fenced code block, an inline code span, or an empty
 * `<include-content …>` / self-closing element. Code is matched only so it
 * can be passed through untouched — docs that teach the playground markup
 * keep it.
 */
const PLAYGROUND_OR_CODE =
  /^(`{3,}|~{3,})[^\n]*\n[\s\S]*?^\1[ \t]*$|`[^`\n]*`|<include-content\b([^>]*?)(?:\/>|>\s*<\/include-content>)/gm;

/**
 * Replace every example-app playground (`<include-content … data-app="<app>">`)
 * with `exampleAppLine`. Unknown apps and other includes stay as written.
 *
 * @param {string} md
 * @param {{ app: string, name: string, files: string[] }[]} examples
 */
export function linkExampleApps(md, examples) {
  if (!examples.length) return md;
  const byApp = new Map(examples.map((e) => [e.app, e]));
  return md.replace(PLAYGROUND_OR_CODE, (full, fence, attrs) => {
    if (fence || attrs === undefined) return full;
    const example = byApp.get(getAttr(attrs, "data-app"));
    return example ? exampleAppLine(example) : full;
  });
}

function getAttr(attrs, name) {
  const re = new RegExp(`(?:^|\\s)${name}\\s*=\\s*["']([^"']*)["']`, "i");
  return attrs.match(re)?.[1];
}

// --- Sitemap ------------------------------------------------------------

/**
 * `<site dist>/sitemap.xml` when the site build exists: the docs home
 * (`SITE_HOME`), every guide, every documented package (the site's own
 * `package-metas/index.json`) with every doc page its route renders, and
 * every example route. Each page once.
 *
 * A package's doc pages are the `docs` of its meta
 * (`package-metas/<package>.json`: each `support/docs/<PAGE>.md` but the
 * README), not only the ones its `docSections` lists: a package without a
 * `support/docs-sections.json` has none, and its pages (nucleus-devtools'
 * `PRIVACY.md`, nucleus-kit's `BREAKING_CHANGES.md`) are routed all the
 * same. Sidebar order first, then the unlisted pages by name.
 */
async function writeSitemap(repoRoot, { siteSections, examples }) {
  const distDir = path.resolve(repoRoot, SITE_PACKAGE, "dist");
  if (!existsSync(distDir)) return;
  const metas = await readJson(path.join(distDir, "package-metas/index.json"));

  const routes = [SITE_HOME];
  for (const section of siteSections) {
    for (const { name } of section.docs) {
      if (name !== SITE_HOME_DOC) routes.push(`${SITE_BASE}/docs/${name}`);
    }
  }
  for (const pkg of metas?.packages ?? []) {
    const base = `${SITE_BASE}/packages/${pkg.shortName}`;
    const meta = await readJson(path.join(distDir, "package-metas", `${pkg.shortName}.json`));
    const pages = [
      ...(pkg.docSections ?? []).flatMap((section) => (section.docs ?? []).map(({ name }) => name)),
      ...Object.keys(meta?.docs ?? {}).sort(),
    ];
    routes.push(base);
    for (const name of pages) {
      if (name !== "readme") routes.push(`${base}/${name}`);
    }
  }
  for (const { route } of examples) routes.push(route);

  const urls = [...new Set(routes)].map(
    (route) => `  <url><loc>${escapeXml(SITE_ORIGIN + route)}</loc></url>`,
  );
  await writeFile(
    path.join(distDir, "sitemap.xml"),
    [
      `<?xml version="1.0" encoding="UTF-8"?>`,
      `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`,
      ...urls,
      `</urlset>`,
      "",
    ].join("\n"),
    "utf8",
  );
  console.log(`Wrote ${urls.length} URL(s) → ${SITE_PACKAGE}/dist/sitemap.xml`);
}

function escapeXml(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// name→summary by tag and kebab declaration name, so either matches the
// Markdown filename from `build-docs.mjs`.
function indexSummaries(cem) {
  const out = new Map();
  for (const mod of cem?.modules ?? []) {
    for (const decl of mod.declarations ?? []) {
      const summary = decl.summary;
      if (!summary) continue;
      if (decl.tagName) out.set(decl.tagName, summary);
      if (decl.name) out.set(camelToKebab(decl.name), summary);
    }
  }
  return out;
}

function camelToKebab(s) {
  return s
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1-$2")
    .toLowerCase();
}

/**
 * The mirrored guides (`mirrored`: mirror path → Markdown) grouped as the
 * site sidebar groups them, the unlisted ones under `More`.
 */
async function listGuides(repoRoot, mirrored) {
  const sectionsJson = await readJson(
    path.resolve(repoRoot, SITE_PACKAGE, "support/docs-sections.json"),
  );
  const sections = sectionsJson?.sections ?? [];
  const byName = new Map(
    [...mirrored]
      .filter(([file]) => file.startsWith("docs/"))
      .map(([file, md]) => {
        const name = file.slice("docs/".length, -".md".length);
        return [
          name,
          { name, title: headingTitle(md) || name, summary: firstProseSentence(md) },
        ];
      }),
  );

  const listed = [];
  for (const section of sections) {
    const docs = section.docs.flatMap((name) => {
      const entry = byName.get(name);
      return entry ? [entry] : [];
    });
    if (docs.length) listed.push({ id: section.id, title: section.title, docs });
  }
  const seen = new Set(sections.flatMap((s) => s.docs));
  const more = [...byName.values()].filter((d) => !seen.has(d.name));
  if (more.length) listed.push({ id: "more", title: "More", docs: more });
  return listed;
}

/** `[title](href) — summary`, the line of every index entry. */
function indexLink(title, href, summary) {
  return `[${title}](${href})${summary ? ` — ${summary}` : ""}`;
}

function renderDocsIndex(sections) {
  if (!sections.length) return [];
  const lines = ["## Docs", ""];
  for (const section of sections) {
    lines.push(`### ${section.title}`, "");
    for (const doc of section.docs) {
      lines.push(`- ${indexLink(doc.title, `./docs/${doc.name}.md`, doc.summary)}`);
    }
    lines.push("");
  }
  return lines;
}

/**
 * `## Libraries and tools`: each library's one file, titled and summarized
 * from it, then its pages nested under it. Nothing without libraries.
 */
function renderLibrariesIndex(libraries, mirrored) {
  if (!libraries.length) return [];
  const link = (file, fallback) => {
    const md = mirrored.get(file) ?? "";
    return indexLink(headingTitle(md) || fallback, `./${file}`, firstProseSentence(md));
  };
  return [
    "## Libraries and tools",
    "",
    ...libraries.flatMap(({ name, pages }) => [
      `- ${link(`${name}.md`, name)}`,
      // a page without a title is named as the site names it
      ...pages.map((page) => `  - ${link(`${name}/${page}.md`, titleCaseKey(page))}`),
    ]),
    "",
  ];
}

/** `## Examples`: a line per example app, its links from the mirror root. Nothing without apps. */
function renderExamplesIndex(examples) {
  if (!examples.length) return [];
  return [
    "## Examples",
    "",
    ...examples.map((example) => `- ${rebaseLinks(exampleAppLine(example), GUIDE_FILE)}`),
    "",
  ];
}

/**
 * A site route → its file in the Markdown mirror, as a path from the mirror
 * root; `undefined` for any other path. The docs home (`SITE_HOME`) is the
 * Introduction guide; an example route is its app's copied HTML when
 * `examples` names it.
 *
 *   `/docs/<name>`            → `docs/<name>.md`
 *   `/packages/<pkg>`         → `<pkg>.md`
 *   `/packages/<pkg>/<page>`  → `<pkg>/<page>.md`
 *   `/examples/<slug>`        → `docs/examples/<app>/<app>.html`
 *
 * @param {string} route no `#hash`
 * @param {{ app: string, route: string }[]} [examples]
 */
export function mirrorFile(route, examples = []) {
  if (route === SITE_HOME) return `docs/${SITE_HOME_DOC}.md`;
  const app = examples.find((example) => example.route === route)?.app;
  if (app) return `docs/examples/${app}/${app}.html`;
  const [, kind, name, page] = PAGE_ROUTE.exec(route) ?? [];
  if (kind === "docs") return page ? undefined : `docs/${name}.md`;
  return kind && (page ? `${name}/${page}.md` : `${name}.md`);
}

/**
 * Site routes in a mirrored file → relative links to their mirror files
 * (`mirrorFile`), the `#hash` kept. `file` is where the Markdown sits in the
 * mirror (a guide by default); with `files`, the mirror's paths, a route
 * whose file is not among them stays as written.
 *
 * @param {string} md
 * @param {{ app: string, route: string }[]} [examples]
 * @param {{ file?: string, files?: Set<string> }} [mirror]
 */
export function rewriteOfflineLinks(md, examples = [], { file = GUIDE_FILE, files } = {}) {
  return mapLinks(md, (target) => {
    const [route, ...hash] = target.split("#");
    const to = mirrorFile(route, examples);
    return (
      to &&
      (!files || files.has(to)) &&
      [relativeLink(file, to), ...hash].join("#")
    );
  });
}

/**
 * The relative links of mirror file `from`, re-based to the mirror root,
 * where `llms.txt` and `llms-full.txt` sit.
 */
function rebaseLinks(md, from) {
  const dir = path.posix.dirname(from);
  return dir === "."
    ? md
    : mapLinks(md, (target) =>
        NOT_RELATIVE.test(target)
          ? undefined
          : relativeLink("llms.txt", path.posix.join(dir, target)),
      );
}

function headingTitle(md) {
  return md.match(/^#\s+(.+)$/m)?.[1]?.trim();
}

/**
 * The first sentence of the first prose paragraph, as plain text: emphasis
 * and code marks dropped, a link reduced to its text. Never a list, a table,
 * a heading or code: a page of those alone has no summary. A sentence ends
 * at a mark that ends a word, not at the dot of `Valence.css` or of a link's
 * target.
 */
function firstProseSentence(md) {
  const para =
    md
      .replace(/^#\s+.+\n+/, "")
      .replace(CODE_BLOCK, "")
      .replace(/^>\s*/gm, "")
      .split(/\n\s*\n/)
      .find((block) => block.trim() && !NOT_PROSE.test(block))
      ?.replace(/\n/g, " ")
      .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/[*_`]/g, "") ?? "";
  return (para.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? para).trim();
}

function findRepoRoot() {
  let dir = process.cwd();
  while (dir !== path.dirname(dir)) {
    if (existsSync(path.resolve(dir, "rush.json"))) return dir;
    dir = path.dirname(dir);
  }
  throw new Error("Could not find rush.json from cwd: " + process.cwd());
}

async function readJson(p) {
  try {
    return JSON.parse(await readFile(p, "utf8"));
  } catch {
    return undefined;
  }
}

async function readIfExists(p) {
  try {
    return await readFile(p, "utf8");
  } catch {
    return undefined;
  }
}

async function isMain() {
  if (!process.argv[1]) return false;
  try {
    const resolvedArg = path.resolve(process.cwd(), process.argv[1]);
    const thisFile = fileURLToPath(import.meta.url);
    const [argReal, fileReal] = await Promise.all([
      realpath(resolvedArg),
      realpath(thisFile),
    ]);
    return argReal === fileReal;
  } catch {
    return false;
  }
}

if (await isMain()) {
  await buildDocsIndex();
}
