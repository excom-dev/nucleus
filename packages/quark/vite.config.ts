import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: './src/index.ts', // Main entry point
      },
      output: {
        manualChunks: (id) => {
          if (id.includes('dev.ts')) {
            return 'dev'; // Separate chunk for dev.ts
          }
        },
      },
    },
  },
});