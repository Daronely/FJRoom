# FJRoom for Android

[Download the signed APK](https://github.com/Daronely/FJRoom/releases/download/android-1.0.0/FJRoom-Android.apk) · [SHA256SUMS](SHA256SUMS)

Android 8 or newer with a current Android System WebView and internet access. Java uses the system renderer. The app connects to https://fj.jx3.ir/ and stores site data in its own profile. It requests the microphone when the site asks to capture audio. Windows and other browsers have separate permissions. Android’s system picker handles imports and exports. No tracking SDK or broad storage permission is included.

Build the unsigned APK with JDK 17 or 21, SDK platform 36, Build Tools 36.0.0 and zip. Set ANDROID_HOME and run `./android/build.sh`. For your own signed fork, set FJ_KEYSTORE to an absolute private PKCS12 path with alias fjroom and FJ_PASSWORD_FILE to a protected file outside the checkout. Use a different application ID for your own product. Never commit signing credentials.

## Releases

Keep the package ID and signing identity stable. Increment versionCode, versionName and the Android user-agent suffix. Review the manifest, run apksigner and zipalign, update SHA256SUMS and the workflow, and verify the public release with Android release verification. Check real calls, Bluetooth, the system file picker and process recovery on physical phones. Keep the app foregrounded for calls. Android can limit background audio and screen capture. Google Play distribution is separate.
