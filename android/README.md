# FJRoom for Android

[Standard 1.0.1](https://github.com/Daronely/FJRoom/releases/tag/android-1.0.1) · [Myket 1.0.2](https://github.com/Daronely/FJRoom/releases/tag/android-myket-1.0.2) · [Myket setup](MYKET.md) · [SHA256SUMS](SHA256SUMS)

The current Android sources and SHA256SUMS are for Myket. Use tag `android-1.0.1` to build Standard. These editions share an ID and a signer. Downgrading can require uninstalling and clearing local data.

Android 8 or newer with a current Android System WebView and internet access. Java uses the system renderer. The app connects to https://fj.jx3.ir/ and stores site data in its own profile. It requests the microphone when the site asks to capture audio. Windows and other browsers have separate permissions. Android’s system picker handles imports and exports. No tracking SDK or broad storage permission is included.

Build the unsigned APK with JDK 17 or 21, SDK platform 36, Build Tools 36.0.0 and zip. Set ANDROID_HOME and run `./android/build.sh`. For your own signed fork, set FJ_KEYSTORE to an absolute private PKCS12 path with alias fjroom and FJ_PASSWORD_FILE to a protected file outside the checkout. Use a different application ID for your own product. Never commit signing credentials.

## Releases

Keep the package ID and signing identity stable. Increment versionCode, versionName and the Android user-agent suffix. Review the manifest, run apksigner and zipalign, update SHA256SUMS and the workflow, and verify the public release with Android release verification. Check real calls, Bluetooth, the system file picker and process recovery on physical phones. Keep the app foregrounded for calls. Android can limit background audio and screen capture. Google Play distribution is separate.

## Distribution and signing

[Persian Bazaar checklist and store copy](BAZAAR.md) · [Public certificate](cert/FJRoom-signing.pem) · [Binary DER](cert/FJRoom-signing.der)

Compare the certificate SHA-256 printed by `apksigner verify --print-certs FJRoom-Android.apk` with `sha256sum android/cert/FJRoom-signing.der`. Check the download itself against [SHA256SUMS](SHA256SUMS). A public certificate cannot sign updates.

To produce a store bundle, use the signing environment above, Python 3 and Bash. Set BUNDLETOOL to the absolute path of [bundletool-all-1.18.3.jar](https://github.com/google/bundletool/releases/tag/1.18.3) and run `bash android/bundle.sh`. It checks the tool digest, builds the companion APK, signs and validates the AAB, and writes checksums under android/build/. Archive the exact uploaded files. Packaging timestamps can change hashes on rebuild. Verify the final store signing identity before offering updates to direct APK users.
