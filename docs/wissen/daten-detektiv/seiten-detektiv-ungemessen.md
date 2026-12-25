## Seiten-Detektiv: Start als deutsch geführt, Ton nie gemessen, DD-58 (23.12.2026)

Anlass: DRAMAtical Murder stand ab 21.12.2026 als deutsch im Kalender, belegt nur durch Anime2You und JustWatch. Die Prime-Seite führte in allen 12 Folgen nur Japanisch. Gefunden hat es Daniel beim Einschalten.

- **Regel** (`tools/daten-detektiv/regeln-seite-ungemessen.ts`): Stream-Start der letzten 120 Tage, mindestens drei Tage her, ohne „≈“, „offen“ oder „widerlegt“, zu dem weder ein Handbeleg mit Ja noch eine gelesene Sprachangabe am Weg steht (`hand@`, `katalog@`, `adn`, `meldung`, `tonspur`). `anderswo`, `netflix-eigen` und ein zitierter Artikel (`nurArtikel`, `artikel@`) zählen nicht als Messung.
- **Abgrenzung:** Mit „≈“ oder „offen“ gehört der Termin DD-52. DD-58 meldet den gefährlicheren Fall: Die Seite behauptet Deutsch ohne Vorbehalt.
- **Stand 23.12.:** 9 von 172 Starts, bei Netflix 3 (Sword Art Online: War of Underworld Teil 1 und 2, Steel Ball Run), RTL+ 3, Prime 2 (Demon Slayer, How Not to Summon a Demon Lord), ADN 1 (Dreamland).
- **Weg zur Klärung:** Prime und Netflix stehen auf der Prüfliste der Erweiterung (`tools/prime-faellig.mjs`, `tools/pruefliste-termin-ohne-weg.mjs`). Für RTL+ gibt es keine Liste; dort hilft nur ein Handbeleg.
