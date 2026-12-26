# Handlungssatz für einen neuen Titel

## Wann
Ein Titel (Anime oder Cartoon) kommt neu in den Bestand, der tägliche Lauf meldet „Neuer Titel ohne Handlungssatz“ oder „Handlung erneut suchen“, oder „Mängel neu: handlung-satz“.

## Vorher
- Liste: `npx tsx pipeline/check-handlung-offen-bestand.ts`; alle offenen nach Rang: `node tools/maengel.mjs --top 20 --loesbar`.
- Stoff suchen, bis zu drei Quellenfamilien: Text im Bestand (`public/data/synopses/`), AniList-API, Wikipedia (de, en, Original), Ankündigung (Anime2You, Anbieter, Verlag), dann Websuche. Gesperrte Quellen: `docs/wissen/quellen.md`. Ein Suchauszug ist nur ein Hinweis, gelesen zählt die Seite.

## Befehle
Eintrag in eine neue Datei je Runde, `data/curated/ein-satz-handlung/teil-<n>.yaml` (Anime) oder `cartoons-<n>.yaml` (Cartoon, Kennung negativ):
```yaml
- id: 123456
  satz: "Wer, in welcher Lage, will oder muss was."
  quellen: [anilist, wikipedia]
  geprueftAm: 2026-12-26
```
Prüfliste für den Satz:
- [ ] ein deutscher Satz, höchstens 160 Zeichen
- [ ] genau diese Staffel, dieser Film; nie der Satz von Staffel 1 und nie derselbe Satz bei zwei Titeln
- [ ] Figur, Ausgangslage, Kern; kein Ausgang, keine Wertung, keine Zahl ohne Beleg
- [ ] jede Aussage steht in einer gelesenen Quelle
- [ ] eigene Worte: keine 5 Wörter in Folge wie in einer Quelle

Kein Stoff für genau diesen Teil: Eintrag in `data/handlung-offen.json` (`titel`, `gesuchtAm`, `gesucht`, `grund`). Beim nächsten Fund den Satz schreiben und den Eintrag streichen; ohne Fund `gesuchtAm` erneuern.

Danach: `npx tsx pipeline/check-handlung-satz.ts`, `npx tsx pipeline/check-handlung-satz-bestand.ts`, `npx tsx pipeline/check-handlung-offen.ts`.

## Erwartet
Der Titel fehlt in der Ausgabe von `check-handlung-offen-bestand.ts`; nach dem nächsten Bau steht er im Mängel-Register als behoben.

## Fallen
- `umfang: reihe` ist kein Ersatz: Die Seite zeigt den Reihensatz nicht, der Mangel bleibt.
- `tools/handlung-satz-vorrat.json` ist der Altbestand vom 26.12.2026 und darf nur kürzer werden.
- Die Suche ruht 30 Tage; eine Meldung oder ein Start nach `gesuchtAm` macht den Titel sofort wieder fällig.

## Belegt
26.12.2026: Sätze für Staffeln, Specials und Cartoons nach dieser Prüfliste geschrieben (PR 8194, PR 8198).
