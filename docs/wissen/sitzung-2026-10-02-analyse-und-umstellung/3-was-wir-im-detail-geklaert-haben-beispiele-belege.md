## 3. Was wir im Detail geklärt haben (Beispiele, Belege)

### 3.1 Zählwort „belegte Synchro" (Befund B-01) — fünf Sichtungsbeispiele
115 Titel haben keinen einzigen Beleg (kein Stream, Termin, Disc-Termin, aniSearch-Eintrag/-Marke, Weg, Ankündigung); Verteilung
`low` 49, `normal` 27, `high` 14, `very-high` 25. Beispiele: Yu☆Gi☆Oh! (1998), Xiao Mao Diao Yu (1952), Koori no Jouheki 2nd Season (2026), Mahoyome (2017),
Berserk – Das goldene Zeitalter. Im Hauptbestand stehen sie, weil **MyDubList** (Community-Liste, nach MAL-ID, Stufen `low…very-high`,
`pipeline/fetch.ts` → `data/cache/dub-confidence.json`) sie als deutsch führt.

### 3.2 Beispiel 1 — Yu☆Gi☆Oh! ist ein **falscher Eintrag** (MyDubList irrt)
Gemeint war die Toei-Serie von **1998 (27 Folgen, „Season 0")**, nicht *Duel Monsters* (2000+, 224 Folgen). Season 0 gab es **nie auf Deutsch**:
aniSearch (Seite 482) hat nur einen japanischen Sprachblock (live geprüft und in `data/anisearch.json`), die deutsche Wikipedia schreibt
„nur in Japan ausgestrahlt". Duel Monsters (AniList 481) ist bei uns korrekt belegt (Universal Pictures Germany, 2003–2006, 3 Wege).
MyDubList (`normal`-Stufe) führt trotzdem MAL 550 *und* 481. Daniel erkannte den Fehler am MAL-Screenshot („Yu-Gi-Oh! Season 0").
→ **Eine einzelne Fremdliste kann falsche Titel in den Bestand bringen; wir übernehmen sie ungeprüft.**

### 3.3 Beispiel 2 — Die kleinen Angler (Xiao Mao Diao Yu, 1952): wahr, aber nicht verbunden
aniSearch [19985](https://www.anisearch.de/anime/19985): chinesischer Film, Shanghai Animation Film Studio, **deutsche Fassung 20.08.1954**, Status abgeschlossen.
Wir haben keine aniSearch-Kennung (die ID-Brücke kennt ihn nicht), deshalb nur MyDubList, `low`. Die DDR-/DEFA-Angaben aus Geminis Antwort sind **ungeprüft** und
für den Beleg unnötig. Über die MAL-Kennung (43342) wäre er verbindbar.

### 3.4 Beispiel 3 — Cat's Eye (1983): Ursache der fehlenden aniSearch-Daten
Kette: AniList führt zwei Einträge (**2043: 36 Folgen**, **146310 „2nd Season": 37 Folgen**); MAL und aniSearch führen **ein Werk mit 73 Folgen**
(aniSearch 2213, deutsche Erstausstrahlung RTL II 13.11.1995, alle 73 Folgen synchronisiert). Unsere Brücke (`loadIdMap()` in `pipeline/fetch-anisearch.ts`)
nimmt aus der anime-offline-database nur Datensätze, in denen **AniList- und aniSearch-Adresse zusammen** stehen. Dort hängt aniSearch 2213 nur an MAL 2043, die beiden
AniList-Einträge an nichts → keine Verbindung → aniSearch-Seite nie geholt → Panel verlinkt nur die aniSearch-**Suche** (`detail/verweise.ts:45`), zeigt 36 Folgen
und die Staffel 2 steht gar nicht im Hauptbestand (gestrichelt als „ohne Synchro", falsch). Die `malId` jedes Titels wird von der Brücke **nicht** genutzt.
Maßzahlen: 150 von 2.783 Hauptbestandstiteln ohne Kennung (108 davon Filme); eine MAL-Brücke findet nur **12** (u. a. Cat's Eye S1, Die kleinen Angler), 138 bleiben offen.
Vorsicht: Bei einigen MAL-Treffern weichen Folgenzahlen ab (Saint Seiya Part 2: 6/12, Pretty Guardian Sailor Moon Cosmos Teil 1: 1/2) → prüfen, nicht blind übernehmen.

### 3.5 MyDubList-Triage der 115 (grob, nur lesen)
aniSearch deutscher Block: 5 Titel (Calimero, Buschbabies, Die 3 Musketiere, Der goldene Feuervogel, Goldwing). Wikipedia-Hinweis auf deutsche Fassung (ungenaue
Textsuche, Serienebene): 22 Titel. Weder noch: 66 (darunter Yu-Gi-Oh! 1998). Von Hand bestätigt: **Cat's Eye** (RTL II 1995, 73 Folgen), **Monsuno** (Nickelodeon ab
02.06.2012, deutsche Sprecher), **Berserk-Filme** (Universum Anime, deutsche Tonspur). Vermutlich falsch durch „Erben von der Hauptserie": Maison Ikkoku OVA,
Rozen Maiden Kun-Kun. 62 der 115 haben gar keinen aniSearch-Eintrag bei uns (Brückenlücke, siehe 3.4). Rohtabelle: Messskript `mdl-nur-triage.cjs`.
**Offen:** die 22 Wikipedia-Treffer einzeln prüfen, ob die Fassung den Titel selbst betrifft.
