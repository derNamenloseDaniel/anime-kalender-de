## Crunchyroll datiert deutsche Folgen nachträglich zurück (25.12.2026)

**Befund.** `premium_available_date` am Folgenobjekt mit `audio_locale: de-DE` ist nicht fest. Burn the Witch (`GRPP77VJR`) stand bis zum 07.09.2026 auf dem 15.03.2021, seit dem 12.10.2026 auf dem 02.10.2020, dem Tag der Untertitelfassung. Beides sagte der deutsche Katalog (`/cms/v2/DE/…`), und bis zum 31.08. stimmte er mit dem US-Katalog überein: Es ist eine Frage der Zeit, nicht der Region. In `data/crunchyroll-dub.json` kamen die Änderungen in 14 Commits vom 07.09. bis 14.12.2026.

**Gezählt** (Stand 21.12.2026 gegen alle Stände in Git, 631 deutsche Blöcke): 108 Blöcke haben einen mehr als zwei Tage späteren Wert.

| Beginn heute | Blöcke | gemerkter Tag gilt |
|---|---|---|
| Datum für „kein Termin“ (2001-01-02) | 6 | nein |
| vor dem 29.05.2021 | 69 | 65; 4 nicht, weil weniger als die Hälfte der Folgen zurückdatiert ist (Detektiv Conan dreimal, Yashahime) |
| danach, Wochentakt | 27 | 25; nicht Witch Watch (1 von 25 Folgen) und Lycoris Recoil (Folge 6 fehlt der spätere Tag) |
| danach, Abwurf | 6 | nein; drei stehen einzeln in der Handdatei |

**Regel** (`pipeline/lib/cr-spaetester-termin.ts`, Aufruf in `pipeline/bau/09-synchro.ts`): Je Folgenkennung gilt der späteste gelesene Tag, wenn der Block vor dem 29.05.2021 beginnt oder im Wochentakt läuft und mindestens die Hälfte seiner Folgen zurückdatiert ist. `data/crunchyroll-dub.json` bleibt roh.

**Belege** (Anime2You): Vor dem 29.05.2021 40 Titel geprüft: 35 auf ein bis zwei Tage bestätigt, 5 ohne Tagesbeleg (Schwarzesmarken, Yamada-kun, Food Wars, Attack on Titan Staffel 3, High School DxD), kein Fehlgriff. Danach trägt ein Artikel den späteren Tag bei 22 der 25 Blöcke, darunter Seirei Gensouki (27.12.2021), Orient (23.02.2022), Lupin III: Part 6 (05.12.2023) und My Next Life as a Villainess X (07.11.2023). Bei Play It Cool, Guys, Shinobi no Ittoki und Uzaki-chan Staffel 2 ist nur der frühere Tag widerlegt, ebenso bei Lycoris Recoil und der zweiten Hälfte von Orient. Als Gegenbeispiel bleibt Peace Maker Kurogane: Der Abwurf vom 21.10.2021 stimmt, der spätere Wert 24.12.2022 nicht.

**Gedächtnis.** `data/cr-spaetester-termin.json` führt je Folge den Tag und die Fundstelle (Datei und Commit). Nachgefüllt wurden 1452 Folgen aus 90 Serien; jede steht so im genannten Commit. Der Abruf (`data:cr-dub`) ergänzt die Datei, sobald eine Folge früher wird. Ein Tag nach dem 22.08.2026 wird nie gemerkt: Er ist eine Neueinstellung. Folge davon: Eine Serie, die erst nach dem 22.08.2026 auf Deutsch startet, schützt das Gedächtnis nicht.

**Einzelfälle** in `data/curated/streaming-nachtrag-2026.yaml`: Deep Insanity, Cautious Hero und Sing a Bit of Harmony (Abwürfe), K-On! Extrafolge (Crunchyroll führt sie im Block der zweiten Staffel); mit ≈ als geschätzt Play It Cool, Guys, Shinobi no Ittoki, Lycoris Recoil und Orient Cour 2.

**Nebenbefund.** `halteBelegteTermine` hält einen gelesenen Tag gegen einen neuen ohne Uhrzeit (23:59 Pacific). Das hielt auch falsche frühe Tage fest (Cautious Hero, 21.12.2026: neu 02.06.2022, behalten 01.03.2022). Der neue Tag kommt darum mit ins Gedächtnis.

**Offen.** Die sechs Blöcke mit dem Datum für „kein Termin“ haben im Gedächtnis echte Tage (Ranking of Kings 06.01.2022, The World’s Finest Assassin 24.11.2021); die Regel nutzt sie noch nicht.
