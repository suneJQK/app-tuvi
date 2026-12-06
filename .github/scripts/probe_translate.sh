#!/usr/bin/env bash
UA="Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36"
out=""
probe() { local name=$1; shift
  local r; r=$(curl -s -m 15 -A "$UA" -w ' [HTTP %{http_code}]' "$@" 2>&1 | tr '\n' ' ' | cut -c1-400); out+="$name => $r%0A"; }
U="https://translate.googleapis.com/translate_a/t?client=gtx"
probe "single q auto" -X POST --data-urlencode "q=Hello world" "$U&sl=auto&tl=vi"
probe "single q en" -X POST --data-urlencode "q=Hello world" "$U&sl=en&tl=vi"
probe "entities" -X POST --data-urlencode "q=Don't forget <Tom> & \"Jerry\"" --data-urlencode "q=Line one
line two" "$U&sl=auto&tl=vi"
probe "zh target" -X POST --data-urlencode "q=Good morning" "$U&sl=auto&tl=zh-CN"
probe "japanese src" -X POST --data-urlencode "q=こんにちは世界" "$U&sl=auto&tl=vi"
probe "already vi" -X POST --data-urlencode "q=Xin chào các bạn" "$U&sl=auto&tl=vi"
Q=(); for i in $(seq 1 150); do Q+=(--data-urlencode "q=Item number $i"); done
probe "150 q" -X POST "${Q[@]}" "$U&sl=auto&tl=vi" -o /dev/null
probe "no UA" -X POST -A "" --data-urlencode "q=Hello" "$U&sl=auto&tl=vi"
echo "::notice title=Translate probe::$out"
