#!/bin/bash
# Run only on the disposable emulator in the manual workflow.
set -eu
[[ "$(adb get-serialno)" == emulator-* ]]
app=ir.jx3.fjroom
trap 'adb shell cmd connectivity airplane-mode disable; adb uninstall "$app"' EXIT
open_app() { adb shell am start -W -n "$app/.RoomActivity"; }
visible() {
  for i in {1..12}; do
    adb shell uiautomator dump /sdcard/fj.xml >/dev/null || continue
    adb exec-out cat /sdcard/fj.xml >"$RUNNER_TEMP/ui.xml"
    if grep -Eq "$1" "$RUNNER_TEMP/ui.xml"; then return 0; fi
    sleep 2
  done
  grep -oE 'text="[^"]+"' "$RUNNER_TEMP/ui.xml" | head -8 | sed 's/^/::notice::/' || true
  adb shell dumpsys connectivity | grep -E 'Active default network|VALIDATED' | head -3 | cut -c1-105 | sed 's/^/::notice::/' || true
  echo "::error::Missing expected screen $1"
  return 1
}
adb shell cmd connectivity airplane-mode enable
sleep 4
open_app
visible 'Try again'
echo '::notice::Cold offline launch shows the retry control'
adb shell cmd connectivity airplane-mode disable
adb shell svc wifi enable
adb shell svc data enable
sleep 6
echo "::notice::Emulator radio state $(adb shell settings get global airplane_mode_on), Wi-Fi $(adb shell settings get global wifi_on)"
visible 'Create room|ساخت اتاق'
echo '::notice::The lobby loaded after network recovery'
adb shell am force-stop "$app"
open_app
visible 'Create room|ساخت اتاق'
echo '::notice::Online restart passed'
