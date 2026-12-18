#!/bin/bash
# Run only on the disposable emulator in the manual workflow.
set -eu
[[ "$(adb get-serialno)" == emulator-* ]]
app=ir.jx3.fjroom
trap 'adb shell cmd connectivity airplane-mode disable; adb uninstall "$app"' EXIT
open_app() { adb shell am start -W -n "$app/.RoomActivity"; }
visible() {
  for i in {1..9}; do
    adb shell uiautomator dump /sdcard/fj.xml >/dev/null || continue
    adb exec-out cat /sdcard/fj.xml >"$RUNNER_TEMP/ui.xml"
    if grep -Eq "$1" "$RUNNER_TEMP/ui.xml"; then return 0; fi
    sleep 2
  done
  grep -oE 'text="[^"]+"' "$RUNNER_TEMP/ui.xml" | head -8 | sed 's/^/::notice::/' || true
  adb shell ip route | head -4 | sed 's/^/::notice::/' || true
  adb shell cmd wifi status | head -4 | cut -c1-105 | sed 's/^/::notice::/' || true
  adb shell dumpsys connectivity | grep -E 'Active default network|VALIDATED' | head -3 | cut -c1-105 | sed 's/^/::notice::/' || true
  echo "::error::Missing expected screen $1"
  return 1
}
network_up() {
  adb shell cmd connectivity airplane-mode disable
  adb shell svc data enable
  adb emu gsm data home || true
  adb shell svc wifi enable
  sleep 3
  adb shell cmd wifi connect-network AndroidWifi open || true
  for n in {1..18}; do
    if adb shell 'ip route get 8.8.8.8' 2>/dev/null | grep -q 'dev '; then
      echo "::notice::Emulator route restored"
      return 0
    fi
    sleep 2
  done
  adb shell cmd wifi status | head -4 | cut -c1-110 | sed 's/^/::notice::/' || true
  echo "::error::Emulator has no network route"
  return 1
}
network_up
open_app
visible 'Create room|ساخت اتاق'
echo '::notice::Online APK launch passed'
adb shell am force-stop "$app"
adb shell svc data disable
adb shell svc wifi disable
sleep 5
open_app
visible 'Try again'
echo '::notice::Cold offline launch shows the retry control'
network_up
visible 'Create room|ساخت اتاق'
echo '::notice::The lobby loaded after network recovery'
adb shell am force-stop "$app"
open_app
visible 'Create room|ساخت اتاق'
echo '::notice::Online restart passed'
