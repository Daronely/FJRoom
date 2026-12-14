<h1 align="center">FJRoom</h1>

<p align="center" dir="ltr">
  <a href="./README.md" dir="ltr">English</a> &nbsp; · &nbsp;
  <strong>فارسی</strong> &nbsp; · &nbsp;
  <a href="./README.ru.md" dir="ltr">Русский</a> &nbsp; · &nbsp;
  <a href="./README.zh-CN.md" dir="ltr">简体中文</a>
</p>

<p align="center" dir="rtl"><b>یک اتاق صوتی برای دو نفر</b><br />با یک لینک در مرورگر حرف بزنید یا پیام بنویسید. میکروفون در شروع تماس خاموش است و نیازی به ساخت حساب نیست.</p>

<p align="center" dir="rtl"><b>نسخهٔ آزمایشی</b> &nbsp; · &nbsp; ۱ میزبان و ۱ مهمان &nbsp; · &nbsp; حداکثر ۴ ساعت</p>

<p align="center" dir="rtl"><a href="./docs/deployment.md">استقرار</a> &nbsp; · &nbsp; <a href="./docs/architecture.md">معماری و حریم خصوصی</a> &nbsp; · &nbsp; <a href="./docs/testing.md">آزمون‌ها</a></p>

<p align="center"><a href="docs/images/room.png"><img src="docs/images/room.png" width="100%" alt="یک اتاق صوتی برای دو نفر" /></a><br /><sub>تصویر یک تماس آزمایشی محلی در دو مرورگر با ورودی صدای شبیه‌سازی‌شده.</sub></p>

<details dir="rtl">
<summary><b>نمای ورودی و گفت‌وگوی متنی موبایل</b></summary>

<a href="./docs/call.jpg"><img src="./docs/call.jpg" alt="صفحهٔ ساخت اتاق در دسکتاپ و تماس دونفره همراه با پیام‌های متنی در نمای موبایل." width="100%" /></a>

</details>

<h2 dir="rtl" align="right">اولین تماس</h2>

<ol dir="rtl" align="right">
  <li>یک نام نمایشی بنویس، اگر خواستی برای اتاق رمز بگذار و <b>ساخت اتاق</b> را بزن. میکروفون در ابتدا خاموش است.</li>
  <li>روی <b>دعوت</b> بزن. لینک یا کد را فقط برای مهمانت بفرست. اگر رمز گذاشته‌ای، آن را جداگانه بفرست.</li>
  <li>مهمان لینک را باز می‌کند یا در قسمت <b>ورود به اتاق</b> کد را می‌نویسد و با نام دیگری وارد می‌شود. اگر تنها هستی، برای نقش مهمان از پروفایل جداگانهٔ مرورگر استفاده کن.</li>
  <li>برای حرف زدن میکروفون را روشن کن. حتی اگر اجازهٔ دسترسی به میکروفون را ندهی، می‌توانی گوش کنی و پیام بدهی. دکمهٔ هدفون هم صدای ورودی و هم صدای خروجی را موقتاً قطع می‌کند.</li>
</ol>

<p dir="rtl" align="right">با بارگذاری دوبارهٔ صفحه، پیام‌های همان مرورگر پاک می‌شوند. اتاق پس از چهار ساعت برای هر دو نفر بسته می‌شود. اگر میزبان با دکمهٔ خروج اتاق را ببندد یا ارتباطش با سرور ۹۰ ثانیه قطع بماند، اتاق زودتر بسته می‌شود.</p>

<h2 dir="rtl" align="right">اجرای محلی</h2>

<p dir="rtl" align="right">به یک نسخهٔ پشتیبانی‌شده از <b dir="ltr">PHP 8.4</b> با افزونه‌های <code>pdo_sqlite</code>، <code>mbstring</code>، <code>intl</code> و <span dir="ltr">SQLite 3.24</span> یا جدیدتر نیاز داری. جاوااسکریپت به ابزار ساخت جداگانه نیاز ندارد. برای شروع از صفر در لینوکس یا مک، این دستورها را اجرا کن.</p>

