import { existsSync, readdirSync, realpathSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "vite";
import { createRigViteConfig } from "./vite-config.mjs";
import { buildExports } from "./build-exports.mjs";
import { applyExports } from "./apply-exports.mjs";

/**
 * Run the full Vite build for the current package (or given root).
 * Discovers .ts/.css entry files, runs all build modes, then buildExports + applyExports.
 * @param {string} [packageRoot=process.cwd()]
 */
export async function runFullBuild(packageRoot = process.cwd()) {
  const files = readdirSync(packageRoot, { withFileTypes: true }).filter(
    (file) =>
      file.isFile() &&
      (file.name.endsWith(".ts") || file.name.endsWith(".css")) &&
      !file.name.endsWith(".d.ts") &&
      !file.name.endsWith(".test.ts") &&
      !file.name.endsWith(".spec.ts") &&
      !file.name.endsWith(".test.css") &&
      !file.name.endsWith(".spec.css"),
  );

  const builds = files
    .flatMap((file) => {
      const name = file.name.replace(/\.(ts|css)$/, "");
      const type = file.name.endsWith(".css") ? "css" : "ts";
      const p = path.resolve(packageRoot, file.name);
      const entry = {
        name,
        type,
        path: p,
      };
      return type === "ts"
        ? [
            { mode: "build-js", entry },
            { mode: "build-js-min", entry },
            { mode: "build-js-bundle", entry },
          ]
        : [
            { mode: "build-css", entry },
            { mode: "build-css-min", entry },
            { mode: "build-css-bundle", entry },
          ];
    })
    .filter(Boolean);

  if (existsSync(path.resolve(packageRoot, "dist"))) {
    rmSync(path.resolve(packageRoot, "dist"), { recursive: true });
  }
  await Promise.all(
    builds.map((info) =>
      build(
        createRigViteConfig({
          mode: info.mode,
          root: packageRoot,
          entry: info.entry,
        }),
      ),
    ),
  );

  buildExports(packageRoot);
  applyExports(packageRoot);
}

const isMain = (() => {
  if (!process.argv[1]) return false;
  try {
    const resolvedArg = path.resolve(process.cwd(), process.argv[1]);
    const thisFile = fileURLToPath(import.meta.url);
    return realpathSync(resolvedArg) === realpathSync(thisFile);
  } catch {
    return false;
  }
})();
if (isMain) {
  await runFullBuild();
}
