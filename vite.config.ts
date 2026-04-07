import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: '/ai-powered-all-in-one-smart-code-editor/',
  plugins: [react()],
  server: {
    port: 5173,
  },
});
