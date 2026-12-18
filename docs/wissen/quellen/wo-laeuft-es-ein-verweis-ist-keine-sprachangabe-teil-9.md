<!-- Fortsetzung von „„Wo läuft es" — ein Verweis ist keine Sprachangabe“ (Teil 9 von 12), Teil 1: wo-laeuft-es-ein-verweis-ist-keine-sprachangabe.md -->
**Die gemeldeten Folgen erkennen eine Kanal-Seite nur über einen Handbeleg** (16.10.2026, Bestandsbau rot an
Demon Slayer 166240/145139). `rohDeutsch()` kennt Kanal-Seiten nur aus Zeilen mit `kanalOhneBeleg`; eine neue
Meldung zu einer Kanal-Seite ohne solche Zeile setzt das Häkchen, und das Erbe vom Anbieter setzt es auch. Gegen
Termine, die alle `sprache` tragen, nimmt `tonDerKanalWege()` (`bau/deutsch-nicht-gegen-sprach-termin.ts`) jedes
Kanal-Ja ohne Handbeleg wieder weg, nach dem Erbe. Offen: 19 Rohmeldungs-Ja an Kanal-Wegen ohne Termin (gemessen
16.10.2026 an `prime-zugeordnet.json`), darunter Aniverse-Titel wie Yu-Gi-Oh! GX, die ohne das Häkchen keins mehr trügen.

**Ein Nein zu einer anderen Adresse gilt für den Kanal-Weg nicht** (12.10.2026, Prüfer: Goblin Slayer II, JoJo
Diamond is Unbreakable). Nach `ohneKanalSprache()` hat die Kanal-Zeile kein `dub` mehr und zählt als Adressbeleg;
`belegFuer()` fiel bei einem Weg auf `liste[0]` zurück und nahm das Nein einer fremden Adresse. Jetzt hält die
Kanal-Zeile ihre Adresse (`kanalAdressenOhneBeleg()` in `pipeline/lib/kanal-titel.ts`), der Weg bleibt mit „🇩🇪 ?“ stehen.
Invariante D-26 (`kanalWegEntfernt()`) meldet jeden Kanal-Weg ohne eigene Aussage in `verweise-entfernt.json`.
Bau-Vergleich mit Katalog-Ersatz (Basis c97234b40, Kandidat cafd78846): `verweise-entfernt.json` 855 → 855 ohne
neuen Eintrag, kein Titel verliert einen Prime-Weg (sechs gewinnen einen), `ohne-synchro.json` nimmt Hell Mode,
Freezing OVA und Freezing Vibration OVAs auf (17615 → 17618).

**Der Prime-Weg ging ohne Protokoll verloren, wenn er eine Amazon-Suche war** (12.10.2026, 16 Titel: One Piece Film: Strong World,
Akame ga Kill, Mob Psycho 100 III u. a.). AniList verlinkt bei Prime meist einen fremden Marktplatz; daraus macht der Bau die Suche
(`mapStreams`). Bis PR 863 setzte `belegFuer()` die Adresse des Handbelegs an ihre Stelle (Rückfall bei einem Weg), aber nur für
Belege mit Aussage; die Kanal-Zeile ist seitdem ein Adressbeleg und erreicht ihn nicht mehr. Die Suche blieb, 11-3 („was am Ende
noch auf eine Suche zeigt, fliegt“) warf sie heraus, ohne Eintrag in `verweise-entfernt.json`. Titel ohne AniList-Link waren
nicht betroffen: Dort legt der Ergänzungsblock in 09-2 den Weg aus der Adresse des Belegs an. Jetzt ersetzt derselbe Block die
einzige Suche (`ersetztSucheUndMeldetWeg()`, `lib/weg-aus-beleg.ts`); der Weg bleibt ohne Urteil, ein Kanal-Beleg trägt weder Ja noch Nein. Nachweis: Der Bau mit
Ersatz-Cache, der AniLists Amazon-Link nachbildet (Daten vom 12.10.2026 09:31 Uhr, `82c82ef5e`), verlor 73 Prime-Wege, darunter
alle 16; mit der Änderung kommen alle 16 zurück.

**Anbieter-Ja trägt den Kanal-Weg** (13.10.2026, Daniel: „Prime Video (Crunchyroll)“ wie Crunchyroll, Reborn as a Space Mercenary).
Ist der Anbieter hinter dem Kanal ein eigener Weg desselben Titels (Crunchyroll, ADN; `shared/kanal-anbieter.ts`) mit belegtem Ja, erbt der
Kanal-Weg `dub` und `dubRanges` (`kanalErbtVomAnbieter()`, `bau/kanal-erbt-anbieter.ts`, aufgerufen in 13-schreiben). Das ist die zweite Quelle der
Kanal-Regel, aus einer anderen Messung (Dub-Liste des Anbieters). Ein Nein oder offenes Urteil des Anbieters, ein eigenes Urteil des Kanals und
Kanäle ohne eigenen Anbieter-Weg (Aniverse u. a.) bleiben unberührt (Hell Mode, Golden Wind). Im Kalender geht der Prime-Kanal-Termin in der
Kachel seines Anbieters auf (`vereineAnbieter`, `kanalVon`); ohne den Anbieter am Tag bleibt er.

**Nachtrag 12.10.2026 (Abend): Das Kanal-Ja wird nachgemessen, die Regel bleibt.** Daniel: „Erst messen, dann entscheiden.“ Herkunft von Hell Mode
(`daniel-zum-abarbeiten/berichte/2026-10/hell-mode-herkunft-2026-10-12.md`): Der Melder bis 4.20.10 (15.09.2026, `141e692d8`) füllte über eine Rückfallebene ein
Sammel-Set `gesehen.sprachen` ohne Folgennummer; Amazon zeigte auch am 30.08. nur 日本語. Altes Seiten-HTML war es nicht.
