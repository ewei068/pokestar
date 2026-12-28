# Pokestar web battler

The web app is a static React/Vite client. Express on the bot host handles
Discord login, sessions, battle actions, and the display catalog.

Production operations for `play.pokestar.games` and `api.pokestar.games` are in
the [deployment runbook](../runbook.md), including Node/NVM, MongoDB/PM2 startup,
HTTPS, Pages publishing and the missing-API-flag CORS diagnosis.

## Local development

For the desktop app with real sign-in and saved progress, run from the
**primary checkout root**. Use the Node version in `.nvmrc` (`nvm use`).
Install missing dependencies with `npm ci` and `npm ci --prefix web`.
Check for symlinked dependency directories first to avoid replacing another
worktree's dependencies. Local MongoDB must be running.

```sh
npm run dev:web -- --check
# If stopped, run in a long-lived terminal and leave it running
npm run dev:web
```

Open http://localhost:5173/. The launcher serves Vite and the real Express
API on loopback without starting the Discord bot. It overrides LAN HTTPS
settings for this process only. It checks the page, proxied signed-out
`/api/me` (401 with `login_required`) and the Discord login URL with callback
`http://localhost:3000/api/auth/discord/callback`. This callback must be
registered with Discord. These checks do not complete sign-in or exercise
writes. The app uses the existing local Pokestar database.

- Settings come from `POKESTAR_WEB_ENV`, then the checkout's root `.env`,
  then the shared path from `git config --local --get pokestar.webEnv`.
  Use an absolute path to a trusted local development file with `STAGE=ALPHA`,
  `MONGODB_URL=mongodb://127.0.0.1:27017` (or localhost), `CLIENT_ID` and
  `DISCORD_CLIENT_SECRET`. Keep secrets outside version control.
- To share a known working file with sibling worktrees, run
  `git config --local pokestar.webEnv "$PWD/.env"` in its checkout once.
  Only the path is stored. Update the path before retiring that checkout.
  Check this setting before assuming credentials are missing.
- If a port is busy, inspect `lsof -nP -iTCP:3000 -iTCP:5173 -sTCP:LISTEN`
  and `lsof -a -p PID -d cwd`. Reuse a healthy pair from the right checkout.
  For a restart, stop only identified Pokestar development processes. Restart
  after backend edits. Keep the registered ports. Recheck from a second shell.
- For full Discord bot testing use the bot setup from `.env.in` with
  `WEB_BATTLER_ENABLED=true`, `WEB_SITE_ORIGIN=http://localhost:5173` and
  `WEB_DISCORD_REDIRECT_URI` set to the registered callback above. Run the
  bot instead of the desktop launcher, then `npm run dev --prefix web`
  with matching Vite settings.

For a visual review of the production battle screen without login, open
`http://localhost:5173/?previewBattle=1` while Vite runs. The story bar has
stable links for ready, area targeting, status and effects, NPC waiting, move
playback, completed, and dense/missing-art states. For example,
`http://localhost:5173/?previewBattle=1&story=playback` opens the event story
with a Replay action control. Stories use local display fixtures and never
submit server actions. In a live battle, select a move and hover or focus a
target to preview all pattern tiles. Mouse and keyboard activation use it
directly. Touch and pen taps preview first; Confirm or a second tap on the same
primary target uses the move. Tapping another target updates the preview.
Cancel returns to inspection. On narrow screens, targeting uses floating
controls beside the collapse/expand arrow.

