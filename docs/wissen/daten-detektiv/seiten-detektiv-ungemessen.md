## Seiten-Detektiv: Start als deutsch geführt, Ton nie gemessen, DD-58 (23.12.2026)

Anlass: DRAMAtical Murder stand ab 21.12.2026 als deutsch im Kalender, belegt nur durch Anime2You und JustWatch. Die Prime-Seite führte in allen 12 Folgen nur Japanisch. Gefunden hat es Daniel beim Einschalten.

- **Regel** (`tools/daten-detektiv/regeln-seite-ungemessen.ts`): Stream-Start der letzten 120 Tage, mindestens drei Tage her, ohne „≈“, „offen“ oder „widerlegt“, zu dem weder ein Handbeleg mit Ja noch eine gelesene Sprachangabe am Weg steht (`hand@`, `katalog@`, `adn`, `meldung`, `tonspur`). `anderswo`, `netflix-eigen` und ein zitierter Artikel (`nurArtikel`, `artikel@`) zählen nicht als Messung.
- **Abgrenzung:** Mit „≈“ oder „offen“ gehört der Termin DD-52. DD-58 meldet den gefährlicheren Fall: Die Seite behauptet Deutsch ohne Vorbehalt.
- **Stand 23.12.:** 9 von 172 Starts, bei Netflix 3 (Sword Art Online: War of Underworld Teil 1 und 2, Steel Ball Run), RTL+ 3, Prime 2 (Demon Slayer, How Not to Summon a Demon Lord), ADN 1 (Dreamland).
- **Weg zur Klärung:** Prime und Netflix stehen auf der Prüfliste der Erweiterung (`tools/prime-faellig.mjs`, `tools/pruefliste-termin-ohne-weg.mjs`). Für RTL+ gibt es keine Liste; dort hilft nur ein Handbeleg.

**Ganzer Bestand: DD-64 (26.12.2026).** DD-58 bleibt der Alarm für junge Starts. DD-64 zählt ohne Altersgrenze jeden Weg, dessen Deutsch nur angenommen ist (`dubAbgeleitet`, `anderswo`, `netflix-eigen`) und dessen Seite niemand gelesen hat (`tools/ton-nie-gemessen.ts`), dazu die älteren Starts ohne Messung. Nur Messung: Er steht mit Zahl je Anbieter im Sammel-Issue und meldet nichts neu.

- **Stand 26.12.:** 432 Treffer: Prime-Kanal Crunchyroll 281, Joyn 60, MagentaTV 21, meinVOD 14, Videoload 14, Prime 12, Prime-Kanal ADN 8, Netflix 1, dazu 21 alte Starts.
- **Listen:** Prime bekommt je 25 hinten angestellt (`tools/pruefliste-angenommen.mjs`), Joyn steht in `07-joyn.md`, Netflix führt den Titel schon. MagentaTV, Videoload und meinVOD haben keine Liste.
- **Gelesen ohne Deutsch** (`kanalMessung: nein`) ist gemessen und steht nur im Hinweis: KonoSuba 3 (Seite B0HP75CDX7, 31.10.: Englisch und Japanisch, ohne Kanal-Abo kein Beleg) und Akame ga Kill.
