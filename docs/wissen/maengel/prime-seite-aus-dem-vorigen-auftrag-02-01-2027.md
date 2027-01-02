## Prime-Seite aus dem vorigen Auftrag (02.01.2027, N250)

„Dragon Quest: The Adventure of Dai“ (114099) trug acht Belege an vier Amazon-Seiten, die bei Amazon „Miraculous“ heißen; zwei davon standen als deutscher Prime-Weg auf der Seite. Die Synchro von Dai gibt es nur auf Disc.

**Wie sie dahin kamen:** Am 31.10.2026 meldete der Durchgang die vier Seiten zweimal. Um 17:45 UTC ohne Auftrag, mit dem Seitennamen „Miraculous“: „kein Titel zu dieser Adresse“. Am Abend dieselben vier Listen (7, 6, 1 und 1 Folge) unter dem Auftrag Dai und dessen Adresse B0CGQ64WRN: Der Auftrag war schon gewechselt, die gelesene Seite noch die alte. Der Zuordner nahm den Auftrag als Titel und die gelesene Seite als Adresse. Damit gehörten die Seiten Dai, und die liegenden Meldungen ohne Auftrag folgten ihnen („Staffel nicht im Bestand, Titel von der Seite gelesen“).

**Zählung (Stand 47d2729a44, 2919 Paare aus Titel und Seite in Belegen und `data/prime-zugeordnet.json`):**

| Was die eigene Messung nennt | Paare | falscher Titel |
|---|---|---|
| Name der Seite oder ihrer Folgen (`data/prime-unzugeordnet.json` und Liste 11, alle Stände) | 504 | 4, alle Dai |
| Folgentitel der ersten Folge (`data/folgen-zuordnung.json`) | 1421 Meldungen | 4: Dai zweimal, Eureka Seven, Akudama Drive (schon gelöst in #8848) |

Eureka Seven (237) kam in der Nacht zum 02.01.2027 auf demselben Weg dazu: Die Suche nach dem Titel fand nichts, gemeldet wurde die noch offene Seite B0F27TQK68 mit den 24 Folgen von „Sword of the Demon Hunter: Kijin Gentosho“.

**Wache:** `pipeline/lib/prime-seite-fremde-folgen.ts` in `check-zuordnung-fremd-bestand.ts` nennt jede Seite, deren erste Folge nach ihrem Folgentitel einer anderen Reihe gehört. Folgenzahl und gti reichten bei Dai nicht, weil kein Titel die Seiten trug. Gelöst wird ein Fund mit einer Sperre in `data/belege-entfernt.yaml`.

**Offen:** Die Wache meldet erst nach dem Lauf. Besser wäre, der Zuordner (`pipeline/fetch-pruefungen.ts`) nähme eine Prime-Meldung nicht an, deren Seitenname und Folgentitel einem anderen Titel gehören.
