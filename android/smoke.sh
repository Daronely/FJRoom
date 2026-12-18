#!/bin/bash
# Run only on the disposable emulator in the manual workflow.
set -Eeuo pipefail
# Bound every adb call, including diagnostics and exit cleanup.
adb() { timeout --kill-after=3 10 "$(type -P adb)" "$@"; }
trap 'echo "::error::Android command failed on line $LINENO"; adb logcat -d -b crash | tail -10 | cut -c1-155 | sed "s/^/::notice::/"' ERR
[[ "$(adb get-serialno)" == emulator-* ]]
app=ir.jx3.fjroom
trap 'adb shell cmd connectivity airplane-mode disable; adb uninstall "$app"' EXIT
open_app() {
  adb shell input keyevent KEYCODE_WAKEUP
  adb shell wm dismiss-keyguard || true
  adb shell am start -W -n "$app/.RoomActivity" | sed 's/^/::notice::/'
  sleep 5
  if ! adb shell pidof "$app" >/dev/null; then
    adb shell dumpsys activity exit-info "$app" | head -25 || true
    adb logcat -d | grep -E "ir.jx3.fjroom|AndroidRuntime|Fatal signal|lmkd|FATAL" | tail -40 | cut -c1-205 || true
    return 1
  fi
  echo "::notice::Android process $(adb shell pidof "$app"), foreground $(adb shell dumpsys window | grep mCurrentFocus | head -1)"
}
visible() {
  for i in {1..7}; do
    sleep 3
    # Animated pages can prevent UIAutomator from reaching its idle state.
    # Also check the pixels actually painted by the system WebView.
    adb exec-out screencap -p >"$RUNNER_TEMP/next.png" || { adb get-state || return 1; continue; }
    mv "$RUNNER_TEMP/next.png" "$RUNNER_TEMP/screen.png"
    [[ -s "$RUNNER_TEMP/screen.png" ]] || continue
    echo "::notice::Frame $i size $(wc -c <"$RUNNER_TEMP/screen.png")"
    rm -f "$RUNNER_TEMP/screen.txt"
    tesseract "$RUNNER_TEMP/screen.png" "$RUNNER_TEMP/screen" --psm 11 2>/dev/null || true
    if (( i == 1 || i == 4 )); then
      echo "::notice::Frame $i $(head -c 185 "$RUNNER_TEMP/screen.txt" | tr '\n' ' ')"
    fi
    if grep -Eiq "$1" "$RUNNER_TEMP/screen.txt"; then
      echo "::notice::Text visible on screen ($1)"
      return 0
    fi
  done
  echo "::notice::Screen $(head -c 240 "$RUNNER_TEMP/screen.txt" | tr '\n' ' ')"
  echo "::notice::Foreground $(adb shell dumpsys window | grep mCurrentFocus | head -1)"
  adb logcat -b crash -d | tail -25 | cut -c 1-165 | sed 's/^/::notice::/' || true
  adb logcat -d | grep -E 'chromium.*(ERROR|CONSOLE)|net::ERR|FATAL EXCEPTION|RoomActivity.*Exception' | tail -6 | cut -c1-165 | sed 's/^/::notice::/' || true
  if test -f "$RUNNER_TEMP/ui.xml"; then
    echo "::notice::Accessibility $(head -c 290 "$RUNNER_TEMP/ui.xml")"
  fi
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
adb shell settings put global stay_on_while_plugged_in 7
adb shell wm size 600x1200
adb shell wm density 240
adb shell settings put secure show_ime_with_hard_keyboard 0
network_up
sleep 12
open_app
visible 'Create *room|ساخت اتاق|One *link. *one *room|Room *size|Room *template|Talk, sketch and code together'
echo '::notice::Online APK launch passed'
adb shell am force-stop "$app"
adb shell svc data disable
adb shell svc wifi disable
sleep 5
open_app
# The native retry button can be missed by OCR on light gradients.
# Read its Android accessibility node while the animated site is inactive.
if adb shell uiautomator dump /sdcard/offline.xml >/dev/null &&
   adb exec-out cat /sdcard/offline.xml >"$RUNNER_TEMP/ui.xml" &&
   grep -Eq 'text="Try again"[^>]*clickable="true"[^>]*enabled="true"[^>]*bounds="[^"]+"' "$RUNNER_TEMP/ui.xml"; then
  echo '::notice::Native retry control is visible and enabled'
else
  visible 'Try *again'
fi
echo '::notice::Cold offline launch shows the retry control'
network_up
visible 'Create *room|ساخت اتاق|One *link. *one *room|Room *size|Room *template|Talk, sketch and code together'
echo '::notice::The lobby loaded after network recovery'
adb shell am force-stop "$app"
open_app
visible 'Create *room|ساخت اتاق|One *link. *one *room|Room *size|Room *template|Talk, sketch and code together'
echo '::notice::Online restart passed'
