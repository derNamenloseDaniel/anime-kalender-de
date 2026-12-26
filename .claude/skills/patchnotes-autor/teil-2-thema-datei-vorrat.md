# Patch-Notes-Autor: die Stimme der Webseite — Thema, Datei, Vorrat

Teil 2 von 4 des Skills `patchnotes-autor`; Einstieg: [SKILL.md](SKILL.md).

## Eigene Zeile oder Thema?

Anlass: Am 26.12.2026 standen 34 Einträge an einem Tag, zwölf davon sagten „Link berichtigt“. Gebündelt sind es elf Zeilen.

| Der Besucher … | Eintrag |
|---|---|
| kann oder sieht etwas Neues | eigene Zeile, `kategorie: feature` |
| merkt einen behobenen Fehler an vielen Stellen oder in der Bedienung | eigene Zeile, `kategorie: bugfix` |
| findet bei einzelnen Titeln eine richtige statt einer falschen Angabe | `thema` |

```yaml
kategorie: bugfix
thema: links
titel: ['Dan Da Dan', 'Psyren']
```

- **Themen** (`PATCH_THEMEN` in `shared/patchnotes.ts`): `links` Links und Anbieterwege, `deutsch` deutsche Fassung ja oder nein, `termine` Termine und „Auf Deutsch seit“, `folgen` Folgenzahlen, Folgentitel und Staffelzuordnung, `angaben` Namen, Studio, FSK, Bild.
- Der Satz kommt aus dem Thema; `text`, `untertitel`, `highlight`, `symbol` und `link` entfallen. Der Dialog macht je Tag und Thema eine Zeile (`buendle` in `web/src/lib/patchnotes-tage.ts`).
- **`titel`**: höchstens drei, die bekanntesten, mit dem Anzeigenamen der Seite. Betrifft es keinen bestimmten Titel, fehlt das Feld. Zahlen und Einzelheiten stehen im PR.
- Passt kein Thema, ist es meist eine eigene Zeile. Ein neues Thema erst, wenn es an mehreren Tagen mehrfach vorkäme.
- Ein großer Fall bleibt eine eigene Zeile, etwa „Über 600 weitere Animationsserien in der Datenbank“.

## Felder und Datum

- Text höchstens 8 Wörter, `untertitel` höchstens 10, Kategorie nur `feature` oder `bugfix`, `highlight: true` höchstens 2 je Tag, kein Feld `live`.
- Der Dateiname ist der Schlüssel fürs Datum: Der Tag ist der Commit, der die Datei anlegte. Text umschreiben ändert ihn nicht. Beim Umbenennen `datum: 'JJJJ-MM-TT'` mit dem bisherigen Tag setzen, sonst kein `datum`.
- Ein Doppelpunkt im Text braucht Anführungszeichen, sonst liest YAML ihn als Schlüssel.

## Vorrat

Wirkt eine Änderung erst nach einem Lauf, kommt der Entwurf nach `data/patchnotes/vorrat/` (`wartetAuf`, `seit`, kein `datum`; `docs/wissen/betrieb.md` „vertagt hat einen Besitzer“). Die erwartete Wirkung als Abfrage am Datensatz im PR nennen (PR 3613: zwei von drei warteten auf Läufe mit verdeckten Fehlern).

**Besitzer ist, wer den Lauf danach nachmisst**, sonst der Dirigent, nachts das Nacht-Orchester: Wirkung live prüfen, Zahlen neu zählen, `npx tsx pipeline/patchnotes-vorrat.ts frei <name>`. Der Tag wird der Merge-Tag. Deckt ein bestehender Eintrag denselben PR schon ab, löschen; der PR-Text zitiert dann beide (PR 5690). Nach 7 Tagen wird `delta-wache.yml` rot.
