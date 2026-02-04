import { execFile, execFileSync } from "node:child_process";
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

await Promise.all([
  format({
    configPath: path.join(rigRoot, "profiles/default/config/.prettierrc"),
    extensions: ["ts", "tsx", "js", "json", "css", "scss", "md"],
  }),
  format({
    configPath: path.join(
      rigRoot,
      "profiles/default/config/.html.prettierrc",
    ),
    extensions: ["html"],
  }),
]);

console.log("Formatting complete");