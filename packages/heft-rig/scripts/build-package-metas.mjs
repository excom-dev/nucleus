#!/usr/bin/env node
/**
 * Rig entry for `rush build:package-metas` / `pnpm build:package-metas`.
 * Runs from a package's root and:
 *
 *   1. Emits `support/custom-elements.json` (via `build-cem.mjs`) when the
 *      package defines Nucleus elements.
 *   2. Emits `support/package-meta.json` for documented packages — the
 *      front-loaded bundle the docs site renders (flattened element APIs,
 *      demos, README as HTML, installation, exports).
 *
 * Packages with `excom.documented: false` (or no `excom` block) skip the
 * package-meta step. Mixin CEMs are resolved from `node_modules` so Rush
 * dependency order must be respected when this runs as a bulk command.
 */
import { readFile, readdir, mkdir, writeFile } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { realpath } from "node:fs/promises";

import { buildCem } from "./build-cem.mjs";
import { flattenCem } from "./cem-flatten.mjs";
import {
  analyzeCss,
  extractMixinCustomProperties,
  mergeCssDocsIntoDeclaration,
} from "./cem-analyze-css.mjs";
import { renderMarkdown, renderMarkdownInline } from "./render-markdown.mjs";

export async function buildPackageMetas(packageRoot = process.cwd()) {
  await buildCem(packageRoot);

  const pkgJsonPath = path.resolve(packageRoot, "package.json");
  const pkg = JSON.parse(await readFile(pkgJsonPath, "utf8"));
  if (!pkg.excom || pkg.excom.documented === false) return;

  const shortName = pkg.name.replace(/^@[^/]+\//, "");
  const cem = await readJsonIfExists(
    path.resolve(packageRoot, "support/custom-elements.json"),
  );
  const cssFiles = await listRootCss(packageRoot);
  const demos = await readDemos(packageRoot);
  const readmeMd = await readTextIfExists(
    path.resolve(packageRoot, "support/docs/README.md"),
  );
  const readme = readmeMd !== undefined ? renderMarkdown(readmeMd) : undefined;

  const elementApis = htmlifyApiDescriptions(
    cem
      ? flattenCem(cem, resolveMixinCem(packageRoot))
      : await buildCssLibraryApis(packageRoot, shortName),
  );

  const meta = {
    shortName,
    package: {
      name: pkg.name,
      version: pkg.version,
      description: pkg.description,
      peerDependencies: pkg.peerDependencies ?? {},
      excom: pkg.excom,
      exports: pkg.exports,
    },
    demos,
    ...(readme !== undefined ? { readme } : {}),
    installation: buildInstallation(pkg, cssFiles),
    elementApis,
    exportedFiles: buildExportedFiles(pkg.exports),
  };

  const outDir = path.resolve(packageRoot, "support");
  await mkdir(outDir, { recursive: true });
  await writeFile(
    path.resolve(outDir, "package-meta.json"),
    JSON.stringify(meta, null, 2) + "\n",
    "utf8",
  );
}

function resolveMixinCem(packageRoot) {
  return (ref) => {
    const base = path.resolve(packageRoot, "node_modules", ref);
    const mixinPkg = readJsonSyncIfExists(path.join(base, "package.json"));
    if (mixinPkg?.excom?.packageType !== "element-base") return undefined;
    return readJsonSyncIfExists(path.join(base, "support/custom-elements.json"));
  };
}

/** CEM descriptions are authored as markdown (backticks, etc.); docs use HTML. */
const API_DESC_COLLECTIONS = [
  "attributes",
  "events",
  "slots",
  "cssProperties",
  "cssClasses",
  "cssAliases",
  "listens",
  "defaultActions",
  "expectedChildren",
];

function htmlifyApiDescriptions(apis) {
  for (const api of apis ?? []) {
    if (api.summary) api.summary = renderMarkdownInline(api.summary);
    for (const key of API_DESC_COLLECTIONS) {
      for (const item of api[key] ?? []) {
        if (item.description) {
          item.description = renderMarkdownInline(item.description);
        }
        if (item.defaultAction) {
          item.defaultAction = renderMarkdownInline(item.defaultAction);
        }
      }
    }
  }
  return apis;
}

function buildInstallation(pkgJson, cssFiles) {
  const { name, version, description } = pkgJson;
  const shortName = name.replace(/^@[^/]+\//, "");
  const packageType = pkgJson.excom?.packageType;
  const isElement = packageType === "nucleus-element";
  const sideEffectImport = pkgJson.excom?.sideEffectImport === true;
  const cssEntry = cssFiles.includes("index.css")
    ? null
    : cssFiles.includes("basic.css")
      ? "basic.css"
      : cssFiles[0];
  const cssImport = cssFiles.includes("index.css")
    ? `@import "${name}";`
    : cssEntry
      ? `@import "${name}/${cssEntry}";`
      : undefined;
  const jsImport =
    isElement || sideEffectImport
      ? `import "${name}";`
      : packageType === "library" && cssImport
        ? undefined
        : `import { /* … */ } from "${name}";`;
  return {
    name,
    shortName,
    version,
    description,
    packageType,
    cdn: isElement
      ? `<script type="module" src="https://unpkg.com/${name}@${version}"></script>\n<link rel="stylesheet" href="https://unpkg.com/${name}@${version}">`
      : undefined,
    install: { npm: `npm install ${name}` },
    imports: {
      js: jsImport,
      css: cssImport,
      html: isElement
        ? `<!-- import path to \`node_modules\` will depend on your build setup -->\n<script type="module" src="/node_modules/${name}"></script>\n<link rel="stylesheet" href="/node_modules/${name}">`
        : undefined,
    },
    peerDependencies: Object.entries(pkgJson.peerDependencies ?? {}).map(
      ([n, v]) => ({ name: n, version: v }),
    ),
  };
}

function buildExportedFiles(exports) {
  return Object.fromEntries(
    Object.entries(exports ?? {})
      .filter(([k]) => !k.startsWith("./dist/"))
      .map(([k, v]) => [k, typeof v === "string" ? { default: v } : v]),
  );
}

async function readDemos(packageRoot) {
  const demosDir = path.resolve(packageRoot, "support/demos");
  if (!existsSync(demosDir)) return {};
  const entries = await readdir(demosDir, { withFileTypes: true });
  const demos = {};
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith(".html")) continue;
    const name = entry.name.replace(/\.html$/, "");
    if (name === "index") continue;
    demos[name] = await readFile(path.join(demosDir, entry.name), "utf8");
  }
  return demos;
}

