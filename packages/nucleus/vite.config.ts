import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { patchCssModules } from "vite-css-modules";
import postcssMixins from "postcss-mixins";
import postcssPresetEnv from "postcss-preset-env";
import { resolve } from "path";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  test: {
    setupFiles: ["./src/test/setup.ts"],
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
  plugins: [patchCssModules(), react()],
  resolve: {
    alias: [
      { find: "@excom-dev/quark", replacement: resolve(__dirname, "../quark/src/index.ts") },
    ],
  },
  server: {
    port: 3001, // must be a port other than 5173
    host: true,
    watch: {
      usePolling: true,
    },
  },
  build: {
    sourcemap: true,
    emptyOutDir: false,
    outDir: "./dist",
    minify: mode === "production",
    rollupOptions: {
      output: {
        assetFileNames: "[ext]/[name][extname]",
        chunkFileNames: "chunks/[name].[hash].js",
        entryFileNames: "index.js",
      },
    },
    chunkSizeWarningLimit: 5000, // Increase the limit to 1000 kB
  },
}));
