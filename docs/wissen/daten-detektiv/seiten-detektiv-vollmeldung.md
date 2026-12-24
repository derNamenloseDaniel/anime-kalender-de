## Seiten-Detektiv: Weg nennt weniger deutsche Folgen als belegt, DD-59 (23.12.2026)

Anlass: Durarara!! bei ADN zeigte „Deutsch Fg. 12“, obwohl ADN und die Meldung alle 24 Folgen als deutsch führen. Gefunden beim Nachmessen auf der Live-Seite.

- **Ursache:** Sind alle Folgen einer Seite deutsch, schreibt die Erweiterung kein `dubRanges`, nur die Notiz „Folgen 1–24 mit deutschem Ton“. Neben einer Teilmeldung („Folge 12“) blieb in `verschmelze` (`pipeline/lib/dub-confirmed.ts`) nur die Teilmeldung übrig; auch ein altes Nein für einzelne Folgen überlebte so jede jüngere Vollmessung (Bleach, Though I Am an Inept Villainess).
- **Regel** (`tools/daten-detektiv/regeln-seite-vollmeldung.ts`): liest `data/dub-confirmed.yaml` Zeile für Zeile, nicht das verschmolzene Ergebnis. Fund, wenn die Bereiche am Weg weniger deutsche Folgen nennen als die jüngste Vollmeldung derselben Seite. Ein Nein vom selben Tag oder später geht vor.
- **Stand 23.12.:** 9 von 25 Wegen, alle echt; nach dem Fix (PR 7947) am 24.12. nachgemessen: 0 von 25.
