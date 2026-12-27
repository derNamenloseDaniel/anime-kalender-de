#!/usr/bin/env bash
# Prüft, baut und misst die Titelsuche in Blood und TypeScript. Jede Zeile „MESS name;Sekunden;CPU;RAM in MB“.
set -uo pipefail
mkdir -p ergebnis
mess() { # Name, Befehl…
  local name=$1; shift
  /usr/bin/time -f "%e;%U;%S;%M" -o ergebnis/zeit.txt "$@" > ergebnis/aus.txt 2>&1
  local code=$?
  echo "MESS $name;$(tail -1 ergebnis/zeit.txt);code $code;$(tail -1 ergebnis/aus.txt | cut -c1-160)"
  if [ $code -ne 0 ]; then head -c 6000 ergebnis/aus.txt; fi
}

echo "== Blood: prüfen, testen, bauen"
cd poc/sprache
mkdir -p ergebnis
for r in 1 2 3; do mess "blood check $r" blood check; done
for r in 1 2 3; do mess "blood test $r" blood test; done
mess "blood build kalt" blood build -o ../../ergebnis/suche
echo "// Änderung" >> suche.blood
mess "blood test nach Änderung" blood test
mess "blood build nach Änderung" blood build -o ../../ergebnis/suche
cd ../..
ls -l ergebnis/suche || exit 1

echo "== TypeScript: prüfen"
for r in 1 2 3; do mess "tsc $r" npx tsc --noEmit --strict --target es2022 --module nodenext --moduleResolution nodenext --types node --allowImportingTsExtensions poc/sprache/suche.ts; done

echo "== Laufzeit, 1 und 6 Durchgänge abwechselnd"
for r in 0 1 2 3 4; do
  for n in 1 6; do
    mess "blood n=$n r=$r" ergebnis/suche ergebnis/titel.txt ergebnis/fragen.txt $n
    mess "ts wie heute n=$n r=$r" node --experimental-strip-types --no-warnings poc/sprache/suche.ts ergebnis/titel.txt ergebnis/fragen.txt $n
    mess "ts getunt n=$n r=$r" node --experimental-strip-types --no-warnings poc/sprache/suche.ts ergebnis/titel.txt ergebnis/fragen.txt $n --schnell
  done
done
