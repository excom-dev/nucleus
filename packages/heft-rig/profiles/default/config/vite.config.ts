import postcssPresetEnv from "postcss-preset-env";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "vite";
import { patchCssModules } from "vite-css-modules";
import postcssMixins from "postcss-mixins";

export default defineConfig(({ mode }) => {
  const pkgPath = resolve(process.cwd(), "package.json");
  const external: string[] = [];
  let isMonolithicBundle = false;
  if (existsSync(pkgPath)) {
    const pkg = JSON.parse(readFileSync(pkgPath, "utf-8"));
    isMonolithicBundle = pkg?.name === "@excom-dev/nucleus-uikit";
    external.push(
      ...Object.keys(pkg.dependencies || {}),
      ...Object.keys(pkg.peerDependencies || {})
    );
  }

  const entryPath = process.env.RIG_ENTRY;
  const entryName = process.env.RIG_ENTRY_NAME || "index";
  const entryType = process.env.RIG_ENTRY_TYPE || "ts";
  const isCssEntry = entryType === "css";
  const input = entryPath && isCssEntry ? entryPath : undefined;
  const emptyOutDir = process.env.RIG_EMPTY_OUT_DIR === "true";
  const shouldInlineDeps = isMonolithicBundle && !isCssEntry;
  const shouldDisableCssSplit = shouldInlineDeps;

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
    plugins: [patchCssModules()],
    server: {
      port: 3001, // must be a port other than 5173
      host: true,
      watch: {
        usePolling: true,
        // leave default ignored (node_modules), or explicitly:
        ignored: ["**/node_modules/**"],
      },
    },
    build: {
      cssCodeSplit: !shouldDisableCssSplit,
      sourcemap: true,
      emptyOutDir,
      outDir: "./dist",
      // Always minify JS output for build artifacts.
      minify: isCssEntry ? false : "esbuild",
      lib:
        entryPath && !isCssEntry
          ? {
              entry: entryPath,
              formats: ["es"],
              fileName: entryName,
            }
          : undefined,
      rollupOptions: {
        input,
        external: shouldInlineDeps ? [] : external,
        preserveEntrySignatures: "exports-only",
        output: {
          format: "es",
          inlineDynamicImports: shouldInlineDeps,
          assetFileNames: (assetInfo) =>
            assetInfo.name?.endsWith(".css")
              ? `${entryName}.css`
              : "[name][extname]",
          entryFileNames: "[name].js",
          chunkFileNames: "[name].js",
          manualChunks: shouldInlineDeps ? undefined : () => null,
        },
      },
      chunkSizeWarningLimit: 5000, // Increase the limit to 1000 kB
    },
  };
});

