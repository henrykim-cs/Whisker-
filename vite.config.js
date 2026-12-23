import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Relative paths, so the build works at any address: a Wix site, a subfolder, anywhere.
  base: './',
  build: { chunkSizeWarningLimit: 900 },
});
