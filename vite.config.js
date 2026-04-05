import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('@monaco-editor') || id.includes('monaco-editor')) {
              return 'editor';
            }

            if (id.includes('firebase')) {
              return 'firebase';
            }

            if (id.includes('react') || id.includes('scheduler')) {
              return 'react-vendor';
            }
          }

          return undefined;
        },
      },
    },
  },
});
