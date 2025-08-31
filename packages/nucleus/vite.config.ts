import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { patchCssModules } from "vite-css-modules";
import postcssMixins from "postcss-mixins";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  test: {
    setupFiles: ["./src/common/test/setup.ts"],
  },
  css: {
    postcss: {
      plugins: [postcssMixins],
    },
  },
  plugins: [patchCssModules(), react()],
  server: {
    port: 3001, // must be a port other than 5173
    host: true,
    watch: {
      usePolling: true,
    },
  },
  esbuild: {
    supported: {
      'top-level-await': true //browsers can handle top-level-await features
    },
  },
  build: {
    emptyOutDir: false,
    outDir: "./dist",
    minify: mode === "production",
    rollupOptions: {
      output: {
        assetFileNames: "[ext]/[name][extname]",
        chunkFileNames: "[chunks]/[name].[hash].js",
        entryFileNames: "index.js",
      },
    },
  },
}));
