/// <reference types="vitest" />
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';

function superAdminDevRewritePlugin() {
  return {
    name: 'super-admin-dev-rewrite',
    configureServer(server: any) {
      server.middlewares.use((req: any, _res: any, next: () => void) => {
        if (req.url && (req.url === '/super-admin' || req.url.startsWith('/super-admin/'))) {
          const queryIdx = req.url.indexOf('?');
          const query = queryIdx !== -1 ? req.url.slice(queryIdx) : '';
          req.url = `/super-admin.html${query}`;
        }
        next();
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname, '');
  const port = Number(env.VITE_PORT) || 5173;
  const apiProxyTarget = env.VITE_API_PROXY_TARGET || 'http://localhost:8000';

  return {
    plugins: [react(), tailwindcss(), superAdminDevRewritePlugin()],
    resolve: {
      alias: [
        { find: '@client', replacement: path.resolve(import.meta.dirname, 'client/src') },
        { find: './client', replacement: path.resolve(import.meta.dirname, 'client') },
        { find: '../../client', replacement: path.resolve(import.meta.dirname, 'client') },
        { find: '../../../client', replacement: path.resolve(import.meta.dirname, 'client') },
        { find: /^react$/, replacement: path.resolve(import.meta.dirname, 'node_modules/react') },
        { find: /^react\/(.*)$/, replacement: path.resolve(import.meta.dirname, 'node_modules/react/$1') },
        { find: /^react-dom$/, replacement: path.resolve(import.meta.dirname, 'node_modules/react-dom') },
        { find: /^react-dom\/(.*)$/, replacement: path.resolve(import.meta.dirname, 'node_modules/react-dom/$1') },
        { find: /^zustand$/, replacement: path.resolve(import.meta.dirname, 'node_modules/zustand') },
        { find: /^zustand\/(.*)$/, replacement: path.resolve(import.meta.dirname, 'node_modules/zustand/$1') },
        { find: /^lucide-react$/, replacement: path.resolve(import.meta.dirname, 'node_modules/lucide-react') },
        { find: /^lucide-react\/(.*)$/, replacement: path.resolve(import.meta.dirname, 'node_modules/lucide-react/$1') },
      ],
      dedupe: ['react', 'react-dom', 'zustand', 'lucide-react'],
    },
    server: {
      port,
      proxy: {
        '/api': {
          target: apiProxyTarget,
          changeOrigin: true,
        },
      },
    },
    build: {
      chunkSizeWarningLimit: 1500,
      rollupOptions: {
        input: {
          main: path.resolve(import.meta.dirname, 'index.html'),
          superAdmin: path.resolve(import.meta.dirname, 'super-admin.html'),
        },
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) {
              return undefined;
            }
            if (id.includes('heic2any')) {
              return 'vendor-heic';
            }
            if (id.includes('xlsx')) {
              return 'vendor-excel';
            }
            if (id.includes('jspdf') || id.includes('pptxgenjs') || id.includes('html2canvas')) {
              return 'vendor-export';
            }
            if (id.includes('@xyflow') || id.includes('@dagrejs')) {
              return 'vendor-diagram';
            }
            return undefined;
          },
        },
      },
    },
    test: {
      globals: true,
      environment: 'jsdom',
      setupFiles: './src/test/setup.ts',
      include: ['src/**/__tests__/**/*.{test,spec}.{ts,tsx}'],
      exclude: ['client/**', 'node_modules/**', 'dist/**'],
      coverage: {
        provider: 'v8',
        reporter: ['text', 'json', 'html'],
        include: ['src/**'],
        exclude: [
          'client/**',
          'src/**/__tests__/**',
          'src/test/**',
          'src/types/**',
          '**/*.d.ts',
          '**/*.css',
        ],
        thresholds: {
          lines: 100,
          functions: 100,
          branches: 100,
          statements: 100,
        },
      },
    },
  };
});
