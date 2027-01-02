## Aus mehreren Seiten eines Anbieters gewinnt die, die einen Weg trägt (02.01.2027)

Super Wings Staffel 2 und 4 (10014353, 10016008) hatten je einen Handbeleg mit 49 und 40 deutschen Folgen und trotzdem keinen Prime-Weg. Am echten Bau (`AK_PHASE_ZUSTAND` bei `08-news-tv` und `09-3-prime`): davor und danach kein Weg, die Schwestern 10014354 und 10016744 mit nur einer Seite bekamen ihren. `checksUndYoutube` hielt je Titel und Anbieter **einen** Beleg, und `ersetztBeleg` nahm bei gleichem Datum die spätere Zeile: die gesperrte zweite Seite (B0H43XDZTD). `09-2` verwarf sie, die gute fragte niemand mehr.

**Regel jetzt** (`besterWegBeleg`, `pipeline/lib/bester-beleg-je-anbieter.ts`; einziger Aufrufer `ergaenzeHandAdressen` in `09-2`):

1. Gesperrt, nicht verfügbar oder tot: scheidet aus, verdrängt nichts.
2. Ein Nein zum ganzen Anbieter sperrt alles, was nicht jünger ist. Das ist ein Nein ohne Adresse, an einer Suchadresse oder vom Knopf „Prime führt diesen Titel nicht“, der unter der Seite aus unserer Liste meldet (Captain Tsubasa Staffel 2, 163024; die Kette fand es, der lokale Bau nicht). Gegen ein Ja an echter Seite zählt nur das ohne Adresse.
3. Eine Seite ohne deutschen Ton steht hinter jeder anderen.
4. Sonst `ersetztBeleg`: das jüngere Datum.

Eine Kanal-Seite bleibt Adressbeleg: Der Weg steht als „Sprache offen“.

**Gemessen** an 3449 Paaren Titel und Anbieter: 696 haben mehrere Belege (654 Titel).

| Gewinner vorher, obwohl es besser ging | Paare | davon ohne Weg im Bestand |
|---|---|---|
| gesperrt oder nicht verfügbar | 16 | 5: die beiden Super Wings, Future Boy Conan (302); Saekano (21180) und Date a Live (15583) zu Recht |
| laut Linkprüfung tot | 1 | 0 |
| Seite ohne Urteil (Kanal), älteres Ja daneben | 59 | 0 |
| Seite mit Nein, Ja daneben | 3 | 0 |
| Nein ohne Adresse, ältere Kanal-Seite daneben | 1 | 7th Time Loop (168374), zu Recht |

Ein nur älterer Gewinner: 0.

**Warum ein Ja der jüngeren Kanal-Seite nicht vorgeht:** ausprobiert und verworfen. Die Ja-Seite bringt meist schon die Meldung mit, den Kanal-Weg aber nur der Beleg. Mit Vorrang verloren Yu-Gi-Oh! GX (482) und Plus-Sized Elf (173388) ihren Kanal-Weg, acht weitere Titel tauschten Wege.

**Offen, andere Ursache:** Bei 9 Titeln steht ein Prime-Weg auf „Sprache offen“, obwohl eine andere Zeile Ja sagt.

- Acht Ghibli-Filme (431, 512, 513, 572, 1030, 7711, 10029, 16662): Das Ja vom August nennt die Adresse des Weges als zweite Adresse derselben Seite („Seitenadresse: …“, Feld `auchUnter`). `belegFuer` las das Feld nur für Sperren, nicht für ein Ja. Erledigt am 02.01.2027 ([Abschnitt](urteil-gilt-der-ganzen-seite-02-01-2027.md)).
- Demon Slayer: Hashira Training Arc (166240): zwei Seiten, das Ja hängt an B0DVL9GK6H, der Weg an B0DTQDMQSS. Das gehört zur Frage, ob ein Titel mehrere Seiten zeigt.

Probe: `pipeline/check-bester-beleg-je-anbieter.ts`. Ein Test aus dem Dezember (`check-staffelseite-gesperrt`) verlangte das Gegenteil: „nicht verfügbar“ an Seite C nahm auch den belegten Weg an Seite A. Er folgt jetzt der neuen Regel.
