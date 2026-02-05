import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const rigRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const binSuffix = process.platform === "win32" ? ".cmd" : "";
const prettierPath = path.resolve(
  rigRoot,
  "node_modules/.bin/prettier" + binSuffix,
);
const eslintPath = path.resolve(
  rigRoot,
  "node_modules/.bin/eslint" + binSuffix,
);
const eslintConfigPath = path.join(
  rigRoot,
  "profiles/default/config/eslint.config.cjs",
);

function lintFix({ extensions }) {
  return execFile(
    eslintPath,
    [
      "--config",
      eslintConfigPath,
      "--fix",
      "--no-error-on-unmatched-pattern",
      `*.{${extensions.join(",")}}`,
      `src/**/*.{${extensions.join(",")}}`,
    ],
    { stdio: "inherit" },
  );
}

function format({ configPath, extensions }) {
  return execFile(
    prettierPath,
    [
      "--config",
      configPath,
      "--write",
      "--no-error-on-unmatched-pattern",
      `*.{${extensions.join(",")}}`,
      `src/**/*.{${extensions.join(",")}}`,
    ],
    { stdio: "inherit" },
  );
}

await lintFix({
  extensions: ["ts", "tsx", "js", "jsx", "mjs", "cjs"],
});

await Promise.all([
  format({
    configPath: path.join(rigRoot, "profiles/default/config/.prettierrc"),
    extensions: ["ts", "tsx", "js", "json", "css", "scss"],
  }),
  format({
    configPath: path.join(rigRoot, "profiles/default/config/.html.prettierrc"),
    extensions: ["html", "md"],
  }),
]);

console.log("Formatting complete");
