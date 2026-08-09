#!/usr/bin/env node
/**
 * Aggregates each workspace package's `support/package-meta.json` into the
 * docs-site static tree for on-demand runtime fetch:
 *
 *   public/package-metas/index.json
 *   public/package-metas/<shortName>.json
 *
 * Run from the docs-site package root (or pass that root as cwd). Intended to
 * be invoked by site `dev` / `build` before Vite starts.
 */
import { access, cp, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { realpath } from "node:fs/promises";

const OUT_DIR_NAME = "package-metas";

/**
 * @param {string} [packageRoot=process.cwd()]
 */
export async function collectDocsMetas(packageRoot = process.cwd()) {
  const nodeModules = path.resolve(packageRoot, "node_modules/@excom-dev");
  const outDir = path.resolve(packageRoot, "public", OUT_DIR_NAME);

  await rm(outDir, { recursive: true, force: true });
  await mkdir(outDir, { recursive: true });

  if (!(await exists(nodeModules))) {
    await writeFile(
      path.join(outDir, "index.json"),
      "[]\n",
      "utf8",
    );
    console.log(`[collect-docs-metas] No @excom-dev packages; wrote empty index.`);
    return outDir;
  }

  const entries = (await readdir(nodeModules, { withFileTypes: true })).filter(
    (d) => d.isDirectory() || d.isSymbolicLink(),
  );

  const catalog = [];
  for (const entry of entries) {
    const metaPath = path.resolve(
      nodeModules,
      entry.name,
      "support/package-meta.json",
    );
    if (!(await exists(metaPath))) continue;

    const meta = JSON.parse(await readFile(metaPath, "utf8"));
    const shortName = meta.shortName || entry.name;
    await cp(metaPath, path.join(outDir, `${shortName}.json`));
    catalog.push({
      shortName,
      packageType: meta.package?.excom?.packageType,
      version: meta.package?.version,
    });
  }

  catalog.sort((a, b) => a.shortName.localeCompare(b.shortName));
  await writeFile(
    path.join(outDir, "index.json"),
    JSON.stringify(catalog, null, 2) + "\n",
    "utf8",
  );
  console.log(
    `[collect-docs-metas] Wrote ${catalog.length} metas → ${path.relative(packageRoot, outDir)}`,
  );
  return outDir;
}

async function exists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function isMain() {
  if (!process.argv[1]) return false;
  try {
    const resolvedArg = path.resolve(process.cwd(), process.argv[1]);
    const thisFile = fileURLToPath(import.meta.url);
    const [argRealPath, fileRealPath] = await Promise.all([
      realpath(resolvedArg),
      realpath(thisFile),
    ]);
    return argRealPath === fileRealPath;
  } catch {
    return false;
  }
}

if (await isMain()) {
  await collectDocsMetas();
}
