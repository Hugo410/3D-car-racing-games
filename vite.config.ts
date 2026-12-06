import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Chemins relatifs : fonctionne à la racine comme sous /3D-car-racing-games/ (GitHub Pages).
  base: './',
  server: { host: '0.0.0.0', port: 3000, strictPort: true },
  build: { chunkSizeWarningLimit: 1600 },
});
