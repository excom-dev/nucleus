import postcssPresetEnv from "postcss-preset-env";
import { existsSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "vite";
import { patchCssModules } from "vite-css-modules";
import postcssMixins from "postcss-mixins";
import { transform } from "esbuild";

export default defineConfig(({ mode }) => {
  const entryPath = process.env.RIG_ENTRY;
  const entryName = process.env.RIG_ENTRY_NAME || "index";
  const entryType = process.env.RIG_ENTRY_TYPE || "ts";
  const isCssEntry = entryType === "css";

  const pkgPath = resolve(process.cwd(), "package.json");
  const external: string[] = [];
  const isUMDBuild = mode === "umd" && !isCssEntry;
  if (existsSync(pkgPath)) {
    const pkg = JSON.parse(readFileSync(pkgPath, "utf-8"));
    external.push(
      ...Object.keys(pkg.dependencies || {}),
      ...Object.keys(pkg.peerDependencies || {})
    );
  }

  const input = entryPath && isCssEntry ? entryPath : undefined;
  const emptyOutDir = process.env.RIG_EMPTY_OUT_DIR === "true";
  const shouldDisableCssSplit = isUMDBuild;
  console.log("entryName--->", entryName);
  console.log("entryPath--->", entryPath);
  console.log("entryType--->", entryType);
  console.log("isCssEntry--->", isCssEntry);
  console.log("input--->", input);
  console.log("emptyOutDir--->", emptyOutDir);
  console.log("isUMDBuild--->", isUMDBuild);
  console.log("shouldDisableCssSplit--->", shouldDisableCssSplit);
  return {
    test: {
      environment: "happy-dom",
      setupFiles: ["./setup.ts"],
      coverage: {
        provider: "v8",
        reporter: ["text", "json", "json-summary", "html"],
        reportsDirectory: "./coverage",
      },
    },
    css: {
      postcss: {
        plugins: [
          postcssMixins,
          postcssPresetEnv({
            stage: 3,
            features: {
              "nesting-rules": true,
            },
            warnForUnsupportedFeatures: false, // Suppress warnings
          }),
        ],
      },
    },
    server: {
      port: 3001, // must be a port other than 5173
      host: true,
      watch: {
        usePolling: true,
        // leave default ignored (node_modules), or explicitly:
        ignored: ["**/node_modules/**"],
      },
    },
    plugins: [minifyEs()],
    build: {
      cssCodeSplit: !shouldDisableCssSplit,
      sourcemap: true,
      emptyOutDir: false,
      outDir: "./dist",
      // Always minify JS output for build artifacts.
      minify: false,
      lib:
        entryPath && !isCssEntry
          ? {
              entry: entryPath,
              formats: isUMDBuild ? ["umd"] : ["es", "esm"],
              name: entryName,
              fileName: (format) =>
                ({
                  es: `${entryName}.js`,
                  esm: `${entryName}.min.js`,
                  umd: `${entryName}.umd.min.js`,
                })[format],
            }
          : undefined,
      rollupOptions: {
        input,
        external: isUMDBuild ? [] : external,
        preserveEntrySignatures: "exports-only",
        output: {
          // should be false only for umd
          inlineDynamicImports: isUMDBuild,
          assetFileNames: (assetInfo) =>
            assetInfo.name?.endsWith(".css")
              ? `${entryName}.css`
              : "[name][extname]",
          chunkFileNames: "[name].js",
          // entryFileNames: "[name].[format].js",
          // chunkFileNames: "[name].js",
          manualChunks: isUMDBuild ? undefined : () => null,
        },
      },
    },
  };
});

function minifyEs() {
  // ... your other Vite config ...
  return {
    name: "post-build-minifier",
    apply: "build",
    async writeBundle(options, bundle) {
      for (const file of Object.keys(bundle)) {
        if (file.endsWith(".min.js")) {
          const filePath = `${options.dir}/${file}`;
          const code = readFileSync(filePath, "utf-8");
          const result = await transform(code, { minify: true });
          writeFileSync(filePath, result.code, "utf-8");
        }
      }
    },
  };
}
