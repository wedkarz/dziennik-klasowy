#!/bin/sh
set -eu
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
curl -fLSs --retry 3 'https://api.dane.gov.pl/media/resources/20260216/Wykaz_szk%C3%B3%C5%82_i_plac%C3%B3wek_o%C5%9Bwiatowych_30.09.2025_.xlsx' -o "$work/sio.xlsx"
python3 ops/sio.py "$work/sio.xlsx" > "$work/sio.csv"
if [ "$#" -gt 0 ]; then
  "$@" exec -T app node ops/import.js < "$work/sio.csv"
else
  node ops/import.js "$work/sio.csv"
fi
