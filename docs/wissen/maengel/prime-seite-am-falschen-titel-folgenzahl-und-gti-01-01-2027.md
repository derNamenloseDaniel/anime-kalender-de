## Prime-Seite am falschen Titel: Folgenzahl und gti (01.01.2027, N240)

Die Mängelart `staffel-zuordnung` misst nur Netflix. Für Prime warnt `check-zuordnung-fremd-bestand.ts` („WARNUNG Prime-Seiten“), bis 01.01.2027 aber nur bei Seiten, die der Titel als Weg zeigt. Eine Seite, die nur ein Handbeleg oder `data/prime-zugeordnet.json` am Titel führt, sah niemand (Demon Slayer B0G58HZ8PY, JoJo B0CJC149XP).

**Zählung am Bestand** (2762 Paare Titel und Seite mit gemessener Folgenzahl, Abweichung über 2 Folgen):

| Lage | Paare |
|---|---|
| Seite hat mehr Folgen | 124 |
| davon deckt sie mehrere Titel der Reihe ab (Summe geht auf) | 82 |
| davon falscher Titel | 13 |
| davon andere Zählung oder Specials, kein anderer Titel passt | 29 |
| Seite hat weniger Folgen | 1035 |
| davon falscher Titel | 3 |

Weniger Folgen ist fast immer richtig: Amazon teilt lange Staffeln. Die Folgenzahl allein findet dort nichts.

**Was entscheidet:** Seiten mit derselben gti sind dieselbe Ausgabe. Passt die Zahl nicht zum Titel und steht dieselbe gti an einem Titel, der sie genau erklärt (allein oder mit einem zweiten Titel: JoJo 48 = 24 + 24), gehört die Seite dorthin. Die Folgenzahl ohne gti riet falsch: Haikyu!! B0CGLYLYFZ (25 Folgen) sah nach Staffel 1 aus, die gti nennt To the Top (13 + 12).

**Ergebnis:** 16 Paare an 14 Seiten, 13 gelöst und in `data/belege-entfernt.yaml` gesperrt. Drei bleiben stehen, mit Grund in `UNGEKLAERT` (`pipeline/lib/prime-ausgabe-falscher-titel.ts`):

- The Irregular at Magic High School, B0CN3Q9DH8: am 23.12.2026 als Seite von Staffel 1 angesehen, am 25.12. mit 13 Folgen und der gti von Visitor Arc gemessen.
- My Next Life as a Villainess (OVA), B0CJRYSM4P und B0CJS1WJHC: 12 Folgen wie Staffel 2, aniSearch führt die zweite Seite an der OVA.

Vier frühere Hinweise waren falsch (The Familiar of Zero, Haikyu!! To the Top, zweimal The Ancient Magus’ Bride): Zwei halbe Staffeln ergeben zusammen die Seite.
