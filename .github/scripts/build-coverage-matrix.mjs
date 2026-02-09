import fs from "node:fs";
import path from "node:path";

const root = process.argv[2] || "coverage-reports";
const summaries = [];

function walk(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(fullPath);
      continue;
    }
    if (entry.name === "coverage-summary.json") {
      summaries.push(fullPath);
    }
  }
}

if (fs.existsSync(root)) {
  walk(root);
}

const matrix = summaries.map((summaryPath) => {
  const normalized = summaryPath.replace(/\\/g, "/");
  const withoutRoot = normalized.startsWith(`${root}/`)
    ? normalized.slice(root.length + 1)
    : normalized;
  return {
    summary_path: withoutRoot,
    final_path: withoutRoot.replace(/coverage-summary\.json$/, "coverage-final.json"),
    package: withoutRoot.split("/")[0],
  };
});

process.stdout.write(JSON.stringify(matrix));
