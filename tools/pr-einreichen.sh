#!/usr/bin/env bash
#
# Den aktuellen Zweig als Pull Request einreichen (kein Auto-Merge).
#
# Seit dem 11.10.2026 schützt das Ruleset `main-pruefweg` den Hauptzweig: Direkt-Pushes sind nur der Daten-App erlaubt. Alles andere geht als Pull
# Request. Seit 19.10.2026 mergt nichts von selbst: erst `node tools/pr-nachrechnen.mjs <PR>` (Exit 0), dann `gh pr merge <PR> --squash`. Kein `--admin`.
#
# Aufruf: bash tools/pr-einreichen.sh "<Titel>" ["<Text für die Squash-Nachricht>"]
# `PR_BASIS=zug` setzt eine andere Basis als main (Sammelzug). Der Text gehört beim Merge als --body in die Squash-Nachricht (das Skript druckt den Befehl); `deploy.yml` liest dort `[schlank]`.
# Alles über REST (`gh api`): Cloud-Sitzungen sperren GraphQL, die `gh pr`-Befehle scheitern dort mit HTTP 403 (gemessen 27.11.2026).
# Sonst öffneten Cloud-Aufträge ihre PRs an dieser Vorprüfung vorbei (Wellen-PRs 5130–5146: Patch-Notes-Pflicht in allen zwölf rot).
set -euo pipefail

TITEL="${1:?Titel fehlt}"
TEXT="${2:-}"
ZWEIG="$(git rev-parse --abbrev-ref HEAD)"
if [ "$ZWEIG" = HEAD ] || [ "$ZWEIG" = main ]; then
  echo "✖ Ein Pull Request braucht einen eigenen Zweig (aktuell: $ZWEIG)." >&2
  exit 1
fi

# Offener PR dieses Zweigs: Feld (number, body, html_url) oder leer. Das Repo kommt aus GH_REPO oder GITHUB_REPOSITORY (Cloud-Sitzungen, Actions); sonst löst gh
# `{owner}/{repo}` aus dem Git-Remote auf (in der Cloud ein Proxy, dort ohne GH_REPO nicht verlässlich).
PLATZHALTER="{owner}/{repo}"
REPO_PFAD="repos/${GH_REPO:-${GITHUB_REPOSITORY:-$PLATZHALTER}}"
REPO_VOLL="$(gh api "$REPO_PFAD" --jq .full_name)"
EIGNER="${REPO_VOLL%%/*}"
pr_feld() { gh api -X GET "$REPO_PFAD/pulls" -f head="$EIGNER:$ZWEIG" -f state=open --jq ".[0].$1 // empty"; }

# Notbremse (30.11.2026): Am 28.11.2026 war das Konto als „spammy“ markiert (Actions/Pages gesperrt); `GET /users/<Besitzer>` antwortet dann 404.
# Nur 404 zählt (403, 5xx, Netzfehler: weiter). Wirkt auch bei einem bestehenden PR: ein Push löst dort Läufe aus.
konto_aus="$(gh api "users/$EIGNER" 2>&1 >/dev/null)" || case "$konto_aus" in
  *"HTTP 404"*) echo "✖ Einreichen abgebrochen: GET /users/$EIGNER liefert 404, das GitHub-Konto ist vermutlich markiert (Notbremse). Nichts gepusht." >&2; exit 1 ;;
esac

# Tagesgrenze PRs (30.11.2026): zählt die heute (Europe/Berlin) im Repo erstellten PRs ohne die des Daten-Bots (eine Search-Abfrage; Nutzer und `claude[bot]` zählen,
# gemessen 30.11.2026: 109 insgesamt, 60 ohne `anime-kalender-daten` (47 Sammler-PRs); ein Filter auf den Nutzer allein hätte App-PRs verfehlt). Messung 30.11.2026: ~95 PRs je Tag, Ziel ≤ 20;
# die Grenze sinkt mit dem Ziel. Ab Warnung nur Hinweis, ab Grenze Abbruch. Nur beim Anlegen eines neuen PR (ein Push auf einen bestehenden legt keinen an);
# ist die Abfrage nicht lesbar, wird gewarnt und eingereicht.
PR_TAGESGRENZE=60
PR_TAGESWARNUNG=30
if [ -z "$(pr_feld number)" ]; then
  ab="$(node tools/berlin-tagesanfang.mjs)"
  heute_prs="$(gh api -X GET search/issues -f q="repo:$REPO_VOLL type:pr created:>=$ab -author:app/anime-kalender-daten" -f per_page=1 --jq .total_count 2>/dev/null)" || heute_prs=''
  case "$heute_prs" in
    ''|*[!0-9]*) echo "⚠ PR-Tagesgrenze: heutige PRs nicht lesbar, es wird trotzdem eingereicht." >&2 ;;
    *)
      if [ "$heute_prs" -ge "$PR_TAGESGRENZE" ]; then
        echo "✖ Tagesgrenze PRs erreicht: $heute_prs PRs heute (Europe/Berlin), Grenze $PR_TAGESGRENZE. Nichts gepusht." >&2
        exit 1
      elif [ "$heute_prs" -ge "$PR_TAGESWARNUNG" ]; then
        echo "⚠ PR-Tagesgrenze: $heute_prs PRs heute, Warnung ab $PR_TAGESWARNUNG, Abbruch ab $PR_TAGESGRENZE." >&2
      fi ;;
  esac
fi

# Vorprüfung (tools/pr-vorpruefung.mjs): fängt vor dem Push, was der CI-Prüfer sonst mit „ändern“ zurückgibt. Rot bricht ab.
# Gibt es den PR schon, gilt seine (unveränderliche) Beschreibung, sonst der Text dieses Aufrufs.
if [ -n "$(pr_feld number)" ]; then
  PR_TEXT="$(pr_feld body)"
else
  PR_TEXT="${TEXT:-$TITEL}"
fi
export PR_TEXT
node tools/pr-vorpruefung.mjs --titel "$TITEL" || { echo "✖ Einreichen abgebrochen: Vorprüfung rot (Befunde oben)." >&2; exit 1; }

git push -q -u origin "$ZWEIG"
if [ -z "$(pr_feld number)" ]; then
  gh api "$REPO_PFAD/pulls" -f title="$TITEL" -f head="$ZWEIG" -f base="${PR_BASIS:-main}" -f body="${TEXT:-$TITEL}" --silent
fi
PR_URL="$(pr_feld html_url)"
PR_NR="$(pr_feld number)"
echo "PR eingereicht: $PR_URL"
echo "Nächster Schritt (kein Auto-Merge): node tools/pr-nachrechnen.mjs $PR_NR, bei Exit 0 dann:"
if [ -n "$TEXT" ]; then
  printf '  gh pr merge %s --squash --delete-branch --match-head-commit <sha vor dem Nachrechnen> --body %q
' "$PR_NR" "$TEXT"
else
  echo "  gh pr merge $PR_NR --squash --delete-branch --match-head-commit <sha vor dem Nachrechnen>"
fi
