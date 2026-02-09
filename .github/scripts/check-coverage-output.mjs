import fs from "node:fs";
import path from "node:path";

const packagesDir = "packages";
let hasCoverage = false;

async function main() {
  try {
    await fs.promises.access(packagesDir);
    const entries = await fs.promises.readdir(packagesDir, {
      withFileTypes: true
    });

    const checks = entries
      .filter((entry) => entry.isDirectory())
      .map(async (entry) => {
        const coverageDir = path.join(packagesDir, entry.name, "coverage");
        try {
          const items = await fs.promises.readdir(coverageDir);
          return items.length > 0;
        } catch (error) {
          if (error && error.code !== "ENOENT") {
            throw error;
          }
          return false;
        }
      });

    const results = await Promise.all(checks);
    hasCoverage = results.some(Boolean);
  } catch (error) {
    if (!error || error.code !== "ENOENT") {
      throw error;
    }
  }

  await fs.promises.appendFile(
    process.env.GITHUB_OUTPUT,
    `has_coverage=${hasCoverage ? "true" : "false"}\n`
  );
  console.log(`has_coverage=${hasCoverage}`);
}

await main();
