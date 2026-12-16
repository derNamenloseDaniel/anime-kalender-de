## Datenläufe liefern mit dem Token der App anime-kalender-daten (11.10.2026)

Das Ruleset `main-pruefweg` (Squash-PR mit einer Freigabe, kein Direkt-Push) lässt nur die App `anime-kalender-daten` (Bypass „always“) und Admins durch;
`GITHUB_TOKEN` kann kein Bypass-Akteur sein. Darum holen alle Läufe, die auf `main` schreiben oder mergen, ein Token mit `actions/create-github-app-token@v3`
(`DATEN_APP_ID`/`DATEN_APP_KEY`, Rechte contents, pull-requests und workflows):
