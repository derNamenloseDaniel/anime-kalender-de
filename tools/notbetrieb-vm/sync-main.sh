#!/usr/bin/env bash
# Hält die VM-Kopie auf dem Stand von main, solange GitHub nutzbar ist (Notbetrieb, tools/notbetrieb.mjs). Nur lesender, anonymer Abruf.
# Ohne diesen Abgleich liefe ein Notlauf auf dem Stand vom 28.11.2026 und legte alten Code samt Daten über die Live-Seite.
# Aufruf: sync-main.sh (vom Wächter, nur bei GitHub „ok“). Schreibt $DIR/sync.json {"am": <ms>, "sha": …} nur bei Erfolg.
# Exit: 0 abgeglichen, 1 Fehler, 3 übersprungen (Datenlauf aktiv), 10 abgeglichen, aber Notlauf-Commits vorher auf einem Zweig gesichert.
# Umgebung für Tests: AK_SYNC_QUELLE (statt GitHub), AK_NOTBETRIEB_DIR, HOME.
set -euo pipefail
REPO="$HOME/anime-kalender-de"
DIR="${AK_NOTBETRIEB_DIR:-$HOME/.ak-notbetrieb}"
QUELLE="${AK_SYNC_QUELLE:-https://github.com/derNamenloseDaniel/anime-kalender-de.git}"
mkdir -p "$DIR"
exec 9>"$HOME/.ak-lauf.lock"
if command -v flock >/dev/null; then flock -n 9 || { echo "Abgleich übersprungen: Datenlauf aktiv"; exit 3; }; fi
cd "$REPO"
# Nie flach: der frühere flache Abruf machte die VM-Kopie shallow (Befund 29.11.2026); eine schon flache Kopie wird hier vervollständigt,
# ohne Blobs (Messung auf der VM: 4 s und +18 MB, mit Blobs 129 s und +585 MB). Die Blobs der Spitze holt der Reset unten nach.
unshallow=""
[ "$(git rev-parse --is-shallow-repository)" = true ] && unshallow="--unshallow --filter=blob:none"
timeout 900 git fetch -q $unshallow "$QUELLE" main || { echo "Abgleich ROT: fetch"; exit 1; }
neu="$(git rev-parse FETCH_HEAD)"
letzter="$(sed -n 's/.*"sha": *"\([0-9a-f]*\)".*/\1/p' "$DIR/sync.json" 2>/dev/null || true)"
ergebnis=0
if [ "$neu" != "$(git rev-parse HEAD)" ]; then
  # Eigene Arbeit der VM (Notlauf-Commits oder offene Änderungen) nie stumm verwerfen: erst auf einen Zweig sichern.
  if [ "$(git rev-parse HEAD)" != "$letzter" ] || [ -n "$(git status --porcelain --untracked-files=no)" ]; then
    zweig="notbetrieb/$(date +%Y-%m-%d-%H%M%S)"
    git checkout -q -b "$zweig"
    git add -u
    git -c user.name=anime-kalender-vm -c user.email=vm@anime-kalender.invalid commit -q -m "Sicherung vor Abgleich" || true
    git checkout -q main
    echo "Notlauf-Stand gesichert auf $zweig"
    ergebnis=10
  fi
  git reset -q --hard FETCH_HEAD
fi
# Das lokale Bare-Repo (origin der VM-Kopie) muss denselben Stand tragen, sonst weigert sich tools/commit-data.sh.
remote="$(git ls-remote origin main | cut -f1)"
if [ "$remote" != "$neu" ]; then
  # Das Bare-Repo holt den Stand selbst und flach (Spitze samt Baum): ein Push aus der vollständigen, blobfreien Kopie müsste die ganze
  # Historie samt Blobs nachladen (Probe 29.11.2026: über 100 s ohne Ende).
  timeout 600 git --git-dir="$HOME/ak-origin.git" fetch -q --depth=1 "$QUELLE" "+$neu:refs/heads/main"
fi
# Wächter und Laufskript laufen aus ~/notbetrieb und ~/vm-lauf.sh (cron); der Abgleich zieht sie nach, über eine Temp-Datei (ein laufendes Skript behält seine Fassung).
for paar in "tools/notbetrieb.mjs:$HOME/notbetrieb/notbetrieb.mjs" "tools/notbetrieb-vm/vm-lauf.sh:$HOME/vm-lauf.sh" "tools/notbetrieb-vm/sync-main.sh:$HOME/notbetrieb/sync-main.sh" "tools/notbetrieb-vm/cache-ergaenzen.mjs:$HOME/notbetrieb/cache-ergaenzen.mjs"; do
  von="${paar%%:*}"
  nach="${paar#*:}"
  if [ -f "$von" ] && ! cmp -s "$von" "$nach"; then
    mkdir -p "$(dirname "$nach")"
    cp "$von" "$nach.neu"
    mv "$nach.neu" "$nach"
    echo "Nachgezogen: $nach"
  fi
done
if [ -f package-lock.json ]; then
  lock="$(sha256sum package-lock.json | cut -d' ' -f1)"
  if [ "$lock" != "$(cat "$DIR/lock.sha" 2>/dev/null || true)" ]; then
    npm ci --no-audit --no-fund >/dev/null 2>&1 || { echo "Abgleich ROT: npm ci"; exit 1; }
    echo "$lock" > "$DIR/lock.sha"
  fi
fi
echo "Abgleich: ${neu:0:10}"
printf '{"am": %s000, "sha": "%s"}\n' "$(date +%s)" "$neu" > "$DIR/sync.json"
exit "$ergebnis"
