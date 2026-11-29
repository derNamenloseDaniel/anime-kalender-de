#!/usr/bin/env bash
# Hält die VM-Kopie auf dem Stand von main, solange GitHub nutzbar ist (Notbetrieb, tools/notbetrieb.mjs). Nur lesender, anonymer Abruf.
# Ohne diesen Abgleich liefe ein Notlauf auf dem Stand vom 28.11.2026 und legte alten Code samt Daten über die Live-Seite.
# Aufruf: sync-main.sh (vom Wächter, nur bei GitHub „ok“). Schreibt ~/.ak-notbetrieb/sync.json {"am": <ms>, "sha": …} nur bei Erfolg.
set -u
REPO="$HOME/anime-kalender-de"
DIR="$HOME/.ak-notbetrieb"
mkdir -p "$DIR"
exec 9>"$HOME/.ak-lauf.lock"
flock -n 9 || { echo "Abgleich übersprungen: Datenlauf aktiv"; exit 0; }
cd "$REPO" || exit 1
git fetch -q --depth=1 https://github.com/derNamenloseDaniel/anime-kalender-de.git main || { echo "Abgleich ROT: fetch"; exit 1; }
neu="$(git rev-parse FETCH_HEAD)"
[ "$neu" = "$(git rev-parse HEAD)" ] || git reset -q --hard FETCH_HEAD || { echo "Abgleich ROT: reset"; exit 1; }
# Das lokale Bare-Repo (origin der VM-Kopie) muss denselben Stand tragen, sonst weigert sich tools/commit-data.sh.
if [ "$(git ls-remote origin main | cut -f1)" != "$neu" ]; then
  git --git-dir="$HOME/ak-origin.git" config receive.shallowUpdate true
  git push -q -f origin HEAD:main || { echo "Abgleich ROT: push ins lokale Bare-Repo"; exit 1; }
fi
lock="$(sha256sum package-lock.json | cut -d' ' -f1)"
if [ "$lock" != "$(cat "$DIR/lock.sha" 2>/dev/null)" ]; then
  npm ci --no-audit --no-fund >/dev/null 2>&1 || { echo "Abgleich ROT: npm ci"; exit 1; }
  echo "$lock" > "$DIR/lock.sha"
fi
echo "Abgleich: ${neu:0:10}"
printf '{"am": %s000, "sha": "%s"}\n' "$(date +%s)" "$neu" > "$DIR/sync.json"
