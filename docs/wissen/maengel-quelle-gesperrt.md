# Mängel mit gesperrter Quelle: Status `blockiert` (19.12.2026, Auftrag N-748)

Ergänzt `docs/wissen/maengel.md` (Register, Arten, Ausnahmen); die Datei dort wächst nicht mehr (Größengrenze), neue Mängel-Regeln stehen hier.

## Anlass

Befund N-743: Die Arten `weg-ohne-adresse` (2571, 8373 RTL+, 108553 Joyn, 3231 aniverse) und `termin-geschaetzt-ohne-weg` (112300) blieben dauerhaft offen, weil ihre einzige Quelle für uns gesperrt ist (plus.rtl.de per WebFetch, Joyn und aniverse.de laut Quellenregel, amazon.de) und die gespeicherten Abrufe im Repo keine Adresse tragen. Jeder Bauer prüfte sie erneut und fand nichts; `node tools/maengel.mjs --top` schlug sie weiter als lösbar vor.

## Regel

- **Status `blockiert`** (Zeile im Register `data/maengel.json`): sichtbar und gezählt, aber weder `behoben` noch Ausnahme („zu Recht leer“) und nicht in `offen`. Der Zähler führt sie als `blockiert` neben `offen` und `ausnahme`.
- **Handliste** `data/maengel-quelle-gesperrt.json`: Mangelart → Kennung → `{ quelle, grund, beleg }`. Pflicht: `quelle` ist ein Host, `grund` nicht leer, `beleg` beginnt mit dem Datum (JJJJ-MM-TT) des gescheiterten Abrufs oder der Prüfung gespeicherter Abrufe. Ein unvollständiger Eintrag sperrt nichts (der Mangel bleibt offen, der Bau warnt, `pipeline/check-maengel-gesperrt.ts` fällt).
- **Vorrang:** Eine Ausnahme der Regeltabelle geht vor der Sperre. Streicht man den Eintrag, ist der Mangel wieder offen (`seit` bleibt); verschwindet der Mangel, wird die blockierte Zeile `behoben` wie jede andere.
- **Wirkung:** `maengel.mjs --top` nimmt nur Zeilen mit Status `offen`, schlägt blockierte also nie vor; die Übersicht zeigt sie in einem eigenen Block mit Host, Grund und Beleg. Fällt „offen“ nur durch neue Sperren, warnt der Trend (`durch Sperre`), wie bei Ausnahmen. Nichts wird gestrichen oder als belegt ausgegeben.
- **Verlauf und Stillstandwache zählen `blockiert` mit** (Prüfer-Auflage PR 7433, 19.12.2026): `offeneJeArt` in `pipeline/lib/maengel-register.ts` liefert je Art offen plus blockiert, also „unerledigt“; eine Sperre behebt nichts und täuscht keinen Abbau vor. Leser: `pipeline/check-qualitaet.ts:121` (schreibt die Zahl in die Tageszeile des Verlaufs) und `gruppeMessen` in `pipeline/lib/maengel-stillstand.ts:48` (liest sie als `heute.maengel` Zeile 58 und als Bezug Zeile 52, nur Hand- und Auto-Arten; nach der Umbuchung bleibt `3→3` und die Wache meldet weiter). Die Zahl `offen` im Register-Zähler bleibt bewusst ohne `blockiert` (Leser `tools/maengel.mjs`, dort mit eigenem Trendhinweis). Test: `pipeline/check-maengel-gesperrt.ts` (Umbuchung ändert die Stillstand-Zahl nicht), Mutant „Verlauf: blockiert zählt nicht mit“.
- **Code:** `pipeline/lib/maengel-gesperrt.ts` (Liste lesen und prüfen), `zaehleMaengel` in `pipeline/lib/maengel-regeln.ts` (Treffer markieren), `schreibeFort` in `pipeline/lib/maengel-register.ts` (Zeile und Zähler), `tools/maengel.mjs` (Ausgabe, Trend).

## Erster Stand

Fünf Einträge: 2571 und 8373 (plus.rtl.de), 108553 (joyn.de), 3231 (aniverse.de), 112300 (amazon.de, `termin-geschaetzt-ohne-weg`). Kommt eine Quelle wieder frei, den Eintrag streichen und den Mangel normal abbauen.
