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
  // delete dist directory
  if (existsSync(path.resolve(packageRoot, "dist"))) {
    rmdirSync(path.resolve(packageRoot, "dist"), { recursive: true, force: true });
  }
  await build({
    configFile,
    root: packageRoot,
  });
  await build({
    configFile,
    root: packageRoot,
    mode: "umd",
  });
  isFirst = false;
}

// const tsconfigPath = path.resolve(packageRoot, "tsconfig.json");
//   const binSuffix = process.platform === "win32" ? ".cmd" : "";
//   const tscPath = path.resolve(rigRoot, "node_modules/.bin/tsc" + binSuffix);
// const outDir = path.resolve(packageRoot, "dist");

// const tempTsconfigPath = path.resolve(
//   packageRoot,
//   ".heft-rig-tsconfig.json"
// );
// const hasTsconfig = existsSync(tsconfigPath);
// if (!hasTsconfig) {
//   const tempConfig = {
//     compilerOptions: {
//       declaration: true,
//       declarationMap: true,
//       emitDeclarationOnly: true,
//       noEmitOnError: false,
//       noCheck: true,
//       outDir: "./dist",
//       rootDir: ".",
//       module: "ESNext",
//       target: "ES2021",
//       moduleResolution: "Bundler",
//       jsx: "preserve",
//       lib: ["ES2021", "ES2021.WeakRef", "DOM", "DOM.Iterable"],
//       skipLibCheck: true,
//     },
//     include: ["**/*.ts", "**/*.tsx"],
//     exclude: [
//       "dist",
//       "node_modules",
//       "**/*.test.ts",
//       "**/*.spec.ts",
//       "**/*.test.tsx",
//       "**/*.spec.tsx",
//       "**/*.test.css",
//       "**/*.spec.css",
//       "**/test-utils.ts",
//     ],
//   };
//   execFileSync(
//     process.execPath,
//     [
//       "-e",
//       `require('node:fs').writeFileSync(${JSON.stringify(
//         tempTsconfigPath
//       )}, JSON.stringify(${JSON.stringify(tempConfig)}, null, 2));`,
//     ],
//     { stdio: "inherit" }
//   );
// }

// try {
//   execFileSync(
//     tscPath,
//     ["-p", hasTsconfig ? tsconfigPath : tempTsconfigPath, "--outDir", outDir],
//     { stdio: "inherit" }
//   );
// } finally {
//   if (!hasTsconfig) {
//     try {
//       execFileSync(
//         process.execPath,
//         [
//           "-e",
//           `require('node:fs').unlinkSync(${JSON.stringify(
//             tempTsconfigPath
//           )});`,
//         ],
//         { stdio: "inherit" }
//       );
//     } catch {
//       // ignore cleanup failures
//     }
//   }
// }

