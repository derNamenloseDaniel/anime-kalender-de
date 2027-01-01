# Szenarien des Logik-Belegs (26.10.2026, `tools/logik-beleg.mjs`) für `tools/commit-data-test.sh`, das diese Datei einbindet
# und `szenario`, `pruefe`, `aufrufe`, `bau_szenario` mitbringt.
# Der Bau-Commit trägt „Logik-geprueft: <Abdruck>“ nur, wenn check:logic für genau diesen Inhalt grün war; ein Klon des Fernstands
# bestätigt mit `logik-beleg.mjs gueltig` (so liest es der Deploy), dass der Beleg dort gilt.

# Beleg-Zeile des obersten Commits im Fernstand (leer, wenn keine).
beleg_im_fernstand() {
  local zeile
  zeile="$(git -C "$ORIGIN" log -1 --format=%B main 2> /dev/null | grep -o '^Logik-geprueft: [0-9a-f]\{64\}$')" || zeile=""
  echo "$zeile"
}
# ja, wenn der Deploy-Schritt „Logik-Beleg“ im Klon des Fernstands den Beleg anerkennt.
deploy_erkennt() {
  rm -rf "$ARBEIT/$1/klon" "$ARBEIT/$1/ausgabe.txt"
  git clone -q "$ORIGIN" "$ARBEIT/$1/klon" 2> /dev/null
  (cd "$ARBEIT/$1/klon" && GITHUB_OUTPUT="$ARBEIT/$1/ausgabe.txt" node tools/logik-beleg.mjs gueltig > /dev/null 2>&1)
  grep -qs '^gueltig=1$' "$ARBEIT/$1/ausgabe.txt" && echo ja || echo nein
}

echo "Logik-Beleg: grüner Bau-Lauf ohne Vorprüfung fährt check:logic einmal und schreibt den Beleg in den Commit"
bau_szenario beleg-eigen
pruefe "Exit 0" 0 "$CODE"
pruefe "check:logic einmal" 1 "$(aufrufe beleg-eigen check:logic)"
BELEG_EIGEN="$(beleg_im_fernstand)"
pruefe "Commit trägt die Beleg-Zeile" ja "$([ -n "$BELEG_EIGEN" ] && echo ja || echo nein)"
pruefe "der Deploy erkennt den Beleg im Klon" ja "$(deploy_erkennt beleg-eigen)"

echo "Logik-Beleg: die Vorprüfung hat denselben Inhalt schon grün geprüft: check:logic entfällt, der Beleg bleibt"
mkdir -p "$ARBEIT/beleg-vor"
printf '%s' "${BELEG_EIGEN#Logik-geprueft: }" > "$ARBEIT/beleg-vor/gruen.txt"
bau_szenario beleg-vor LOGIK_GRUEN_DATEI="$ARBEIT/beleg-vor/gruen.txt"
pruefe "Exit 0" 0 "$CODE"
pruefe "check:logic nicht gefahren" 0 "$(aufrufe beleg-vor check:logic)"
pruefe "check:bestand trotzdem gefahren" 1 "$(aufrufe beleg-vor check:bestand)"
pruefe "Log nennt die Auslassung" ja "$(grep -q 'check:logic übersprungen: gleicher Inhalt' "$ARBEIT/beleg-vor/log.txt" && echo ja || echo nein)"
pruefe "Commit trägt denselben Beleg" "$BELEG_EIGEN" "$(beleg_im_fernstand)"
pruefe "der Deploy erkennt den Beleg im Klon" ja "$(deploy_erkennt beleg-vor)"

echo "Logik-Beleg: die Vorprüfung gilt für anderen Inhalt: check:logic läuft"
mkdir -p "$ARBEIT/beleg-fremd"
printf '%s' "$(printf 'f%.0s' $(seq 1 64))" > "$ARBEIT/beleg-fremd/gruen.txt"
bau_szenario beleg-fremd LOGIK_GRUEN_DATEI="$ARBEIT/beleg-fremd/gruen.txt"
pruefe "Exit 0" 0 "$CODE"
pruefe "check:logic einmal" 1 "$(aufrufe beleg-fremd check:logic)"
pruefe "Commit trägt den Beleg des tatsächlich geprüften Inhalts" "$BELEG_EIGEN" "$(beleg_im_fernstand)"

