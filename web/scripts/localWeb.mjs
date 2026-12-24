// Run from the repository root. Keep Discord gateway and scheduled bot jobs off.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { once } from 'node:events';

const require = createRequire(new URL('../../package.json', import.meta.url));
const site = 'http://localhost:5173';
const callback = 'http://localhost:3000/api/auth/discord/callback';
const host = '127.0.0.1';

function checkCheckout() {
  const listeners = spawnSync('lsof', ['-nP', '-iTCP:3000', '-iTCP:5173', '-sTCP:LISTEN', '-Fp'], { encoding: 'utf8' });
  if (listeners.error) {
    console.warn('lsof unavailable. Verify the server checkout separately.');
    return;
  }
  const pids = [...listeners.stdout.matchAll(/^p(\d+)$/gm)].map(match => match[1]);
  if (!pids.length) return;
  const owners = spawnSync('lsof', ['-a', '-p', pids.join(','), '-d', 'cwd', '-Fn'], { encoding: 'utf8' });
  for (const [, dir] of owners.stdout.matchAll(/^n(.+)$/gm)) {
    if (dir !== process.cwd() && dir !== process.cwd() + '/web') {
      throw Error('Another checkout or process owns a development port: ' + dir);
    }
  }
}

async function check() {
  const get = path => fetch(site + path, {
    headers: { Accept: path === '/' ? 'text/html' : 'application/json' }, redirect: 'manual', signal: AbortSignal.timeout(5000),
  });
  const page = await get('/');
  if (!page.ok || !(await page.text()).includes('/src/main.tsx')) throw Error('Expected the Pokestar Vite app on localhost:5173.');
  const me = await get('/api/me');
  if (me.status !== 401 || (await me.json()).error !== 'login_required') {
    throw Error('The page loads but /api/me did not return the signed-out response. Check the API on port 3000.');
  }
  const login = await get('/api/auth/discord/login');
  if (!login.ok) throw Error('Discord login initiation failed (HTTP ' + login.status + ').');
  const url = new URL((await login.json()).authorizationUrl);
  if (url.origin !== 'https://discord.com' || url.searchParams.get('redirect_uri') !== callback) {
    throw Error('Discord login is targeting the wrong callback. Restart the localhost API.');
  }
  console.log(site + ' — page, proxied API and Discord login URL verified. Sign-in was not performed.');
}

async function start() {
  const shared = spawnSync('git', ['config', '--local', '--get', 'pokestar.webEnv'], { encoding: 'utf8' });
  const file = process.env.POKESTAR_WEB_ENV || (existsSync('.env') ? '.env' : shared.stdout?.trim());
  if (!file || !existsSync(file)) throw Error('Missing local API settings. See web/README.md → Local development for shared worktree setup.');
  const config = require('dotenv').parse(readFileSync(file));
  if (config.STAGE !== 'ALPHA' || !/^mongodb:\/\/(localhost|127\.0\.0\.1):\d+$/.test(config.MONGODB_URL)) {
    throw Error('Desktop development requires STAGE=ALPHA and a local MongoDB host and port.');
  }
  if (!config.CLIENT_ID || !config.DISCORD_CLIENT_SECRET) throw Error('Missing Discord OAuth settings. Check the selected development env file.');

  // Pass only the API settings to the backend. Ignore LAN settings for this run.
  for (const key of ['STAGE', 'MONGODB_URL', 'DURABLE_BATTLES_ENABLED', 'DURABLE_RAIDS_ENABLED']) {
    process.env[key] = config[key] || 'false';
  }
  const express = require('express');
  const app = express();
  require('./src/battle/data/initialize').initialize();
  require('./src/services/quest').registerAllQuestListeners();
  const { createMongoBattleApi } = require('./src/web/createMongoBattleApi');
  app.use(express.json());
  app.use('/api', await createMongoBattleApi({
    CLIENT_ID: config.CLIENT_ID, DISCORD_CLIENT_SECRET: config.DISCORD_CLIENT_SECRET,
    WEB_SITE_ORIGIN: site, WEB_DISCORD_REDIRECT_URI: callback,
  }));
  const api = app.listen(3000, host);
  await once(api, 'listening');

  Object.assign(process.env, {
    WEB_DEV_HOST: host, WEB_DEV_API_TARGET: 'http://127.0.0.1:3000',
    WEB_DEV_TLS_CERT: '', WEB_DEV_TLS_KEY: '', WEB_BASE_PATH: '/', VITE_API_ORIGIN: '',
  });
  const { createServer } = await import('vite');
  const vite = await createServer({ root: 'web', server: { host, strictPort: true } });
  await vite.listen();
  await check();
}

try {
  checkCheckout();
  if (process.argv.includes('--check')) await check();
  else await start();
} catch (error) {
  console.error(error.message, error.cause?.code || '');
  console.error('Check dependencies, local MongoDB and the owners of ports 3000 and 5173. See web/README.md.');
  process.exit(1);
}
