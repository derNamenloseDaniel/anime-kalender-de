# Farben des Ziele-Kastens auffrischen

## Wann
Daniel meldet veraltete Farben oder Status im Ziele-Kasten, oder ein Ziel-PR wurde gerade gemergt.

## Vorher
Hauptordner aktuell: `git pull --ff-only`. Bei geänderten Plänen erst `node C:/code/ai/anime-kalender-privat/sync.mjs runter`.

## Befehle
```bash
cd C:/code/ai/anime-kalender-de && node .claude/hooks/ziele-prs.js --jetzt
npx tsx tools/ziele-farben.mts
```

## Erwartet
`~/.claude/hooks/state/ziele-prs.json` mit frischer Änderungszeit; `ziele-farben.mts` zeigt je Ziel `status` und Grund. Regeln:
- grün: In-Arbeit-Zeile in `stand.md` (≤ 2 Tage) mit Ziel-Kennzeichen oder offener PR mit Ziel-Label (≤ 24 h)
- gelb: Als-Nächstes-Zeile
- rot: letzter Merge älter als 24 h
- grau: sonst

Kennzeichen und Labels: 1 Daten/`ziel-daten`, 2 Autonomie/`ziel-autonomie`, 3 Code/`ziel-fehlerfrei`, 4 Live5/`ziel-schnell-live`.

## Fallen
- Der Mod liest `ziele-prs.json`, nicht GitHub; ohne `--jetzt` bleibt der alte Stand bis zum nächsten Hook-Lauf.
- Grau trotz Arbeit: In-Arbeit-Zeile ohne Ziel-Kennzeichen oder PR ohne Ziel-Label. Label am PR setzen, nicht den Mod ändern.
- Die Leiste zeichnet erst beim nächsten Turn neu.

## Belegt
14.12.2026 (Ziele 1–3 grün, 4 grau, nach `--jetzt`).
