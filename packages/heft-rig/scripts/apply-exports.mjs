import fs from "node:fs";
import path from "node:path";

export function applyExports(packageRoot = process.cwd()) {
  const pkg = JSON.parse(
    fs.readFileSync(path.resolve(packageRoot, "package.json"), "utf8"),
  );
  const exportsMap = JSON.parse(
    fs.readFileSync(
      path.resolve(packageRoot, "dist/exports.generated.json"),
      "utf8",
    ),
  );

  pkg.exports = exportsMap;

  fs.writeFileSync(
    path.resolve(packageRoot, "package.json"),
    JSON.stringify(pkg, null, 2),
  );
}