```sh
git clone https://github.com/Daronely/FJRoom.git
cd FJRoom
if [ ! -e config/local.php ]; then
  sed 's|https://voice.example.com|http://127.0.0.1:3011|' \
    config/example.php > config/local.php
fi
php -S 127.0.0.1:3011 -t public
```

<p dir="rtl" align="right">نشانی <code dir="ltr">http://127.0.0.1:3011</code> را دقیقاً به همین شکل باز کن. اولین درخواست به API پایگاه داده را می‌سازد. پوشهٔ <code dir="ltr">var/</code> باید خارج از <code dir="ltr">public/</code> باشد و PHP اجازهٔ نوشتن در آن را داشته باشد. اگر فایل تنظیمات محلی را از قبل داری، فقط مقدار <code>origin</code> را ویرایش کن.</p>

<p dir="rtl" align="right">برای تماس بین دو دستگاه، راهنمای <a href="./docs/deployment.md">راه‌اندازی با HTTPS</a> را بخوان. فقط پوشهٔ <code dir="ltr">public/</code> باید در دسترس وب باشد. سرور محلی بالا برای آزمایش روی یک رایانه است.</p>

<h2 dir="rtl" align="right">صدا و پیام از چه مسیری می‌گذرند؟</h2>

<ul dir="rtl" align="right">
  <li>سرور با <b dir="ltr">PHP</b> و <b dir="ltr">SQLite</b> ورود، حضور افراد و پیام‌های لازم برای برقراری اتصال را مدیریت می‌کند. ممکن است اطلاعات جانبی اتصال روی سرور بماند. صدا و متن گفت‌وگو به این سرور فرستاده نمی‌شوند.</li>
  <li>فناوری <b dir="ltr">WebRTC</b> صدا و متن را در مسیر بین دو مرورگر رمزگذاری می‌کند. اگر شبکه اتصال مستقیم را مسدود کند، ممکن است هم تماس و هم چت از کار بیفتند. سرویس پیش‌فرض <span dir="ltr">Google STUN</span> است و این نسخه سرور واسط TURN ندارد.</li>
  <li><b>حریم خصوصی</b> · طرف مقابل و سرویس STUN ممکن است نشانی IP تو را ببینند. هر دو نفر می‌توانند مکالمه را ضبط کنند. لینک دعوت را خصوصی نگه دار. این نسخهٔ آزمایشی هنوز ممیزی امنیتی مستقل نداشته است.</li>
</ul>

<details dir="rtl" align="right">
<summary><b>محدودیت‌های نسخهٔ آزمایشی و آزمون‌ها</b></summary>

<p dir="rtl" align="right">این نسخه برای دو نفر است. اتاق گروهی، ارسال فایل، فشردن دکمه برای صحبت، تنظیم جداگانهٔ صدای افراد و مدیریت پیشرفتهٔ اتاق هنوز پشتیبانی نمی‌شوند. ظرفیت سرور، صدای پس‌زمینهٔ موبایل و تماس بین شبکه‌های مختلف باید روی دستگاه‌های واقعی بررسی شوند. <a href="./docs/testing.md">راهنمای آزمون</a></p>

</details>

<h2 dir="rtl" align="right">سازندگان و مجوزها</h2>

<p dir="rtl" align="right">ساختهٔ <a href="https://github.com/Daronely" dir="ltr">Daronely.Dev</a> با پس‌زمینه‌ای از موج‌هایی که با فرمول‌های ریاضی رسم شده‌اند. قلم‌های <a href="./public/assets/fonts/vazirmatn-LICENSE.txt">Vazirmatn</a> و <a href="./public/assets/fonts/manrope-LICENSE.txt">Manrope</a> و آیکون‌های <a href="./public/assets/lucide-LICENSE.txt">Lucide</a> همراه با مجوزهایشان در پروژه قرار دارند و از همان سرور بارگذاری می‌شوند.</p>
