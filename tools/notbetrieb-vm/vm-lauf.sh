#!/usr/bin/env bash
# Datenläufe von anime-kalender-de auf der Oracle-VM, solange GitHub Actions gesperrt ist (E121/E122, ab 29.11.2026).
# Ersetzt Wecker + Sammler-PR + Bestandsbau + Deploy: Sammler → lokaler Commit → Bau → wrangler deploy. Kein Push zu GitHub;
# der Stand bleibt im VM-git (origin = lokales Bare-Repo ~/ak-origin.git, damit tools/commit-data.sh unverändert läuft).
# Bewusst weggelassen: aniSearch (VM-IP noch nicht freigegeben), Wochen-/Monatslauf, Abhaken im Briefkasten (D1 bleibt unberührt,
# die Meldungen arbeitet der nächste GitHub-Bau noch einmal ein), Messbelege (R2), Claude-Läufe.
# Löschbedingung: GitHub-Konto frei und Rückführung des VM-Stands erledigt.
# Aufruf: vm-lauf.sh stuendlich|taeglich|adn|bau
# Kein -e: die Sammelschritte sind absichtlich weich (tools/schritt.sh), ein roter Schritt stoppt den Lauf nicht.
set -uo pipefail
# Exit-Codes für den Wächter: 0 ausgeliefert, 1 Bau oder Auslieferung rot, 3 übersprungen (Lock, Auslieferung verweigert, nichts zu bauen).
ERG=0
UEBER=0
# Ohne ausdrückliches HAND=1 liefert ein Lauf außerhalb des Wächters nicht aus (alter Eintrag, cron direkt).
LAUF="${1:?Lauf fehlt}"
REPO="$HOME/anime-kalender-de"
LOGS="$HOME/ak-logs"
mkdir -p "$LOGS"
exec 9>"$HOME/.ak-lauf.lock"
# Ein Lauf zugleich (ein Arbeitsbaum). Der Stundenlauf stapelt sich nicht, er fällt aus und kommt zur nächsten Stunde wieder.
flock -n 9 || { echo "$(date '+%F %T') $LAUF übersprungen: anderer Lauf aktiv" >> "$LOGS/uebersprungen.log"; exit 3; }
exec >> "$LOGS/$LAUF-$(date +%F).log" 2>&1
echo "=== $(date '+%F %T') $LAUF ==="
REPO_ECHT="$REPO"
# Die Simulation fährt in einem frischen flachen Klon von main (direkt von GitHub, Adresse des Remotes gh) mit eigenem Wegwerf-Origin und wird
# danach verworfen: sie committet und pusht nie ins VM-git (29.11.2026: sieben Sim-Commits samt zweier voices-Dateien, die `vite build` brachen,
# blieben im VM-Stand liegen). Aus der blobfreien VM-Kopie ließe sich nicht klonen: ihr upload-pack lädt fehlende Blobs nicht nach.
SIM_DIR="$HOME/ak-sim"
sim_aufsetzen() {
  rm -rf "$SIM_DIR"; mkdir -p "$SIM_DIR/repo"
  local quelle; quelle="$(git -C "$REPO_ECHT" remote get-url gh)" || return 1
  git init -q "$SIM_DIR/repo" || return 1
  # Netzabrufe mit Zeitlimit: ein hängendes git hielte sonst über den Dateideskriptor 9 das Lock, Folgeläufe endeten mit 3.
  timeout 600 git -C "$SIM_DIR/repo" fetch -q --depth=1 "$quelle" +main:refs/remotes/gh/main || return 1
  git -C "$SIM_DIR/repo" checkout -q -B main gh/main || return 1
  # Das Wegwerf-Origin trägt die ganze Historie ohne Blobs: der Patch-Notes-Stempel vertieft den flachen Klon aus `origin` (pipeline/lib/patchnotes-datum.ts);
  # aus einem flachen Origin trügen alle 564 Notizen den heutigen Tag (Probe 29.11.2026: „51 Highlights, erlaubt sind 2“).
  local sha; sha="$(git -C "$SIM_DIR/repo" rev-parse gh/main)" || return 1
  git init -q --bare "$SIM_DIR/origin.git" || return 1
  git -C "$SIM_DIR/origin.git" config uploadpack.allowFilter true || return 1
  timeout 600 git -C "$SIM_DIR/origin.git" fetch -q --filter=blob:none "$quelle" "+$sha:refs/heads/main" || return 1
  git -C "$SIM_DIR/repo" remote add origin "$SIM_DIR/origin.git" || return 1
  git -C "$SIM_DIR/repo" update-ref refs/remotes/origin/main "$sha" || return 1
  git -C "$SIM_DIR/repo" branch -q --set-upstream-to=origin/main main || return 1
  ln -s "$REPO_ECHT/node_modules" "$SIM_DIR/repo/node_modules" || return 1
  # Der Cache gehört dem Klon (Kopie): die Simulation frischt ihn auf, ohne den der VM zu verändern.
  mkdir -p "$SIM_DIR/repo/data/cache" || return 1
  if [ -d "$REPO_ECHT/data/cache" ]; then cp -a "$REPO_ECHT/data/cache"/. "$SIM_DIR/repo/data/cache/" || return 1; fi
  REPO="$SIM_DIR/repo"
}
sim_aufraeumen() { rm -rf "$SIM_DIR"; }
if [ -n "${AK_NOTBETRIEB_SIM:-}" ]; then
  trap sim_aufraeumen EXIT
  sim_aufsetzen || { echo "Simulation ROT: frischer Klon von gh/main gescheitert"; exit 1; }
