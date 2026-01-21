import fs from "node:fs";
import path from "node:path";

export function buildExports(packageRoot = process.cwd()) {
  const dist = path.resolve(packageRoot, "dist");
  const out = path.resolve(packageRoot, "dist/exports.generated.json");

  const exportsMap = {};

  for (const file of fs.readdirSync(dist)) {
    if (!file.endsWith(".js")) continue;

    const name = path.basename(file, ".js");
    const key = name === "index" ? "." : `./${name}`;

    const fileBaseName = file.split(".")[0];

    exportsMap[key] = {
      import: `./dist/${file}`,
      types: `./dist/${fileBaseName}.d.ts`,
    }; 
  }

  fs.writeFileSync(out, JSON.stringify(exportsMap, null, 2));
}
