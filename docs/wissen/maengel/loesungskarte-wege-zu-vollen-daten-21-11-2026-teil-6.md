<!-- Fortsetzung von „Lösungskarte: Wege zu vollen Daten (21.11.2026)“ (Teil 6 von 6), Teil 1: loesungskarte-wege-zu-vollen-daten-21-11-2026.md -->
### Rangfolge (geschlossene Mängel je Aufwand)

| Rang | Maßnahme | Art | schließt (gemessen) | Aufwand | Stand |
|---|---|---|---|---|---|
| 1 | aniSearch-Zeilen: `min` → `runtimeMin` | laufzeit | 155 | S | erledigt (PR 4508; `runtimeMin` in `pipeline/bau/anisearch-titel.ts:207`) |
| 2 | AniList `duration` als Laufzeit-Rückfall | laufzeit | ~146 | S | erledigt (PR 4512) |
| 3 | Banner aus dem Franchise | banner | 242 | S | erledigt (PR 4566) |
| 4 | aniSearch-Zeilen: `g` → Genres (Zuordnungstabelle) | genre | 131 | S | erledigt (PR 4515, 4692) |
| 5 | FSK aus dem Franchise, gleiches Format, gekennzeichnet | fsk | 359 | S–M (umgesetzt 22.11.2026: `pipeline/bau/11-2-1-fsk-franchise.ts`, `fskQuelle: 'franchise'`; Messung 357 Titel, Leave-one-out 94,0 %; `termin` getrennt: 10 Titel, ungemessen) | erledigt (PR 4565) |
| 6 | Ausnahmen mit Grund (aniSearch-Zeilen ohne Wertung/Studio, kein Banner) | wertung, studio, banner | 55 + ~93 + 68 | S (Regeln) | erledigt (PR 4692, 4694) |
| 7 | AniList-Frische + `meanScore`-Rückfall | wertung, studio | ~48 + 9 | S (mit `auto-arten-2111`) | erledigt (PR 4574, 4628) |
| 8 | Folgentitel: aniSearch-/TMDB-Stufe prüfen, warum volle Listen liegen bleiben | folgentitel | bis 53 | M | erledigt (PR 5242, 5562) |
| 9 | Erstausgabe ≤ 2020 getrennt zählen und nachrangig befüllen (Entscheidung F152, 21.11.2026; keine Ausnahme, die Mängel zählen weiter). Jahr = `deErstausgabe.von`; ohne Jahr gilt als nicht alt. Gemessen 22.11.2026: kein-weg 112 / 28 / 64 (≤ 2020 / ab 2021 / ohne Jahr), erstausgabe-ohne-weg 110 / 28 / 36 | kein-weg, erstausgabe | 0 (nur Reihenfolge) | erledigt (`tools/maengel.mjs`) | erledigt (`tools/maengel.mjs`) |
| 10 | de.wikipedia: Sprecher und Episodenlisten | sprecher, folgentitel | ~80 + ~40 (Hochrechnung aus 8 bzw. 5 Proben) | M–L | erledigt (PR 4641, 5158, 5242, 5650) |
| 11 | Handarbeit (Sprachurteil, Handlung, Titel, Folgenzahl, Synchro-schwach) | 5 Arten | 59 + 16 + 32 + 19 + 66 | M je Block | Handarbeit |
| 12 | Anfrage an die FSK (schriftliche Zustimmung) | fsk | ~800 (Hochrechnung 08.10.) | Mail, Ausgang offen | Handarbeit |

Stand 02.12.2026: Was noch offen ist, steht in `node tools/maengel.mjs --top` (fsk 784, bild-fremdsprachig 337, folgentitel 271, sprecher 247). Die PR-Verweise der Spalte „Stand“ sind gemergt (Suche über `gh api search/issues`); Rang 5 schließt nur den Teil der fsk-Mängel, den die Franchise-Regel trifft, die Art selbst bleibt offen.

Ziel 25.11. „volle Daten“: Mit Rang 1–7 sinken die Wirkung-1-Arten (banner, laufzeit, genre, wertung, studio) fast auf null; FSK bleibt mit ~850 der große Rest und ist ohne Rang 12 nicht schließbar. Sprecher bleibt ohne Rang 10 bei ~330.