fi
cd "$REPO" || exit 1
set -a; . "$HOME/.ak-secrets"; set +a
umask 077   # /tmp/ak-env trägt den Crunchyroll-Zugang
export GITHUB_ENV=/tmp/ak-env RUNNER_TEMP=/tmp/ak-lauf-$LAUF
rm -rf "$RUNNER_TEMP" "$GITHUB_ENV"; mkdir -p "$RUNNER_TEMP"; : > "$GITHUB_ENV"
find "$LOGS" -name '*.log' -mtime +14 -delete

S() { bash tools/schritt.sh --zeit "$@"; }
zugang() { S 2m "Zugangspaket holen" -- node tools/cr-zugang-holen.mjs --github-env; set -a; . "$GITHUB_ENV"; set +a; export CR_ZUGANG="${CR_ZUGANG_FRISCH:-}"; }

einreichen() {
  source tools/quellen-liste.sh
  local p
  for p in "${QUELLEN[@]}"; do [ -e "$p" ] && git add -- "$p"; done
  git diff --cached --quiet && { echo "keine Quelländerung"; return 1; }
  git -c user.name=anime-kalender-vm -c user.email=vm@anime-kalender.invalid commit -q -m "chore(data): $1 (VM)" && git push -q origin main
}

# Die CI hält data/cache im Actions-Cache frisch; die VM erreicht ihn nicht und hätte den Stand vom ersten Kopieren (3.9.2026):
# neue Serien fehlten in anilist-media, der Bau scheiterte an der FSK-Zusicherung (Probelauf 29.11.2026). Daher höchstens alle 20 h `data:fetch`
# und `data:katalog --frisch`; die Saat (siehe unten) wird bei jedem Bau eingespielt, weil sie billig ist und den Bau sonst rot machte.
cache_auffrischen() {
  local stempel=data/cache/.vm-fetch-stempel
  # ~/cache-saat: Kopie von anilist-by-id.json und anilist-katalog.json aus dem CI-Artefakt data-cache, gezogen solange GitHub erreichbar war.
  # AniList liefert 2265 und 2268 nicht mehr (404), die CI hält sie nur im Actions-Cache; fehlende Schlüssel werden ergänzt, nie überschrieben.
  # Der Katalog der VM stammte vom 03.09., der der CI vom 28.11. (217070 fehlte, check:bestand rot): die Saat gilt, wenn sie neuer ist.
  local saat="$HOME/cache-saat"
  if [ -f "$saat/anilist-by-id.json" ]; then
    node "$HOME/notbetrieb/cache-ergaenzen.mjs" "$saat/anilist-by-id.json" data/cache/anilist-by-id.json || echo "Cache-Saat (by-id) nicht eingespielt"
  fi
  # Ob die Saat gilt, entscheidet ihr `geholtAm`, nicht die Änderungszeit der Datei (eine eben abgelegte ältere Saat ersetzte sonst einen frischeren Katalog).
  if [ -f "$saat/anilist-katalog.json" ]; then
    node "$HOME/notbetrieb/cache-ergaenzen.mjs" --katalog "$saat/anilist-katalog.json" data/cache/anilist-katalog.json || echo "Cache-Saat (Katalog) nicht eingespielt"
  fi
  [ -n "$(find "$stempel" -mmin -1200 2>/dev/null)" ] && return 0
  # tools/schritt.sh endet immer mit 0; der echte Ausgang steht als letzte Zeile (Name, Exit, Dauer) im Protokoll. Ohne Erfolg kein Stempel, der nächste Bau versucht es erneut.
  S 45m "Rohdaten auffrischen (AniList, TMDB)" -- npm run data:fetch
  [ "$(schritt_rc)" = 0 ] || return 0
  S 10m "AniList-Katalog auffrischen" -- npm run data:katalog -- --frisch
  [ "$(schritt_rc)" = 0 ] && touch "$stempel"
  return 0
}
schritt_rc() { tail -n 1 "$RUNNER_TEMP/schritte.tsv" 2>/dev/null | cut -f2; }

