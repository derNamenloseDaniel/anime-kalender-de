## Startdatei der Woche mit fester Größe (28.12.2026)

Anlass: Am 27.12.2026 wog `woche-kacheln.json` 15,0 KB statt der üblichen 7 bis 13, der Start lag bei 191,7 von 190 KB, und kein Deploy, kein Zug und kein PR kam mehr durch, auch nicht die Korrektur selbst.

**Bauart**

- Der Seitenbau teilt die Datei (`pipeline/lib/wochen-teilen.ts`, wie bei den News): `woche-start.json` trägt heute und so viele Tage danach, wie unter 10 KB gzip passen, `woche-rest.json` alles Übrige. Passt die ganze Woche, bleibt es eine Datei. Im Datenbau und in `public/data` ändert sich nichts, ein alter Datenstand wird genauso geteilt.
- „Heute“ ist der Tag der Daten (`meta.json`), nicht die Uhr des Baus: Derselbe Stand ergibt morgen denselben Bau.
- Ein Titel der Startdatei bringt alle seine Termine mit (Premiere, „N neu“ und Staffelstart lesen sie). Für die übrigen Tage stehen nur die Zahlen des Tageskopfs darin (`WochenErst`), gerechnet für die Vorgabe.
- Ein Tag, der allein zu groß ist, wird angeschnitten. Der Bau bleibt grün und druckt `::warning::`, die Seite wartet an diesem Tag auf beide Teile.
- `woche-kacheln.json` bleibt ausgeliefert: Ein altes Bündel im Zwischenspeicher fragt noch danach und zeigte mit dem Anfang allein leere Tage.

**Budget:** Code 180 KB, Startdatei 10 KB (`tools/start-budget.mjs`). Rot wird ein PR nur noch durch eigenen Code. Die Bestandsprüfung (`pipeline/lib/woche-groesse.ts`) misst die Startdatei je Wochentag statt der ganzen Datei (vorher Grenze 22 KB).

**Auf der Seite** (`web/src/lib/wochen-rest.ts`, `web/src/components/kalender/TagPlatz.tsx`)

- Der Rest kommt zwei Bilder des Browsers nach dem ersten Kartenbild, spätestens nach 1,5 s. Bis dahin zeigen die übrigen Tage ihre Zahl und graue Plätze, nie „kein Termin“; das Filterfeld wartet mit seinen Zahlen.
- Mit Filter, ohne Fernsehen, mit Ecchi oder an einem Tag, der nicht ganz in der Startdatei steht, startet die Woche mit beiden Teilen. Das Skript im Kopf holt sie dann beide.
- Wachsen die Tage über dem sichtbaren, rollt die Seite vor dem Zeichnen mit (`StelleHalten`); Safari tut das nicht von selbst. Während die Seite noch zu heute rollt, wartet der Rest.

**Messfalle: Der LCP des Kalenders misst die Kopfzeile.** Das weiche Rollen zu heute beendet die LCP-Zählung des Browsers, bevor Überschrift oder Bilder gemeldet sind. Ein Sprung ohne Bewegung ließ Lighthouse von 1,0 auf 3,0 s steigen, obwohl die Karten früher standen. Weil die kleinere Woche schneller zeichnet, gewann danach oft die Überschrift das Rennen (2,5 s); das Rollen beginnt deshalb im ersten Frame statt danach. Wer hier etwas ändert, zählt das LCP-Element über mehrere Läufe, nicht nur die Zahl.

**Messung** (Daten vom 27.12.2026, Uhr auf Mittwoch, alt und neu im Wechsel, Median): Woche steht am Handy (CPU 4×, 12 Läufe) nach 1645 statt 2116 ms, montags 1128 statt 1401. Lighthouse LCP 980 statt 993 ms, TBT 281 statt 313 (Läufe 2 bis 4). CLS 0 an Handy und Rechner, auch am Folgetag und bei altem Stand.

Montag 0 Uhr bis zum ersten Bestandsbau: [montags-frueh-aus-der-startdatei-28-12-2026.md](montags-frueh-aus-der-startdatei-28-12-2026.md).
