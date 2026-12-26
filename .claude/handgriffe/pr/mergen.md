# PR mergen

## Wann
Der Prüfer-Kommentar zeigt „ok“ für den aktuellen Kopf, die Prüfkette ist grün. Dauerfreigabe: Daniel 09.11.2026.

## Vorher
```bash
gh pr view <PR> --json headRefOid,comments --jq '.headRefOid[0:9], (.comments[-1].body[0:120])' 2>/dev/null
```
Das Urteil muss den Kopf-SHA nennen; ein „ok“ für einen älteren Kopf zählt nicht.

## Befehle
Zwei getrennte Aufrufe im Hauptordner `C:/code/ai/anime-kalender-de`:
```bash
node tools/pr-mergen.mjs <PR>
```
```bash
git pull --ff-only
```

## Erwartet
Exit 0, Squash-Merge „<Titel> (#<PR>)“ auf genau dem gemerkten Kopf. Bei Basis `zug` ist der PR damit auf zug, nicht live: live erst nach der Zug-Fahrt und dem Deploy.

Exit 7: Der PR war ein Entwurf und ist jetzt auf bereit gesetzt, gemergt ist nichts. `ready_for_review` startet die Prüfkette neu; nach grüner Kette erneut aufrufen.

Exit 10: Eine Prüfung ist erst zusammen mit zug rot, die Meldung nennt sie. zug in den Zweig mergen, beheben, neue Kette abwarten. Liegt der Kopf hinter zug, dauert der Aufruf bis zu neuneinhalb Minuten (Frist im Bash-Aufruf entsprechend setzen).

## Fallen
- Exit 7 ist kein Fehler, sondern der Entwurf-Fall (siehe „Erwartet“). Jeder andere Exit ≠ 0 kommt aus `pr-nachrechnen.mjs` (Prüfer-ok fehlt, Zug-Tor zu, nicht mergebar, Mergebarkeit noch UNKNOWN); den gemeldeten Schritt beheben, nicht umgehen.
- Ein eigener Aufruf, keine Befehlskette davor: sonst greift die enge Freigabe im Auto-Modus nicht.
- Nie `--admin`, nie `--no-verify`.

## Belegt
14.12.2026 (PRs 6864, 6865, 6868).
