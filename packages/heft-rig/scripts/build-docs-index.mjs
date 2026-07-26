#!/usr/bin/env node
/**
 * Aggregates per-element Markdown documentation into a single browsable
 * folder at `<repo>/dist-docs/`, plus an `llms.txt` index and an
 * `llms-full.txt` concatenation for AI consumers.
 *
 * Inputs:
 *   - `<repo>/packages/<pkg>/support/dist-docs/<element>.md` - per-element
 *     docs (emitted by each project's `build:docs` script). Multi-element
 *     packages produce multiple files here.
 *   - `<repo>/packages/<pkg>/support/custom-elements.json`   - parsed for
 *     each declaration's summary (used in the index entry)
 *
 * Outputs:
 *   - `<repo>/dist-docs/<element>.md`        - mirror of each per-element
 *                                              Markdown file (flat namespace
 *                                              keyed by element/mixin name)
 *   - `<repo>/dist-docs/llms.txt`            - lightweight index (one line
 *                                              per element, with summary)
 *   - `<repo>/dist-docs/llms-full.txt`       - every element doc inlined,
 *                                              separated by `---`
 *
 * This is intentionally a global, repo-level command — aggregation across
 * sibling packages is the one concern that doesn't fit a per-package
 * Rush phase. Per-package output remains the source of truth; this script
 * only mirrors and indexes.
 */
import { readFile, readdir, mkdir, writeFile, copyFile, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { realpath } from "node:fs/promises";

export async function buildDocsIndex(repoRoot = findRepoRoot()) {
  const packagesDir = path.resolve(repoRoot, "packages");
  const outDir = path.resolve(repoRoot, "dist-docs");
  await rm(outDir, { recursive: true, force: true });
  await mkdir(outDir, { recursive: true });

  const entries = [];
  for (const pkg of await readdir(packagesDir)) {
    const supportDir = path.resolve(packagesDir, pkg, "support");
    const mdDir = path.resolve(supportDir, "dist-docs");
    if (!existsSync(mdDir)) continue;

    const cem = await readJson(path.resolve(supportDir, "custom-elements.json"));
    const summaryByName = indexSummaries(cem);

    for (const file of await readdir(mdDir)) {
      if (!file.endsWith(".md")) continue;
      const name = file.replace(/\.md$/, "");
      await copyFile(
        path.resolve(mdDir, file),
        path.resolve(outDir, file),
      );
      entries.push({
        pkg,
        name,
        summary: summaryByName.get(name),
      });
    }
  }
  entries.sort((a, b) => a.name.localeCompare(b.name));

  const llmsTxt = [
    "# @excom-dev",
    "",
    "> Web-component library. Each entry links to a self-contained element or mixin reference (API, prose, demo source).",
    "",
    "## Elements",
    "",
    ...entries.map((e) => {
      const tail = e.summary ? ` — ${e.summary}` : "";
      return `- [${e.name}](./${e.name}.md)${tail}`;
    }),
    "",
  ].join("\n");
  await writeFile(path.resolve(outDir, "llms.txt"), llmsTxt, "utf8");

  const fullParts = [];
  for (const { name } of entries) {
    fullParts.push(await readFile(path.resolve(outDir, `${name}.md`), "utf8"));
    fullParts.push("\n---\n");
  }
  await writeFile(
    path.resolve(outDir, "llms-full.txt"),
    fullParts.join("\n"),
    "utf8",
  );

  console.log(
    `Indexed ${entries.length} element docs into ${path.relative(repoRoot, outDir)}\n` +
      `  llms.txt\n` +
      `  llms-full.txt`,
  );
}

// Builds a name→summary map keyed by both the element's tag name and the
// kebab-cased declaration name, so either spelling matches the rendered
// Markdown filename produced by `build-docs.mjs`.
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
