#!/usr/bin/env bash
#
# Den aktuellen Zweig als Pull Request einreichen (kein Auto-Merge).
#
# Seit dem 11.10.2026 schützt das Ruleset `main-pruefweg` den Hauptzweig: Direkt-Pushes sind nur der Daten-App erlaubt. Alles andere geht als Pull
# Request. Seit 19.10.2026 mergt nichts von selbst: erst `node tools/pr-nachrechnen.mjs <PR>` (Exit 0), dann `gh pr merge <PR> --squash`. Kein `--admin`.
#
# Aufruf: bash tools/pr-einreichen.sh [--ausnahme] "<Titel>" ["<Text für die Squash-Nachricht>"]
# Sammelzug (Daniel, 01.12.2026): Steht `tools/zug-aktiv.json` auf an, ist die Basis `zug` und die PR-Tagesgrenze entfällt (die Fahrten begrenzen die Merges).
# Ändert der Zweig gegenüber origin/main nur die Browser-Erweiterung (tools/pr-nur-erweiterung.mjs, 28.12.2026), ist die Basis von selbst main, ohne Label.
# `--ausnahme` reicht am Zug vorbei auf main ein und setzt das Label `ausnahme` (nur Ausfall, falsche Daten live, Sicherheit; Tor: tools/zug-tor.mjs).
# `PR_BASIS` setzt die Basis ausdrücklich. Der Text gehört beim Merge als --body in die Squash-Nachricht (das Skript druckt den Befehl); `deploy.yml` liest dort `[schlank]`.
# Alles über REST (`gh api`): Cloud-Sitzungen sperren GraphQL, die `gh pr`-Befehle scheitern dort mit HTTP 403 (gemessen 27.11.2026).
# Sonst öffneten Cloud-Aufträge ihre PRs an dieser Vorprüfung vorbei (Wellen-PRs 5130–5146: Patch-Notes-Pflicht in allen zwölf rot).
set -euo pipefail

AUSNAHME=''
if [ "${1:-}" = --ausnahme ]; then
  AUSNAHME=1
  shift
fi
TITEL="${1:?Titel fehlt}"
TEXT="${2:-}"
ZWEIG="$(git rev-parse --abbrev-ref HEAD)"
if [ "$ZWEIG" = HEAD ] || [ "$ZWEIG" = main ]; then
  echo "✖ Ein Pull Request braucht einen eigenen Zweig (aktuell: $ZWEIG)." >&2
  exit 1
fi

# Zweigname = <kategorie>/<thema> (Daniel, 10.12.2026); die Liste der Kategorien steht allein in tools/zweig-kategorien.mjs. Vor jedem Netzzugriff.
node "$(dirname "${BASH_SOURCE[0]}")/zweig-kategorien.mjs" "$ZWEIG" || exit 1
# Ziel-Tag (Daniel, 13.12.2026): Label ziel-<name> aus der Kategorie, PR_ZIEL überschreibt; ein unbekanntes PR_ZIEL bricht vor dem Push ab.
ZIEL_LABEL="$(node "$(dirname "${BASH_SOURCE[0]}")/zweig-kategorien.mjs" --ziel "$ZWEIG" "${PR_ZIEL:-}")" || exit 1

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

# Flacher Klon (N-626, N-628, N-629, 19.12.2026): die Vorprüfung scheiterte an „no merge base“. Erst vollständig holen (nie --depth/--deepen, das sperrt der Hook), dann main und zug auffrischen.
# Beides bricht nie still ab: scheitert ein Fetch, steht die Meldung auf stderr, und die Vorprüfung entscheidet mit dem vorhandenen Stand.
if [ "$(git rev-parse --is-shallow-repository 2>/dev/null)" = true ]; then
  git fetch -q --unshallow origin || echo "⚠ Klon ist flach und 'git fetch --unshallow origin' scheiterte; die Vorprüfung kann an „no merge base“ scheitern (dann von Hand vertiefen)." >&2
fi
git fetch -q origin main zug || echo "⚠ 'git fetch origin main zug' scheiterte; die Vorprüfung rechnet mit dem vorhandenen Stand von origin/main und origin/zug." >&2

# Basis: --ausnahme → main, sonst PR_BASIS, sonst bei gelegtem Schalter main für reine Erweiterungs-PRs und zug für alle anderen, sonst main. Schalter über tools/zug-aktiv.mjs (Exit 0 = an; fehlt oder kaputt = aus).
ZUG_AN=''
if node tools/zug-aktiv.mjs 2>/dev/null; then ZUG_AN=1; fi
# Nur Erweiterung? Jeder Fehler heißt nein, dann gilt der Zug. Ein Zweig von origin/zug trägt dessen Fracht mit und zählt darum als nein; die Zeile sagt, was hilft.
NUR_ERWEITERUNG=''
if [ -n "$ZUG_AN" ] && [ -z "$AUSNAHME" ]; then
  if umfang="$(node tools/pr-nur-erweiterung.mjs origin/main HEAD 2>/dev/null)"; then
    NUR_ERWEITERUNG=1
  elif node tools/pr-nur-erweiterung.mjs origin/zug HEAD >/dev/null 2>&1; then
    echo "⚠ Der Zweig ändert nur die Erweiterung, trägt aber Fracht von zug ($umfang). Ohne Zug nach main: git rebase --onto origin/main origin/zug $ZWEIG" >&2
  fi
