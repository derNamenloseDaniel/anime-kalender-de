## Künftige „erste deutsche Fassung“ trotz gemessenem Deutsch (DD-33, DD-34; 23.12.2026)

- „Eris auf Goblinjagd“ (141534): `deErstausgabe.von` 05.02.2027 kam aus aniSearchs Block zur Blu-ray; Crunchyroll führt die Folge auf Deutsch (deutscher Katalog, Folge 24, `verfuegbarAb` 14.08.2022). Datenbank „Demnächst“, Kasten „erschienen“.
- Dieselbe Klasse: sieben Titel mit `von` in der Zukunft und gemessenem deutschem Weg; sichtbar widersprüchlich war nur Eris (kein Folgenbereich am veröffentlichten Weg).
- Regel: `pipeline/bau/erstausgabe-trotz-deutsch.ts` nimmt Tag und Verlag aus `deErstausgabe` (`synchro` bleibt, sonst sänke die Belegstärke), wenn ein Handbeleg oder ein Folgenbereich das Deutsch für den Titel belegt. Ein Katalog-Beleg allein zählt nicht (gilt je Serienadresse).
- Offen: Warum der echte Bau Eris' Folgenbereich aus dem Handbeleg nicht an den Weg schreibt, der Bau mit Ersatz-Cache aber doch.
