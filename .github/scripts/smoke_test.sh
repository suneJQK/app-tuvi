#!/usr/bin/env bash
# Kiểm thử khói trên máy ảo: cài APK, mở app, bấm Bắt đầu, chấp nhận quyền ghi màn hình,
# chạm bong bóng nổi – rồi kiểm tra logcat xem có crash không.
set -u
PKG=com.tuvi.screentranslator
APK=app/build/outputs/apk/debug/app-debug.apk
OUT=smoke
mkdir -p $OUT
exec > >(tee $OUT/steps.txt) 2>&1

adb wait-for-device
adb logcat -c
adb install -r -g "$APK" || { echo "install failed"; exit 1; }
adb shell appops set $PKG SYSTEM_ALERT_WINDOW allow
adb shell pm grant $PKG android.permission.POST_NOTIFICATIONS 2>/dev/null || true

tap_text() { # tap_text "<regex on text or resource-id>"
  local pattern="$1"
  local attempt
  for attempt in 1 2 3 4; do
  rm -f $OUT/ui.xml
  adb shell rm -f /sdcard/ui.xml
  adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1
  adb pull /sdcard/ui.xml $OUT/ui.xml >/dev/null 2>&1
  local bounds
  bounds=$(python3 - "$pattern" <<'PY'
import re,sys
pat=re.compile(sys.argv[1])
try:
    xml=open('smoke/ui.xml',encoding='utf-8').read()
except OSError:
    sys.exit(0)
for node in re.findall(r'<node [^>]*>', xml):
    t=re.search(r' text="([^"]*)"',node).group(1)
    rid=re.search(r'resource-id="([^"]*)"',node).group(1)
    if pat.search(t) or pat.search(rid):
        b=re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"',node).groups()
        x1,y1,x2,y2=map(int,b); print((x1+x2)//2,(y1+y2)//2); break
PY
)
  if [ -n "$bounds" ]; then echo "tap '$pattern' at $bounds"; adb shell input tap $bounds; return 0; fi
  sleep 3
  done
  echo "not found: $pattern"; return 1
}

# Đóng hộp thoại "… isn't responding" của hệ thống (máy ảo chậm) nếu có
dismiss_anr() {
  adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1
  local b
  b=$(adb shell cat /sdcard/ui.xml 2>/dev/null | python3 -c "
import re,sys
x=sys.stdin.read()
if 'responding' in x:
    for n in re.findall(r'<node [^>]*>', x):
        if re.search(r'text=\"(Wait|Đợi)\"', n) or 'aerr_wait' in n:
            a=list(map(int,re.search(r'bounds=\"\[(\d+),(\d+)\]\[(\d+),(\d+)\]\"',n).groups()))
            print((a[0]+a[2])//2,(a[1]+a[3])//2); break
")
  if [ -n "$b" ]; then echo "dismissed system ANR dialog"; adb shell input tap $b; sleep 2; fi
}

echo "== launch"
adb shell am start -W -n $PKG/.MainActivity
sleep 6
adb exec-out screencap -p > $OUT/1_main.png

echo "== language picker"
dismiss_anr
tap_text "id/targetBox$" && sleep 4
adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; adb pull /sdcard/ui.xml $OUT/picker.xml >/dev/null 2>&1
echo "picker rows: $(grep -o 'resource-id="[^"]*langName"' $OUT/picker.xml | wc -l)"
echo "picker ime shown: $(adb shell dumpsys input_method | grep -m1 -oE 'mInputShown=[a-z]+')"
adb exec-out screencap -p > $OUT/1c_picker.png
tap_text "id/searchInput$" && sleep 1 && adb shell input text "duc" && sleep 2
adb shell input keyevent KEYCODE_BACK
sleep 2
echo "filtered: $(adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; adb shell cat /sdcard/ui.xml | grep -oE 'text="Tiếng [^"]*"' | head -5 | tr '\n' ' ')"
adb shell input keyevent KEYCODE_BACK
sleep 1

echo "== scroll to display settings"
adb shell input swipe 500 1800 500 300 400
sleep 1
adb shell input swipe 500 1800 500 600 400
sleep 2
adb exec-out screencap -p > $OUT/1b_scrolled.png

echo "== start"
dismiss_anr
adb shell input swipe 500 1800 500 300 300
sleep 2
tap_text "id/btnStart$"
sleep 4
adb exec-out screencap -p > $OUT/2_consent.png
# Hộp thoại hệ thống "Start recording or casting" – nút xác nhận
tap_text "^(Start|Start now|Bắt đầu|Bắt đầu ngay)$|android:id/button1" || true
sleep 6
adb exec-out screencap -p > $OUT/3_after_start.png

echo "== open English test screen and tap bubble"
dismiss_anr
adb shell am start -n $PKG/.TestTextActivity
sleep 5
adb exec-out screencap -p > $OUT/3b_test_screen.png
# Bong bóng nằm ở x=8dp, y=1/3 chiều cao màn hình, kích thước 56dp
SIZE=$(adb shell wm size | grep -oE "[0-9]+x[0-9]+" | tail -1)
DENS=$(adb shell wm density | grep -oE "[0-9]+" | tail -1)
H=${SIZE#*x}
BX=$(( (8 + 28) * DENS / 160 ))
BY=$(( H / 3 + 28 * DENS / 160 ))
echo "tap bubble at $BX $BY (size $SIZE density $DENS)"
adb shell input tap $BX $BY
for i in $(seq 1 60); do sleep 1; n=$(adb shell dumpsys window windows | grep -cE "Window\{.*screentranslator\}"); [ "$n" -ge 2 ] && break; done; echo "waited ${i}s"; sleep 1
adb exec-out screencap -p > $OUT/4_translated.png
adb shell dumpsys window windows | grep -E "Window\{.*screentranslator\}" > $OUT/overlay_windows.txt
echo "overlay windows after tap: $(wc -l < $OUT/overlay_windows.txt)"
adb shell dumpsys window windows | grep -A30 -E "Window #[0-9]+ Window\{.*screentranslator\}" | grep -E "Window #|mAttrs|mFrame|frame=|mViewVisibility|mHasSurface|isOnScreen|isVisible|mShownPosition|alpha|mDrawState" > $OUT/overlay_detail.txt
# Chạm vào bản dịch đoạn văn dài → thẻ xem đầy đủ
adb shell input tap 528 400
sleep 2
adb exec-out screencap -p > $OUT/5_detail.png
# Chạm bong bóng để đóng bản dịch
adb shell input tap $BX $BY
sleep 3
adb exec-out screencap -p > $OUT/6_closed.png

echo "== Japanese test screen (auto-detect script)"
adb shell am start -n $PKG/.TestTextActivity --es lang ja
sleep 5
adb shell input tap $BX $BY
for i in $(seq 1 60); do sleep 1; n=$(adb shell dumpsys window windows | grep -cE "Window\{.*screentranslator\}"); [ "$n" -ge 2 ] && break; done; echo "waited ${i}s (ja)"; sleep 1
adb exec-out screencap -p > $OUT/7_cjk.png

echo "app pid at end: '$(adb shell pidof $PKG | tr -d '\r')'"
adb shell dumpsys meminfo $PKG | grep -E "TOTAL PSS|TOTAL RSS|Native Heap" | head -3 | sed 's/^/mem: /'
adb logcat -d > $OUT/logcat.txt
adb logcat -d -s ScreenTranslateService:V TranslatorEngine:V ScreenCapturer:V OnlineTranslator:V AndroidRuntime:E > $OUT/app_tags.txt
grep -iE "lowmemorykiller|lmkd.*kill|Killing [0-9]+:$PKG|Process $PKG .* has died" $OUT/logcat.txt | tail -5 | sed 's/^/kill: /'
APP_PID=$(adb shell pidof $PKG | tr -d '\r')
adb logcat -d --pid=$APP_PID > $OUT/app_log.txt 2>/dev/null || true
# Kiểm tra dịch vụ & bong bóng nổi có đang chạy không
adb shell dumpsys window windows | grep -E "Window\{.*(screentranslator|ScreenTranslator)" | head -20 > $OUT/windows.txt
grep -c "ScreenTranslateService" <(adb shell dumpsys activity services $PKG) > $OUT/service_running.txt || true
adb shell dumpsys activity services $PKG > $OUT/services.txt
if grep -qE "FATAL EXCEPTION|ANR in $PKG" $OUT/logcat.txt; then
  grep -A40 -E "FATAL EXCEPTION|ANR in" $OUT/logcat.txt > $OUT/crash.txt
  echo "CRASH DETECTED"; cat $OUT/crash.txt
  exit 1
fi
echo "No crash detected"
