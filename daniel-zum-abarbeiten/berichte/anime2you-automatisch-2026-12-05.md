# Anime2You automatisch lesen und zuordnen: Analyse und Bauplan (Stand 05.12.2026)

Auftrag anime2you-automatisch-0512 (Ziel 2 Autonomie, Daniel 05.12. 15:38). Den Text von F173 habe ich im Repo nicht gefunden (`grep F173` ohne Treffer). Grundlage ist deshalb Daniels Zitat im Auftrag.

## Urteil in vier Sätzen

1. **Der Engpass ist die Übernahme, nicht das Lesen.** Claude liefert im Schnitt 28 belastbare Terminvorschläge pro Woche (Tag, deutsche Fassung, Plattform, ohne Vorbehalt). Davon stehen 49 von 229 (21 %) bis heute in keinem Datensatz, weil nichts sie ohne Handgriff übernimmt.
2. **Deterministisch sicher lesbar sind die Sammelartikel:** Plattform-Neuzugänge, Disc-Tabellen und TV-Guide, also 30 % der wirksamen Artikel und 43–58 % der Vorschläge. Dafür gibt es schon einen Leser, der seit dem 08.10. ungenutzt im Vorschlagsmodus läuft (`fetch-sammelartikel.ts` → `data/proposals/aussagen.json`). An 150 gepaarten Angaben widerspricht er Claude bei Tag 0-mal, bei Uhrzeit und Sprache je 1-mal (ein echter Leserfehler) und bei Folgenzahl 0-mal.
3. **Fließtext-Meldungen bleiben bei Claude.** Für Sätze stimmten Muster mit Claude an dessen eigenen Zitaten nur zu 40–82 % überein; das reicht nicht für Übernahmen ohne Prüfung. Die mögliche Entlastung liegt realistisch bei **10–20 % der Lesungen**, nicht bei „Claude liest kaum noch“.
4. **Empfehlung: Variante D** (Leser für Sammelartikel, Claude für den Rest, beides automatisch übernommen). Der Router wird abgebaut. Seine Messaufgabe übernimmt eine Stichprobe „Leser gegen Claude“. **Erste Scheibe:** belastbare Claude-Vorschläge ohne Handgriff in den Bau, wirkt ohne jeden Leserumbau.

## Datenbasis und Grenzen

- **Artikelabruf in der Cloud gescheitert:** `www.anime2you.de` (robots.txt-Abruf) → Proxy 403. Den Download der Lauf-Artefakte (`fund-anime2you-extraktion`, sie enthalten `artikel/*.txt`) sperrt der Proxy ebenfalls (Blob-Speicher 403). **0 Artikel geholt.**
- **Volltexte im Repo: 21 Artikel** (Fixtures `tools/anime2you-router-faelle.json`, `…-router-tv-disc-faelle.json`, `…-regel-faelle.json`). Die verlangte Stichprobe von 40 Volltexten ist damit **nicht erreicht**. Die 21 sind Router-Fixtures und deshalb zugunsten der Sammelartikel verzerrt.
- Das gleiche ich mit zwei größeren Mengen aus, die ohne Abruf im Repo liegen:
  - **866 Claude-Vorschläge aus 341 Artikeln** (`data/proposals/anime2you-extraktion.json`, 08.10.–05.12.2026, 8,3 Wochen). Jeder trägt das **wörtliche Zitat** aus dem Artikel. Daran sind Satzformen und Parser messbar, allerdings auf dem Satz, den Claude ausgewählt hat. Die Satzauswahl selbst ist dort nicht gemessen.
  - **251 Aussagen des deterministischen Sammelartikel-Lesers aus 57 Artikeln** (`data/proposals/aussagen.json`, Volltext über `wp-json` im Tageslauf). Davon hat Claude 43 Artikel ebenfalls gelesen und ausgewertet. **Das ist der eigentliche Echtdatenvergleich auf Volltext-Ebene.**
