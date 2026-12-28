## News: die großen Kacheln stehen im HTML (28.12.2026, N214)

Derselbe Weg wie bei der [Datenbank](datenbank-erste-karten-im-html-28-12-2026.md): Auch hier war das große Bild längst da und wartete auf das Start-Bündel. Der Rohbau ist jetzt ein gemeinsames Modul (`pipeline/lib/ansicht-rohbau.ts`, `rohbau-skript.ts`, Liste in `rohbauten.ts`); je Ansicht bleiben Kopfdatei, Bausteine und Regeln (`news-rohbau.ts`).

**Was bei den News dazukommt**

- **Zum Stand der Daten:** Der Rohbau entsteht aus derselben `news-kopf.json`, deren Kennung die Seite trägt. Nach dem Bau zeichnet `rohbauMaengel` ihn aus den ausgelieferten Dateien neu und vergleicht Zeichen für Zeichen.
- **Nie Zurückgezogenes:** Groß wird eine solche Meldung nie (`meldungGilt`). Trägt die neueste Ausgabe eine, bleibt die ganze Ausgabe weg; die Seite streicht die Meldung durch.
- **Nie Ausgeblendetes:** Ecchi fehlt wie auf der Seite. Wer sich Titel gemerkt, welche ausgeblendet oder Ecchi eingeschaltet hat, bekommt den Rohbau nicht (`ohne`); eine leere Merkliste stört nicht.
- **Punkt „ungelesen“** am Knopf der Patch Notes: Wer den Stand gelesen hat, sieht ihn auch im Rohbau nicht (`gelesen`).

**Messung** (alt und neu im Wechsel, Banner 25 KB wie am Messtag, Aufbau wie bei der Datenbank; die Basis trifft den Live-Wert von 2478 ms):

| ms | Basis | mit Rohbau |
|---|---|---|
| Lighthouse LCP (Median aus sieben) | 2474 | 1815 |
| gedrosselter Browser: großes Bild zu sehen (Median aus neun) | 1960 | 948 |
| echte Kacheln bedienbar | 1887 | 1948 |
| ältere Tage da | 2455 | 2498 |

CLS 0. HTML gepackt 6,9 → 12,7 KB.

**Nachgemessen auf dem Zug mit PR 8546** (390 px, CPU 4x, 1,6 Mbit/s, sieben Läufe je Stand im Wechsel, der erste verworfen): LCP 1792 → 1368 ms, echte Kacheln bedienbar 1731 → 1896 ms, CLS 0. Die Datenbank bleibt gleich (1344 und 1352 ms).

**Sprung beim frühen Tippen auf „Filter“ (Datenbank, CLS 0,17).** Er hatte mit dem Rohbau nichts zu tun: Wer das Fenster öffnete, bevor die ganze Liste da war, sah die Zahlen an den Chips nachkommen. Die Chips wurden breiter und brachen um. Eine feste Höhe hätte nur das Fenster gehalten, nicht die Chips. Jetzt warten die Zahlen auf die nächste Wahl oder das nächste Öffnen (`useZahlenWarten` in `filter/DbWerkzeug.tsx`): CLS 0.

**Geblieben:** Wer vor dem Start auf die Lupe tippt, öffnet das Suchfeld, und die Seite rückt 56 px nach unten (0,06). Das tut sie bei jedem Tippen auf die Lupe; der Browser rechnet es hier nur an, weil er das nachgeholte Tippen nicht als Eingabe erkennt. Fester Platz dafür wäre eine dauerhafte Lücke im Kopf.

**Falle: Stylesheets im Bau.** Die News ziehen `patchnotes.css` mit; Node kennt die Endung nicht. `ignoriereCss` (`tools/mini-dom.ts`) lässt sie für die Dauer des Zeichnens zu.
