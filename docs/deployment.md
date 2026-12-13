# Shared hosting deployment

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
