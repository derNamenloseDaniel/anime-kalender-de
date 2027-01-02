## Anime2You: gemeldete Starts, die nie ankamen (02.01.2027)

Anlass: `check:bestand` nannte Twisted-Wonderland: Episode of Savanaclaw, Berserk Part 2 und Black Butler: Book of Circus + OVA. Alle drei standen im Kalender, die Prüfung fand sie nicht. Daneben verlor der Sammler andere Starts ganz. Gemessen an 108 Artikeln (29.07.2026 bis 01.01.2027):

- **„Ab sofort“ ist der Meldetag.** Er verdrängte den genannten Starttag, weil Meldungen mit Sprachzusage zuerst gelesen werden (Peter Pan 26.12. statt 24.12.). Nennt ein Artikel den Tag bis 14 Tage davor, gilt dieser (`pipeline/lib/meldetag.ts`); in der Prüfung genauso.
- **Namen:** „Reihe: Untertitel“ findet auch „Reihe: Die Serie - Untertitel“ (`gleicheReiheUndUntertitel`). Eine Zeile mit „Laufzeit:“ ist ein Film und findet ihn auch mit Beititel.
- **Schreibweisen** (`pipeline/lib/sammel-zeile.ts`): „»X« + OVA“ war keine Kopfzeile, ihre Felder landeten beim Titel darüber. „Joyn (kostenlos, nach TV-Ausstrahlung)“ zerfiel am Komma, 13 Filme ohne Anbieter. „Neu bei Prime Video:“ gab keinen Tag, „jeden Mittwoch“ keinen Wochentag.
- **Nie gelesen:** Der Stundenlauf legt Artikel ab, der Tageslauf liest sie. Trug bis dahin ein automatischer Beleg die Adresse, fielen sie ungelesen heraus (1086302). Überschriften ohne „Neuzugänge“ („13 Anime-Filme ab sofort …“) las niemand, sechs im Dezember.
- **Handtermin am Artikel:** Er sperrte alle Lesungen desselben Artikels zum Titel. Der Joyn-Start von Hand nahm so der Sendung auf ProSieben MAXX den Platz (1088431). Jetzt sperrt er nur seine Art: Streaming, Fernsehen, Kino oder Disc.

Die OVA hinter „+ OVA“ bekommt keinen Termin: Welcher Titel es ist, sagt die Zeile nicht. Sie steht auf `data/proposals/nicht-zugeordnet.json`.

Offen: „Stream: ADN, Prime Video“ meint den ADN-Kanal bei Prime, übernommen wird nur der erste Anbieter (Durarara!!, Eromanga Sensei, 1088684).
