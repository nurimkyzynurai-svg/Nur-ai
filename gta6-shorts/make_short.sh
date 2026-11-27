#!/usr/bin/env bash
# Нарезка вертикального Shorts (1080x1920) из СВОЕЙ записи геймплея.
# Использование:
#   ./make_short.sh <видео> <начало> <длительность_сек> "<текст хука>" <выход.mp4>
# Пример:
#   ./make_short.sh gameplay.mp4 00:12:30 25 "1 ЗВЕЗДА → 5 ЗВЁЗД ЗА 30 СЕК" short01.mp4
#
# Что делает:
#  - центр кадра крупно + размытый фон сверху/снизу (стандарт для Shorts)
#  - крупный текст хука первые 3 секунды
#  - последние 0.4 сек плавно переходят в первый кадр → видео «зацикливается»
set -euo pipefail
IN="$1"; START="$2"; DUR="$3"; HOOK="$4"; OUT="$5"
FONT="${FONT:-/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf}"
[ -f "$FONT" ] || FONT="$(fc-match -f '%{file}' 'DejaVu Sans:bold')"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
printf '%s' "$HOOK" > "$TMP/hook.txt"

XF=0.4
OFF=$(awk -v d="$DUR" -v x="$XF" 'BEGIN{printf "%.2f", d-x}')

ffmpeg -hide_banner -loglevel error -y -ss "$START" -t "$DUR" -i "$IN" \
  -filter_complex "
    [0:v]split[a][b];
    [a]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,boxblur=20:2[bg];
    [b]scale=1080:-2[fg];
    [bg][fg]overlay=(W-w)/2:(H-h)/2,fps=30,format=yuv420p[base];
    [base]split[m][s];
    [s]trim=0:${XF},setpts=PTS-STARTPTS[head];
    [m][head]xfade=transition=fade:duration=${XF}:offset=${OFF}[looped];
    [looped]drawtext=fontfile='${FONT}':textfile='${TMP}/hook.txt':fontsize=72:fontcolor=white:
      borderw=6:bordercolor=black:x=(w-text_w)/2:y=h*0.16:enable='lt(t,3)'[v]" \
  -map "[v]" -map 0:a? -t "$DUR" -c:v libx264 -preset veryfast -crf 20 \
  -c:a aac -b:a 160k -af "afade=t=out:st=${OFF}:d=${XF}" -movflags +faststart "$OUT"
echo "Готово: $OUT"
