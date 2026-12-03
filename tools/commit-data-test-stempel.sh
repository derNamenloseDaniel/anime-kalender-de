# Bestandsbau, der nur Zeitstempel ändert (28.11.2026, `tools/stempel-nur.mjs`) für `tools/commit-data-test.sh`, das diese Datei einbindet
# und `szenario`, `pruefe`, `frei`, `im_fernstand` mitbringt. Zwei echte Fälle aus dem Bestand (Commit 119d89f13e: nur Stempel; Commit
# 42144c8316: dazu `empfehlung.json` mit pool 1518 → 1519) in klein: meta.json mit generatedAt, dazu je Fall eine echte Datenänderung.

stempel_start() {
  mkdir -p "$1/public/data"
  printf '{\n  "generatedAt": "2026-11-29T09:10:19.333Z",\n  "titleCount": 2927\n}\n' > "$1/public/data/meta.json"
  echo '{"pool":1518}' > "$1/public/data/empfehlung.json"
}
# Nur der Stempel ändert sich.
stempel_lauf_nur() {
  printf '{\n  "generatedAt": "2026-11-29T10:09:15.090Z",\n  "titleCount": 2927\n}\n' > "$1/public/data/meta.json"
  echo '[3]' > "$1/data/cache/quittung-offen/vorfaelle-loeschen.json"
}
# Stempel und eine echte Änderung.
stempel_lauf_echt() {
  stempel_lauf_nur "$1"
  echo '{"pool":1519}' > "$1/public/data/empfehlung.json"
}
# Wie viele Commits der Bot auf main gelegt hat: Fernstand nach dem Lauf minus der Stand vor dem Lauf (Start + Fremdcommit = 2).
commits_im_fernstand() { git -C "$ORIGIN" rev-list --count main; }

echo "Bestandsbau (BAU_LAUF=1), nur generatedAt ändert sich: kein Commit, Exit 0, Quittungen frei"
UNBEWEGT=ja LAUF_AENDERT=nein START_EXTRA=stempel_start LAUF_EXTRA=stempel_lauf_nur szenario stempelnur BAU_LAUF=1
pruefe "nur Stempel: Exit 0" 0 "$CODE"
pruefe "nur Stempel: Meldung" ja "$(grep -q '^Nur Zeitstempel geändert — nichts zu committen\.$' "$ARBEIT/stempelnur/log.txt" && echo ja || echo nein)"
pruefe "nur Stempel: kein neuer Commit (nur der Startstand)" 1 "$(commits_im_fernstand)"
pruefe "nur Stempel: Quittungen frei (auch Vorfälle löschen)" "ja ja ja" "$(frei rohfolgen-abhaken.json) $(frei pruefungen-abhaken.json) $(frei vorfaelle-loeschen.json)"
pruefe "nur Stempel: Index leer (wie bei „Keine Änderung“)" 0 "$(git -C "$LAUF" diff --staged --name-only | wc -l | tr -d ' ')"

# Fehlt public/og, steht der Lauf rot (Pflicht-Erzeugnis), und der Diff der übrigen Pfade ist trotzdem nur Stempel: rot bleibt rot.
stempel_lauf_ohne_og() {
  stempel_lauf_nur "$1"
  rm -r "$1/public/og"
}
echo "Bestandsbau (BAU_LAUF=1), nur Stempel, aber Pflicht-Erzeugnis fehlt: Exit ≠ 0, kein Commit, Quittungen bleiben offen"
UNBEWEGT=ja LAUF_AENDERT=nein START_EXTRA=stempel_start LAUF_EXTRA=stempel_lauf_ohne_og szenario stempelrot BAU_LAUF=1
pruefe "Stempel und rot: Exit ≠ 0" ja "$([ "$CODE" -ne 0 ] && echo ja || echo nein)"
pruefe "Stempel und rot: Fehler nennt den Ordner" ja "$(grep -q '^::error::Pflicht-Erzeugnis fehlt: public/og$' "$ARBEIT/stempelrot/log.txt" && echo ja || echo nein)"
pruefe "Stempel und rot: Stempelweg genommen" ja "$(grep -q '^Nur Zeitstempel geändert' "$ARBEIT/stempelrot/log.txt" && echo ja || echo nein)"
pruefe "Stempel und rot: kein neuer Commit" 1 "$(commits_im_fernstand)"
pruefe "Stempel und rot: Quittungen nicht frei" "nein nein nein" "$(frei rohfolgen-abhaken.json) $(frei pruefungen-abhaken.json) $(frei vorfaelle-loeschen.json)"