- Bestand: `public/data/titles.json` (2926), `synonyme.json`, `cartoons.json`, `ohne-synchro.json` (17.803 AniList-Titel ohne Synchro), `releases.json` (951), `public/data/disc/*.json`, `data/curated/*.yaml`, `data/dub-confirmed.yaml`.
- „Wahrheit“ ist hier Claudes Ausgabe. Wo Leser und Claude sich widersprachen, habe ich am Zitat nachgesehen (unten einzeln genannt). Die Präzision ist also Übereinstimmung mit Claude, kein unabhängiger Goldstandard.
- Messskripte liegen nur im Scratchpad (`messung.mjs`, `volltext.mjs`, `klassen.mjs`, `aussagen-vergleich.mjs`, `abdeckung.mjs`, `hand.mjs`) und sind nicht eingecheckt.

## 1. Woraus wirksame Artikel bestehen

### Arten (866 Vorschläge, 104 je Woche)

| Art | Vorschläge | mit Tag |
|---|---|---|
| start | 293 | – |
| disc | 275 | – |
| ankuendigung | 86 | – |
| folgen | 83 | – |
| sprachfassung | 82 | – |
| abgang | 20 | – |
| kino | 14 | – |
| pause | 12 | – |
| rhythmus | 1 | – |
| **gesamt** | **866** | **418 (48 %)** |

Sprache: unklar 459, deutsch+omu 146, deutsch 141, omu 120. Uhrzeit bei 163 Vorschlägen.

### Artikelklassen nach Überschrift (341 wirksame Artikel) und Anteil strukturierter Zitate

„Strukturiert“ heißt: Das Zitat ist ein Feldblock (»Titel« + `Episoden:`/`Sprache:`/`Stream:`/`Simulcast:`/`Verfügbar ab|bis:`/`Sendezeit:` …), eine TV-Guide-Zeile (`Sender · Folge 7-8 · Montag um 20:55 Uhr`) oder eine Tabellenzeile (`Titel (Edition) 05.02. Blu-ray`, `Titel Alt Neu`).

| Klasse | Artikel | Vorschläge | davon strukturiert | Artikel ganz strukturiert |
|---|---|---|---|---|
| Plattform-Neuzugänge/Abgänge/Katalog | 49 | 175 | 152 (87 %) | 35 |
| Disc-Listen/Verschiebungslisten | 21 | 176 | 121 (69 %) | 11 |
| TV-Guide/TV-Programm | 33 | 148 | 89 (60 %) | 12 |
| Simulcast-Lizenz („zeigt »X« im Simulcast“) | 9 | 23 | 11 | 2 |
| Termin/Teaser/Trailer | 65 | 104 | 0 | 0 |
| Disc-Einzelmeldung | 36 | 67 | 0 | 0 |
| Figur/Merch (Sätze nach festem Muster) | 42 | 57 | 0 | 0 |
| Episodenanzahl („Episodenanzahl von »X« steht fest“) | 21 | 24 | 0 | 0 |
| Verschiebung/Pause | 7 | 8 | 0 | 0 |
| Kino | 3 | 5 | 0 | 0 |
| sonstige | 55 | 79 | 2 | 1 |
| **gesamt** | **341** | **866** | **375 (43 %)** | **61 (+9 teilweise)** |

Die strukturierten Zitate verteilen sich so: Feldblock 221, Tabellenzeile 113, TV-Guide-Zeile 41. Die drei Sammelklassen tragen **103 von 341 wirksamen Artikeln (30 %) und 499 von 866 Vorschlägen (58 %)**. Wirksame Artikel je Woche: 30–49, im Mittel 41.

### Satzformen der übrigen Vorschläge (Zitat-Ebene)

| Form (Muster am Zitat) | Vorschläge | Tag+Uhrzeit+Plattform wie Claude |
|---|---|---|
| Simulcast-Satz („Crunchyroll zeigt … im Simulcast“) | 83 | 68 (82 %) |
| Synchro-Satz („mit deutscher Synchronisation/Sprachfassung“) | 78 | 62 (79 %) |
| Satz ohne Tag | 60 | 37 (62 %) |
| Terminsatz („am 16. Oktober 2026 …“) | 58 | 23 (40 %) |
| TV-Satz („ProSieben MAXX strahlt … um 18:50 Uhr“) | 34 | 23 (68 %) |
| Kino-Satz | 24 | 11 (46 %) |
| Episodenzahl-Satz („umfasst 13 Episoden“, „13-teilig“) | 17 | 4 (24 %) |
| Verschiebung („nicht wie geplant am X, sondern erst am Y“) | 7 | 5 (71 %) |

