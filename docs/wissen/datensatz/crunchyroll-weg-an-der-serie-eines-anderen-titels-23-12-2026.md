## Crunchyroll-Weg an der Serie eines anderen Titels (23.12.2026)

„Steins;Gate“ zeigte Deutsch und einen Termin vom 15.06.2022 aus „Steins;Gate 0“, „Record of Lodoss War“ Deutsch aus „Record of Grancrest War“.

**Ursache:** `tools/cr-kennungen-suchen.mjs` nahm den Treffer mit den meisten gemeinsamen Wörtern. Führt Crunchyroll das Werk in Deutschland nicht, ist das eine fremde Serie. `ladeKennungen` legte sie über die Kennung, die schon aus der Adresse aufgelöst war. Am 22.08.2026 hatte der deutsche Katalog zu allen 16 überschriebenen Adressen geantwortet: keine Staffel.

**Regel** (`pipeline/lib/cr-fremde-serie.ts`): Eine Serie ist fremd, wenn ihr Name genau der eines anderen Titels ist **und** ein Wort trägt, das in keinem Namen unseres Titels steht („0“, „Grancrest“). Der Reihenname an einer späteren Staffel ist nicht fremd. Verglichen wird auch mit den Titeln ohne Synchro („The Fire Hunter“ an „Hunter × Hunter“).

| Stelle | was sie tut |
|---|---|
| Suche | lehnt fremde Treffer ab und meldet sie mit Zahl; Einträge mit `vonHand` bleiben |
| `ladeKennungen` | verwirft gesuchte Kennungen, die die Suchdatei nicht mehr führt |
| 09-4-1, 09-4-2, 09-6-4 | kein Deutsch, wenn alle deutschen Blöcke der Serie anderen Titeln gehören (nur TV und ONA) |
| 11-2, 11-2-5 (`jwBefund`) | JustWatch-Angebote auf eine Folge eines anderen Titels fallen weg (3 am 23.12.2026) |
| `ohneAbgeloesteAbrufe` | meldet die jüngste Prüfung einer Kennung „nicht gefunden“, gilt das für jede ihrer Adressen (Steins;Gate 0, `/de/steinsgate-0`) |
| Geschwister-Runde 09-4-2-1 | eine Folgenseite wird nie der Weg eines Geschwisters |
| `entferneFremdeNachStaffeln` | passen mehrere Titel zu einer Staffel, entscheidet der genaue Name (Code Geass) |

**Falle:** Ein falscher Weg kann einen zweiten verdecken. Solange Steins;Gate an der Serie von Steins;Gate 0 hing, galt sie als seine, und deren tote Seite fiel nebenbei. Der Ersatz-Cache von `tools/bau-vergleich.mjs` zeigt das nicht: Er führt nur Adressen, die im Bestand stehen.

**Gemessen:** 144 gesuchte Kennungen: 22 fremd (21 gestrichen, „Fujiko Mines Lüge“ umgehängt), 19 Filme und Specials an der Serie statt an ihrer Filmreihe (umgehängt, der Film steht dort als Block mit deutschem Ton), 101 richtig, 2 nicht entscheidbar.

**Nicht entscheidbar:** Filme und Specials an der Seite ihrer Reihe ohne eigenen Block, 23 Titel (Ikki Tousen: Western Wolves, Sword Art Online: Extra Edition). Der Name passt zur Reihe, ob die Folge dort liegt, sagt der Katalog nicht. Sie bleiben stehen.

**Wächter:** `check-cr-fremde-serie.ts` (Regel und Aufrufer), `check-cr-fremde-serie-bestand.ts` (gebauter Bestand).