echo "Bestandsbau (BAU_LAUF=1), generatedAt und echte Änderung: wird committet"
UNBEWEGT=ja LAUF_AENDERT=nein START_EXTRA=stempel_start LAUF_EXTRA=stempel_lauf_echt szenario stempelecht BAU_LAUF=1
pruefe "echte Änderung: Exit 0" 0 "$CODE"
pruefe "echte Änderung: ein Commit mehr" 2 "$(commits_im_fernstand)"
pruefe "echte Änderung: Wert im Fernstand" '{"pool":1519}' "$(git -C "$ORIGIN" show main:public/data/empfehlung.json | tr -d '\n')"
pruefe "echte Änderung: kein Stempel-Hinweis" nein "$(grep -q 'Nur Zeitstempel' "$ARBEIT/stempelecht/log.txt" && echo ja || echo nein)"

echo "Sammler-Lauf (ohne BAU_LAUF), nur generatedAt: bleibt beim bisherigen Weg und wird committet"
UNBEWEGT=ja LAUF_AENDERT=nein START_EXTRA=stempel_start LAUF_EXTRA=stempel_lauf_nur szenario stempelsammler
pruefe "Sammler: ein Commit mehr" 2 "$(commits_im_fernstand)"

# Täglicher Stempel (03.12.2026, `tagesStempelFaellig`): Der Bau schreibt einen reinen Stempel-Diff nur fest, wenn das im Repo stehende lastOk der berührten
# Quelle älter ist als der letzte 20-Uhr-Zeitpunkt. Feste Daten statt Uhr: 2999 ist nie älter, 2000 immer.
gesund_start() {
  stempel_start "$1"
  printf '{"tv-programm":{"lastOk":"%s","lastRun":"%s","lastCount":279}}\n' "$GESUND_ALT" "$GESUND_ALT" > "$1/data/source-health.json"
}
gesund_lauf() {
  stempel_lauf_nur "$1"
  printf '{"tv-programm":{"lastOk":"2999-02-01T00:00:00.000Z","lastRun":"2999-02-01T00:00:00.000Z","lastCount":280}}\n' > "$1/data/source-health.json"
}
echo "Bestandsbau (BAU_LAUF=1), nur Stempel samt source-health, lastOk im Repo nach dem 20-Uhr-Zeitpunkt: kein Commit"
GESUND_ALT=2999-01-01T00:00:00.000Z UNBEWEGT=ja LAUF_AENDERT=nein START_EXTRA=gesund_start LAUF_EXTRA=gesund_lauf szenario gesundfrisch BAU_LAUF=1
pruefe "Tagesstempel nicht fällig: Exit 0" 0 "$CODE"
pruefe "Tagesstempel nicht fällig: Meldung" ja "$(grep -q '^Nur Zeitstempel geändert — nichts zu committen\.$' "$ARBEIT/gesundfrisch/log.txt" && echo ja || echo nein)"
pruefe "Tagesstempel nicht fällig: kein neuer Commit" 1 "$(commits_im_fernstand)"

echo "Bestandsbau (BAU_LAUF=1), nur Stempel samt source-health, lastOk im Repo vor dem 20-Uhr-Zeitpunkt: wird einmal festgeschrieben"
GESUND_ALT=2000-01-01T00:00:00.000Z UNBEWEGT=ja LAUF_AENDERT=nein START_EXTRA=gesund_start LAUF_EXTRA=gesund_lauf szenario gesundalt BAU_LAUF=1
pruefe "Tagesstempel fällig: Exit 0" 0 "$CODE"
pruefe "Tagesstempel fällig: ein Commit mehr" 2 "$(commits_im_fernstand)"
pruefe "Tagesstempel fällig: Stempel im Fernstand" 2999-02-01T00:00:00.000Z "$(git -C "$ORIGIN" show main:data/source-health.json | grep -o '"lastOk":"[^"]*"' | cut -d'"' -f4)"
pruefe "Tagesstempel fällig: keine „Nur Zeitstempel“-Meldung" nein "$(grep -q '^Nur Zeitstempel geändert' "$ARBEIT/gesundalt/log.txt" && echo ja || echo nein)"