Die Abweichungen kommen von mehreren Tagen in einem Satz, von Plattformen, die nur im Artikel stehen, und von Sätzen über zwei Titel. Ein Satzparser bräuchte die Auswahl, die Claude trifft, und ist darum **kein sicherer Ersatz**. Einzige Ausnahme ist die kleine Verschiebungsform (7 Fälle).

## 2. Deterministisch lesbar: Anteil und Präzision

### a) Vorhandener Sammelartikel-Leser gegen Claude (Volltext, 43 gemeinsame Artikel)

`lib/aussagen-anime2you.ts` über `fetch-sammelartikel.ts`. Paarung: Artikel, Titelanfang, Plattform.

| Maß | Wert |
|---|---|
| Claude-Vorschläge in den 43 Artikeln | 171 |
| davon vom Leser ebenfalls gefunden | **150 (87,7 %)** |
| Tag widersprüchlich | **0** (69-mal hat nur der Leser einen Tag: „ab sofort“ = Artikeltag mit `datumBedeutung`; 10-mal hat nur Claude einen Tag: `Verfügbar ab:` liest der Leser nicht) |
| Uhrzeit widersprüchlich | 1 |
| Sprache widersprüchlich | 1 (+10 einseitig „unklar“) |
| Folgenzahl widersprüchlich | 0 (48 einseitig) |
| nur der Leser | 64 (42 × Prime Video aus `Stream: Prime Video, Crunchyroll`, 15 × Joyn im Artikel „25 Neuzugänge auf Joyn“; Claude ist auf 15 Vorschläge je Artikel begrenzt, `HOECHSTENS_JE_ARTIKEL`) |

**Beide Widersprüche betreffen denselben Block** (1068951 Black Clover: „Simulcast: Jeden Samstag um 16:00 Uhr (OmU) und 17:00 Uhr (Dub)“). Dort hat Claude recht: Es trennt OmU 16:00 und Dub 17:00, der Leser nimmt die erste Uhrzeit für die deutsche Fassung. Das ist **ein echter Leserfehler in 150 Paaren (0,7 %)**, mit einer einzigen Sonderform als Ursache.

Was nur Claude fand (21): Plattformen, die der Leser nicht kennt (Pluto TV, JustWatch TV: 6), die Felder `Sendezeit:` und `Verfügbar ab:` (7 Termine, dazu 10 Tage), Fließtextsätze in Pluto-Artikeln und eine Abgangsnotiz ohne Tag. Alles bis auf etwa 3–4 Sätze ist durch Erweiterung des Lesers abdeckbar.

### b) Eigener Block-Parser an den 21 Volltexten

Er liest Feldblöcke mit Tageskopf und Uhrzeit-Präfix. Ergebnis: 43 von 43 Claude-Blockvorschlägen gefunden, **Tag, Uhrzeit und Plattform 43/43 gleich**, Sprache 39/43. Die 4 Abweichungen sind alle „Deutsch, Englisch (UT)“: Claude schreibt `deutsch`, der Parser `deutsch+omu`. Das ist eine Abbildungsregel, kein Lesefehler. Dazu kommen 12 Angaben nur beim Parser (9 × Prime-Video-Kanal, 3 als Block statt als Satz). Die TV-Guide- und Disc-Tabellen dieser Texte (1063795, 1066085, 1068595) sind zeilenweise gleich gebaut. Claudes 6 + 7 + 15 Vorschläge dort sind Zeile für Zeile aus der Tabelle abgeschrieben (geprüft am Text).

Zwei Beobachtungen zu Claude:

- **Fehler gesehen:** 1061001 Kaiju No. 8/Afro Samurai mit Tag 2026-05-07 (Artikel vom Oktober 2026, Tabelle „05.03. 07.05.“). Das Jahr ist falsch, 1068595 nennt später 2027.
- **Kappung:** 1068595 („28 Blu-ray-Termine … verschoben“) liefert Claude 15 Vorschläge, genau die Obergrenze je Artikel. Ob die übrigen 13 an der Obergrenze oder an `TEXT_HOECHSTENS = 6000` Zeichen scheitern, ist ohne Volltext nicht prüfbar.
- **TV-Guide:** Claude schreibt dort `datum: null` mit Wochentag. Ein Parser kann den Tag aus KW und Wochentag ableiten (belegt, nicht erfunden). Gekennzeichnet werden müsste das trotzdem.

