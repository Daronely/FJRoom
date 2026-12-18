# FJRoom Android 1.0.1

[Download APK](https://github.com/Daronely/FJRoom/releases/download/android-1.0.1/FJRoom-Android.apk) · [Source and build instructions](https://github.com/Daronely/FJRoom/tree/android-1.0.1/android)

Version 1.0.1 waits for connectivity and retries after network changes while keeping the offline controls accessible. It does not reload active rooms. Install over 1.0.0 without clearing data.

The Android build opens the official bilingual rooms in the system WebView. It includes a native loading screen, retry and network recovery, a microphone request limited to the official origin, the Android document picker and back navigation. Android 8+ and an up-to-date WebView are required. Internet access is needed for rooms. Keep calls in the foreground. Background audio and screen sharing depend on the system.

Download FJRoom-Android.apk and SHA256SUMS. Run `sha256sum -c SHA256SUMS` and verify the signer with `apksigner verify --print-certs FJRoom-Android.apk`. Open the verified APK with Android’s package installer. This is direct distribution. Android may ask about the source or scan the app. Keep Play Protect enabled. Future updates need the same signing key. Removing the app clears local settings and saved sounds.

## فارسی

نسخهٔ ۱.۰.۱ پس از برگشت اینترنت با کمی مکث دوباره متصل می‌شود. صفحهٔ اتاق فعال را دوباره بارگذاری نمی‌کند. روی نسخهٔ قبلی نصب کن.

برنامهٔ اندروید با WebView سیستم به سرویس رسمی وصل می‌شود. صفحهٔ بارگذاری، نمایش قطع اینترنت، تلاش دوباره، انتخاب فایل و مجوز میکروفون دارد. به اندروید ۸ یا جدیدتر، WebView به‌روز و اینترنت نیاز داری. هنگام مکالمه برنامه را باز نگه دار. عملکرد در پس‌زمینه و اشتراک صفحه به محدودیت‌های سیستم وابسته است.

از بخش Assets فایل APK و SHA256SUMS را بگیر و صحت فایل را بررسی کن. این انتشار مستقیم است و ممکن است اندروید دربارهٔ منبع نصب سؤال کند. Play Protect را روشن نگه دار. برای ارتقا نسخهٔ جدید با همان امضا را روی قبلی نصب کن. حذف برنامه داده‌های محلی را پاک می‌کند.

**Signing certificate SHA-256**

`62e1946b5babaee6fb1f87613806c3cec6adcdc437f0bc2e8403614fcad752c4`
