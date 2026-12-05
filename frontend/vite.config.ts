import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // Allow the dev server to be reached from outside the local machine
    // (e.g. sandbox previews) without breaking localhost development.
    host: true,
  },
});
