# FJRoom Desktop 1.1.0 · Windows 10 / 11 x64

[Setup](https://github.com/Daronely/FJRoom/releases/download/desktop-1.1.0/FJRoom-Setup-x64.exe) · [Portable ZIP](https://github.com/Daronely/FJRoom/releases/download/desktop-1.1.0/FJRoom-Portable-x64.zip) · [Instructions and checksums](https://github.com/Daronely/FJRoom/tree/desktop-1.1.0/desktop)

## فارسی

- صفحهٔ اتصال با لوگوی متحرک داخل فایل برنامه است. اگر اولین اتصال برقرار نشود گزینهٔ «تلاش دوباره» را می‌بینی. با برگشت اینترنت برنامه دوباره تلاش می‌کند.
- دکمه‌های دانلود در نسخهٔ جدید سایت فقط در مرورگر دیده می‌شوند. برای نمایش این رفتار، سایت و برنامه را به‌روز کن.
- با راست‌کلیک روی نوار عنوان یا Alt+Space وارد «دسترسی میکروفون» شو. بله اجازهٔ سایت رسمی را ذخیره می‌کند، خیر آن را می‌بندد و لغو چیزی را تغییر نمی‌دهد. «دفعه بعد بپرس» انتخاب را پاک می‌کند. برای توقف صدای فعلی میکروفون را خاموش کن.
- میان‌برهای ساندبورد در پنجرهٔ فعال با میان‌بر مرورگر تداخل کمتری دارند. بیرون از کادر تایپ ترکیب Ctrl+Shift+7 را امتحان کن. محدودیت‌های خود ویندوز و انتخاب منبع اشتراک صفحه همچنان برقرارند.
- برای ارتقا برنامه را کامل ببند و نسخهٔ نصبی را اجرا کن یا کل پوشهٔ پرتابل را جایگزین کن. برای بازگشت، فایل‌های نسخهٔ قبلی را با هم برگردان.

نسخهٔ مستقل ویندوز با Rust و موتور WebView2 سیستم، سایت زندهٔ FJRoom را در پنجرهٔ خودش اجرا می‌کند. برای نصب فایل Setup را اجرا کنید. برای اجرای بدون نصب، ZIP را کامل استخراج کنید و FJRoom.exe را کنار فایل DLL اجرا کنید. بسته‌ها امضای دیجیتال ندارند. مقدار SHA256 را با فایل SHA256SUMS مقایسه کنید.

اینترنت و [WebView2 Evergreen](https://developer.microsoft.com/microsoft-edge/webview2/) لازم است. برای صحبت به میکروفون اجازه بدهید. نمایش صفحه، کدک‌ها و تشخیص گفتار به پشتیبانی سیستم وابسته‌اند. لینک‌های خارجی و پیش‌نمایش جداگانه با مرورگر پیش‌فرض باز می‌شوند. ورود و تنظیمات برنامه جدا از مرورگر است. برای حذف از تنظیمات ویندوز استفاده کنید. هر دو نسخه داده‌ها را در پوشهٔ محلی پروفایل نگه می‌دارند. راهنمای حذف کامل و پشتیبان‌گیری در لینک بالا آمده است.

## English

- A built-in connection screen opens before the first web request. Failed navigation shows a retry action. The offline screen reconnects when Windows reports that the network is back. The updated lobby hides app downloads inside this client.
- The title bar uses a transparent icon matched to display scaling. Eight icon sizes are included.
- Right-click the title bar or press Alt+Space and select Microphone access. Yes remembers access for the official site, No blocks it and Cancel preserves your choice. Ask next time resets the decision. Turn off an active mic separately. Windows privacy controls still apply.
- Soundboard chords are routed to the focused room on recent WebView2 builds. Try Ctrl+Shift+7 outside an input. Windows may reserve some combinations.
- Close the app before upgrading. Run Setup again or replace the complete portable folder. Restore the previous build as a pair to roll back.

The Rust desktop client opens the live FJRoom service in a standalone WebView2 window. Run Setup or extract the complete portable ZIP and launch FJRoom.exe. Both downloads are unsigned. Check SHA256SUMS before installation. Internet and the Microsoft WebView2 Evergreen Runtime are required.

Allow microphone access when prompted. Screen sharing, codecs and transcription depend on runtime support. External links and separate previews open in the default browser. Windows Settings removes the installed app. Both editions retain local data in %LOCALAPPDATA%\FJRoom\Profile. Close the app and back up the profile before removing it. See the instructions above for build, removal and upgrade steps.

[Web server installation and cPanel package](https://github.com/Daronely/FJRoom/releases/latest) · No server migration required.
