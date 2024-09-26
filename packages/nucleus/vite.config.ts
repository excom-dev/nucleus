import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  server: {
    port: 3001, // must be a port other than 5173
    host: true,
    watch: {
      usePolling: true,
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
