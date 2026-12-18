# Android 1.0.2 · Myket review build

[Signed APK](FJRoom-Android.apk) · [Checksum](SHA256SUMS) · [Public certificate](cert/FJRoom-signing.pem)

Package `ir.jx3.fjroom`, code 3, minimum API 26, target 36. The app binds to the installed Myket billing service with the [1.19 AIDL interface](https://github.com/myketstore/myket-billing-client/blob/1.19/billing/src/main/aidl/com/android/vending/billing/IInAppBillingService.aidl). The original Apache 2.0 header is preserved. The billing sheet requires Myket to be installed and signed in. The Android checkout offers no alternate payment link.

## Product mapping

| ID | Term | Myket price (IRR) | Consume after delivery |
| --- | --- | ---: | --- |
| 1 | 30 days | 150,000 | Yes |
| 3 | 90 days | 300,000 | Yes |
| 6 | 180 days | 500,000 | Yes |
| 12 | 360 days | 950,000 | Yes |
| 20 | Lifetime | 3,000,000 | No |

These are one-time in-app products. They do not automatically renew. Keep the product prices consistent with the display values in `android/assets/shop.js`. Myket controls the final charge. Web and Windows continue to use the existing administrator catalog, discount codes and Telegram flow. Pro status follows the signed-in FJRoom account across devices.

## Deployment and testing

1. Deploy `src/Myket.php` and `public/myket.php` together. Supply the application access token as a private file `config/myket.secret` outside the document root, readable only by the PHP account. Require PHP cURL, OpenSSL, SQLite and outbound HTTPS. Rotate secrets privately. Do not replace the Android signing key.
2. Run `php tests/myket.php`. The server checks the signed raw invoice, package, product, state, account-bound purchase payload and Myket verification before delivery. A unique receipt digest and the entitlement update share a SQLite transaction. Keep the myket_orders table in backups. Restoration retries delivery or consumption for the original account only.
3. Follow [build instructions](README.md) using Android SDK 36 with framework.aidl. Confirm the signed APK hash and the certificate. Validate Pro in Persian and English after each change to the web plan dialog. The bundled store UI depends on the dialog IDs and replaces the normal purchase controls inside the app.
4. Test with a Myket-authorized device and test account before rollout. Verify cancellation, successful purchase, interruption followed by restore, repeated purchases for timed products, lifetime ownership and sign-in on another device. Do not use a production charge for automated checks. Refund reconciliation is manual.
