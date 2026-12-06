#!/usr/bin/env bash
# Kiểm tra nhanh các điểm truy cập Google Dịch (chỉ để chẩn đoán)
UA="Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36"
out=""
probe() { # name, curl args...
  local name=$1; shift
  local r; r=$(curl -s -m 15 -A "$UA" -w ' [HTTP %{http_code} %{time_total}s]' "$@" 2>&1 | tr '\n' ' ' | cut -c1-300)
  out+="$name => $r%0A"
}
probe "A gtx single GET" "https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=vi&dt=t&q=Hello%20world.%0AGood%20morning"
probe "B gtx single POST" -X POST -H "Content-Type: application/x-www-form-urlencoded;charset=UTF-8" --data-urlencode "q=Hello world" "https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=vi&dt=t"
probe "C dict-chrome-ex googleapis POST multi q" -X POST --data-urlencode "q=Hello world" --data-urlencode "q=Settings" "https://translate.googleapis.com/translate_a/t?client=dict-chrome-ex&sl=auto&tl=vi"
probe "D dict-chrome-ex clients5 GET multi q" "https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=auto&tl=vi&q=Hello%20world&q=Settings"
probe "E dict-chrome-ex clients5 sl=en" "https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=en&tl=vi&q=Hello%20world&q=Settings"
probe "F gtx t googleapis multi q" -X POST --data-urlencode "q=Hello world" --data-urlencode "q=Settings" "https://translate.googleapis.com/translate_a/t?client=gtx&sl=auto&tl=vi"
probe "G translate.google.com gtx" "https://translate.google.com/translate_a/single?client=gtx&sl=auto&tl=vi&dt=t&q=Hello%20world"
probe "H mobile m" "https://translate.google.com/m?sl=auto&tl=vi&q=Hello%20world" -o /dev/null
probe "I mymemory" "https://api.mymemory.translated.net/get?q=Hello%20world&langpair=en|vi"
echo "::notice title=Translate probe::$out"