async function listRootCss(packageRoot) {
  const entries = await readdir(packageRoot, { withFileTypes: true });
  return entries
    .filter((e) => e.isFile() && e.name.endsWith(".css"))
    .map((e) => e.name);
}

/**
 * CSS-only libraries (no CEM) — scan stylesheets for documented
 * `@cssproperty` / `@cssclass` / `@custom-selector` entries and emit a
 * single synthetic API object the docs site can render.
 */
async function buildCssLibraryApis(packageRoot, shortName) {
  const cssPaths = await listCssFilesRecursive(path.resolve(packageRoot));
  if (!cssPaths.length) return [];

  const decl = {
    tagName: shortName,
    kind: "class",
    summary: undefined,
    cssProperties: [],
    _nucleus: { cssClasses: [], cssAliases: [] },
  };

  for (const cssPath of cssPaths) {
    const cssSrc = await readFile(cssPath, "utf8");
    const cssApi = analyzeCss(cssSrc);
    // Theme tokens often live in `@define-mixin scheme-*` without
    // `@cssproperty` docs — harvest those as defaults for CSS libraries.
    const schemeProps = extractMixinCustomProperties(cssSrc);
    if (schemeProps.length) {
      cssApi.cssProperties = [
        ...schemeProps.map((p) => ({ name: p.name, default: p.default })),
        ...cssApi.cssProperties,
      ];
    }
    mergeCssDocsIntoDeclaration(decl, cssApi);
  }

  const hasDocs =
    decl.cssProperties.length ||
    decl._nucleus.cssClasses.length ||
    decl._nucleus.cssAliases.length;
  if (!hasDocs) return [];

  return flattenCem(
    {
      schemaVersion: "1.0.0",
      modules: [{ path: `${shortName}.css`, declarations: [decl] }],
    },
    () => undefined,
  );
}

async function listCssFilesRecursive(dir, acc = []) {
  if (!existsSync(dir)) return acc;
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (
        entry.name === "node_modules" ||
        entry.name === "dist" ||
        entry.name === "support" ||
        entry.name === "coverage"
      ) {
        continue;
      }
      await listCssFilesRecursive(full, acc);
    } else if (entry.isFile() && entry.name.endsWith(".css")) {
      acc.push(full);
    }
  }
  return acc;
}

async function readJsonIfExists(filePath) {
  if (!existsSync(filePath)) return undefined;
  return JSON.parse(await readFile(filePath, "utf8"));
}

function readJsonSyncIfExists(filePath) {
  if (!existsSync(filePath)) return undefined;
  return JSON.parse(readFileSync(filePath, "utf8"));
}

async function readTextIfExists(filePath) {
  if (!existsSync(filePath)) return undefined;
  return readFile(filePath, "utf8");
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
  await buildPackageMetas();
}
