import { readdir, writeFile } from "node:fs/promises";
import path from "node:path";

const EXPORTED_EXTENSIONS = [".js", ".map", ".d.ts", ".css"];

export async function buildExports(packageRoot = process.cwd()) {
  const dist = path.resolve(packageRoot, "dist");
  const out = path.resolve(packageRoot, "dist/exports.generated.json");

  const exportsMap = {};

  for (const file of await readdir(dist)) {
    if (!EXPORTED_EXTENSIONS.some((ext) => file.endsWith(ext))) continue;
    const baseName = path.basename(file, ".js");

    const typesObj = file.endsWith(".js")
      ? { types: `./dist/${baseName.split(".")[0]}.d.ts` }
      : {};

    const possibleExportPaths = ["", "dist/"];

    possibleExportPaths.forEach((possibleExportPath) => {
      const key = `./${possibleExportPath}${baseName}`;
      if (file.endsWith(".js") && baseName === "index") {
        exportsMap["."] = {
          import: `./dist/${file}`,
          ...typesObj,
        };
      }
  
      exportsMap[key] = {
        import: `./dist/${file}`,
        ...typesObj,
      }; 
  
      if (file.endsWith(".js")) {
        exportsMap[`${key}.js`] = {
          import: `./dist/${file}`,
          ...typesObj,
        };
      }
  
    });
  }

  await writeFile(out, JSON.stringify(exportsMap, null, 2));
}
