#!/bin/sh
# JDK 17+ with Android SDK Platform 36 and Build Tools 36.0.0. No Gradle daemon.
set -eu
cd "$(dirname "$0")"
sdk=${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}
jar=${ANDROID_JAR:-$sdk/platforms/android-36/android.jar}
tools=${BUILD_TOOLS:-$sdk/build-tools/36.0.0}
test -r "$jar"
mkdir -p build
rm -rf build/classes
mkdir -p build/classes
"$tools/aapt2" compile --dir res -o build/res.zip
"$tools/aapt2" link -A assets -I "$jar" --manifest AndroidManifest.xml --java build -o build/base.apk build/res.zip
aidl=com/android/vending/billing/IInAppBillingService
"$tools/aidl" -Imyket -p"$(dirname "$jar")/framework.aidl" -obuild "myket/$aidl.aidl"
java -m jdk.compiler/com.sun.tools.javac.Main -encoding UTF-8 -source 8 -target 8 -cp "$jar" -d build/classes src/*.java "build/$aidl.java" build/ir/jx3/fjroom/R.java
"$tools/d8" --lib "$jar" --min-api 26 --output build $(find build/classes -name '*.class')
(cd build && zip -q -0 base.apk classes.dex)
"$tools/zipalign" -f 4 build/base.apk build/unsigned.apk
if [ -n "${FJ_KEYSTORE:-}" ]; then
  apk=build/FJRoom-Android.apk
  "$tools/apksigner" sign --ks "$FJ_KEYSTORE" --ks-key-alias fjroom --ks-pass file:"${FJ_PASSWORD_FILE:?}" --out "$apk" build/unsigned.apk
  "$tools/apksigner" verify --verbose --print-certs "$apk"
  "$tools/zipalign" -c 4 "$apk"
  (cd build && sha256sum FJRoom-Android.apk > SHA256SUMS)
fi
