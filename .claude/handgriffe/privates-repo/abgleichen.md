# Mit dem privaten Repo abgleichen

## Wann
- Vor jedem Bearbeiten von `daniel-zum-abarbeiten/stand.md`, `ziele/`, `beobachten/`, `vorrat/`: `runter`.
- Nach dem Bearbeiten: `hoch`.
- Morgenstart (Übernahme vom Orchester) und Ende (Übergabe ans Orchester).

## Vorher
Wer schreibt gerade? Label `orchester-aktiv` an Issue 4420:
```bash
gh issue view 4420 --json labels --jq '[.labels[].name]' 2>/dev/null
```
Steht es dort, schreibt das Orchester: lokal nichts hochladen.

## Befehle
```bash
node C:/code/ai/anime-kalender-privat/sync.mjs status   # nur zeigen, ändert nichts
node C:/code/ai/anime-kalender-privat/sync.mjs runter   # Repo → PC (pull, kopieren)
node C:/code/ai/anime-kalender-privat/sync.mjs hoch     # PC → Repo (kopieren, commit, push)
```
Übernahme: erst Label entfernen, dann `runter`:
```bash
gh issue edit 4420 --remove-label orchester-aktiv 2>/dev/null && node C:/code/ai/anime-kalender-privat/sync.mjs runter
```
Übergabe: erst `hoch`, dann Label setzen:
```bash
node C:/code/ai/anime-kalender-privat/sync.mjs hoch && gh issue edit 4420 --add-label orchester-aktiv 2>/dev/null
```

## Erwartet
`status` listet abweichende Dateien; `runter`/`hoch` enden ohne Fehler, `hoch` pusht einen Commit (oder meldet „nichts zu tun“).

## Fallen
- Was abgeglichen wird, legt die Positivliste in `sync.mjs` fest; ein neuer Ordner unter `daniel-zum-abarbeiten/` muss dort ergänzt werden, sonst sieht das Orchester ihn nie.
- `hoch` ohne vorheriges `runter` überschreibt Änderungen des Orchesters.
- Keine Inhalte aus dem privaten Repo in PRs, Issues oder `.claude/` (öffentlich).

## Belegt
14.12.2026 (Übernahme 12:41, mehrfach `runter`/`hoch` am Tag).
