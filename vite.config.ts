import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import dotenv from 'dotenv';
import { resolve } from 'path';
import { mkdirSync, writeFileSync } from 'fs';

dotenv.config({ path: resolve(__dirname, '.env.local') });
dotenv.config({ path: resolve(__dirname, '.env') });

const APP_BUILD_ID = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

function versionManifestPlugin(buildId: string): Plugin {
  return {
    name: 'version-manifest-plugin',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url?.split('?')[0] === '/version.json' && req.method === 'GET') {
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json');
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          res.end(JSON.stringify({ buildId }));
          return;
        }
        next();
      });
    },
    writeBundle() {
      const distDir = resolve(__dirname, 'dist');
      mkdirSync(distDir, { recursive: true });
      writeFileSync(
        resolve(distDir, 'version.json'),
        JSON.stringify({ buildId }, null, 2),
        'utf8'
      );
    },
  };
}

function enhanceVercelResponse(res: any) {
  if (typeof res.status !== 'function') {
    res.status = (code: number) => {
      res.statusCode = code;
      return res;
    };
  }
  if (typeof res.json !== 'function') {
    res.json = (data: unknown) => {
      if (!res.getHeader('Content-Type')) {
        res.setHeader('Content-Type', 'application/json');
      }
      res.end(JSON.stringify(data));
      return res;
    };
  }
  if (typeof res.send !== 'function') {
    res.send = (body: unknown) => {
      res.end(body);
      return res;
    };
  }
  return res;
}

const API_ROUTE_MAP: Array<{ match: (path: string) => boolean; loader: () => Promise<any> }> = [
  { match: (p) => p === '/api/auth', loader: () => import('./api/auth.js') },
  { match: (p) => p === '/api/portfolio', loader: () => import('./api/portfolio.js') },
  { match: (p) => p === '/api/profile', loader: () => import('./api/profile.js') },
  { match: (p) => p === '/api/contact', loader: () => import('./api/contact.js') },
  { match: (p) => p === '/api/messages' || p.startsWith('/api/messages/'), loader: () => import('./api/messages.js') },
  { match: (p) => p === '/api/projects' || p.startsWith('/api/projects/'), loader: () => import('./api/projects.js') },
  { match: (p) => p === '/api/admin-sessions', loader: () => import('./api/admin-sessions.js') },
  { match: (p) => p === '/api/og-image', loader: () => import('./api/og-image.js') },
  { match: (p) => p === '/api/cv-pdf', loader: () => import('./api/cv-pdf.js') },
];

function supabaseBackendPlugin(): Plugin {
  return {
    name: 'supabase-backend-plugin',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const rawUrl = req.url || '/';
        const urlObj = new URL(rawUrl, 'http://localhost');
        const pathname = urlObj.pathname;

        const entry = API_ROUTE_MAP.find((r) => r.match(pathname));
        if (!entry) {
          next();
          return;
        }

        try {
          (req as any).query = Object.fromEntries(urlObj.searchParams.entries());
          enhanceVercelResponse(res);
          const mod = await entry.loader();
          await mod.default(req, res);
        } catch (err) {
          console.error('Dev API handler error:', err);
          if (!res.writableEnded) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: 'Internal server error' }));
          }
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), supabaseBackendPlugin(), versionManifestPlugin(APP_BUILD_ID)],
  define: {
    __APP_BUILD_ID__: JSON.stringify(APP_BUILD_ID),
  },
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
      '@shared': resolve(__dirname, 'src/shared'),
      '@modules': resolve(__dirname, 'src/modules'),
    },
  },
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        admin: resolve(__dirname, 'admin.html'),
      },
    },
  },
  server: {
    port: 3000,
    open: false,
  },
});