echo "Logik-Beleg: leere oder fehlende Beleg-Datei: check:logic läuft"
mkdir -p "$ARBEIT/beleg-leer"
: > "$ARBEIT/beleg-leer/gruen.txt"
bau_szenario beleg-leer LOGIK_GRUEN_DATEI="$ARBEIT/beleg-leer/gruen.txt"
pruefe "leere Datei: check:logic einmal" 1 "$(aufrufe beleg-leer check:logic)"
bau_szenario beleg-fehlt LOGIK_GRUEN_DATEI="$ARBEIT/beleg-fehlt/gibt-es-nicht.txt"
pruefe "fehlende Datei: Exit 0, check:logic einmal" "0 1" "$CODE $(aufrufe beleg-fehlt check:logic)"

# Ein früherer Bau-Commit im Verlauf: BELEG_ZEILE_ALT in seiner Nachricht, BELEG_AUTOR als Adresse.
frueherer_bau() { git -C "$1" -c user.name=t -c "user.email=$BELEG_AUTOR" commit -q --allow-empty -m "chore(data): Bestand neu gebaut" -m "$BELEG_ZEILE_ALT"; }
BOT_ADRESSE="41898282+github-actions[bot]@users.noreply.github.com"

echo "Logik-Beleg: ein Bau-Commit im Verlauf belegt denselben Inhalt: check:logic entfällt, der neue Commit trägt den Beleg weiter"
START_DANACH=frueherer_bau BELEG_AUTOR="$BOT_ADRESSE" BELEG_ZEILE_ALT="$BELEG_EIGEN" bau_szenario beleg-verlauf
pruefe "Exit 0" 0 "$CODE"
pruefe "check:logic nicht gefahren" 0 "$(aufrufe beleg-verlauf check:logic)"
pruefe "check:bestand trotzdem gefahren" 1 "$(aufrufe beleg-verlauf check:bestand)"
pruefe "Log nennt die Auslassung" ja "$(grep -q 'check:logic übersprungen: ein Bau-Commit der letzten 30' "$ARBEIT/beleg-verlauf/log.txt" && echo ja || echo nein)"
pruefe "Commit trägt denselben Beleg" "$BELEG_EIGEN" "$(beleg_im_fernstand)"

echo "Logik-Beleg: dieselbe Zeile von einem Menschen belegt nichts"
START_DANACH=frueherer_bau BELEG_AUTOR="mensch@example.org" BELEG_ZEILE_ALT="$BELEG_EIGEN" bau_szenario beleg-verlauf-mensch
pruefe "check:logic einmal" 1 "$(aufrufe beleg-verlauf-mensch check:logic)"

echo "Logik-Beleg: der Bau-Commit im Verlauf belegt einen anderen Inhalt: check:logic läuft"
START_DANACH=frueherer_bau BELEG_AUTOR="$BOT_ADRESSE" BELEG_ZEILE_ALT="Logik-geprueft: $(printf 'e%.0s' $(seq 1 64))" bau_szenario beleg-verlauf-fremd
pruefe "check:logic einmal" 1 "$(aufrufe beleg-verlauf-fremd check:logic)"

