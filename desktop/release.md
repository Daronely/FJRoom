# FJRoom Desktop 1.0.1 · Windows 10 / 11 x64

[Setup](https://github.com/Daronely/FJRoom/releases/download/desktop-1.0.1/FJRoom-Setup-x64.exe) · [Portable ZIP](https://github.com/Daronely/FJRoom/releases/download/desktop-1.0.1/FJRoom-Portable-x64.zip) · [Instructions and checksums](https://github.com/Daronely/FJRoom/tree/desktop-1.0.1/desktop)

## فارسی

در نسخهٔ ۱.۰.۱ باز کردن دوبارهٔ برنامه همان پنجرهٔ قبلی را بالا می‌آورد. در حالت کمینه روی موتورهای سازگار، برنامه از WebView2 می‌خواهد حافظهٔ کمتری استفاده کند. ارتباط صوتی عمداً به حالت تعلیق نمی‌رود. درخواست‌های تکراری هنگام تغییر اندازهٔ پنجره حذف شده‌اند. برای ارتقا ابتدا برنامه را کامل ببندید، سپس نصب‌کننده را اجرا یا کل محتویات ZIP را جایگزین کنید.

نسخهٔ مستقل ویندوز با Rust و موتور WebView2 سیستم، سایت زندهٔ FJRoom را در پنجرهٔ خودش اجرا می‌کند. برای نصب فایل Setup را اجرا کنید. برای اجرای بدون نصب، ZIP را کامل استخراج کنید و FJRoom.exe را کنار فایل DLL اجرا کنید. بسته‌ها امضای دیجیتال ندارند. مقدار SHA256 را با فایل SHA256SUMS مقایسه کنید.

اینترنت و [WebView2 Evergreen](https://developer.microsoft.com/microsoft-edge/webview2/) لازم است. برای صحبت به میکروفون اجازه بدهید. نمایش صفحه، کدک‌ها و تشخیص گفتار به پشتیبانی سیستم وابسته‌اند. لینک‌های خارجی و پیش‌نمایش جداگانه با مرورگر پیش‌فرض باز می‌شوند. ورود و تنظیمات برنامه جدا از مرورگر است. برای حذف از تنظیمات ویندوز استفاده کنید. هر دو نسخه داده‌ها را در پوشهٔ محلی پروفایل نگه می‌دارند. راهنمای حذف کامل و پشتیبان‌گیری در لینک بالا آمده است.

## English

Reopening the app brings back the existing window. Minimize requests WebView2’s low-memory mode when supported. This does not suspend the page. Resizing avoids repeated visibility changes. Startup uses fewer channels and a smaller executable. To upgrade, close FJRoom before installing or replacing the entire portable folder.

The Rust desktop client opens the live FJRoom service in a standalone WebView2 window. Run Setup or extract the complete portable ZIP and launch FJRoom.exe. Both downloads are unsigned. Check SHA256SUMS before installation. Internet and the Microsoft WebView2 Evergreen Runtime are required.

Allow microphone access when prompted. Screen sharing, codecs and transcription depend on runtime support. External links and separate previews open in the default browser. Windows Settings removes the installed app. Both editions retain local data in %LOCALAPPDATA%\FJRoom\Profile. Close the app and back up the profile before removing it. See the instructions above for build, removal and upgrade steps.

[Web server installation and cPanel package](https://github.com/Daronely/FJRoom/releases/tag/v9.5.0) · No server migration required.
