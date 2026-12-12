import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig(({ mode }) => ({
  base: mode === 'production' ? '/AI-pokemon/' : '/',
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    host: true,
    watch: {
      // 忽略 800+ 本地静态宝可梦素材文件的监听，避免 Windows 下 Vite 卡死
      ignored: ['**/public/assets/**', '**/dist/**'],
    },
  },
}));
