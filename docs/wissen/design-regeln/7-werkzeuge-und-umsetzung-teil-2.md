<!-- Fortsetzung von „7. Werkzeuge und Umsetzung“ (Teil 2 von 2), Teil 1: 7-werkzeuge-und-umsetzung.md -->
**Umbelegte `slate`-/`sky`-Klassen und ihre `ak-*`-Ziele (02.12.2026).** Belegt aus `web/src/styles.css`: Kommentar Zeile 578–585, Werte in `:root` ab Zeile 586, hell Zeile 608–611, dunkel Zeile 612–616 (Zeilennummern am 11.12.2026 nachgeführt; am 02.12.2026 standen sie 11 Zeilen früher, die `ak-*`-Zeilen 5 früher). Dort sind die Tailwind-Paletten `slate` und `sky` auf Werte der Poster-Gestaltung umgelegt. Wer eine alte Klasse umstellt, nimmt das Token mit gleichem Wert. `ak-info` ist für `sky-*` falsch, es färbt blau (Zeilen 135 und 206: `#60a5fa`/`#2563eb`; Beispiel PR 5674, `ui.tsx`, am 02.12.2026 offen, seit dem Merge auf `zug` umgestellt).

| alte Klasse | Wert in `styles.css` | Token mit gleichem Wert |
|---|---|---|
| `sky-500` | `#ff5a36` (Zeile 601) | `ak-akzent` dunkel (Zeile 96) |
| `sky-400` | `#ff7a5c` (Zeile 600) | `ak-akzent-text` dunkel (Zeile 97) |
| `sky-*` allgemein (Links, aktive Zustände) | Akzentpalette Zeilen 596–606 | `ak-akzent` bzw. `ak-akzent-text`, nie `ak-info` |
| `slate-400` | dunkel `#9aa0ab` (Zeile 613) | `ak-leise` dunkel (Zeile 94); PR 5667 (`abschnitte.tsx`, inzwischen auf `zug`) |
| `slate-500` | hell `#555b66` (Zeile 610) | `ak-leise` hell (Zeile 165) |
| `slate-200` | `#e2dfd8` (Zeile 589) | `ak-linie` hell (Zeile 163) |
| `slate-900` | `#151922` (Zeile 594) | `ak-flaeche` dunkel (Zeile 89) |
| `slate-950` | `#0d0f14` (Zeile 595) | `ak-grund` dunkel (Zeile 88) |

Alle anderen Stufen haben keinen Token mit gleichem Wert; dort entscheidet die Rolle (Text, Fläche, Rand, Abschnitt 2), nicht die Nähe der Farbe. Hell- und Dunkelwert einer alten Klasse weichen ab (`slate-400`: hell `#6a6f79`, Zeile 609), darum Token je Rolle wählen und beide Themen ansehen.
