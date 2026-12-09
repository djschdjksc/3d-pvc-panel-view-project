import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';

function serveDesignImages(): Plugin {
  const rawDir = path.resolve(__dirname, 'desgin images');
  const mimeTypes: Record<string, string> = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
  };

  return {
    name: 'serve-design-images',
    configureServer(server) {
      server.middlewares.use('/design-images', (req, res, next) => {
        if (!req.url) return next();
        const relPath = decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '');
        const filePath = path.resolve(rawDir, relPath);

        if (!filePath.startsWith(rawDir)) {
          res.statusCode = 403;
          res.end('Forbidden');
          return;
        }
        fs.stat(filePath, (err, stat) => {
          if (err || !stat.isFile() || stat.size === 0) return next();
          const ext = path.extname(filePath).toLowerCase();
          res.setHeader('Content-Type', mimeTypes[ext] || 'application/octet-stream');
          res.setHeader('Cache-Control', 'public, max-age=300');
          fs.createReadStream(filePath).pipe(res);
        });
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), serveDesignImages()],
  server: {
    port: 5173,
    open: false,
    watch: {
      ignored: ['**/tools/**', '**/desgin_images_hd/**', '**/desgin images/**'],
    },
  },
});