### c) Warum der bestehende Router 0 erspart

Gemessen an den 21 Volltexten, alle Bedingungen von `pruefeArtikel` einzeln (Mehrfachnennung):

| Bedingung | Artikel ausgeschlossen (von 21) |
|---|---|
| Feld ohne Regel (`Episoden:`, `Simulcast:`, `Hinweis:`, `Verfügbar bis:` …) | **14** |
| Datum/Uhrzeit außerhalb der gelesenen Stellen | 11 |
| Titel im Text ohne Behauptung | 9 |
| Rubrik nicht Streaming (TV-Guide, DVD & Blu-ray, Ankündigung, Merch …) | 8 |
| keine Behauptung | 6 |
| Satz-Behauptung | 5 |
| **erklärt** | **0** |

Von den 12 Streaming-Blockartikeln scheitert **jeder** an „Feld ohne Regel“, 2 nur daran. Die Ursache liegt in der Bauart: Die Regel liest nur `Sprache:`/`Stream:`/`Laufzeit:`, der Router verlangt aber, dass der ganze Artikel erklärt ist. Der zweite Grund wiegt schwerer: **Auch scharf geschaltet hätte der Router keinen Handgriff erspart.** Er schreibt in dieselbe Vorschlagsdatei wie Claude, und die speist keinen Bau. Einzige Ausnahme ist der Synchro-Beleg.

**Umbau oder Neubau?** Weder noch: Der passende Leser existiert schon (`aussagen-anime2you.ts`). Er liest alle Feldarten, ordnet mit `aussagen-zuordnung.ts` zu (219 von 251 zugeordnet, 61 davon mit Anker am Japan-Start) und holt den Volltext ohne die 6000-Zeichen-Grenze. Zu tun ist eine Erweiterung um Disc-Tabellen, TV-Guide-Zeilen und die vier fehlenden Felder sowie der Anschluss an die Übernahme.

## 3. Zuordnung und was zum Eintrag mit `sources` fehlt

Namensabgleich (normalisiert, exakt, dann ohne Zusatz wie „– Staffel 2“ oder „(Komplettbox)“). Diese Zahlen sind eine **Untergrenze**, denn `bewerteTreffer`, `praefixTitel` und der jpStart-Anker fehlen hier.

| Menge | eindeutig im Bestand | eindeutig nur im AniList-Katalog ohne Synchro | mehrdeutig | kein Treffer |
|---|---|---|---|---|
| alle 866 Vorschläge | 610 (70 %) | 99 (11 %) | 28 (3 %) | 129 (15 %) |
| 229 belastbare Termine | 173 (76 %) | 0 | 12 (5 %) | 44 (19 %, meist Disc-Ausgaben wie „Pokémon: Gold und Silber (Staffel 3 bis 5)“, die über den Disc-Index laufen) |
| 223 deutsche Synchro-Aussagen (start/folgen/sprachfassung) | 192 (86 %) | 1 | 6 | 24 |

„Kein Treffer“ umfasst zwei Gruppen: andere Schreibweisen vorhandener Titel (Demon-Slayer-Arcs, „Pokémon Horizonte: Gute Aussichten“) und echte Neuheiten (Ankündigungen, siehe Vorfilter-Bericht: 52 neue Titel in 144 Fällen).

**Kommen belastbare Termine heute im Datensatz an?** Abgleich der 229 gegen `releases.json` und den Disc-Index:

| Weg | Anzahl |
|---|---|
| automatischer Termin mit dieser Artikeladresse | 15 |
| Handeintrag mit dieser Artikeladresse | 38 |
| andere Quelle, gleicher Tag und Name | 70 |
| Disc-Index, gleicher Tag und Name | 57 |
| **fehlt** | **49** (12 vorbei, 37 kommend; z. B. die ProSieben-MAXX-Weihnachtsfilme 1077600/1078075, RTL+-Klassiker 15.12., Dragon Ball DAIMA TV 07.12., One Piece 14.12., Chainsaw Man TV 18.12., Berserk Part 2 aniverse 24.12.) |

