import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: '/pantheon-danmaku/',
  plugins: [react()],
  server: {
    port: 5174,
  },
});
