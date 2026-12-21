# FJRoom on cPanel · نصب در سی‌پنل

Use **FJRoom-v9.6.3-cPanel.zip** from [Releases](https://github.com/Daronely/FJRoom/releases/latest). The ZIP includes compiled assets, all migrations and a sample configuration. You need an HTTPS domain, a private directory and file access. Node.js, Composer, Redis and a persistent server process are unnecessary on the host.

## Fresh installation

1. Check the ZIP against `SHA256SUMS` with `sha256sum -c SHA256SUMS` in the download directory. On Windows use `Get-FileHash .\FJRoom-v9.6.3-cPanel.zip -Algorithm SHA256` and compare the value.
2. In **File Manager** enable **Show Hidden Files**. Upload the ZIP to a private folder outside `public_html` and every other document root. Extract it once. You should see `FJRoom/public/.htaccess` and sibling `config/`, `src/`, `migrations/` and `var/` directories. Delete the uploaded ZIP after extraction.
3. In **Domains** create a dedicated domain, uncheck **Share document root** and point it to the extracted **FJRoom/public** directory. Only this folder may be web-accessible. If cPanel restricts this path, ask the host to set a private parent and a public child before continuing. Enable AutoSSL and **Force HTTPS Redirect** after the certificate is ready.
4. In **MultiPHP Manager** choose PHP 8.4. Confirm PDO SQLite, SQLite 3.24+, mbstring, intl, a local filesystem with reliable locks and Apache-compatible `.htaccess` with mod_headers. Preserve cPanel-generated PHP settings. The PHP account needs write access to `var/`. Prefer owner-only permissions for private files and directories. Do not set permissions to 777.
5. Copy `config/example.php` to `config/local.php`. Edit `origin` to match the exact HTTPS domain (for example `https://voice.example.org`) without a slash or path. Keep the database under `var/`. In `public/index.html` change the `og:image` hostname to your chosen domain. Guest calls work without email. For sign-in set `mail_from` to an approved sender and test the provider's PHP mail transport.
6. Visit the site, create a private room and join from another browser. The first API request builds SQLite tables automatically. Test both directions of audio with microphones explicitly enabled. Try two networks. If peers cannot establish a path on some networks, configure an external TURN relay via the optional private `turn` setting. See [relay setup](https://github.com/Daronely/FJRoom/blob/main/docs/deployment.md#relay-setup).
7. Management is off by default. For optional setup, use a private `config/admin.php` with a unique name and PHP `password_hash` digest as described in the [administration guide](https://github.com/Daronely/FJRoom/blob/main/docs/deployment.md#social-rooms-and-administration). Review the public creator, plans, links and order destination before promoting your instance. The shipped Pro flow drafts a manual Telegram order for the original project.

## Upgrading an existing installation

Back up your private configuration, provider rules, release directory and a consistent SQLite snapshot first. Extract the new ZIP separately. Never extract over a running site. Preserve `config/local.php`, `config/admin.php`, the original database, any customizations and provider-generated PHP handler blocks. Read the applicable [upgrade steps](https://github.com/Daronely/FJRoom/blob/main/docs/deployment.md) before switching.

From 9.6.2, stage `public/assets/room963.min.css` and `public/assets/v9/start963.min.js` before switching `public/index.html`. Restore the old index to roll back. No migration.

From 9.6.1, stage `public/myket.php`, `src/Myket.php`, `public/assets/room963.min.css` and `public/assets/v9/start963.min.js` before `public/index.html`. Keep the prior bundle and switch back to the old index for rollback. Myket creates its order table on first use.

From 9.5.2, upload `public/assets/room963.min.css` and `public/assets/v9/start963.min.js` before `public/index.html`. Restore the old index to roll back. No migration. Both Android and Windows clients connect to the official service. Other domains use GitHub links and need no APK or Windows binaries.

From 9.5.1, upload `public/assets/v9/start952.min.js` before `public/index.html`. Keep the old bundle and restore the previous index to roll back. No database or PHP changes. Earlier releases should first upgrade to 9.5.1.

From 9.5.0, upload `public/assets/room951.min.css` and `public/assets/v9/start951.min.js`, then `src/Accounts.php`, then `public/index.html`. Keep old assets. Restore the previous PHP and HTML files for rollback. No migration. Older versions should first complete the steps below for 9.5.0 with its matching HTML files. The Windows link opens the official service's client. Self-hosted sites link to GitHub for the binaries.

From 9.4.1, stage `public/assets/v9/lens95.svg`, `public/assets/room95.min.css` and `public/admin/panel8.css`. From 9.4.0 also stage `public/assets/v9/start941.min.js`. Publish `public/admin/index.html` then `public/index.html`. No database changes are needed from 9.4.x. Restore both previous HTML entries and the admin stylesheet for rollback.

For 9.3 → 9.5, stage the files listed above, including `start941.min.js`, plus `public/assets/v9/voice94.svg`. Install `migrations/009.sql` first, then `src/Storage.php`. Check the API bootstrap to apply the three membership fields and the DJ index, then install `src/Rooms.php`. Publish the admin entry, then `public/index.html` last. Refresh every browser. To roll back, restore the previous entry, Rooms.php and Storage.php. Keep the new additive columns, data and older client assets in place. Earlier releases should follow the intermediate upgrades in the deployment guide.

## راهنمای فارسی

۱. از بخش Releases فایل مخصوص cPanel و فایل SHA256SUMS را بگیر. جمع بررسی را مقایسه کن. نمایش فایل‌های مخفی را در File Manager روشن کن و ZIP را **بیرون از public_html و ریشهٔ همهٔ سایت‌ها** استخراج کن.

۲. برای دامنهٔ جداگانه، اشتراک ریشهٔ سایت را بردار و Document Root را فقط روی `FJRoom/public` بگذار. اگر هاست اجازه نمی‌دهد با پشتیبانی هماهنگ کن. کل پوشه را عمومی نکن. پس از صدور گواهی، HTTPS اجباری را فعال کن.

۳. PHP 8.4 با PDO SQLite، mbstring و intl لازم است. مطمئن شو فایل‌های `.htaccess` استخراج شده‌اند و PHP به پوشهٔ خصوصی `var` دسترسی نوشتن دارد.

۴. فایل `config/example.php` را با نام `config/local.php` کپی کن. مقدار `origin` باید نشانی دقیق سایت با HTTPS و بدون اسلش انتهایی باشد. دامنهٔ تصویر `og:image` را هم در `public/index.html` تغییر بده. برای ورود با ایمیل، فرستنده و سرویس ایمیل هاست را تنظیم کن. مدیریت در نصب اولیه غیرفعال است.

۵. با دو مرورگر و میکروفون روشن یک اتاق آزمایشی بساز. پایگاه داده خودکار ساخته می‌شود. بعضی شبکه‌ها به سرویس TURN جداگانه نیاز دارند. قبل از استفادهٔ عمومی، لینک‌های سازنده و مقصد سفارش پرو را بررسی کن.

۶. برای به‌روزرسانی، اول از فایل‌ها و پایگاه داده نسخهٔ پشتیبان خصوصی بگیر. بسته را در پوشه‌ای جدا استخراج کن. تنظیمات خصوصی، داده‌ها و بخش‌های ساخته‌شده توسط cPanel را حفظ کن. برای ارتقا از ۹.۳ ابتدا فایل‌های رابط را آماده کن، سپس `migrations/009.sql` و بعد `src/Storage.php` را بارگذاری کن. پس از بررسی `api.php` و اعمال تغییرات پایگاه داده، `src/Rooms.php` و در آخر `public/index.html` را جایگزین کن. همهٔ اعضا صفحه را تازه کنند. برای بازگشت، صفحه و دو فایل PHP قبلی را برگردان و داده‌ها و ستون‌های جدید را نگه دار.

۷. برای ارتقا از ۹.۴.۱ فایل‌های `public/assets/v9/lens95.svg`، `public/assets/room95.min.css` و `public/admin/panel8.css` را بارگذاری کن. اگر هنوز روی ۹.۴.۰ هستی، `public/assets/v9/start941.min.js` را هم اضافه کن. ابتدا `public/admin/index.html` و در آخر `public/index.html` را جایگزین کن. پایگاه داده تغییری ندارد. برای بازگشت، دو فایل HTML قبلی و شیوه‌نامهٔ قبلی مدیریت را برگردان.

۸. برای ارتقا از ۹.۵.۰ ابتدا `public/assets/room951.min.css` و `public/assets/v9/start951.min.js`، بعد `src/Accounts.php` و در آخر `public/index.html` را بارگذاری کن. پایگاه داده تغییر ندارد. برای بازگشت، فایل‌های قبلی PHP و HTML را برگردان. نسخهٔ ویندوز به سرویس رسمی متصل می‌شود و روی دامنه‌های دیگر فایل‌هایش از گیت‌هاب دریافت می‌شوند.

۹. برای ارتقا از ۹.۵.۱ ابتدا `public/assets/v9/start952.min.js` و بعد `public/index.html` را بارگذاری کن. فایل قبلی را نگه دار. برای بازگشت، صفحهٔ قبلی را برگردان.

۱۰. از نسخهٔ ۹.۵.۲ ابتدا `public/assets/room963.min.css` و `public/assets/v9/start963.min.js` و بعد `public/index.html` را بارگذاری کن. برای بازگشت فایل اصلی قبلی را برگردان. برنامه‌های ویندوز و اندروید به سرویس رسمی وصل می‌شوند.

از ۹.۶.۲ ابتدا `public/assets/room963.min.css` و `public/assets/v9/start963.min.js` را بارگذاری کن. سپس `public/index.html` را جایگزین کن. برای بازگشت فقط صفحهٔ قبلی را برگردان.

۱۱. برای ارتقا از ۹.۶.۱ ابتدا `public/myket.php`، `src/Myket.php`، `public/assets/room963.min.css` و `public/assets/v9/start963.min.js` را اضافه کن و سپس صفحهٔ اصلی را جایگزین کن. برای بازگشت صفحهٔ قبلی را برگردان.

Myket checkout is specific to the official Android edition. Its server requires cURL, OpenSSL and a private Myket credential. Keep that file outside public and preserve the order table on rollback. See https://github.com/Daronely/FJRoom/blob/main/android/MYKET.md .
