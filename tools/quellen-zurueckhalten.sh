#!/usr/bin/env bash
#
# Ist der Probebau nur an einzelnen Titeln rot, deren neuen Stand zurückhalten und den Rest durchlassen (22.12.2026, Regeln: tools/sammel-zurueckhalten.mjs).
#
# Wird mit `source` geladen (`quellen-pr.sh`, nach quellen-pruefen.sh und quellen-bauprobe.sh). Arbeitet auf dem Fund-Commit (HEAD, HEAD^1 = main): setzt die
# Einträge der Titel auf den Stand von main, ergänzt den Commit und fährt Probebau und `check:logic` erneut. Nur wenn beides grün ist, wird der Zweig neu
# gepusht; sonst steht HEAD wieder auf dem unveränderten Fund.
#
# `QUELLEN_ZURUECKFRIST` ist ein Schalter für den Test; kein Workflow setzt ihn.

# Gesamtfrist aller Runden: ein Probebau dauert rund 4 min (höchstens drei Runden), check:logic 7 bis 10 min (21.12.2026). Passt in jeden Job mit Probebau, das rechnet
# der Wächter nach (`pruefeFristen`, tools/sammler-pruefschritt-waechter.mjs).
QUELLEN_ZURUECKFRIST_STANDARD=1500

# Den Fund-Commit durch den Stand des Arbeitsbaums ersetzen: nur Getracktes und die Zustandsdateien, nie was der Probebau unter data/ neu anlegt.
zurueck_ergaenzen() {
  git add -u -- data && { [ ! -d data/sammel-zurueckgehalten ] || git add -A -- data/sammel-zurueckgehalten; } && git -c user.name="$BOT_NAME" -c user.email="$BOT_MAIL" commit --amend --no-edit --quiet
}
zurueck_pushen() { git push origin "$ZWEIG" --force --quiet >&2; }

# Restsekunden bis $1, höchstens $2, mindestens 1 (timeout 0 hieße: ohne Frist).
zurueck_rest() {
  local rest=$(($1 - SECONDS))
  [ "$rest" -le "$2" ] || rest="$2"
  [ "$rest" -ge 1 ] || rest=1
  echo "$rest"
}

# Runden: zurücksetzen, Probebau; nennt er weitere Titel, kommen sie dazu (die Obergrenze zieht `anwenden`). $1 = Fund-Commit, $2 = Ende. stdout: Grund, wenn nicht grün.
zurueck_runden() {
  local fund="$1" ende="$2" grund rot
  while [ -f "$ZURUECK_ORDNER/titel.json" ]; do
    git reset --hard "$fund" --quiet || return 1
    grund="$(node tools/sammel-zurueckhalten.mjs anwenden "$ZURUECK_ORDNER" "$fund^1" "$fund" "$SCHLUESSEL")" || { echo "$grund"; return 1; }
    zurueck_ergaenzen || { echo "der Commit ließ sich nicht ergänzen"; return 1; }
    rot=0
    grund="$(QUELLEN_OHNE_BASIS=1 QUELLEN_BAUFRIST="$(zurueck_rest "$ende" "${QUELLEN_BAUFRIST:-$QUELLEN_BAUFRIST_STANDARD}")" quellen_bauprobe)" || rot=1
    if [ "$rot" = 1 ] && [ ! -f "$ZURUECK_ORDNER/titel.json" ]; then
      echo "auch ohne die Titel rot: $(printf '%s' "$grund" | tr '\n' ' ' | cut -c1-300)"
      return 1
    fi
  done
}

# Exit 0: zurückgehalten und gepusht, Text in $ZURUECK_ORDNER/bericht.md; Exit 1: nicht, Grund auf stdout, HEAD wie vorher.
quellen_zurueckhalten() {
  local fund ende grund
  fund="$(git rev-parse HEAD)"
  ende=$((SECONDS + ${QUELLEN_ZURUECKFRIST:-$QUELLEN_ZURUECKFRIST_STANDARD}))
  rm -f "$ZURUECK_ORDNER/liste.json"
  if ! grund="$(zurueck_runden "$fund" "$ende")"; then
    :
  elif ! grund="$(QUELLEN_PRUEFFRIST="$(zurueck_rest "$ende" "${QUELLEN_PRUEFFRIST:-$QUELLEN_PRUEFFRIST_STANDARD}")" quellen_pruefen)" && grund="$(quellen_neue_fehler "$grund")" && [ -n "$grund" ]; then
    grund="die Datenprüfung ist ohne die Titel rot: $(printf '%s' "$grund" | tr '\n' ' ' | cut -c1-300)"
  elif ! zurueck_pushen; then
    grund="der Zweig ließ sich nicht neu pushen"
  else
    return 0
  fi
  git reset --hard "$fund" --quiet
  echo "$grund"
  return 1
}

# Fund ohne Zurückgehaltene: ein Zustand aus dem vorigen Lauf ist erledigt. Scheitert der Push, bleibt er stehen (Warnung), der Fund geht trotzdem durch.
quellen_zurueck_aufheben() {
  local fund
  fund="$(git rev-parse HEAD)"
  node tools/sammel-zurueckhalten.mjs aufheben "$SCHLUESSEL" > /dev/null || return 0
  if zurueck_ergaenzen && zurueck_pushen; then
    echo "Zuletzt zurückgehaltene Titel dieses Funds gehen wieder durch."
    return 0
  fi
  git reset --hard "$fund" --quiet
  echo "::warning title=Zustand nicht aufgehoben::Die Liste zurückgehaltener Titel dieses Funds blieb stehen; der nächste Lauf versucht es erneut."
}
