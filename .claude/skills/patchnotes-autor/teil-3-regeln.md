# Patch-Notes-Autor: die Stimme der Webseite — Einordnung, Schreibregeln, Selbstprüfung, Tooltip

Teil 3 von 4 des Skills `patchnotes-autor`; Einstieg: [SKILL.md](SKILL.md).

## Einordnung: welche Art?

| Art | Woran erkennbar | Beispiel |
|---|---|---|
| **Neu** (Feature) | Besucher kann etwas, das vorher nicht ging, oder sieht neue Information | „Im Detail-Panel stehen alle Teile einer Reihe jetzt als Karte – Staffel, Filme, Specials auf einen Blick.“ |
| **Verbessert** | Bekanntes geht schneller, klarer, vollständiger | „Die Monatsansicht am Handy lädt ohne Mini-Cover und zeigt Anbieter als farbige Punkte.“ |
| **Behoben** (Bugfix) | Etwas zeigte Falsches oder ging nicht, jetzt stimmt es | „Folgenzahlen stimmen wieder, wenn eine Serie bei mehreren Anbietern läuft (vorher z. B. „27 von 24“).“ |
| **Mehr Daten** | Neue oder korrigierte Termine, Belege, Titel – sichtbar im Kalender | „YAIBA: Samurai Legend läuft ab 05.11. als TV-Premiere auf ProSieben MAXX.“ |
| *nicht aufnehmen* | Unsichtbar für Besucher: Prüfketten, Pipeline-Umbau, Agenten, Erweiterung, Worker ohne sichtbare Wirkung | – |

Grenzfälle: Ein Umbau, der die Seite spürbar schneller macht, ist „Verbessert“ (mit gemessener Zahl). Ein Bugfix, den kaum jemand bemerkt hat, wird kurz oder entfällt. Ein Datenfix für einen einzelnen Titel nur, wenn er gerade läuft oder gefragt ist.

## Hervorheben

Pro Tag **höchstens zwei** Einträge als Höhepunkt (`highlight: true`): den, der am meisten Besuchern auffällt oder hilft. Neues Design, das man sofort sieht, schlägt einen Datenfix. Kein Superlativ („riesig“, „endlich“), der Inhalt hebt sich selbst hervor.

## Schreibregeln

- **Nutzen zuerst, Maßnahme nie:** „Du siehst jetzt …“, „Ab sofort …“, „… stimmt wieder“. Nicht: „Wir haben die Zählung umgebaut“, nicht „Fix für #688“.
- Text höchstens 8 Wörter (Kern des Nutzens), `untertitel` ein kurzer Satz mit Beispiel. Die Beispiele in der Tabelle oben zeigen den Inhalt, nicht die Länge — sie gehören auf Text + Untertitel verteilt. Konkretes Beispiel schlägt Abstraktion (ein Titel, eine Zahl, ein Ort auf der Seite).
- **Titel = `titleDe` aus `public/data/titles.json`, wörtlich** (nicht englisch/Romaji, nicht gekürzt); `pipeline/check-patchnotes-titel.ts` meldet abweichende Namen, nur in der PR-Kette, lokal meldet es „hier nicht“ (19.10.2026; Dateiname geprüft 20.10.2026).
- Die Arten der Tabelle (Neu/Verbessert/Behoben/Mehr Daten) sind Denkhilfe; in der Datei gibt es nur `feature` (Neu, Verbessert, Mehr Daten) und `bugfix` (Behoben).
- Wo es auf der Seite ist, wenn nicht offensichtlich: „im Detail-Panel“, „in der Wochenansicht“.
- Deutsch, Du-Form, keine Fachwörter aus dem Code (kein `franchiseId`, „Pille“ nur, wenn Besucher das Wort kennen – sonst „Anbieter-Knopf“). Ebenso „Abzeichen“, „Kachel-Bedingung“: Code- und PR-Wörter; den sichtbaren Wortlaut der Seite nehmen (PR 2477, 31.10.2026). Der Zähler trennt an Leerzeichen, „…“ und „Rock!:“ zählen je als Wort.
- Nichts versprechen, was nicht live ist; nichts behaupten ohne Beleg (Projektregel). Unsicheres („voraussichtlich“, „≈“) bleibt so gekennzeichnet.
- Keine Geberschuld („wir haben uns Mühe gegeben“), keine Entschuldigung, keine Ehrlichkeits-Floskeln.
- Gleiches bündeln: drei kleine Datenfixes desselben Tages = ein Eintrag.

## Selbstprüfung vor dem PR

Für jeden Eintrag: Würde ein Fan, der die Seite seit einer Woche nutzt, ihn verstehen, ohne die Seite zu öffnen? Weiß er, wo er hinschauen muss? Ist es wahr und schon live? Wenn eine Antwort nein ist: umschreiben oder streichen.

**Jede Zahl: Bestand oder Zuwachs? (PR 5490, 30.11.2026)** „215 Titel“ war der Zuwachs, der Bestand auf main 216. Vor dem PR die Zahl auf main zählen und im Text sagen, welche es ist („216 Titel“ oder „215 weitere“); Vorrat-Einträge tragen das Merge-Datum, ihre Zahlen am Freigabetag neu zählen.

## Tooltip „heute“ (Daniel, 11.10.2026)

Jeder Tag nach dem Stempel `data/patchnotes/_ueberarbeitet-bis.txt` trägt im Dialog einen Stift mit Tooltip (Konstante `heuteHinweis` in `web/src/lib/patchnotes-texte.ts`): seine Einträge sind Entwürfe. Der Stift hängt am Stempel, nicht am Kalendertag (17.10.2026). Wortlaut am 13.10.2026 im ersten Lauf gekürzt; im täglichen Lauf nur noch mitlesen, ob er zu den Einträgen passt.
