/**
 * Writes a template into a folder: every file of `templates/<name>/`, its
 * region markers dropped, `_gitignore` as `.gitignore` (npm leaves a
 * `.gitignore` out of a tarball), the project's name in `package.json` and
 * `wrangler.jsonc`, the stack's versions where the template says `latest`,
 * and the kit's version in the CDN URLs. A binary file (the favicon) is
 * copied byte for byte.
 */
import { withoutRegions } from "./regions.mjs";
import { constants, copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

const PACKAGE_ROOT = path.resolve(import.meta.dirname, "..");

/** The templates, by name: what each one starts. The first is the default. */
export const TEMPLATES = {
  vite: "a routed app, built with Vite and prerendered",
  cdn: "the Quick Start page, the kit loaded from unpkg: no install, no build",
};

/** The packages a template names `latest`, which take the versions this package was published with. */
const STACK = ["@excom/nucleus-kit", "@excom/nucleus-ssr", "@excom/vite-plugin-nucleus"];

/** The kit's CDN prefix in a page, unversioned. */
const UNPKG_KIT = "https://unpkg.com/@excom/nucleus-kit/";

/** A mistake the person can fix: printed without a stack. */
export class ScaffoldError extends Error {}

const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));

/**
 * The version range of each stack package, from this package's manifest:
 * Rush gives this package a release whenever one of them has one, so the
 * published ranges are always the newest. In the workspace a range is
 * `workspace:^`, read from the linked package.
 *
 * @param {string} [packageRoot]
 * @returns {Record<string, string>}
 */
export function stackVersions(packageRoot = PACKAGE_ROOT) {
  const { devDependencies = {} } = readJson(path.join(packageRoot, "package.json"));
  return Object.fromEntries(
    STACK.map((name) => {
      const range = devDependencies[name];
      if (!range) throw new Error(`create-nucleus: its manifest names no version of ${name}`);
      return [
        name,
        range.startsWith("workspace:")
          ? `^${readJson(path.join(packageRoot, "node_modules", name, "package.json")).version}`
          : range,
      ];
    }),
  );
}

/**
 * The folder's name as a package name: lowercase, accents dropped, letters,
 * digits, `-`, `.` and `_`, not starting with `.` or `_`, 214 characters at
 * most (npm's limit).
 *
 * @param {string} folder
 * @returns {string}
 */
export const packageName = (folder) =>
  path
    .basename(path.resolve(folder))
    .normalize("NFD")
    .replace(/\p{Mn}+/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .slice(0, 214)
    .replace(/^[._-]+|-+$/g, "") || "nucleus-app";

/** A package name as a Worker name (`wrangler.jsonc`): letters, digits and `-`, 63 characters at most. */
export const workerName = (name) =>
  name
    .replace(/[^a-z0-9-]+/g, "-")
    .slice(0, 63)
    .replace(/^-+|-+$/g, "") || "nucleus-app";

/** Every file under `dir`, as paths relative to it with `/`, sorted. */
const filesOf = (dir, prefix = "") =>
  readdirSync(dir, { withFileTypes: true })
    .sort((a, b) => a.name.localeCompare(b.name))
    .flatMap((entry) =>
      entry.isDirectory()
        ? filesOf(path.join(dir, entry.name), `${prefix}${entry.name}/`)
        : [`${prefix}${entry.name}`],
    );

/**
 * Throws unless `dir` may be written: missing, or a folder that is empty or
 * holds only a `.git`.
 *
 * @param {string} dir
 */
export function checkFolder(dir) {
  const target = path.resolve(dir);
  if (!existsSync(target)) return;
  if (!statSync(target).isDirectory()) throw new ScaffoldError(`${dir} is a file: choose a folder`);
  if (!readdirSync(target).every((name) => name === ".git")) {
    throw new ScaffoldError(`${dir} is not empty: choose another folder`);
  }
}

/** Files copied as they are: read as text they would be corrupted. */
const BINARY = /\.(ico|png|jpe?g|gif|webp|avif|woff2?)$/i;

/** The file as the project gets it. */
const transform =(file, text, { name, versions }) => {
  const kit = versions["@excom/nucleus-kit"].replace(/^[\^~]/, "");
  const content = withoutRegions(text);
  if (file === "package.json") {
    const manifest = JSON.parse(content);
    manifest.name = name;
    for (const field of ["dependencies", "devDependencies"]) {
      for (const [dep, range] of Object.entries(manifest[field] ?? {})) {
        if (range === "latest" && versions[dep]) manifest[field][dep] = versions[dep];
      }
    }
    return `${JSON.stringify(manifest, null, 2)}\n`;
  }
  if (file === "wrangler.jsonc") return content.replace(/("name":\s*)"[^"]*"/, `$1"${workerName(name)}"`);
  return content.replaceAll(UNPKG_KIT, `https://unpkg.com/@excom/nucleus-kit@${kit}/`);
};

/**
 * Writes `template` into `dir` and returns what it wrote.
 *
 * @param {{ dir: string, template?: string, versions?: Record<string, string> }} options
 * @returns {{ dir: string, name: string, template: string, files: string[] }}
 */
export function scaffold({ dir, template = Object.keys(TEMPLATES)[0], versions = stackVersions() }) {
  if (!Object.hasOwn(TEMPLATES, template)) {
    throw new ScaffoldError(`Unknown template "${template}": choose ${Object.keys(TEMPLATES).join(" or ")}`);
  }
  checkFolder(dir);
  const target = path.resolve(dir);
  const name = packageName(target);
  const source = path.join(PACKAGE_ROOT, "templates", template);
  const files = [];
  for (const file of filesOf(source)) {
    const written = file.replace(/(^|\/)_gitignore$/, "$1.gitignore");
    mkdirSync(path.dirname(path.join(target, written)), { recursive: true });
    // `wx` / `COPYFILE_EXCL`: a file that appeared since the check is never overwritten
    if (BINARY.test(file)) {
      copyFileSync(path.join(source, file), path.join(target, written), constants.COPYFILE_EXCL);
    } else {
      const text = readFileSync(path.join(source, file), "utf8");
      writeFileSync(path.join(target, written), transform(written, text, { name, versions }), { flag: "wx" });
    }
    files.push(written);
  }
  return { dir: target, name, template, files };
}
