# Shared hosting deployment

For a first installation use the [cPanel quick start](../INSTALL.md). For a recent upgrade see [version 9.6.1](#version-961).

1. Reserve an isolated HTTPS subdomain and a directory outside any existing public site. Set its document root to the release's `public/` folder. Keep `src/`, `config/`, `migrations/` and `var/` in the parent directory. Avoid placing the entire repository under a shared public root.
2. Select a supported PHP 8.4 version for that subdomain. Confirm PDO SQLite, SQLite 3.24+, mbstring, intl and a local filesystem with reliable locks. The release uses the default SQLite journal. Do not enable WAL on network storage.
3. Upload only the runtime folders. Preserve provider-generated PHP handler and INI sections when adding the rules from `public/.htaccess`. Require HTTPS at the virtual host or enable Force HTTPS Redirect in cPanel. Ensure every HTTP application path redirects. Keep certificate validation enabled.
4. Create `config/local.php` from the example in the private directory. Set the exact HTTPS origin without a trailing slash. Give only the application account write access to `var/`. Keep the database and journals outside all public roots. The initial schema is applied automatically.
5. Check response headers, load all assets, create a disposable room from two separate sessions and test a real call on Wi-Fi and cellular. Review account limits and disk use. The default STUN configuration has no TURN fallback. ICE settings returned to clients are public. Never put durable TURN credentials in that response.
6. Keep the previous runtime and configuration in a private location until verification finishes. For rollback, stop admission, restore the previous release and its matching handler settings, then recheck the URL. Avoid resurrecting expired sessions. For a first deployment with no prior app, disable the new virtual host if verification fails.

The PHP development server is intended for loopback tests only. No cron job is required for request-triggered cleanup. Use a scheduled cleanup policy if the deployment requires deletion while idle.

## Upgrade from the two-person pilot

1. Keep a private backup of the old release and a consistent SQLite backup. Check free disk space. Use the same document root, configuration and database. Leave the old JavaScript folder available for open tabs.
2. Upload the new `public/assets/modules/` folder, stylesheet, icon sheet and license. Install `migrations/002.sql` alongside the first migration. Update `src/Storage.php` before `src/Rooms.php`. The first request applies missing migrations in a single transaction. Existing rooms keep their two seats.
3. Confirm a successful HTTPS bootstrap from `api.php` and publish `public/index.html` last. Check the new module requests and test the complete room lifecycle. A browser that loaded the earlier pilot must refresh before joining a group.
4. If a rollback is necessary, stop admission and drain active group rooms before restoring the previous runtime and assets. Leave the additive tables in place. Restoring an older database can revive revoked invitations or discard newer room state.

## Upgrade the group pilot to version three

Keep a private release backup. Upload the new font, icon sheet, glass stylesheet, `public/assets/v3/` and `public/assets/voice/` before switching the entry page. Retain earlier assets for open tabs. Install `migrations/003.sql` and `src/Accounts.php`, then update `src/Storage.php` and `public/api.php`. Use the existing private database. The migration adds account tables and preserves active rooms.

Set `mail_from` in the private configuration to an approved sender on the hosting domain. PHP's mail transport must be available for sign-in. Configure the hosting provider's email authentication records and check a delivery to an address you control. A successful mail submission alone cannot confirm inbox delivery. Guest calls remain available without mail.

Preserve the provider's PHP settings while applying the current Content Security Policy. Studio mode needs same-origin AudioWorklet assets and the narrow `wasm-unsafe-eval` permission for WebAssembly. Serve the model with the WebAssembly media type. Confirm the account endpoint and bootstrap work before publishing `public/index.html`. Verify both languages, the mic test and one-to-one and group calls over HTTPS. To roll back, restore the previous application and policy while retaining the additive database tables privately.

## Social rooms and administration

The repository includes the packaged client. For current builds follow the upgrade steps below through version 9.5. The server only needs PHP and static files.

Back up the private database and application. Upload the version-four assets and retain earlier modules for any open tabs. Place `004.sql` with the previous migrations. Release the five updated PHP files in `src/` together, then publish the API. Check a successful bootstrap before switching the HTML. Version four adds room columns, so a rollback must use explicit room insertion columns or a coordinated database rollback. Avoid switching back to positional inserts against the new schema.

The manager page is under `public/admin/`. Configure a private, ignored `config/admin.php` file returning an array with `name` and `hash` keys. Use a unique strong password and a PHP `password_hash` digest. Never include the actual password, private settings or hashes in a release archive. Management is disabled when this configuration is absent. Rotating the hash invalidates old manager sessions. The secure manager cookie expires in 30 minutes. Sign out when finished.

Search accounts by email, name or the code in the Telegram draft. Verify the order before applying a term. Each confirmed renewal adds time to the later of now and the current subscription expiry. Revocation also closes saved rooms. Keep administrative account data out of screenshots and logs.

## Update an existing pilot to version five

1. Keep a private copy of the runtime and a consistent database backup. Check the selected origin, document root, private database path, private manager settings and host mail transport. Leave the provider PHP directives intact.
2. Rebuild the packaged client after source changes. Place the versioned client folder and CSS on the host. Keep earlier assets for open tabs. Check the separately fetched QR and recorder modules. Upload `005.sql`, `src/Region.php` and `src/region.txt` before updating `src/Storage.php`.
3. Make a normal bootstrap request to initialize the additive migration. Then publish `src/Accounts.php` and `public/api.php`. Confirm that the bootstrap response contains a boolean `persianRegion` as well as the usual fields. Check PHP caching if a previous response persists.
4. Publish `public/index.html` last. Compare deployed files with release bytes. Verify the root, the sound processor, language switching, phone and desktop views and a private two-browser call. Do not include administrative configuration in the public release.
5. For a rollback restore the previous HTML, PHP runtime and packaged assets. The phase-four account inserts name columns explicitly, so the added schema can remain. Preserve new account data and avoid restoring a stale database.

The region table is generated from the [RIPE NCC delegated statistics](https://ftp.ripe.net/pub/stats/ripencc/delegated-ripencc-latest). Download a current snapshot locally, then run `python3 scripts/build-region.py /path/to/delegated-ripencc-latest`. Keep LF endings for fixed-width lookup and record the source date when updating the data. Registration country is a hint for presentation only.

## Upgrade to version six

1. Keep a private application and consistent database backup. Check that the selected subdomain points to the existing public directory. Keep private configuration, the database, host mail settings and provider PHP directives in place.
2. For a source build, run `npm ci` followed by `npm run build` on the development machine. Commit the three generated files `public/assets/v6/start.min.js`, `public/assets/v6/collab.min.js` and `public/assets/room6.min.css`. The collaboration module is loaded lazily. Retain the licenses. Do not upload node_modules.
3. Stage the complete version-six asset directory, crest.svg, studio.css and room6.min.css. Keep older assets available for active calls. Install migrations/006.sql and src/Site.php before updating Storage.php. Check bootstrap, then publish Rooms.php, Manager.php and public/api.php. Verify the catalog, rate and schema. The migration adds two new tables.
4. Publish admin/panel.js and panel.css before admin/index.html. Switch public/index.html last. Check both script references and all asset versions. On a future update, change the cache version of each modified file, including dynamically imported modules.
5. Test an invite-only two-browser call including a late join, a note edit, local download and shared game outcome. Use a separate disposable local install for administrative and mail tests. To roll back to version five, restore the prior HTML, panel, runtime and assets. Preserve the additive tables and any real data entered since the release.
6. In the manager panel, review public creator links, rates and prices. A code can apply to all terms or just one. The expiry picker uses the manager device’s local end of day. Saving an existing code updates it. Check the amount independently before granting a term. Lifetime grants stay active until revoked. Do not enter secrets in public profile fields.

## Upgrade to version seven

1. Keep the previous release and a private backup of application data. Version seven works with the version-six database and manager API. No database migration is required when upgrading from six.
2. Run `npm ci` and `npm run build` locally. Publish the complete `public/assets/v7/` directory including `.htaccess`, the generated bundles, `engine.php`, the MicroPython binary and license files. Stage `public/assets/room7.min.css`. Retain the older hosted assets while previous clients may still request them.
3. Stage `public/admin/panel7.js`, `panel7.css` and the scoped admin `.htaccess`. Preserve host-specific settings. Check the HTTPS response to `assets/v7/engine.php?v=7` before switching. It must contain the exact bytes of python.min.js, serve JavaScript and include `connect-src 'none'` and `worker-src 'none'`. Site-wide Apache headers can override response headers sent by PHP. Set the equivalent policy in the server configuration if directory overrides are unavailable.
4. Publish the admin index, then the public index. Verify a new visit to `/admin/` shows v7 with `Cache-Control: private, no-store, max-age=0`. Under **حساب‌ها و اشتراک**, the independent lifetime action is **فعال‌سازی دائمی**. It requires explicit confirmation. Check grants and revocation only with local test accounts.
5. Exercise a private call in two browsers. Check Python output, stdin, shared code, repeated game results and teardown. Retain the previous runtime and both entry points for rollback. Do not revert real account changes during a UI rollback.

## Version eight

1. Confirm the target subdomain, exact HTTPS origin, PHP version and the location of the private database. Back up application files and a consistent database snapshot privately. Keep generated provider directives and private configuration out of Git. Leave the version-seven assets in place for open tabs.
2. Build locally with Node.js, gzip and GNU split using `npm ci` and `npm run build`. The published checkout already includes the outputs. The three PHP WebAssembly fragments are static binary assets. Verify the sum of their lengths and compare each fragment byte for byte after upload.
3. Stage all of `public/assets/v8/` including its scoped `.htaccess`, `room8.min.css` under assets, both `panel8` files under admin, `preview/` including its scoped headers, `app.webmanifest`, `offline.html` and `sw.js`. Check both variants of `assets/v8/engine.php?v=8&lang=py` and `lang=php` over HTTPS. The worker policies must include `connect-src 'none'`, `worker-src 'none'` and `script-src 'wasm-unsafe-eval'`. Keep ordinary scripts under the site's existing policy. Preview markup runs in an opaque sandbox with scripting disabled.
4. Install migrations 007 and 008 in the private migrations directory. Release Storage.php and make a normal bootstrap request to apply the additive migrations atomically. Existing saved rooms receive a fresh inactivity window at migration. Release Rooms.php, Community.php, Manager.php and api.php. Verify the bootstrap again. The first cleanup after one day of inactivity removes unused saved rooms.
5. Publish the admin index and verify the v8 badge and no-store response. Publish the public index last. Confirm both entry references, the stylesheet and all dynamic imports. Test a private room, the board, a transfer, a screen and both local interpreters. Check a fresh visit to a preview URL. Keep sensitive data out of preview links.
6. For rollback restore the previous entry pages and server sources with compatible private settings. The additive columns and tables may remain during rollback. Ensure no active successor-dependent calls before returning to a client that expects a fixed host. Check the service worker when changing the offline fallback.

### Relay setup

The example configuration documents the optional `turn` array. Provide an external coturn endpoint using its REST secret in the private environment. Bootstrap issues an expiring username and HMAC credential. Keep the service shared secret outside public files and source control. Validate the response without printing credentials, then verify that a relay candidate actually carries audio between independent networks. The PHP host does not run coturn or an SFU.

## Version nine

From version eight through 9.1, the changes are client-only. Keep the existing admin entry, API, migrations, mail, secrets and private database in place. The protocol version remains 8.

1. Use `npm ci --ignore-scripts` and `npm run build` in the checkout, or serve the prebuilt assets. Review the generated diff before upload.
2. Stage all of `public/assets/v9/` with its worker-specific `.htaccess`, and `public/assets/room91.min.css`. Leave older assets in place for already open tabs.
3. Compare the delivered bundles and WASM files with the intended release over HTTPS. Request `assets/v9/engine.php?v=9&lang=js` and repeat for `py` and `php`. Each must return the correct worker bytes and restrict network, script and worker permissions. Verify the Markdown preview and Yjs dynamic imports separately.
4. Replace `app.webmanifest` and then `index.html` after checking live copies for independent changes. Test a fresh English visit, a Persian phone session, direct transfers, output isolation and ZIP downloads. Use synthetic files and private rooms.
5. Restore the previous public index and manifest to roll back. This upgrade adds no database tables. A user editing local-only session data should export before changing clients.

## Version 9.2

1. From a working 9.1 installation, back up the current runtime and stage `src/Rooms.php` first. This enables negotiation of music and custom effects on separate WebRTC tracks. The database schema, admin files and private settings are unchanged.
2. Upload `public/assets/v9/start92.min.js` and `public/assets/room92.min.css`. Verify both with `?v=9.2` over HTTPS and compare the delivered bytes with the build. Preserve earlier assets for open tabs.
3. Publish `public/index.html` last. In a private room, mute all microphones and test a built-in sound, a guest clip and host music with a listener who joins midway. Check a phone on a separate network. Older tabs still use file acceptance until refreshed.
4. To roll back, restore the previous public entry. The updated backend accepts the earlier handshake. Keep the 9.2 assets available until active calls finish.

## Version 9.3

1. From 9.2, preserve the provider's PHP directives, private configuration, current entry, manifest and access rules. There is no schema, server code or admin change.
2. Build and upload the versioned files `public/assets/v9/start93.min.js`, `public/assets/room93.min.css`, `public/assets/v9/voice93.svg`, the social preview at `public/assets/v9/social-preview.jpg` and the 192 and 512 px `voice93-*.png` icons. Check the HTTPS bytes before switching the entry.
3. Merge the public `.htaccess` rule for `index.html`. Verify the effective media policy allows HTTPS video while connect-src stays same-origin. Keep the worker and preview restrictions intact. Publish the manifest and then the entry. Refresh all participants for the new screening protocol.
4. Check a direct video URL with two consenting browsers, host pause and seeking, typed captions, responsive navigation and microphone output. Verify connectivity on separate networks with an approved TURN deployment. To roll back, restore the entry, manifest and prior access rules together.

## Version 9.4

1. Take private backups of the 9.3 runtime, configuration and database. Keep existing provider rules, settings, older scripts and the previous app icons. Stage the versioned `voice94.svg`, `start94.min.js` and `room94.min.css` with the previous files still available.
2. Upload `migrations/009.sql`, then `src/Storage.php`. Check the HTTPS API bootstrap. The transaction adds three defaulted membership columns and one unique partial index. Check success before replacing `src/Rooms.php`. Check API bootstrap again. Keep the existing `public/api.php` and access rules.
3. Publish `public/index.html` last. Refresh everyone’s tab for permissions and DJ support. Check both sides of a private room for microphone and soundboard restrictions, playback access, independent volume, persisted favorites and shortcut safety.
4. For rollback restore the 9.3 entry and server code, Rooms before Storage. Retain the additive schema, live database and current private configuration. The membership inserts name columns explicitly.

## Version 9.5

1. Back up both HTML entries and the admin stylesheet. Keep private settings, the database, hosting rules and old assets. Extract the ZIP separately. From 9.3, complete the 9.4 server upgrade first. From 9.4.0, also stage `public/assets/v9/start941.min.js`. Version 9.4.1 already has this script.
2. Stage `public/assets/v9/lens95.svg` and `public/assets/room95.min.css`. Upload `public/admin/panel8.css` and `public/admin/index.html`, then switch `public/index.html` last. No PHP or database change from 9.4.x. The CSS source files are bundled at build time.
3. Verify the two asset responses, the admin login layout, a private room in both directions and the audio panel on a short screen. To roll back to 9.4.1 restore the previous HTML entries and admin CSS. Retain the new assets for open tabs.

## Version 9.5.1

Follow [the upgrade order](../INSTALL.md#upgrading-an-existing-installation). No migration is needed from 9.5.0. The client always opens the official service. Independent sites use GitHub links. Only on the official host, mirror the three original desktop release files in `public/assets/v9/` with a `desktop-1.0.1-` prefix before switching the index. Verify their bytes against the public release. Browser downloads restore the original filenames for checksum verification.

Use a real, authorized `mail_from` mailbox. For simple addresses on Unix the application requests the same envelope sender through sendmail. Confirm provider support. Check every legitimate sender before editing the domain's single SPF record, enable DKIM, verify reverse DNS and check DMARC alignment at a consenting recipient. Do not copy the pilot's DNS values. A successful PHP mail call alone cannot prove delivery.

## Version 9.5.2

From 9.5.1 keep the prior assets and back up the index. On the official host verify the desktop mirrors using the procedure above with prefix `desktop-1.0.2-`. Deploy `public/assets/v9/start952.min.js` before the index. Restore the previous index to roll back. Independent hosts need only the web files.

## Version 9.6.0

Follow the upgrade order in [INSTALL.md](../INSTALL.md). The official host mirrors Windows assets with the `desktop-1.1.1-` prefix and Android assets with `android-1.0.0-` in public/assets/v9. Verify hashes against GitHub and the APK certificate against the release. Independent sites use GitHub URLs. The signed binaries are distributed separately. Keep all private signing material outside the repository and every web root.

## Version 9.6.1

On the official site mirror the APK and SHA256SUMS with the `android-1.0.1-` prefix. Check both assets against the release. From 9.6.0 upload `public/assets/v9/start961.min.js` then switch the index. Restore the previous index for rollback.

## Publishing a release

1. Update `VERSION`, `INSTALL.md`, the READMEs, `history.md`, and `docs/releases/vX.Y.Z.md` in the same commit. Record changes, install and upgrade instructions, backup, rollback, test coverage and known limits in Persian and English. Check GitHub About, Website, topics, Discussions, forms, license and share artwork.
2. Run the [test guide](testing.md), rebuild the client, review the generated diff and commit. Run `python3 scripts/package-release.py` and `python3 tests/package.py` on that clean commit. The builder archives committed runtime files and the example configuration only. The test starts a disposable PHP server from the extracted ZIP. Inspect `dist/SHA256SUMS` and the ZIP inventory.
3. After authorized merge, confirm main CI passed on the intended commit. Tag the verified commit with `git tag -a "v$(cat VERSION)" -m "FJRoom $(cat VERSION)"` then `git push origin "v$(cat VERSION)"`. A version tag triggers the [release workflow](../.github/workflows/checks.yml). Only tag commits on main. A pull request cannot publish a release.
4. Confirm that the tag workflow passed. Download the cPanel ZIP and SHA256SUMS from the public release and run `sha256sum -c SHA256SUMS`. If automated publication is unavailable, attach the tested files from the same commit and the social card to a draft for the same tag. Use the checked-in release notes verbatim. Verify the public download after publishing. Never replace a published tag with a different commit.
5. Deployment to the live host is separate. Follow the appropriate version steps and preserve private settings. Check the effective headers after the provider reloads them. Verify site bytes, both languages and a two-browser call. Record any missing device or network coverage.
