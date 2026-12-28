## Datenbank: Ein Tipp rechnet nur, was sich ändert (28.12.2026, N220)

Befund: Jeder Tipp in der Datenbank zeichnete alle gezeigten Kacheln neu, bevor das nächste Bild kam, und „Weitere anzeigen“ setzte 120 Kacheln auf einmal.

**Änderung**

- **Gemerkte Kacheln** (`db-karte-gemerkt.tsx`): Eine Kachel zeichnet nur neu, wenn sich an ihr etwas ändert. Die Rückrufe bleiben dafür dieselben (`use-stabil.ts`), rufen aber die jüngste Fassung.
- **Schübe** (`nachschub.ts`): Im nächsten Bild stehen sechs weitere Reihen (12 Kacheln am Handy, 36 am Rechner), der Rest folgt nachrangig zu je 24. Der Knopf ist dann schon aus dem Bild. Die Rückkehr in eine lange Liste steht sofort ganz.

**Messung** (390 px, CPU 4x, je sieben Läufe im Wechsel, der erste verworfen; Eingabe bis zum nächsten Bild, Median in ms)

| Handlung | zug | mit Änderung |
|---|---|---|
| Weitere anzeigen | 368 | 104 |
| Titelansicht öffnen | 272 | 208 |
| Staffelreiter | 216 | 160 |
| Stern setzen / nehmen | 160 / 144 | 96 / 88 |
| Filter wählen / weiterschalten | 160 / 96 | 144 / 72 |

Bis alle 120 Kacheln stehen, dauert es länger (368 → 626 ms), in der Zeit reagiert die Seite.

**Unverändert** (24 Ladungen je Stand, dazu eine Kopie von zug als Maß für das Rauschen; Event Timing misst in Schritten von 8 ms)

| Handlung | zug | Kopie von zug | mit Änderung |
|---|---|---|---|
| Suche öffnen | 64 | 72 | 72 |
| Filter öffnen | 188 | 184 | 192 |
| Filter schließen | 96 | 96 | 96 |

Beim Öffnen des Filters lag der Median zweimal rund 6 ms höher, das Mittel 1 ms. Der Trace zeigt auf beiden Ständen dieselbe Arbeit: 54 Aufrufe, 8 Stil- und 2 Layout-Läufe, Klick 155,8 und 156,4 ms.

**Gemessen und verworfen**

| Idee | Ergebnis |
|---|---|
| Treffer der Suche nachrangig zeichnen (`useZeitscheibe` mit `startTransition`) | vier schnelle Buchstaben 40 → 112 ms, Filter schließen 104 → 144 ms |
| Uhrzeit ohne `Intl`, „kostenlos“ liest die Uhr nur bei Bedarf | kein Unterschied außerhalb der Streuung |
| Fensterhöhe lesen, bevor das Filterfenster steht | ein Layout weniger, das Bild kommt trotzdem nicht früher (208 → 220 ms) |

**Falle: zwei Läufe reichen nicht.** Eine erste Kurzmessung zeigte „Suche öffnen“ von 64 auf 834 ms. Mit 40 Wiederholungen je Stand: 56 und 56 ms. Auch sieben Läufe entscheiden unter 10 ms nichts; dann hilft eine Kopie der Basis als dritter Stand.

**Wächter:** `pipeline/check-datenbank-tippen.ts` (echte Ansicht auf dem Mini-DOM), Mutanten `datenbank-tippen.json`.
