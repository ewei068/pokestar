import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { createServer } from '../../../web/node_modules/vite/dist/node/index.js';

const root = fileURLToPath(new URL('.', import.meta.url));
const web = resolve(root, '../../../web');
const sprites = resolve(root, '../../../media/images/sprites');
const modules = resolve(web, 'node_modules');

const server = await createServer({
  root,
  configFile: false,
  publicDir: resolve(web, 'public'),
  cacheDir: resolve(modules, '.vite-ultimate-cutin'),
  esbuild: { jsx: 'automatic' },
  resolve: {
    alias: {
      react: resolve(modules, 'react'),
      'react-dom': resolve(modules, 'react-dom'),
      '@web': resolve(web, 'src'),
      '@sprites': sprites,
    },
  },
  server: {
    host: '127.0.0.1',
    port: Number(process.argv[2] || 5249),
    strictPort: true,
    fs: { allow: [root, resolve(web, 'src'), resolve(web, 'public'), modules, sprites] },
  },
});
await server.listen();
server.printUrls();
