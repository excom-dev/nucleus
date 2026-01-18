import { execFileSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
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

const entries = [];
for (const file of readdirSync(packageRoot, { withFileTypes: true })) {
  if (!file.isFile()) continue;
  if (file.name.endsWith(".d.ts")) continue;
  if (file.name.endsWith(".test.ts") || file.name.endsWith(".spec.ts"))
    continue;
  if (file.name.endsWith(".test.css") || file.name.endsWith(".spec.css"))
    continue;
  if (file.name.endsWith("test-utils.ts")) continue;
  if (!file.name.endsWith(".ts") && !file.name.endsWith(".css")) continue;
  const name = file.name.replace(/\.(ts|css)$/, "");
  const type = file.name.endsWith(".css") ? "css" : "ts";
  entries.push({ name, type, path: path.resolve(packageRoot, file.name) });
}

let isFirst = true;
for (const entry of entries) {
  process.env.RIG_ENTRY = entry.path;
  process.env.RIG_ENTRY_NAME = entry.name;
  process.env.RIG_ENTRY_TYPE = entry.type;
  process.env.RIG_EMPTY_OUT_DIR = isFirst ? "true" : "false";
  await build({
    configFile,
    root: packageRoot,
  });
  isFirst = false;
}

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

