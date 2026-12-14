# Kennzahl „Fehlerfrei“ nachführen

## Wann
Montags (neue Kalenderwoche) oder wenn die Kennzahl in Ziel 3 älter als eine Woche ist.

## Vorher
`node C:/code/ai/anime-kalender-privat/sync.mjs runter` (die Pläne liegen im privaten Repo).

## Befehle
```bash
gh workflow run wochen-pruefer.yml 2>/dev/null   # PR mit tools/kennzahlen/wochen-pruefer.json mergt sich selbst
gh run list --workflow wochen-pruefer.yml --limit 1 2>/dev/null
cd C:/code/ai/anime-kalender-de && git pull --ff-only
node tools/ziele-kennzahl-nachfuehren.mjs daniel-zum-abarbeiten/ziele/3-*/plan.md tools/kennzahlen/wochen-pruefer.json
node C:/code/ai/anime-kalender-privat/sync.mjs hoch
```

## Erwartet
`plan.md` Zeile „**Kennzahl:**“ trägt den neuen Wochenwert (z. B. „76,4 % → 80 % — Prüfer-ok in Runde 1, KW 50“); `sync hoch` meldet „gepusht“.

## Fallen
- Erst nach dem Merge des Lauf-PRs pullen, sonst liest das Skript die alte Woche.
- Läuft gerade das Orchester (Label `orchester-aktiv` an Issue 4420), schreibt es: nicht hochladen.

## Belegt
14.12.2026 (Lauf 49341119936, KW 50 = 76,4 %).