fi
if [ -n "$AUSNAHME" ]; then
  if [ "${PR_BASIS:-main}" != main ]; then
    echo "✖ --ausnahme geht nur auf main, PR_BASIS ist $PR_BASIS. Nichts gepusht." >&2
    exit 1
  fi
  BASIS=main
  echo "⚠ Ausnahme am Sammelzug vorbei (Basis main, Label ausnahme): nur bei Ausfall, falschen Daten live oder Sicherheit; der PR-Text nennt den Grund." >&2
elif [ -n "${PR_BASIS:-}" ]; then
  BASIS="$PR_BASIS"
elif [ -n "$NUR_ERWEITERUNG" ]; then
  BASIS=main
  echo "Nur Erweiterung ($umfang): Basis main, ohne Sammelzug und ohne Label."
elif [ -n "$ZUG_AN" ]; then
  BASIS=zug
else
  BASIS=main
fi
if [ -n "$ZUG_AN" ] && [ "$BASIS" = main ] && [ -z "$AUSNAHME$NUR_ERWEITERUNG" ]; then
  echo "✖ Sammelzug an: Basis main nur mit --ausnahme (Ausfall, falsche Daten live, Sicherheit) oder für reine Erweiterungs-PRs, sonst ohne PR_BASIS einreichen (Basis zug). Nichts gepusht." >&2
  exit 1
fi
if [ "$BASIS" != main ] && ! gh api "$REPO_PFAD/branches/$BASIS" --silent 2>/dev/null; then
  echo "✖ Basis $BASIS fehlt auf origin oder ist nicht lesbar (GET $REPO_PFAD/branches/$BASIS). Nichts gepusht." >&2
  exit 1
fi
# Ein offener PR behält seine Basis (sie gilt auch für die Vorprüfung); weicht sie ab, sagt das Skript es (Tor: Basis main ohne Label ist bei gelegtem Schalter rot).
ALT_BASIS="$(pr_feld base.ref)"
if [ -n "$ALT_BASIS" ] && [ "$ALT_BASIS" != "$BASIS" ]; then
  echo "⚠ Der offene PR hat Basis $ALT_BASIS statt $BASIS; die Vorprüfung vergleicht gegen $ALT_BASIS. Basis wechseln: gh api -X PATCH $REPO_PFAD/pulls/$(pr_feld number) -f base=$BASIS" >&2
  BASIS="$ALT_BASIS"
fi

# Tagesgrenze PRs (30.11.2026): zählt die heute (Europe/Berlin) im Repo erstellten PRs ohne die des Daten-Bots (eine Search-Abfrage; Nutzer und `claude[bot]` zählen,
# gemessen 30.11.2026: 109 insgesamt, 60 ohne `anime-kalender-daten` (47 Sammler-PRs); ein Filter auf den Nutzer allein hätte App-PRs verfehlt). Messung 30.11.2026: ~95 PRs je Tag, Ziel ≤ 20;
# die Grenze sinkt mit dem Ziel. Ab Warnung nur Hinweis, ab Grenze Abbruch. Nur beim Anlegen eines neuen PR (ein Push auf einen bestehenden legt keinen an);
# ist die Abfrage nicht lesbar, wird gewarnt und eingereicht. Bei gelegtem Sammelzug entfällt die Grenze (Daniel, 01.12.2026: die Fahrten begrenzen die Merges).
PR_TAGESGRENZE=60
PR_TAGESWARNUNG=30
if [ -z "$ZUG_AN" ] && [ -z "$(pr_feld number)" ]; then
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

