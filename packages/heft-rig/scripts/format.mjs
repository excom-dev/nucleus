import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

const rigRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  ".."
);
const binSuffix = process.platform === "win32" ? ".cmd" : "";
const prettierPath = path.resolve(
  rigRoot,
  "node_modules/.bin/prettier" + binSuffix
);

execFileSync(
  prettierPath,
  ["--write", "**/*.{ts,tsx,js,json,html,css,scss,md}"],
  { stdio: "inherit" }
);