**Handgriffe bisher**: Seit dem 08.10. nennen 79 `data/curated`-Einträge einen von Claude gelesenen Artikel (Oktober 58, November 21, Dezember 0), dazu 6 Handbelege. Das sind etwa **10 je Woche, im November etwa 6 je Woche**, und die Zahl sinkt, während die Vorschläge gleich bleiben. Der Auto-Beleg trug 11 Belege bei.

**Was fehlt, damit ein Vorschlag ohne Handgriff Eintrag mit `sources` wird:**

1. **Ein Übernahmeschritt im Bau.** Den Weg gibt es schon für den Feed (`releasesAus` in `bau/08-news-tv.ts`: Release mit `automatisch: true`, `herkunft`, `sources: [Artikel]`; geprüft durch `autoReleaseWidersprueche`, Verluste gezählt in `nicht-zugeordnet.json`). `anime2you-extraktion.json` und `aussagen.json` hängen nicht daran.
2. **Belastbarkeit wie in `anime2you-entwurf.ts`:** Termin-Art, Tag im Zitat, deutsche Fassung (Disc: Ausgabe), Plattform im Modell, kein `unsicher`, keine Warnung zu Tag oder Uhrzeit. Neu dazu kommt eine **Jahresprobe:** Ein Tag, der mehr als 60 Tage vor dem Artikel liegt und ohne Jahr im Zitat steht, wird verworfen (fängt den Kaiju-Fall).
3. **Eindeutige Zuordnung oder Verzicht:** Mehrdeutig oder ohne Treffer geht als Zeile nach `nicht-zugeordnet.json` (Verlust benannt, Grundsatz „verschiebt, löscht nicht“), nie als Raten.
4. **Kennzeichnung statt Erfindung:** Abgeleitete Tage (KW + Wochentag, „ab sofort“ = Artikeltag) tragen `dateMeaning`/`geschaetzt`. Uhrzeit nur, wenn sie im Zitat steht. Folgen nur als Zahl aus dem Zitat.
5. **Neue Titel** (kein Bestand, kein AniList-Katalog) bekommen keinen Termin. Sie bleiben Ankündigung (`synchro-ankuendigungen.yaml` gibt es schon) bis zur AniList-Aufnahme. Titel nur im Katalog ohne Synchro wandern über einen Auto-Handbeleg in den Bestand; das ist der bestehende Weg in `synchro-beleg-auswahl.ts`.
6. **Riegel:** höchstens N Auto-Termine je Lauf und Quelle (wie die 10 Auto-Belege je Tag) und Abbruch des Baus bei Widerspruch zu einem Handeintrag, wie bisher („Handeintrag gewinnt“).

## 4. Varianten

Basis je Woche (Mittel 08.10.–05.12.): **≈ 75–90 Claude-Lesungen**, 41 wirksame Artikel, 104 Vorschläge, 28 belastbare Termine, **≈ 6–10 Handgriffe** und ≈ 6 belastbare Termine, die liegen bleiben.