# Titel (Anlass PR 6100, 06.12.2026: der PR hieß wie sein Zweig `docs/maengel-filme-zugabe-0712`): Der Titel ist das erste Argument (leer: Abbruch oben). Ist er der
# Zweigname (oder ein einzelnes Pfad-Wort in Zweigform), gilt stattdessen die erste Zeile des PR-Texts, sonst der erste Commit-Betreff des Zweigs gegen origin/<Basis>.
# Die Ersetzung steht auf stderr; findet sich nichts Brauchbares, bricht das Skript vor dem Push ab. Nie stillschweigend der Zweigname.
# N-667 (PR 7390: der ganze PR-Text ging als Titel durch): ein Titel mit Zeilenumbruch oder über 120 Zeichen taugt ebenfalls nicht (Rückfall wie beim Zweignamen).
TITEL_MAX=120
titel_einzeilig() { case "$1" in *$'\n'*) return 1 ;; esac; [ "${#1}" -le "$TITEL_MAX" ]; }
titel_taugt() { [ -n "$1" ] && titel_einzeilig "$1" && [ "$1" != "$ZWEIG" ] && ! printf '%s' "$1" | grep -Eq '^[A-Za-z0-9._-]+/[A-Za-z0-9._/-]+$'; }
if ! titel_taugt "$TITEL"; then
  ALT_TITEL="$TITEL"
  TITEL=''
  erste_zeile="$(printf '%s\n' "$TEXT" | sed -n '/[^[:space:]]/{s/^[[:space:]]*//;s/[[:space:]]*$//;p;q;}')"
  if titel_taugt "$erste_zeile"; then
    TITEL="$erste_zeile"
    herkunft='der ersten Zeile des PR-Texts'
  else
    betreff=''
    # Schlägt git log fehl (origin/<Basis> unbekannt), bleibt der Betreff leer und der Abbruch unten nennt die Basis.
    if commit_betreffe="$(git log --reverse --format=%s "origin/$BASIS..HEAD" 2>/dev/null)"; then
      betreff="$(printf '%s\n' "$commit_betreffe" | sed -n 1p)"
    fi
    if titel_taugt "$betreff"; then
      TITEL="$betreff"
      herkunft="dem ersten Commit-Betreff des Zweigs (gegen origin/$BASIS)"
    fi
  fi
  if [ -z "$TITEL" ]; then
    echo "✖ Der Titel ist der Zweigname („$ALT_TITEL“), und weder die erste Zeile des PR-Texts noch ein Commit-Betreff gegen origin/$BASIS taugt als Titel. Titel als erstes Argument angeben. Nichts gepusht." >&2
    exit 1
  fi
  echo "⚠ Titel „$ALT_TITEL“ ist der Zweigname; übernommen aus $herkunft: $TITEL" >&2
fi

# Vorprüfung (tools/pr-vorpruefung.mjs): fängt vor dem Push, was der CI-Prüfer sonst mit „ändern“ zurückgibt. Rot bricht ab.
# Gibt es den PR schon, gilt seine (unveränderliche) Beschreibung, sonst der Text dieses Aufrufs.
if [ -n "$(pr_feld number)" ]; then
  PR_TEXT="$(pr_feld body)"
else
  PR_TEXT="${TEXT:-$TITEL}"
fi
export PR_TEXT
PR_BASIS="$BASIS" node tools/pr-vorpruefung.mjs --titel "$TITEL" || { echo "✖ Einreichen abgebrochen: Vorprüfung rot (Befunde oben)." >&2; exit 1; }

git push -q -u origin "$ZWEIG"
if [ -z "$(pr_feld number)" ]; then
  gh api "$REPO_PFAD/pulls" -f title="$TITEL" -f head="$ZWEIG" -f base="$BASIS" -f body="${TEXT:-$TITEL}" --silent
fi
PR_URL="$(pr_feld html_url)"
PR_NR="$(pr_feld number)"
gh api "$REPO_PFAD/issues/$PR_NR/labels" -f "labels[]=$ZIEL_LABEL" --silent || echo "⚠ Label $ZIEL_LABEL an PR $PR_NR nicht gesetzt (POST issues/$PR_NR/labels gescheitert); der Ziele-Kasten zählt den PR dann nicht." >&2
if [ -n "$AUSNAHME" ]; then
  gh api "$REPO_PFAD/issues/$PR_NR/labels" -f "labels[]=ausnahme" --silent || { echo "✖ PR $PR_NR angelegt, aber das Label ausnahme fehlt (POST issues/$PR_NR/labels gescheitert); ohne Label ist die Kette rot." >&2; exit 1; }
fi
echo "PR eingereicht: $PR_URL (Basis $BASIS)"
if [ "$BASIS" = zug ]; then
  echo "Nächster Schritt: der Nacht-Merger nimmt den PR nach grüner Kette und Prüfer-Urteil ok in den Zug (Workflow-PRs von Hand, ebenfalls nach zug); die Fahrt bringt ihn nach main."
  exit 0
fi
if [ "$BASIS" = main ] && [ -n "$NUR_ERWEITERUNG" ]; then
  echo "Nächster Schritt: der Nacht-Merger nimmt den PR nach grüner Kette und Freigabe des Prüfers direkt nach main (alle 20 min)."
  exit 0
fi
echo "Nächster Schritt (kein Auto-Merge): node tools/pr-nachrechnen.mjs $PR_NR, bei Exit 0 dann:"
if [ -n "$TEXT" ]; then
  printf '  gh pr merge %s --squash --delete-branch --match-head-commit <sha vor dem Nachrechnen> --body %q
' "$PR_NR" "$TEXT"
else
  echo "  gh pr merge $PR_NR --squash --delete-branch --match-head-commit <sha vor dem Nachrechnen>"
fi
