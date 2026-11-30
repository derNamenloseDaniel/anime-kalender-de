#!/usr/bin/env bash
# Nummern der Sammler-PRs mit der Marke „[Prüfung rot]“, durch Leerzeichen getrennt (leer = keine). Gebraucht vom Schlussjob des Bestandsbaus
# (stößt sammler-rot-erneut.yml nur an, wenn es etwas gibt) und von sammler-rot-erneut.yml selbst; nur PRs der App aus ihrem Zweig `daten/…`, keine Forks.
# Aufruf: GH_TOKEN=… bash tools/markierte-sammler-prs.sh   (GITHUB_REPOSITORY aus der Umgebung)
set -euo pipefail
gh pr list --repo "$GITHUB_REPOSITORY" --state open --limit 100 --json number,headRefName,author,isCrossRepository,title \
  --jq '[.[] | select(.title | startswith("[Prüfung rot]")) | select(.headRefName | startswith("daten/")) | select(.author.login == "app/anime-kalender-daten" and .isCrossRepository == false) | .number] | join(" ")'
