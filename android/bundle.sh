#!/bin/bash
# Use the same resource IDs and DEX as the companion APK.
set -euo pipefail
cd "$(dirname "$0")"
sdk=${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}
tools=${BUILD_TOOLS:-$sdk/build-tools/36.0.0}
: "${BUNDLETOOL:?Set BUNDLETOOL to bundletool-all-1.18.3.jar}"
: "${FJ_KEYSTORE:?Set FJ_KEYSTORE}"
: "${FJ_PASSWORD_FILE:?Set FJ_PASSWORD_FILE}"
echo "a099cfa1543f55593bc2ed16a70a7c67fe54b1747bb7301f37fdfd6d91028e29  $BUNDLETOOL" | sha256sum -c -
bash build.sh
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
"$tools/aapt2" convert --output-format proto -o "$stage/base.proto" build/base.apk
python3 - "$stage" <<'PY'
from pathlib import Path
import sys, zipfile
stage = Path(sys.argv[1])
with zipfile.ZipFile(stage/'base.proto') as res, zipfile.ZipFile(stage/'base.zip','w') as module:
    for name in res.namelist():
        if name == "classes.dex": continue
        module.writestr('manifest/AndroidManifest.xml' if name=='AndroidManifest.xml' else name,res.read(name))
    module.write('build/classes.dex','dex/classes.dex')
PY
java -jar "$BUNDLETOOL" build-bundle --modules="$stage/base.zip" --output="$stage/unsigned.aab"
java -m jdk.jartool/sun.security.tools.jarsigner.Main -keystore "$FJ_KEYSTORE" -storetype PKCS12 -storepass:file "$FJ_PASSWORD_FILE" -signedjar "$stage/app.aab" "$stage/unsigned.aab" fjroom
java -m jdk.jartool/sun.security.tools.jarsigner.Main -verify "$stage/app.aab"
java -jar "$BUNDLETOOL" validate --bundle="$stage/app.aab"
cp "$stage/app.aab" build/FJRoom-Android.aab
(cd build && sha256sum FJRoom-Android.apk FJRoom-Android.aab > SHA256SUMS)
