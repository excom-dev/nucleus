import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

export async function applyExports(packageRoot = process.cwd()) {
  const pkg = JSON.parse(
    await readFile(path.resolve(packageRoot, "package.json"), "utf8"),
  );
  const exportsMap = JSON.parse(
    await readFile(
      path.resolve(packageRoot, "dist/exports.generated.json"),
      "utf8",
    ),
  );

  pkg.exports = exportsMap;

  await writeFile(
    path.resolve(packageRoot, "package.json"),
    JSON.stringify(pkg, null, 2),
  );
}
