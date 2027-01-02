## Als Beleg steht nur, was den Tag nennt (02.01.2027, Bitte zieh dich an, Takamine!)

Die Meldung sagte „Erscheint am 05.02.2027 auf Disc — laut anime2you.de vom 31.07.2026“; der Artikel nennt den 04.09.2026. `belegeVonRelease` ließ überholte Quellen weg und nahm sie über `sources` wieder auf. Von 483 Meldungen (Bau von efe5923d97, mit den Verschiebungen aus PR 8871) nannten 19 so eine Quelle: 14 geltende, 5 durchgestrichene, alle bis auf X-Men Discs. Jetzt keine mehr; 20 haben sich geändert, keine verlor ihren letzten Beleg.

**Regel** (`shared/quelle-tag.ts`, `pipeline/lib/news-beleg-termin.ts`):

| Was wir von der Quelle wissen | Meldung |
|---|---|
| Sie nennt den Tag (`sagt`, `ausgabeAm` oder `bestaetigt`) | Beleg, „— laut …“ möglich |
| Sie nennt einen anderen Tag | kein Beleg, sie fehlt an der Meldung |
| Kein Tag bekannt, der Artikel hing schon vor der Verschiebung am Termin und wurde danach nicht geändert | ebenso (Die Königin der tausend Jahre: „laut“ jetzt der Artikel zur Verschiebung) |
| Kein Tag bekannt, nie verschoben | bleibt Beleg wie bisher |
| Keine einzige Quelle nennt den Tag | Meldung bleibt, ihre Quelle trägt `tagOffen`: kein „— laut …“, kein Link in der Mail, im Beleg-Fenster „Kein Beleg für diesen Tag.“ |

- **Kein Tag bekannt heißt nicht falsch:** Handtermine tragen nur nackte Adressen. Zu 95 solchen Belegen haben wir einen Auszug (`data/proposals/`): 87 enthalten den Tag, die übrigen 8 zu dieser Ausgabe nichts.
- **Überholte Meldungen** zeigen die jüngste Quelle, die ihren Tag damals nannte (`belegZumStand`), ebenso der Hinweis auf den neuen Tag.
- **„Neu auf Deutsch“** behält alle Dokumente: Dort geht es um die Fassung, nicht um den Tag.
- **Fernsehen** ist ausgenommen (`sagt` ist der Sichtungstag), eine API-Adresse zeigt ihre eigene Messung.
- **Kennungen** (`zuerst`, Feed-GUID, Tag der Meldung) hängen nicht an der Quelle; nichts geht erneut hinaus.
- **Andere Stellen:** Panel (`quelleFuer`) hatte denselben Fehler als Rückfall, mitbehoben. ICS, Kalender und Titelseiten nennen keine Terminquelle (`quelle` an 0 von 5399 Ereignissen); „laut …“ bei gemeldeten Starts und die Pille bei Kino und Fernsehen trafen am 02.01. keinen solchen Fall.

Test: `pipeline/check-news-beleg-tag.ts`, Mutanten `tools/mutationen/n256-beleg-nennt-tag.json`.
