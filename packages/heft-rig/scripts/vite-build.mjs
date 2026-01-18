import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { build } from "vite";

const rigRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  ".."
);
const packageRoot = process.cwd();
const configFile = path.resolve(
  rigRoot,
  "profiles/default/config/vite.config.ts"
);

await build({
  configFile,
  root: packageRoot,
});

const tsconfigPath = path.resolve(packageRoot, "tsconfig.json");
if (existsSync(tsconfigPath)) {
  const binSuffix = process.platform === "win32" ? ".cmd" : "";
  const tscPath = path.resolve(rigRoot, "node_modules/.bin/tsc" + binSuffix);

  execFileSync(
    tscPath,
    [
      "-p",
      tsconfigPath,
      "--declaration",
      "--emitDeclarationOnly",
      "--outDir",
      path.resolve(packageRoot, "dist"),
    ],
    { stdio: "inherit" }
  );
}

