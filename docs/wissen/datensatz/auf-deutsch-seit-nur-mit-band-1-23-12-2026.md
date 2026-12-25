## „Auf Deutsch seit“ aus der Disc-Liste nur mit Band 1 (23.12.2026)

Anlass: Issue 7875 (Boruto: Vol. 9 vom 20.04.2023 galt als Start).

`setzeErstausgabe` (`pipeline/bau/09-5-0-erstausgabe.ts`) nimmt den frühesten Disc-Tag, wenn aniSearchs deutscher Tag nur der Simulcast ist. Das gilt nur noch, wenn die Liste einen Beginn führt (`pipeline/lib/disc-beginn.ts`): Band 1, eine Gesamtausgabe/Komplettbox oder eine Ausgabe ohne Nummer (Film). Sonst entfällt `von`; `synchro` und Verlag bleiben, der Titel bleibt „auf Deutsch“.

- **Anderer belegter Start gilt:** aniSearchs eigener Tag, wenn er nicht nah am japanischen Start liegt (Disc-Listen von InuYasha: The Final Act oder Haikyu!!-OVAs beginnen auch spät, ihr Datum nennt aber aniSearch selbst); die Wikipedia-Premiere füllt einen Eintrag ohne Tag und Zeitraum. Lief die deutsche Fassung vor der Disc, entfällt der Disc-Tag ([25.12.2026](auf-deutsch-seit-nicht-aus-spaeterer-disc-25-12-2026.md)).
- **Teil 2:** Eigene Zählung („Vol. 1/2“) hat einen Beginn. Bei fortlaufender („Vol. 3/4“) zählt der erste Band, wenn ein früher gelaufener Titel dieselbe Disc-Reihe (gleicher Name, gleiches Trägerwort, gleiche Bandzahl) von Band 1 lückenlos bis unmittelbar davor führt (`vorgaengerReichtHeran`; Haikyu!! To the Top Cour 2). Führt der andere Titel den Band auch selbst, ist es eine Zugabe (OVA auf Vol. 2/2): kein Beleg. 10 der 16 Titel behalten so ihren Tag.
- **Sammelpack** („Set: Box 1-5“, Black Clover, 2026) ist eine Neuauflage und zählt nicht als Band 1.
- **Offen:** Steht neben „Vol. 3/4“ eine spätere Gesamtausgabe (Space Dandy 2, Golden Kamuy 2), greift die Regel nicht, der früheste Bandtag bleibt (25 Titel, Liste im PR).

Prüfung: `pipeline/check-erstausgabe-ohne-band-1.ts`, Mutanten: `tools/mutationen/erstausgabe-ohne-band-1.json`.
