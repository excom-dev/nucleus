import { defineConfig } from "vite";

// https://vitejs.dev/config/
export default defineConfig({
  server: {
    port: 5173,
    host: true,
    watch: {
      // Watch files in node_modules/@excom-dev (workspace packages)
      ignored: ['!**/node_modules/@excom-dev/**']
    },
  },
  optimizeDeps: {
    // Force Vite to include workspace dependencies for HMR
    exclude: ['@excom-dev/nucleus']
  },
  build: {
    sourcemap: true,
    outDir: "./dist",
  },
});
