---
name: selbst-entscheiden-und-mergen
description: "Daniel nur bei echtem Bedarf einbinden: PRs selbst nachprüfen und mergen, selbst entscheiden. Bei dem Impuls „Daniel soll mergen/entscheiden“."
---

# Selbst entscheiden und mergen

**Daniel, 08.10.2026:** „kein merge von mir, sondern von dir. mich brauchst du nur, wenn ich
wirklich gebraucht werde, das meiste kannst du selbst entscheiden und tun."

## Wann

Bei dem Impuls „Daniel soll mergen/entscheiden“, vor jedem Merge und bei jeder Auflage eines Prüfers. Daniel kommt nur bei echtem Bedarf hinzu (Geld, Außenwirkung, schwer Umkehrbares).

## Schritte

1. `node tools/pr-stufe.mjs <PR>`: die Prüfstufe ergibt sich mechanisch aus Pfaden und Zeilenzahl, im Zweifel Stufe 2 (Tabelle in `pruefstufen-tabelle.md`).
2. Prüfer nach Stufe (0: nur CI-Prüfer, 1: schlanker Prüfer, 2: voller Prüfer) und Urteil lesen; Check-Stand maschinell lesen.
3. Nur bei grüner Kette und freigebendem Urteil mergen: `node tools/pr-mergen.mjs <nr>` (Kopf merken, `pr-nachrechnen.mjs` Exit 0, Squash-Merge nur auf genau diesem Kopf). Kein Auto-Merge.
4. Danach Livemessung und das Ticket abnehmen (gehört zum Merge).

## Pflichtlektüre (verbindlich, je Anlass)

- **Vor jedem Merge, auch bei Stufe 0:** `pruefstufen-tabelle.md` (Stufe, Exit-Codes von `pr-nachrechnen.mjs`), `merge-vorbedingungen-ci-pruefer.md` (CI-Urteil, Auto-Merge), `selbst-mergen-und-abnahme.md` (Ablauf des Merges), `auflagen-und-abnahme-protokoll.md` (Merge nur mit Kopfvergleich, Abnahme-Überschrift, Auflagen) und `ticket-abnehmen-und-nacht-merger.md` (Prüfstufe 2 erst nach CI-Urteil in den Nachschub, Ticket, Nacht-Merger).
- **Zusätzlich bei mehreren PRs oder einem Nachtrag:** `merge-reihenfolge-im-stapel.md`, `nachtraege-und-regel-anfang.md`.

## Harte Regeln

- PRs, die ich oder meine Subagenten erzeugt haben, merge ich selbst; Daniel wird dafür nie gebeten.
- Tatsachenzahlen (IDs, Termine, Uhrzeiten, Folgenzahlen, Synchro-Status) sind nie Stufe 0.
- Gestaltungsfragen entscheide ich nach `docs/wissen/design-regeln.md`; Auflagen vertage ich nicht als Dirigent.

## Teile

- [pruefstufen-tabelle.md](pruefstufen-tabelle.md) — Stufen 0 bis 2 mit Pfad- und Größenkriterien, Sonderweg Nur-Mod
- [merge-vorbedingungen-ci-pruefer.md](merge-vorbedingungen-ci-pruefer.md) — kein Merge bei erwartetem Live-Fix im Deploy, erste Zeile des CI-Prüfers, Check-Stand maschinell lesen
- [merge-reihenfolge-im-stapel.md](merge-reihenfolge-im-stapel.md) — merge-reihe.sh, Reihenfolge im Stapel, kritischer Fix und SCHLEIFE zuerst
- [nachtraege-und-regel-anfang.md](nachtraege-und-regel-anfang.md) — Prüferlauf zum Kopf, Nachträge im Format `N …`, Gestaltungsfragen nach design-regeln
- [selbst-mergen-und-abnahme.md](selbst-mergen-und-abnahme.md) — pr-mergen.mjs, Urteil-Kommentar des Agent-Prüfers, Abnahme
- [auflagen-und-abnahme-protokoll.md](auflagen-und-abnahme-protokoll.md) — Abnahme gegen Protokoll Runde 1, Auflagen nicht vertagen
- [ticket-abnehmen-und-nacht-merger.md](ticket-abnehmen-und-nacht-merger.md) — main rot: Fixes in einen PR, Board-Ticket, Nacht-Merger Stufe 2