Start web-battler work with the [effort overview](../docs/efforts/web-battler.md).
The [UI guide](../docs/web-ui-style-guide.md) owns visual direction and
[copy voice](../docs/web-ui-style-guide.md#copy-voice), including the author's
approved examples and game-style battle narration. Repeated battle interface
wording lives in `src/battles/copy.ts`; event narration and short cues live in
`src/battles/eventPresentation.ts`. The
[architecture guide](../docs/web-client-architecture.md) explains these boundaries.
`web/AGENTS.md` points agents to the guidance when editing screens or copy.
Story data lives in `src/battles/dev/battleStories.ts`;
add scenarios there when a UI state needs repeatable review. Component tests
exercise interactions through React Testing Library. Story tests check fixture
contracts rather than recording markup or pixel snapshots.

The accepted [desktop annotation batch](../docs/verification/widescreen-polish/README.md)
and [mobile follow-up](../docs/verification/mobile-polish/README.md) retain the
behavior checks and remaining live-device/backend verification. Restart the
bot/backend and reload the page to load new trainer labels and forced-skip
progression; Vite hot reload alone updates only the client.

Durable battle starts also need `DURABLE_BATTLES_ENABLED=true`. Keep the
separate raid flag off until the remaining raid cutover work is complete.

## Pokémon item and nature changes

From an inspected Pokémon, open Train and use the **Item & nature** tab. Held
selection/removal applies directly; selecting a nature previews all six stats,
and Change nature uses one Mint. Bag Mint/Equip instead opens the active party
and asks for confirmation. An uncertain result requires an explicit refresh;
the client never resends the change automatically.

The API provides `GET /api/player/pokemon/:id/build`,
`POST /api/player/pokemon/:id/nature` and
`POST /api/player/pokemon/:id/held-item`. These use the authenticated actor and
existing read/action quotas; the backend owns previews, stock and persistence.
See [local acceptance](../docs/verification/nature-held-items-2026-11-08.md) for
verification and the existing cross-document reliability limits.

### Vite cache recovery

If the page is blank or Vite reports a missing optimized chunk or an outdated
dependency, check the browser's failed module requests. The launcher checks
the HTML and API, so it can pass when a browser still has an old module URL.
Use the feature checkout's Node version from `.nvmrc` and the registered
`http://localhost:5173/` address. Hard-refresh the tab (⌘ Shift R on macOS).

Vite uses `web/.cache/vite` in each checkout. This keeps the generated files
separate when `web/node_modules` points to a sibling worktree. If the error
persists, verify the server's working directory and stop that checkout's
launcher. From the feature root, move only its generated cache aside and
restart the paired app and API.

```sh
mv web/.cache/vite "$(mktemp -d)/vite"
npm run dev:web
```

If the cache is absent, start the launcher directly. Leave shared dependencies
alone. From a second shell run `npm run dev:web -- --check`, then hard-refresh
and verify the page renders without failed JavaScript requests. A signed-out
browser should reach Discord sign-in. A signed-in browser should load the
existing trainer. Keep the launcher running.

## Local HTTPS and phone testing (macOS)

The phone and Mac use one HTTPS origin. Vite forwards `/api` to Node on loopback;
Node does not need a second LAN listener. A local certificate is trusted by your
own devices, and does not require a public hostname or router port forwarding.

1. Install [mkcert](https://github.com/FiloSottile/mkcert) with `brew install mkcert`,
   then run `mkcert -install` in your terminal. macOS may request your administrator
   password to install the development CA in its trust store.
2. From `web/`, generate a server certificate for localhost and your current
   Wi-Fi IP (replace `192.168.4.29` below with `ipconfig getifaddr en0`):

   ```sh
   mkdir -p .certs
   mkcert -cert-file .certs/dev-cert.pem -key-file .certs/dev-key.pem localhost 127.0.0.1 ::1 192.168.4.29
   chmod 600 .certs/dev-key.pem
   ```

3. Copy `web/.env.example` to `web/.env.local`, and set:

   ```dotenv
   WEB_DEV_HOST=192.168.4.29
   WEB_DEV_API_TARGET=http://127.0.0.1:3000
   WEB_DEV_TLS_CERT=.certs/dev-cert.pem
   WEB_DEV_TLS_KEY=.certs/dev-key.pem
   ```

   Paths are relative to `web/`. Both TLS settings are required for HTTPS; leaving
   both empty retains HTTP development. Keep `VITE_API_ORIGIN` unset. Port 5173
   is fixed by default and startup fails if occupied, so callbacks cannot silently
   move to a different port. Stop old Vite instances before restarting.

4. In the bot's root `.env`, set:

   ```dotenv
   HTTP_HOST=127.0.0.1
   WEB_SITE_ORIGIN=https://192.168.4.29:5173
   WEB_DISCORD_REDIRECT_URI=https://192.168.4.29:5173/api/auth/discord/callback
   ```

   Keep the existing Discord credentials and enable flags. Restart the bot to
   apply environment changes. `HTTP_HOST` is optional; leaving it unset preserves
   the existing Express binding for production/webhook deployments.

5. In the Discord application's OAuth2 redirects, add the exact HTTPS callback
   above. Keep existing localhost redirects. Start Vite with `npm run dev` in
   `web/` and sign in through `https://192.168.4.29:5173/` on the Mac.
6. To use an iPhone, transfer **only the public CA certificate**. For convenient
   AirDrop handling, convert it to a `.cer` file on the Mac:

   ```sh
   openssl x509 -in "$(mkcert -CAROOT)/rootCA.pem" -outform DER -out /tmp/pokestar-local-ca.cer
   open -R /tmp/pokestar-local-ca.cer
   ```

   AirDrop that file to the phone. Install its downloaded profile in Settings,
   then enable it under **General → About → Certificate Trust Settings**. See
   [Apple's certificate trust instructions](https://support.apple.com/en-us/102390).
   Open the same HTTPS address on the phone while connected to the same Wi-Fi.
   Never transfer `rootCA-key.pem` or the server's `dev-key.pem`.

The certificate directory and local env file are ignored by Git. Server TLS paths
and keys are not exposed as frontend environment variables. If the Mac's IP
changes, regenerate the server certificate with the new IP and update the host,
backend origins and Discord redirect. A router DHCP reservation avoids that churn.

### Optional one-off worktrees

Keep the certificate pair in the main checkout's ignored `web/.certs/` directory,
so removing a temporary worktree does not remove the certificates. In that
checkout's ignored `web/.env.local`, set `WEB_DEV_HOST` and `WEB_DEV_API_TARGET`
as above and use **absolute** paths for `WEB_DEV_TLS_CERT` and `WEB_DEV_TLS_KEY`.
Keep the key readable only by your user (`chmod 600`).

Only when a separate worktree is requested, link the shared web environment from its root:

```sh
POKESTAR_MAIN=/absolute/path/to/main/pokestar
ln -s "$POKESTAR_MAIN/web/.env.local" web/.env.local
npm run dev --prefix web
```

If the worktree already has `web/.env.local`, inspect it before replacing it;
keep a separate file when that worktree needs a different host, proxy or base
path. Symlinks and certificate paths stay local and ignored by Git. The linked
file shares web settings, while the backend still reads the worktree's root
`.env`; its site origin and OAuth callback must match the shared HTTPS address.
Vite reads `web/.env.local`, not the backend's root `.env`. Restart Vite after
changing the shared settings. Environment variables supplied on the launch
command override the file, so ordinary startup needs no inline TLS variables.

## Static build

### Runtime and HTTP limits

`.nvmrc` pins **Node 24.22.1** for local compatibility testing; its bundled npm
is 11.19.1. Run `nvm install && nvm use`, then `npm ci` at the repo root and
`npm ci --prefix web`. CI runs backend tests, client tests and the client build
on that version and temporarily on Node 18.20.4 for comparison. Node 18 is EOL;
the comparison lane is not a production recommendation. Node 24 is now running
on the VM; the [deployment record](../docs/verification/vm-https-2026-10-26.md)
records initial live checks. Broader MongoDB/mode/restart checks and formal
driver support remain open in the
[maintenance record](../docs/verification/runtime-rate-limits-2026-10-24.md).

API quotas use independent one-minute, in-memory buckets in one HTTP process:

| Traffic | Budget | Key |
| --- | --- | --- |
| All `/api` requests | 1,200 | Client IP |
| Login initiation | 40 | Client IP |
| OAuth callback | 40 | Client IP, separate from login |
| Battle list/detail reads, including HEAD | 240 | Authenticated Discord user |
| Battle actions, including invalid submissions | 60 | Authenticated Discord user |

OPTIONS is exempt; `/vote` is outside these browser quotas. Logout uses only
the general ceiling. Sessions and tabs for one Discord user share their battle
quota; users behind the same NAT have separate battle quotas. A 429 returns
`{"error":"rate_limited"}`, `Retry-After`, standard rate-limit headers and
`Cache-Control: no-store`. The allowed web origin can read `Retry-After`.
The client pauses battle polling during cooldown and never automatically retries
an action. Each process aggregates denied counts by bucket in its log once per
minute while denials occur, without request URLs, identities or credentials.
Restarting resets quotas. Multiple HTTP processes require a shared limiter store.

Trusting forwarding headers is **off by default**. For one local TLS reverse
proxy, set `HTTP_HOST=127.0.0.1` and `HTTP_TRUST_LOOPBACK_PROXY=true` only after
verifying that proxy replaces incoming forwarding headers with the actual peer
address. Keep Node port 3000 and Mongo private. Do not use unrestricted proxy
trust or a guessed proxy-hop count. Set request body, connection and timeout
limits at the proxy too: the global JSON parser runs before route limiting.
Cloudflare proxying would change this topology and needs a separate client-IP
trust review; start with DNS-only records.

### Build and publish

Production builds remove the `import.meta.env.DEV` story entry point in
`src/main.tsx`. The Vite `production-module-boundary` build hook checks every
emitted JavaScript chunk's module graph and rejects battle development fixtures,
test modules and the current test-only runtime packages. Listing a package in
`devDependencies` alone does not guarantee that an import stays out of a bundle.
Type checking can inspect development/test source without shipping that source.

Files under `public/` are a separate case: Vite copies them into `dist/` as
standalone static files. The audio/music catalogs use those stable URLs; copying
them does not embed the recordings in JavaScript or download every track on
initial page load. Arena images and VFX ingredients instead use imported assets
with hashed URLs. The development stories and their controls remain available
through `npm run dev`.

Run `npm run build` in `web/`. The `dist/` directory can be published on
GitHub Pages. Set `VITE_API_ORIGIN=https://api.example.com` at build time for
the HTTPS API. For a GitHub Pages project URL with a repository path, also set
`WEB_BASE_PATH=/repository-name/` for both the static build and the backend;
the backend uses it for login recovery/default redirects. A custom subdomain
can keep `/`.

The battle ID is in a query parameter (`?battle=...`), so direct links work on
static hosts without a route rewrite. The site and API should use subdomains
of one domain for reliable session cookies. The API origin needs HTTPS, a
stable hostname, and a GCP reserved external IP pointing at the VM.

Run `npm test` for client unit tests. Browser validation and production
deployment are separate gates.

### Manual GitHub Pages deployment

`.github/workflows/deploy-web.yml` adds **Deploy web battler** to Actions after
the stack merges into the default branch (`main`). It runs only through **Run
workflow**, and only the default branch can publish. Pushes and PRs never deploy.
The build tests/typechecks the client before uploading only `web/dist`; a separate
deployment job receives Pages write/OIDC permissions. Actions are pinned to
reviewed commit SHAs, and concurrent publishing runs are serialized.

No domain values are required to merge the workflow. Before the first deployment:

1. In **Settings → Pages**, choose **GitHub Actions** as the build/deployment
   source. Configure and verify the website custom domain (for example
   `play.example.com`), its DNS, and **Enforce HTTPS** there. For an Actions
   deployment, Pages settings own the custom domain; no `CNAME` file or domain
   secret is needed in the artifact.
2. In **Settings → Secrets and variables → Actions → Variables**, add repository
   variable **`VITE_API_ORIGIN`**, for example `https://api.example.com`.
   Use an HTTPS origin without a path or trailing slash. This value is public
   and embedded in the JavaScript bundle. Never put the Discord client secret,
   bot token or database credentials in frontend variables. No PAT or cloud
   credentials are needed; deployment uses GitHub's built-in token and OIDC.
3. On the backend, configure `WEB_SITE_ORIGIN` as the actual site origin and
   `WEB_BASE_PATH` as the site's base path. Register the exact
   `WEB_DISCORD_REDIRECT_URI` in Discord and serve the API over HTTPS. Use sibling
   custom-domain subdomains for reliable session cookies; a `github.io` site and
   an unrelated API hostname do not satisfy the current cookie design.
4. In **Settings → Environments → github-pages**, permit deployments from the
   default branch only. Optional required reviewers provide another release
   approval step. Complete the effort's backend/runtime/provider acceptance
   checks before publishing the working client.
5. Open **Actions → Deploy web battler → Run workflow**, choose `main`, and run
   it. The deployment job links to the published site. Another branch is skipped.

The workflow reads Pages' configured base path automatically: `/pokestar/` for
the default project URL, or `/` for a root custom domain. No `WEB_BASE_PATH`
repository variable is needed. Missing/invalid `VITE_API_ORIGIN` fails before
building; a missing Pages setup fails at the configuration step. Changing the
API hostname or website domain requires another manual build/deploy so the
bundled API origin and asset paths match. API deployment, DNS and GCP static-IP
provisioning remain separate.

Login failures use recoverable app screens for cancellation, expired/incomplete
callbacks, Discord/API/session failures, blocked session cookies and failed
sign-out. Retry keeps the intended battle link. The
[login recovery record](../docs/verification/login-recovery/README.md) documents
coverage and the checks requiring a restarted backend and real Discord flow.
Deploy or restart the updated API before publishing this client: its sign-in
button requires JSON login initiation. The updated API still supports direct
login redirects from older clients.

With Vite running, `node scripts/check-battle-action-layout.mjs` checks the real
HTTP/session action path with mocked API responses at desktop and phone widths.
It verifies that pending/resolved submission does not shift the arena or scroll
the viewport. This requires Playwright; if it is supplied by an external CLI,
set `PLAYWRIGHT_MODULE` to that installation's Playwright module directory.
`WEB_TEST_ORIGIN` overrides the default `http://127.0.0.1:5173` dev server.
The test makes no real battle writes and does not test OAuth.

## Pokémon cries

`public/audio/cries` holds every PokeAPI Pokémon and form's `latest` cry as
mono MP3, named by PokeAPI ID. Run `npm run download-cries` only when PokeAPI
adds Pokémon; it skips existing files (`--force` re-encodes them, adding their
full size to Git history). It needs `ffmpeg` on `PATH` or in `FFMPEG`. Custom
species must be mapped to a real cry in `src/battles/audio/crySpecies.json`;
`npm test` fails when a configured species has no cry.

### Catch recovery

Web Catch uses the same save sequence as Discord and works on standalone
MongoDB. The browser remembers unfinished requests per account. **Check result**
uses the same request ID to retrieve a saved receipt. A request that already
started will never spend again under that ID. If the save was interrupted and
there is no receipt, check the collection before starting another catch.
See the [known gap](../docs/technical-debt.md#catch-can-stop-between-debit-and-award).