bau() {
  cache_auffrischen
  rm -rf data/cache/quittung-offen data/cache/quittung-frei
  npm run data:pruefungen -- --abhaken-spaeter || return 1
  for s in data:vorfaelle data:rohfolgen data:folgen-zuordnung data:urteile data:build; do npm run "$s" || { echo "BAU ROT: $s"; return 1; }; done
  npm run data:historie -- --lauf "VM $LAUF"
  for s in data:vorschlaege data:dub-checks data:extension-liste data:start-liste data:og check:extension check:wiedervorlage; do
    npm run "$s" || { echo "BAU ROT: $s"; return 1; }
  done
  BAU_LAUF=1 BAU_FRIST_EPOCH=$(( $(date +%s) + 43 * 60 )) bash tools/commit-data.sh "chore(data): Bestand neu gebaut (VM)" || { echo "BAU ROT: commit-data"; return 1; }
  ausliefern
}

# Die Sperre gegen ungewolltes Deploy (Test: tools/notbetrieb-shell.test.mjs). Simulation nie; Notbetrieb nur mit Schalterdatei und
# „ja“ von vor-deploy (frische Prüfung von GitHub und Live-Stand); sonst nur mit HAND=1.
auslieferung_erlaubt() {
  if [ -n "${AK_NOTBETRIEB_SIM:-}" ]; then GRUND="Simulation"; return 1; fi
  if [ -n "${NOTBETRIEB:-}" ]; then
    [ -e "$HOME/.ak-notbetrieb/scharf" ] || { GRUND="Schalter aus"; return 1; }
    node "$HOME/notbetrieb/notbetrieb.mjs" vor-deploy || { GRUND="vor-deploy sagt nein"; return 1; }
    return 0
  fi
  [ "${HAND:-}" = 1 ] || { GRUND="kein Notbetrieb und kein HAND=1"; return 1; }
}

ausliefern() {
  local zuletzt; zuletzt="$(cat "$HOME/.ak-ausgeliefert" 2>/dev/null || echo)"
  # Im Notbetrieb ist die Live-Seite laut Wächter veraltet: kein „nichts Neues“-Kurzschluss.
  if [ -z "${NOTBETRIEB:-}" ] && [ -n "$zuletzt" ] && git diff --quiet "$zuletzt" HEAD -- public web shared; then echo "nichts Neues auszuliefern"; return 0; fi
  [ -n "${NEWSLETTER_API_URL:-}" ] || { echo "AUSLIEFERUNG ROT: NEWSLETTER_API_URL fehlt"; return 1; }
  VITE_NEWSLETTER_API="$NEWSLETTER_API_URL" GITHUB_SHA="$(git rev-parse HEAD)" npm run build || { echo "AUSLIEFERUNG ROT: build"; return 1; }
  # Ohne die Adresse im Bündel gehen live Anmeldung, Push und Sync still kaputt (Hand-Deploy 28.11.2026 18:49).
  grep -rlq --include='*.js' "$NEWSLETTER_API_URL" dist/assets || { echo "AUSLIEFERUNG ROT: Newsletter-Adresse nicht im Bündel"; return 1; }
  auslieferung_erlaubt || { echo "Auslieferung übersprungen: $GRUND"; UEBER=1; return 0; }
  npx wrangler deploy --config wrangler.web.jsonc || { echo "AUSLIEFERUNG ROT: wrangler"; return 1; }
  git rev-parse HEAD > "$HOME/.ak-ausgeliefert"
  echo "ausgeliefert $(git rev-parse --short HEAD) $(date '+%F %T')"
}

