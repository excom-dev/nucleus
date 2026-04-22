#!/usr/bin/env node
/**
 * Rig entry for `rush build:cem` / `pnpm build:cem`. Runs from a
 * package's root, analyzes every Nucleus source file at the package root,
 * and writes a single `support/custom-elements.json` (CEM v1.0.0)
 * listing one module per discovered element. The CEM lives under
 * `support/` (committed alongside the source) so downstream consumers
 * find it on a fresh clone without running the build. The companion
 * `build-docs.mjs` consumes that file (plus upstream packages' CEMs) to
 * render Markdown.
 *
 * Source discovery:
 *   - All top-level `.ts` files in the package root (non-recursive),
 *     excluding declaration files, `index.ts`, and `vite.config.ts`.
 *   - Files that don't define a Nucleus element are silently skipped by
 *     the analyzer, so mixed packages stay safe.
 *   - `index.ts` is used as a fallback *only* when no sibling source
 *     defines an element (e.g. packages whose main file is an index).
 *
 * Packages that don't contain any Nucleus element produce no CEM.
 */
import { readFile, readdir, mkdir, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { realpath } from "node:fs/promises";

import { analyzeSource, makeImportResolver } from "./cem-analyze.mjs";

const EXCLUDED_ROOT_FILES = new Set(["index.ts", "vite.config.ts"]);

export async function buildCem(packageRoot = process.cwd()) {
  const pkgJsonPath = path.resolve(packageRoot, "package.json");
  const pkg = JSON.parse(await readFile(pkgJsonPath, "utf8"));
  const shortName = pkg.name.replace(/^@[^/]+\//, "");

  const sources = await discoverSources(packageRoot);
  const modules = [];
  for (const { modulePath, src } of sources) {
    const cem = analyzeSource(src, {
      modulePath,
      resolveImport: makeImportResolver(src),
    });
    if (!cem) continue;
    for (const mod of cem.modules ?? []) modules.push(mod);
  }

  if (!modules.length) {
    const indexPath = path.resolve(packageRoot, "index.ts");
    if (existsSync(indexPath)) {
      const src = await readFile(indexPath, "utf8");
      const cem = analyzeSource(src, {
        modulePath: "index.ts",
        resolveImport: makeImportResolver(src),
      });
      if (cem) modules.push(...(cem.modules ?? []));
    }
  }

  if (!modules.length) return;

  modules.sort(compareModulesForPackage(shortName));

  const outDir = path.resolve(packageRoot, "support");
  await mkdir(outDir, { recursive: true });
  await writeFile(
    path.resolve(outDir, "custom-elements.json"),
    JSON.stringify({ schemaVersion: "1.0.0", modules }, null, 2) + "\n",
    "utf8",
  );
}

async function discoverSources(packageRoot) {
  const entries = await readdir(packageRoot, { withFileTypes: true });
  const files = entries
    .filter((e) => e.isFile())
    .map((e) => e.name)
    .filter(
      (name) =>
        name.endsWith(".ts") &&
        !name.endsWith(".d.ts") &&
        !EXCLUDED_ROOT_FILES.has(name),
    )
    .sort();
  const out = [];
  for (const name of files) {
    const src = await readFile(path.resolve(packageRoot, name), "utf8");
    out.push({ modulePath: name, src });
  }
  return out;
}

// When multiple element modules live in the same package, the one matching
// the package shortname (if any) leads the rendered CEM / Markdown so the
// "primary" element stays on top.
function compareModulesForPackage(shortName) {
  const primary = `${shortName}.ts`;
  return (a, b) => {
    if (a.path === primary) return -1;
    if (b.path === primary) return 1;
    return a.path.localeCompare(b.path);
  };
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
  await buildCem();
}
