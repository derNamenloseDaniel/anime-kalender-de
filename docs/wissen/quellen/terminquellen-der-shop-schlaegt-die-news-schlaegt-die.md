## Terminquellen: der Shop schlägt die News schlägt die Datenbank

Am 13.08.2026 hat Daniel zehn angebliche Terminwidersprüche einzeln nachgeprüft. Das
Ergebnis ist eine Rangfolge, die für jeden künftigen Disc-Termin gilt:

1. **Ein Shop mit Vorbestellung ist die verlässlichste Quelle** — er muss liefern und
   korrigiert seinen Termin deshalb. jpc, anime-planet.de, Akiba Pass, Amazon. Bei „The
   Most Heretical Last Boss Queen" stand dort „Lieferung zum Release am 3. September
   2026", genau unser Termin. **Aber nicht jeder Shop pflegt nach:** Für „I'm Standing on
   a Million Lives" führte ofdb.de noch den überholten 19.06., während jpc und alle
   übrigen schon den 04.09. hatten. Mehrheit schlägt Einzelfund.
2. **Anime2You ist ein guter Indikator, aber lückenhaft.** Die Monatsübersicht ist die
   Grundlage unseres Bestands, und der Artikel „24 Blu-ray-Termine verschoben"
   (news/1035909, 31.07.2026) ist der Grund, warum unsere Termine für sieben AniMoon-Boxen
   stimmen. Verlassen kann man sich darauf trotzdem nicht: Ein Artikel vom 11.07.2026 nennt
   für dieselbe Staffel den 07.08. und wurde nie nachgezogen. **Nicht jede Verschiebung
   bekommt eine eigene Meldung.**
3. **aniSearch führt veraltete deutsche Termine weiter — es pflegt Verschiebungen nicht
   nach.** Das ist die belegte Fassung; die erste Vermutung (13.08.2026 vormittags), dort
   stünde der Termin der Ausgabe mit japanischer Tonspur, ist **widerlegt**. Der
   Anime2You-Artikel „24 Blu-ray-Termine verschoben" nennt für dieselben Titel die alten
   **deutschen** Termine, und die stehen bei aniSearch noch: „The Most Heretical Last Boss
   Queen" wurde vom 20.08. auf den 03.09. verschoben — aniSearch zeigt 20.08.,
   „Café Terrace" vom 21.08. auf den 04.09. — aniSearch zeigt 21.08. Bei drei weiteren
   liegt aniSearchs Datum zwischen dem ursprünglichen und dem aktuellen, dort gab es
   offenbar eine frühere Verschiebung.

   Folge: Als Beleg für einen **aktuellen** deutschen Termin taugt aniSearch nicht. Als
   Hinweis darauf, dass es zu einem Titel überhaupt eine Ausgabe gibt, sehr wohl — und ein
   aniSearch-Datum, das **später** liegt als unseres, ist ein ernstzunehmender Verdacht auf
   eine Verschiebung, die Anime2You nicht gemeldet hat (offener Fall: Inazuma Eleven S1,
   aniSearch 25.09. gegen unseren belegten 04.09.).

**Praktische Folge:** Widerspricht aniSearch einem Termin, der aus Anime2You stammt und von
Hand nachgezogen wurde, gewinnt unser Termin. Widerspricht ein **Shop**, wird nachgesehen.

**Herstellershop vor Händler (29.11.2026, PR 5398):** Für Shin-chan Vol. 15 nannte der polyband-Shop den 16.10., Amazon den 20.11.; für Vol. 16 polyband den 27.11., die anime2you-Dezemberliste den 11.12. Disc-Termine eines Labels mit eigenem Shop (polyband anime) zuerst dort prüfen. Cloud-Sitzungen erreichen polyband und anime2you nicht (ENOTFOUND), solche Prüfungen laufen lokal.

**Zwei Termine, keiner belegbar? Dann werden beide geführt** (Daniels Regel, 13.08.2026).
Nicht heimlich einen wählen und den anderen in einer Fußnote verstecken: Wenn zwei Quellen
verschiedene Tage nennen und sich keiner davon bestätigen lässt, bekommt der Leser beide —
jeden mit seiner Quelle verlinkt, dazu der Satz, dass wir es nicht klären konnten. Er
entscheidet dann selbst, und er weiß, woran er ist.

Technisch: `Release.disputedDates`, gepflegt in `data/curated/*.yaml`. Der **Kalender** führt
weiterhin nur einen Termin — zwei Einträge würden behaupten, es gebe zwei Veröffentlichungen,
und das wäre die schlimmere Falschaussage. Der Zweitkandidat erscheint im Detail-Panel unter
dem Terminblock.

Erster Fall: „Inazuma Eleven – Staffel 1". Anime2You nennt den 04.09.2026, aniSearch den
25.09.2026 für dieselbe AniMoon-Ausgabe, der Verlag selbst nur „September 2026" ohne Tag.
Fünf Händler geprüft, keiner nennt einen Liefertag.

**Ausländische Ausgaben gehören nicht in den Bestand.** aniSearch führt US-, UK- und
französische Veröffentlichungen gleichberechtigt in derselben Liste. Bis zum 13.08.2026 nahm
`extract-disc-dates.ts` sie alle mit und hängte jedem Vorschlag den **deutschen** Publisher
an — eine britische Blu-ray sah damit aus wie eine deutsche von Crunchyroll, und drei
angebliche Widersprüche gingen allein darauf zurück. Erkennbar sind sie am Flaggenbild im
Block (`class="flag" alt="us"`); **deutsche Ausgaben tragen keine Flagge**. 28 von 122
Vorschlägen waren ausländisch.

**Shop-Tag und Handelstag derselben Ausgabe (23.12.2026):** Übernimmt der Bau den Shop-Tag eines Artikels, trägt der Name den Shop
(„Kill Blue (polyband-Shop)“, `lib/disc-shop-termin.ts`); beide Einträge bleiben, weil beide Tage belegt sind.
