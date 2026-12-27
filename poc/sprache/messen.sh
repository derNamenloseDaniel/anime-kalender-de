#!/usr/bin/env bash
# Prüft, baut und misst Titelsuche und Titeldatei-Leser in Blood und TypeScript. Jede Zeile „MESS name;Sekunden;CPU;System;RAM in KB“.
set -uo pipefail
mkdir -p ergebnis
E=$PWD/ergebnis
mess() { # Name, Befehl…
  local name=$1; shift
  /usr/bin/time -f "%e;%U;%S;%M" -o "$E/zeit.txt" "$@" > "$E/aus.txt" 2>&1
  local code=$?
  echo "MESS $name;$(tail -1 "$E/zeit.txt");code $code;$(tail -1 "$E/aus.txt" | cut -c1-160)"
  if [ $code -ne 0 ]; then head -c 5000 "$E/aus.txt"; fi
}

echo "== Blood: prüfen, testen, bauen"
cd poc/sprache
mess "blood check kalt" blood check
mess "blood test kalt" blood test
mess "blood build suche" blood build -o "$E/suche"
mess "blood build lesen" blood build suche.lesen.main -o "$E/lesen"
for r in 1 2 3; do # echte Codeänderung, jedes Mal eine andere
  sed -i "s/gemeinsam \* [0-9]* >= (paare.len() + andere.len()) \* [0-9]*/gemeinsam * $((20 * (r + 1))) >= (paare.len() + andere.len()) * $((6 * (r + 1)))/" suche.blood
  mess "blood test nach Codeänderung $r" blood test
  mess "blood build nach Codeänderung $r" blood build -o "$E/suche"
done
cd ../..

echo "== Blood: WebAssembly"
cp poc/sprache/suche.blood poc/sprache/schnell.blood poc/web/
(cd poc/web && mess "blood build wasm" blood build suche.root -o "$E/suche.wasm" --cdylib --target wasm32-unknown-unknown --opt z)
[ -f "$E/suche.wasm" ] && node poc/web/lauf.mjs "$E/suche.wasm"

ls -l "$E"
TS="node --experimental-strip-types --no-warnings"
echo "== Laufzeit, abwechselnd"
for r in 0 1 2 3; do
  for n in 1 6; do
    mess "blood n=$n r=$r" "$E/suche" "$E/titel.txt" "$E/fragen.txt" $n
    mess "blood getunt n=$n r=$r" "$E/suche" "$E/titel.txt" "$E/fragen.txt" $n --schnell
    mess "ts wie heute n=$n r=$r" $TS poc/sprache/suche.ts "$E/titel.txt" "$E/fragen.txt" $n
    mess "ts getunt n=$n r=$r" $TS poc/sprache/suche.ts "$E/titel.txt" "$E/fragen.txt" $n --schnell
  done
  for n in 1 11; do
    mess "lesen blood n=$n r=$r" "$E/lesen" public/data/titles.json $n
    mess "lesen ts n=$n r=$r" $TS poc/sprache/lesen.ts public/data/titles.json $n
  done
done
