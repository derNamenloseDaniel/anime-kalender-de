## Was erzeugt wird, wird auch geprüft

`npm run data:validate` sichert nur `data/curated/*.yaml` — also den Teil, den ohnehin jemand
durchdacht hat. Der Fehler vom 12.08.2026 entstand vollständig in `build.ts` und wäre dort nie
aufgefallen. Deshalb prüft `pipeline/lib/pruefung.ts` am Ende jedes Builds den **erzeugten**
Datensatz und bricht bei einem Widerspruch ab, bevor etwas geschrieben wird:

- kein Termin nach dem belegten `lastEpisodeDate`
- keine Folgenzahl über dem Doppelten der AniList-Angabe (Ausnahme: `firstEpisodeNumber` oder
  ein erklärender `note`)
- keine zwei Releases, die zusammen mehr Folgen behaupten, als der Anime hat
- kein Release ohne Quelle

`npm run check:logic` stellt zusätzlich die vier Annahmen nach, aus denen der Fehler entstand.
Beide gehören zur Prüfkette vor dem Commit.

**Drei Prüfungen sichern die Synchro-Auswertung, und sie messen Verschiedenes.** Das ist
Absicht: Jede einzelne davon kann grün bleiben, während die anderen einen echten Ausfall sehen.

| Lauf | misst | blinder Fleck |
|---|---|---|
| `check:handbelege` | steht jede Handprüfung so im Datensatz? | **merkt einen Ausfall der Automatik nicht** — der Build setzt Handprüfungen direkt, sie decken den Ausfall zu |
| `check:cr-zuordnung` (`pipeline/check-crunchyroll-zuordnung.ts`) | tut `beurteile()` das Richtige? | kennt nur die neun hinterlegten Fälle |
| `check:quellen` | widerspricht eine Quelle einer Handprüfung? | kleine Kontrollgruppe, sagt nichts über Ungeprüftes |

Der mittlere Lauf ist die Antwort auf Daniels Frage vom 23.08.2026: „ist das jetzt von dir
korrigiert worden, sodass zukünftige läufe es nicht erneut kaputt machen? nicht nur speziell
für den fall, sondern generisch gelöst?" Er stellt neun reale Fälle nach — Gun Gale Online,
Fruits Basket, KONOSUBA, Food Wars, Free!, den US-Katalog — und zieht darunter eine
**Untergrenze auf dem echten Bestand**: Fällt die Auswertung unter 300 Urteile (Stand
23.08.2026: 470), ist etwas gebrochen, auch wenn jeder Einzelfall noch stimmt.

`npm run check:handbelege` hält seit dem 23.08.2026 die **von Hand geprüften Angaben** (23.08.: 1.946; 18.12.2026: 5.040)
aus `data/dub-confirmed.yaml` gegen den gebauten Datensatz. Sie sind die einzige Quelle im
Projekt, die weder rät noch schweigt — und die teuerste, weil sie Daniels Zeit kostet statt
Rechenzeit.

Ihr Schutz besteht in `build.ts` aus drei Stellen mit `if (stream.dub !== undefined) continue`,
also aus einer **Reihenfolge**. *(Stand 12.12.2026: `build.ts` ist nur noch der Aufrufer; die Bedingung steht verteilt in den Phasen unter `pipeline/bau/`, etwa `09-4-3-1-katalog-zuordnung.ts`, `09-4-3-3-offene-verweise.ts`, `09-5-1-motn-uebernahme.ts`; `grep -rn "stream.dub !== undefined" pipeline | grep continue` findet 19 Zeilen.)* Reihenfolgen brechen leise: Wer eine Quelle nach oben zieht
oder die Bedingung vergisst, sieht danach einen Datensatz, der genauso vollständig aussieht —
nur steht an einzelnen Stellen die Vermutung einer Quelle, wo eine Messung stand. Der Anlass
war Daniels Frage vom 23.08.2026, ob seine Netflix-Meldungen vom Vortag beim nächsten Lauf
überschrieben werden könnten.

Seit dem 14.10.2026 (Reste aus PR 1151): Die Nein-Seite liest auch `watchLinks` (ein Nein zu einer
Plattform verträgt keinen Bezugsweg dorthin; bei `dub: false` bleibt ein Kaufweg stehen,
`lib/handbeleg-bezugswege.ts`). „Handprüfung zeigt auf keinen Titel im Bestand" bricht ab, im
Vergleichsbau (`BAU_VERGLEICH=1`, Ersatz-Cache) warnt sie nur (`lib/handbeleg-verwaist.ts`).