case "$LAUF" in
  stuendlich)
    S 2m "Crunchyroll-Wochenprogramm" -- npx tsx pipeline/scrape-crunchyroll-woche.ts
    S 2m "Neue Folgen bei Crunchyroll" -- npm run data:cr-neu
    zugang
    S 8m "Neue Serien beurteilen" -- npm run data:cr-dub -- --nur-neu --limit 60
    S 1m "Verpasste Termine" -- npx tsx pipeline/termine-pruefen.ts
    S 2m "Anime2You (leicht)" -- npm run data:anime2you -- --leicht
    S 1m "Synchro-Beobachtung" -- npm run data:synchro-beobachtung
    S 4m "TV-Programm" -- npm run data:tv-programm
    einreichen "Sendezeiten aktualisiert"; bau || ERG=1 ;;
  taeglich)
    S 10m "AniList-Katalog auffrischen" -- npm run data:katalog -- --frisch
    S 8m "Neue Folgen bei Crunchyroll" -- npm run data:cr-neu
    S 25m "Belege lesen" -- npx tsx pipeline/belege-lesen.ts
    zugang
    S 25m "Neue Serien beurteilen" -- npm run data:cr-dub -- --nur-neu --limit 60
    AK_ADN_PROXY=https://ak-adn-gw.animekalender.workers.dev/adn-gw S 12m "ADN-Kalender" -- npm run data:adn
    S 10m "Neu bei Netflix, Prime, Disney+" -- npm run data:motn:changes -- --tage 3 --budget 4
    S 5m "Anbieter-Links aus dem MOTN-Archiv" -- npm run data:motn-links
    S 10m "TOGGO" -- npm run data:toggo
    S 10m "Wikipedia-Folgennummern" -- npm run data:wikipedia-folgen
    S 5m "Wikipedia-Sprecher" -- npm run data:wikipedia-sprecher
    S 12m "Anime2You" -- npm run data:anime2you
    S 8m "Sammelartikel (Vorschläge)" -- npm run data:sammelartikel
    S 15m "Westliche Animationsserien" -- npm run data:cartoons
    S 15m "Westliche Animationsfilme" -- npm run data:animationsfilme
    S 15m "Reihen der westlichen Animationsserien" -- npm run data:cartoon-reihen
    S 20m "Deutsche Trailer" -- npm run data:trailer
    S 10m "YouTube-Kaufangebote" -- npm run data:youtube:kauf -- --limit 30
    [ "$(date -u +%u)" = 1 ] || S 10m "JustWatch frisch" -- npm run data:justwatch-frisch
    einreichen "Täglich aktualisiert"; bau || ERG=1 ;;
  adn)
    AK_ADN_PROXY=https://ak-adn-gw.animekalender.workers.dev/adn-gw S 25m "ADN laufende Serien" -- npm run data:adn:laufend
    S 5m "ADN-Gedächtnis prüfen" -- npm run check:adn-gedaechtnis
    if einreichen "ADN laufende Serien"; then bau || ERG=1; else UEBER=1; fi ;;
  bau) bau || ERG=1 ;;
  *) echo "unbekannter Lauf $LAUF"; exit 2 ;;
esac
echo "=== $(date '+%F %T') $LAUF fertig ==="
[ "$ERG" = 0 ] && [ "$UEBER" = 1 ] && exit 3
exit "$ERG"
