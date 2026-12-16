import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

function readJsonBody(req) {
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        resolve({});
      }
    });
  });
}

function localVercelApiPlugin(env) {
  return {
    name: 'local-vercel-api',
    configureServer(server) {
      Object.entries(env).forEach(([key, value]) => {
        if (process.env[key] === undefined) {
          process.env[key] = value;
        }
      });

      server.middlewares.use(async (req, res, next) => {
        const cleanPath = (req.url || '').split('?')[0];

        if (!cleanPath.startsWith('/api/')) {
          return next();
        }

        const apiRoot = path.resolve(process.cwd(), 'api');
        const apiRootWithSep = apiRoot.endsWith(path.sep) ? apiRoot : `${apiRoot}${path.sep}`;
        const relativePath = cleanPath.replace(/^\/api\//, '');
        const hasPrivateSegment = relativePath.split('/').some((seg) => seg.startsWith('_'));
        const filePath = path.resolve(apiRoot, `${relativePath}.js`);

        if (hasPrivateSegment || !filePath.startsWith(apiRootWithSep) || !fs.existsSync(filePath)) {
          res.statusCode = 404;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: `Rota ${cleanPath} não encontrada` }));
          return;
        }

        try {
          req.body = ['POST', 'PUT', 'PATCH'].includes(req.method)
            ? await readJsonBody(req)
            : {};

          const vercelRes = {
            statusCode: 200,
            setHeader: (k, v) => res.setHeader(k, v),
            status(code) {
              this.statusCode = code;
              res.statusCode = code;
              return this;
            },
            json(payload) {
              if (!res.headersSent) {
                res.statusCode = this.statusCode;
                res.setHeader('Content-Type', 'application/json');
              }
              res.end(JSON.stringify(payload));
              return this;
            },
            send(payload) {
              if (!res.headersSent) res.statusCode = this.statusCode;
              res.end(typeof payload === 'string' ? payload : JSON.stringify(payload));
              return this;
            }
          };

          delete require.cache[require.resolve(filePath)];
          const handler = require(filePath);
          await handler(req, vercelRes);
        } catch (err) {
          console.error(`Erro local em ${cleanPath}:`, err);
          if (!res.headersSent) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: err.message || 'Erro interno no servidor local' }));
          }
        }
      });
    }
  };
}

function minifyPublicJsonPlugin() {
  return {
    name: 'minify-public-json',
    apply: 'build',
    closeBundle() {
      const distDir = path.resolve(process.cwd(), 'dist');
      for (const fileName of ['GameEconomyData.json', 'LocalizationPortuguese.json']) {
        const targetPath = path.join(distDir, fileName);
        if (!fs.existsSync(targetPath)) continue;
        try {
          const parsed = JSON.parse(fs.readFileSync(targetPath, 'utf8'));
          fs.writeFileSync(targetPath, JSON.stringify(parsed));
        } catch (err) {
          console.warn(`Aviso: não foi possível minificar ${fileName} no build:`, err.message);
        }
      }
    }
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [tailwindcss(), react(), localVercelApiPlugin(env), minifyPublicJsonPlugin()],
    envPrefix: 'VITE_',
    server: {
      port: 3000,
      open: true
    },
    build: {
      outDir: 'dist',
      sourcemap: false,
      rolldownOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            if (id.includes('@supabase')) return 'supabase-vendor';
            if (id.includes('/react/') || id.includes('\\react\\') || id.includes('react-dom') || id.includes('scheduler')) {
              return 'react-vendor';
            }
            return undefined;
          },
          minify: {
            compress: {
              dropConsole: true,
              dropDebugger: true
            }
          }
        }
      }
    }
  };
});