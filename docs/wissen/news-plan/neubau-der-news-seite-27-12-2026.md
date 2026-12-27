## Neubau der News-Seite (Daniel, 27.12.2026)

Auftrag: „Masse an News lesbarer für user machen, wichtigstes auf einen blick … mach vorfreude, evtl riesige kacheln … oft reicht es sich auf eine spezifische sache zu freuen.“ Ohne Vorschläge, direkt umgesetzt.

**Kern:** Zwei Leseweisen auf einer Seite. „Freu dich drauf“ zeigt bis zu vier große Kacheln mit Frist („noch 23 Tage“), „Was sich getan hat“ je Tag eine Ausgabe: ein Gesicht mit Banner, darunter Bündel.

**Woher die Form kommt:** Angesehen am 27.12.2026: The Verge, die Heute-Ansicht des App Store, JustWatch, Anime2You, What's on Netflix, Crunchyroll News und Steam; dazu die Nielsen Norman Group zu Einklappern. Übernommen: eine Sache groß vor vielen kleinen, Gruppen statt einer gleichförmigen Liste, und ein Einklapper sagt, was in ihm steht.

**Regeln**

- **Große Kachel** (`shared/news-aufmacher.ts`): Beliebtheit plus Rang der Meldung (erste deutsche Fassung 50 … Folgen 8). Nur geltende Meldungen mit Tag in den nächsten 400 Tagen oder „jetzt da“ seit höchstens 7 Tagen; höchstens zwei je Rubrik. Zurückgezogenes, Geschätztes und reine Untertitel nie.
- **Gesicht des Tages:** ab Rang 50 und nur mit Banner, jeder Titel nur einmal auf der Seite.
- **Bündel** (`web/src/lib/news-buendel.ts`): Überschrift aus dem Zusammenhang („Silvester bei ProSieben MAXX: 3 Titel“, „Studio Ghibli bei Joyn: 20 Titel“, „5 Titel neu bei ADN“), eigenes Bündel ab 3 Titeln. Drei stehen offen (am Handy vor gestern einer), der Knopf nennt die nächsten Namen; ein einzelner Rest wird nie versteckt.
- **Zurückgezogenes** steht am Ende des Tages in einem eigenen Bündel, durchgestrichen, nie unter „Neu angekündigt“.
- **Mit Filter** steht alles offen, und der Eintrag spricht für die gewählte Art (Dragon Ball stand sonst bei „Auf Disc“ unter „Demnächst im Fernsehen“).
- **Beliebtheit, Banner, Studio, Staffel** schreibt nur der Seitenbau in `news.json` (`pipeline/lib/news-gesicht.ts`), nie der Datenlauf. Sie sind Darstellung, keine Aussage.

**Ersetzt frühere Vorgaben:** Kino-Karussell ganz oben (17.09.2026; steht jetzt unter der neuesten Ausgabe), Sammelzeile ab vier „Neu bei“-Einträgen (06.10.2026).

**Ladezeit:** Das Bild der großen Kachel lädt vor (`tools/vite-vorladen-bilder.ts`), alles andere wartet darauf; vorher wird nur die neueste Ausgabe gezeichnet. Kino und übrige Tage kommen in einer zweiten Datei ([Teildatei](../betrieb/news-startet-mit-dem-anfang-27-12-2026.md)). Belege in `news-kopf.json` tragen kein Bild und keine Prüfdaten. Größtes Bild nach 2,2 s, vorher 2,1 s (Pixel-7-Nachbildung, 4× CPU, 1,6 Mbit/s, Median aus 7); ohne Sprung.