| Variante | Claude-Lesungen/Woche | Handgriffe/Woche | Präzision (gemessen) | Risiko |
|---|---|---|---|---|
| A Status quo | 75–90 | 6–10, dazu ≈ 6 liegengebliebene | Claude als Maßstab, Einzelfehler gesehen (Kaiju-Jahr) | Ausfall durch Liegenlassen |
| B Router scharf (wie gebaut) | −0 bis −2 % | unverändert | – | gering, aber ohne Nutzen |
| C Claude bleibt Leser, Übernahme automatisch | 75–90 | **≈ 1–3** (nur mehrdeutige/neue Titel; 76 % der belastbaren sind eindeutig, die übrigen landen benannt in `nicht-zugeordnet.json`) | wie Claude + Gegenprobe + Jahresprobe | mittel: ein Claude-Fehler mit gültigem Zitat geht ungesehen durch; Gegenmittel Widerspruchsprüfung, Riegel, Stichprobe |
| D Leser für Sammelartikel + Claude für den Rest, beides automatisch übernommen | **≈ 67–82** (−6 bis −10 je Woche ≈ −8 bis −12 %: 61–103 Sammelartikel in 8,3 Wochen, abzüglich jeder fünfte als Stichprobe) | ≈ 1–3 | Leser: 0 Widersprüche beim Tag, 1 von 150 bei Uhrzeit/Sprache; Abdeckung 88 %, nach Erweiterung geschätzt ≥ 97 % | gering bis mittel; Leser wird scharf erst nach Schatten |
| E = D + Handelsliste (Vorfilter-Bericht) + Muster für Figur/Merch | ≈ 60–77 (−13 bis −19 je Woche ≈ −15 bis −22 %) | ≈ 1–3 | Handelsliste: 1 von 349 wirksamen verloren; Merch-Muster ungemessen | Merch-Muster vorher im Schatten messen |

Der Vergleich zeigt: **Die meiste Autonomie bringt C** (von 6–10 auf 1–3 Handgriffe je Woche, dazu keine liegengebliebenen Termine). **Die meiste Entlastung bringt D/E**, aber nur 10–20 %. Beides zusammen ergibt D. Eine weitere Entlastung ginge nur über ein günstigeres Lesemodell für die Fließtextartikel. Das ist hier nicht gemessen und bräuchte einen eigenen Schattenvergleich.

## 5. Router

**Abbauen.** Er hat in 4 Wochen 0 von 253 Artikeln erspart, seine Bedingungen schließen jeden Blockartikel aus, und auch scharf schreibt er nur in eine Datei ohne Abnehmer. Behalten wird die Idee des Messgeräts, aber am richtigen Objekt: Bei jedem fünften Sammelartikel, den künftig der Leser übernimmt, liest Claude weiter. `anime2you-schatten.json` protokolliert dann **Leser gegen Claude** statt Regel gegen Claude.

Abzubauen ist `anime2you-router.ts`, `lib/anime2you-router.ts`, `lib/anime2you-router-lauf.ts`, `lib/anime2you-regel.ts` samt Checks, Fixtures und Mutationslisten. `rubrikenAusHtml` zieht nach `anime2you-artikel.ts` um. `lib/anime2you-leicht.ts`, `-rhythmus.ts`, `-blockkopf.ts` bleiben, weil `scrape-anime2you.ts` bzw. `anime2you-vorschlag.ts` sie nutzen.

## Bauplan in PR-Scheiben

**Scheibe 1: Belastbare Claude-Vorschläge ohne Handgriff in den Bau** (wirkt allein: sofort die ≈ 37 kommenden fehlenden Termine, danach ≈ 6 je Woche)
- Dateien: neu `pipeline/lib/anime2you-uebernahme.ts` (Auswahl belastbar wie `lib/anime2you-entwurf.ts`, Jahresprobe, Umformung in die Eingabe von `releasesAus` oder in einen eigenen Release-Bauer mit `automatisch`, `herkunft „Automatisch übernommen aus Claude-Lesung von „…“"`, `sources: [quelle]`); Aufruf in `pipeline/bau/08-news-tv.ts` direkt hinter den Feed-Meldungen; `autoReleaseFehler` in `13-5-kerndateien.ts` um die Claude-Quelle erweitern; Verluste in `nicht-zugeordnet.json` mit Grund.
- Offener Punkt für den Bauer: Erwartet `releasesAus` Feed-Vorschläge (`dates[]`, `dub`, `platforms`)? Dann ist ein Adapter kleiner als ein eigener Bauer. Erst lesen, dann entscheiden.
- Tests: `pipeline/check-anime2you-uebernahme.ts` mit echten Vorschlägen. 1077600 (TV-Film mit Tag und Uhrzeit) wird Termin, 1061001 (Jahr falsch) wird verworfen, ein mehrdeutiger Titel landet als Verlust, ein Handeintrag am selben Tag gewinnt. Dazu eine Mutationsprobe auf die Auswahlbedingungen.
- Abnahme: Bauprotokoll „N Termine aus Claude-Vorschlägen übernommen, M verworfen (Gründe)“. Gegen die 49 fehlenden sollen mindestens 30 übernommen werden, 0 Widersprüche im Bau, eine Stichprobe von 20 von Hand gegen das Zitat ohne Fehler.
- Größe: ≈ 250–350 Zeilen inklusive Test.

