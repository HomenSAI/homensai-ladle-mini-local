#!/usr/bin/env bash
# Run only against an expendable emulator/debug app. Does not wipe app data.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p reports
trap 'adb logcat -d -t 4000 > reports/device-logcat.txt 2>&1 || true' EXIT
{
  echo "Host UTC: $(date -u +%FT%TZ)"
  adb devices -l
  adb shell getprop ro.build.version.release
  adb shell getprop ro.build.version.sdk
  adb shell dumpsys webviewupdate
} > reports/device-environment.txt
adb install -r app/build/outputs/apk/debug/app-debug.apk
adb install -r app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk
run_phase() {
  adb shell am instrument -r -w $2 com.homensai.laedle.minilocal.debug.test/com.homensai.laedle.DeviceTests | tee "reports/$1"
  grep -q 'RESULTS_OK=true' "reports/$1"
}
save_pictures() {
  for name in $(adb shell run-as "$APP" ls files | tr -d '\r' | grep '^shot-.*[.]jpg$'); do
    adb exec-out run-as "$APP" cat "files/$name" > "reports/device-$name"
    # Small pictures also go to the log, so a run can be reviewed without downloading its files.
    echo "::group::picture $name"; base64 -w 0 "reports/device-$name"; echo; echo '::endgroup::'
  done
}
APP=com.homensai.laedle.minilocal.debug
run_phase device-tests.txt ''
# The app must work without any network.
adb shell cmd connectivity airplane-mode enable
status=0
run_phase device-acceptance.txt '-e phase acceptance' || status=1
if [ "$status" = 0 ]; then
  # Hard stop with an unfinished form, then an update with the same signature: nothing may be lost.
  adb shell am force-stop "$APP"
  adb install -r app/build/outputs/apk/debug/app-debug.apk
  run_phase device-verify.txt '-e phase verify' || status=1
fi
save_pictures
[ "$status" = 0 ]
adb exec-out screencap -p > reports/device-screen.png