# Lesespur wie aus dem Nachlauf, über dem Startstand gebaut: „nie“ liest nichts, „quelle“ liest die Datei, die der Lauf ändert.
# SPUR_CODE=alt: die Spur stammt von anderem Code.
spur_vom_start() {
  (cd "$1" && node --input-type=module -e '
    import { writeFileSync } from "node:fs"
    import { dateiStaende } from "./tools/logik-beleg.mjs"
    const staende = Object.fromEntries(dateiStaende("."))
    if (process.env.SPUR_CODE === "alt") staende["tools/logik-spur.mjs"] = "0".repeat(40)
    const p = (liest) => ({ liest, ordner: [], immer: null })
    const pruefungen = { nie: p([]), quelle: p(["data/anisearch.json"]) }
    writeFileSync(process.env.SPUR_ZIEL, JSON.stringify({ zeit: new Date().toISOString(), dateien: staende, pruefungen }))
  ' spur-vom-start)
}
mit_spur() { local name="$1"; shift; mkdir -p "$ARBEIT/$name"; UNBEWEGT=ja START_DANACH=spur_vom_start SPUR_ZIEL="$ARBEIT/$name/spur.json" bau_szenario "$name" LOGIK_SPUR_DATEI="$ARBEIT/$name/spur.json" "$@"; }
ausgelassen() { if [ -f "$ARBEIT/$1/ohne.txt" ]; then cat "$ARBEIT/$1/ohne.txt"; fi; }

echo "Lesespur: nur Daten geändert: check:logic läuft ohne die Prüfung, die nichts davon liest; der Beleg steht im Commit"
mit_spur spur-teil
pruefe "Exit 0" 0 "$CODE"
pruefe "check:logic einmal" 1 "$(aufrufe spur-teil check:logic)"
pruefe "ausgelassen ist genau die Prüfung ohne geänderte Datei" "nie " "$(ausgelassen spur-teil)"
pruefe "Log nennt Zahl und Grund" ja "$(grep -q 'check:logic lässt 1 von 2 Prüfungen aus: Code gleich' "$ARBEIT/spur-teil/log.txt" && echo ja || echo nein)"
pruefe "Commit trägt die Beleg-Zeile" ja "$([ -n "$(beleg_im_fernstand)" ] && echo ja || echo nein)"

echo "Lesespur von anderem Code: alles läuft"
SPUR_CODE=alt mit_spur spur-alt
pruefe "check:logic einmal, nichts ausgelassen" "1 " "$(aufrufe spur-alt check:logic) $(ausgelassen spur-alt)"
pruefe "check:logic ohne --ohne aufgerufen" 0 "$(aufrufe spur-alt --ohne)"
pruefe "Log nennt den Grund" ja "$(grep -q 'check:logic voll: seit der Spur geändert: tools/logik-spur.mjs' "$ARBEIT/spur-alt/log.txt" && echo ja || echo nein)"

echo "Lesespur fehlt: alles läuft"
UNBEWEGT=ja bau_szenario spur-fehlt LOGIK_SPUR_DATEI="$ARBEIT/spur-fehlt/gibt-es-nicht.json"
pruefe "Exit 0, check:logic einmal, nichts ausgelassen" "0 1 " "$CODE $(aufrufe spur-fehlt check:logic) $(ausgelassen spur-fehlt)"

echo "Lesespur: die verkürzte check:logic ist rot: kein Beleg, Lauf rot"
mit_spur spur-rot FAKE_LOGIK=fail
pruefe "Exit ≠ 0" ja "$([ "$CODE" -ne 0 ] && echo ja || echo nein)"
pruefe "kein Beleg im Commit" "" "$(beleg_im_fernstand)"

echo "Logik-Beleg: check:logic rot: kein Beleg im Commit (nur die Quellen gehen hinaus)"
bau_szenario beleg-rot FAKE_LOGIK=fail
pruefe "Exit ≠ 0" ja "$([ "$CODE" -ne 0 ] && echo ja || echo nein)"
pruefe "kein Beleg im Commit" "" "$(beleg_im_fernstand)"
pruefe "der Deploy erkennt keinen Beleg" nein "$(deploy_erkennt beleg-rot)"

echo "Logik-Beleg: check:bestand rot: kein Beleg, check:logic nicht gefahren"
bau_szenario beleg-bestand-rot FAKE_BESTAND=fail
pruefe "kein Beleg im Commit" "" "$(beleg_im_fernstand)"
pruefe "check:logic nicht gefahren" 0 "$(aufrufe beleg-bestand-rot check:logic)"

echo "Logik-Beleg: Abruf-Lauf ohne Bau (NUR_QUELLEN=1): kein Beleg"
szenario beleg-abruf NUR_QUELLEN=1
pruefe "kein Beleg im Commit" "" "$(beleg_im_fernstand)"

# Ausgabe des Baus, die nie in einen Commit geht (data:dub-checks, `NIE_COMMITTET` in logik-beleg.mjs): der Handstand liegt im Fernstand, der Lauf überschreibt ihn.
ausgabe_start() { mkdir -p "$1/data" && echo "Handstand" > "$1/data/dub-pruefliste-zurueckgestellt.md"; }
ausgabe_lauf() { echo "Bau: 17 offene Verweise" > "$1/data/dub-pruefliste-zurueckgestellt.md"; }
# Code-Datei, die ein Bau-Schritt schreibt und kein Commit aufnimmt (liegt weder in QUELLEN noch in ERZEUGNISSE).
fremd_lauf() { echo "x" > "$1/tools/bau-ausgabe.mjs"; }

echo "Logik-Beleg: Bau-Ausgabe ohne Commit (überschriebene Handstand-Datei, Fernstand unbewegt): der Beleg bleibt und der Deploy erkennt ihn im Klon"
UNBEWEGT=ja START_EXTRA=ausgabe_start LAUF_EXTRA=ausgabe_lauf bau_szenario beleg-ausgabe
pruefe "Exit 0" 0 "$CODE"
pruefe "der Fernstand behält den Handstand" Handstand "$(git -C "$ORIGIN" show main:data/dub-pruefliste-zurueckgestellt.md)"
pruefe "Commit trägt die Beleg-Zeile" ja "$([ -n "$(beleg_im_fernstand)" ] && echo ja || echo nein)"
pruefe "der Deploy erkennt den Beleg im Klon" ja "$(deploy_erkennt beleg-ausgabe)"

echo "Logik-Beleg: eine andere nie committete Datei außerhalb der Datenpfade: kein Beleg, die Warnung nennt den Pfad im Lauf-Log"
LAUF_EXTRA=fremd_lauf bau_szenario beleg-ungestagt
pruefe "Exit 0" 0 "$CODE"
pruefe "kein Beleg im Commit" "" "$(beleg_im_fernstand)"
pruefe "der Deploy erkennt keinen Beleg" nein "$(deploy_erkennt beleg-ungestagt)"
pruefe "Log nennt den Pfad" ja "$(grep -q '^::warning::Logik-Beleg entfällt, der Commit nähme nicht mit: tools/bau-ausgabe.mjs$' "$ARBEIT/beleg-ungestagt/log.txt" && echo ja || echo nein)"

# Anlass 22.12.2026: `07-plutotv.md` stand nicht in QUELLEN; jeder Bestandsbau verlor den Beleg, jeder Daten-Deploy fuhr check:logic erneut.
anbieter_lauf() { mkdir -p "$1/daniel-zum-abarbeiten/listen" && echo "Pluto TV: 3 offen" > "$1/daniel-zum-abarbeiten/listen/07-plutotv.md"; }

echo "Logik-Beleg: der Bau schreibt eine neue Anbieterliste (Pluto TV): sie geht in den Commit, der Beleg bleibt"
LAUF_EXTRA=anbieter_lauf bau_szenario beleg-anbieterliste
pruefe "Exit 0" 0 "$CODE"
pruefe "Liste liegt im Fernstand" ja "$(im_fernstand daniel-zum-abarbeiten/listen/07-plutotv.md)"
pruefe "Commit trägt die Beleg-Zeile" ja "$([ -n "$(beleg_im_fernstand)" ] && echo ja || echo nein)"
pruefe "der Deploy erkennt den Beleg im Klon" ja "$(deploy_erkennt beleg-anbieterliste)"