**Scheibe 2: Sammelartikel-Leser vervollständigen** (Verhaltensänderung nur in `aussagen.json`, weiter Vorschlagsmodus)
- Dateien: `pipeline/lib/aussagen-anime2you.ts` (Felder `Sendezeit:`, `Verfügbar ab:`, `Verfügbar bis:`, Doppelzeit „HH:MM Uhr (OmU) und HH:MM Uhr (Dub)“, Pluto TV/JustWatch TV), neu `lib/aussagen-tabellen.ts` (Disc „Titel Termin Format“ und „Titel Alt Neu“ mit Verlagskopf, TV-Guide-Zeile `Sender · Folge a-b · Wochentag um HH:MM` mit Tag aus KW, gekennzeichnet).
- Tests: die 21 Repo-Volltexte als Fixtures; je Form ein Fall plus der Black-Clover-Block.
- Abnahme: Wiederholung von `aussagen-vergleich` auf mindestens 40 Artikeln aus dem Tageslauf. Ziel: Abdeckung ≥ 97 % der Claude-Vorschläge in Sammelartikeln, 0 Widersprüche bei Tag, Uhrzeit und Sprache.
- Größe: ≈ 300 Zeilen.

**Scheibe 3: Leser-Aussagen in die Übernahme, zuerst im Schatten**
- Dateien: `lib/anime2you-uebernahme.ts` liest zusätzlich `aussagen.json`. Der Synchro-Beleg (`synchro-beleg-abgabe.ts`) nimmt Leser-Aussagen mit `deutsch: ja` auf. Schalter `ANIME2YOU_LESER_SCHARF` (Vorgabe aus, dann nur Protokoll).
- Tests: doppelte Quelle (Leser und Claude, gleicher Termin) erzeugt einen Termin. Ein Widerspruch zwischen Leser und Claude erzeugt keinen Termin und eine Zeile an Claude.
- Abnahme: 2 Wochen Schatten. Abweichung Leser/Claude < 3 %, sonst kein Scharfschalten.
- Größe: ≈ 150–200 Zeilen.

**Scheibe 4: Sammelartikel nicht mehr an Claude, Router abbauen** (zwei Commits: Abbau als Umbau, Weiche als Verhaltensänderung)
- Dateien: `pipeline/anime2you-extraktion.ts --auswahl` schickt Artikel, bei denen der Leser ≥ 2 Blöcke/Tabellenzeilen findet und jede »Titel«-Nennung abdeckt, nicht an Claude, außer jedem fünften (Messgerät). Dazu der Abbau der Router-Dateien (Liste oben) und des Workflow-Schritts „Artikel-Router“.
- Tests: Weiche an den 21 Fixtures. `check:logic` ohne Router-Checks.
- Abnahme: Claude-Lesungen −6 bis −10 je Woche (aus `gelesen`/Schattenlog), Stichprobenabweichung < 3 %.
- Größe: ≈ −900 Zeilen (Abbau), +100 Zeilen (Weiche).

**Scheibe 5 (optional): Handelsliste und Merch-Muster** nach dem Vorfilter-Bericht, mit Protokoll der ausgelassenen Artikel. Abnahme: verlorene wirksame Artikel ≤ 1 %.

## Offene Frage

- F (neu, für `stand.md`): Darf Scheibe 1 Claude-Vorschläge ohne Handdurchsicht als automatischen Termin bauen, mit Kennzeichnung `automatisch` und den Riegeln oben? Das wäre dieselbe Stufe wie der Feed-Weg und der Auto-Synchro-Beleg (F108 = A). Ohne Zustimmung baue ich Scheibe 1 im Schattenmodus: Sie zählt und listet, übernimmt aber nichts.

Verbrauch: 2 GitHub-REST-Abrufe für die Messung (Artefaktliste, gescheiterter Artefakt-Download), 0 Artikelabrufe (Proxy 403); Einreichen siehe PR.
