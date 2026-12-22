## Sammelartikel: „Deutsch (Termin offen)“ ist kein deutscher Start (22.12.2026)

**Anlass:** Anime2You 1086054 (44 Simulcasts, Winter 2027) sagt je Titel „Start: 9. Januar 2027 · Sprache: Japanisch (UT), Deutsch (Termin offen)“. Der Leser suchte nur das Wort „Deutsch“. Elf Crunchyroll-Titel standen am OmU-Tag als „alle Folgen“ auf Deutsch. Der Schwesterartikel 1086051 nennt für dieselben Titel „Termin der deutschen Synchronfassung noch offen“.

**Regel** (`pipeline/lib/deutsch-termin-offen.ts`, eine Stelle für alle Leser):
- „Deutsch (Termin offen)“, „Deutsch folgt“, „Synchro später“, „Termin der deutschen Synchronfassung noch offen“ und Verwandte: Zusage ohne Tag. Der genannte Tag gehört der Untertitelfassung.
- Die Sammelzeile trägt `terminOffen` und wird mit dem Grund „deutscher Termin offen“ gezählt, nicht still verworfen.
- Die Aussage wird `angekuendigt` am `omu-start`. Eine Kurzliste „(+ Dub)“ im selben Artikel ist dazu kein Widerspruch.
- Zeilen, die vor der Regel gelesen wurden, erkennt der Bau am Zitat in `data/proposals/aussagen.json` (gleicher Artikel, gleicher Titel; verglichen werden nur Buchstaben und Ziffern, weil ein Leser „Staffel 2“ mit geschütztem Leerzeichen speichert).

**Gegenprobe im Bau** (`termineTrotzOffen` in `autoReleaseFehler`): Nennen alle Quellen eines deutschen Termins den deutschen Termin offen, bricht der Bau ab. Eine weitere Quelle, die das nicht sagt, lässt den Termin stehen.

**Ankündigung:** Neun der elf Titel standen schon in `data/synchro-ankuendigungen.yaml`. Magical Buffs (209661) und SSS-Class Revival Hunter (216624) waren dort verworfen, weil `data/ankuendigungen.yaml` sie mit `offen` führt; sie sind jetzt Einträge. `angekuendigt` in `ankuendigungen.yaml` geht nicht: der Verlust-Riegel (N-431, N-451) bricht den Bau ab, sobald der Titel dadurch hinter den Toggle rückt.

**Folge:** Ohne Termin stehen Titel mit japanischem Start in der Zukunft hinter dem Toggle „Anime ohne deutsche Synchro“ (`bau/hinter-toggle.ts`), samt der Ankündigung, wie One Punch Man Staffel 3 Part 2 aus demselben Artikel. Die Nachricht „Synchro angekündigt“ bleibt auch dort (`omuTitelAusKatalog` in `lib/news-omu.ts` liest dafür seit 22.12.2026 auch `synchroAnkuendigung`).

**Gezählt** (Stand `5c6207f9`): 28 von 344 Aussagen aus zwei der 63 Artikel nennen den Termin offen, dazu vier Claude-Zitate ohne Tag. Von 1.013 Terminen waren genau die elf betroffen.
