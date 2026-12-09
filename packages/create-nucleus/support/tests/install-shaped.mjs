/**
 * An installed `node_modules` for a scaffolded project, laid out from this
 * workspace instead of the registry: each `@excom/*` package the project
 * needs, and each of their `@excom/*` dependencies, is copied as npm would
 * unpack its tarball (the files its `files` lists, a manifest carrying the
 * `exports` map `apply-exports` writes at publish), and every other package
 * is linked to the copy the workspace installed. A workspace package has no
 * `exports` before publish, so only this shape resolves as a user's install
 * does (heft-rig ONBOARDING *Gotchas*).
 */
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";

const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));

/** The workspace folder of each `@excom/*` package, from `rush.json`. */
const workspacePackages = (repoRoot) =>
  new Map(
    readJson(path.join(repoRoot, "rush.json")).projects.map(
      ({ packageName, projectFolder }) => [
        packageName,
        path.join(repoRoot, projectFolder),
      ]
    )
  );

/** The files npm packs: `files` entries (a root glob like `*.mjs`, a file or a folder), the manifest, README and LICENSE. */
const packedEntries = (folder, files = []) => {
  const names = readdirSync(folder);
  const picked = new Set(
    names.filter((name) =>
      /^(package\.json|readme(\..*)?|license(\..*)?)$/i.test(name)
    )
  );
  for (const entry of files) {
    if (entry.includes("*")) {
      const pattern = new RegExp(
        `^${entry.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, "[^/]*")}$`
      );
      names
        .filter((name) => pattern.test(name))
        .forEach((name) => picked.add(name));
    } else if (existsSync(path.join(folder, entry))) picked.add(entry);
  }
  return [...picked];
};

/** A workspace package as its published tarball unpacks: the packed files, `exports` applied, no scripts or devDependencies. */
const copyPublished = (folder, target) => {
  const manifest = readJson(path.join(folder, "package.json"));
  mkdirSync(target, { recursive: true });
  for (const entry of packedEntries(folder, manifest.files)) {
    if (entry !== "package.json")
      cpSync(path.join(folder, entry), path.join(target, entry), {
        recursive: true,
      });
  }
  const generated = path.join(folder, "dist/exports.generated.json");
  const {
    scripts: _scripts,
    devDependencies: _devDependencies,
    ...published
  } = manifest;
  if (existsSync(generated)) published.exports = readJson(generated);
  writeFileSync(
    path.join(target, "package.json"),
    `${JSON.stringify(published, null, 2)}\n`
  );
  return published;
};

/** `node_modules/.bin/<name>` for each top-level package's `bin`, as npm links them. */
const linkBins = (modules) => {
  const bin = path.join(modules, ".bin");
  mkdirSync(bin, { recursive: true });
  const tops = readdirSync(modules).flatMap((name) =>
    name.startsWith("@")
      ? readdirSync(path.join(modules, name)).map((sub) => `${name}/${sub}`)
      : name.startsWith(".")
        ? []
        : [name]
  );
  for (const name of tops) {
    const folder = realpathSync(path.join(modules, name));
    const { bin: bins } = readJson(path.join(folder, "package.json"));
    const entries =
      typeof bins === "string"
        ? { [name.replace(/^@[^/]+\//, "")]: bins }
        : (bins ?? {});
    for (const [command, file] of Object.entries(entries)) {
      const link = path.join(bin, command);
      if (!existsSync(link)) symlinkSync(path.join(folder, file), link);
    }
  }
};

/**
 * Installs `projectDir`'s dependencies and devDependencies into its
 * `node_modules` from the workspace at `repoRoot`. A package that is not
 * `@excom/*` is linked from where its first dependent (or, for the project's
 * own, `from`, a workspace package that installs it) has it.
 *
 * @param {string} projectDir
 * @param {{ repoRoot: string, from: string }} options
 * @returns {string[]} the packages installed, by name
 */
export function installFromWorkspace(projectDir, { repoRoot, from }) {
  const workspace = workspacePackages(repoRoot);
  const modules = path.join(projectDir, "node_modules");
  const { dependencies = {}, devDependencies = {} } = readJson(
    path.join(projectDir, "package.json")
  );
  const queue = Object.keys({ ...dependencies, ...devDependencies }).map(
    (name) => [name, from]
  );
  const installed = new Set();
  while (queue.length) {
    const [name, dependent] = queue.shift();
    if (installed.has(name)) continue;
    installed.add(name);
    const target = path.join(modules, name);
    if (workspace.has(name)) {
      const folder = workspace.get(name);
      const published = copyPublished(folder, target);
      Object.keys(published.dependencies ?? {}).forEach((dep) =>
        queue.push([dep, folder])
      );
    } else {
      const source = path.join(dependent, "node_modules", name);
      if (!existsSync(source))
        throw new Error(
          `installFromWorkspace: ${name} is not installed in ${dependent}`
        );
      mkdirSync(path.dirname(target), { recursive: true });
      symlinkSync(realpathSync(source), target, "dir");
    }
  }
  linkBins(modules);
  return [...installed];
}
