## Datenbank: Ein Tipp rechnet nur, was sich ändert (28.12.2026, N220)

Befund: Jeder Tipp in der Datenbank zeichnete alle gezeigten Kacheln neu, bevor das nächste Bild kam, und „Weitere anzeigen“ setzte 120 Kacheln auf einmal.

**Änderung**

- **Gemerkte Kacheln** (`db-karte-gemerkt.tsx`): Eine Kachel zeichnet nur neu, wenn sich an ihr etwas ändert. Die Rückrufe bleiben dafür dieselben (`use-stabil.ts`), rufen aber die jüngste Fassung.
- **Schübe** (`nachschub.ts`): Im nächsten Bild stehen sechs weitere Reihen (12 Kacheln am Handy, 36 am Rechner), der Rest folgt nachrangig zu je 24. Der Knopf ist dann schon aus dem Bild. Die Rückkehr in eine lange Liste steht sofort ganz.

**Messung** (390 px, CPU 4x, je sieben Läufe im Wechsel, der erste verworfen; Eingabe bis zum nächsten Bild, Median in ms)

| Handlung | zug | mit Änderung |
|---|---|---|
| Weitere anzeigen | 376 | 96 |
| Titelansicht öffnen | 256 | 200 |
| Staffelreiter | 224 | 160 |
| Stern setzen / nehmen | 160 / 152 | 96 / 96 |
| Filter wählen | 168 | 136 |
| Filter öffnen | 176 | 184 |
| Suche öffnen | 64 | 64 |

Bis alle 120 Kacheln stehen, dauert es länger (376 → 673 ms), in der Zeit reagiert die Seite.

**„Filter öffnen“ ist unverändert:** Event Timing misst in Schritten von 8 ms. Mit je 90 Wiederholungen gegen zug und gegen eine Kopie von zug: 128, 120 (Kopie), 120 ms (Zweig).

**Gemessen und verworfen**

| Idee | Ergebnis |
|---|---|
| Treffer der Suche nachrangig zeichnen (`useZeitscheibe` mit `startTransition`) | vier schnelle Buchstaben 40 → 112 ms |
| Uhrzeit ohne `Intl`, „kostenlos“ liest die Uhr nur bei Bedarf | kein Unterschied außerhalb der Streuung |
| Fensterhöhe vor dem Öffnen des Filters lesen | Filter öffnen gleich, Schließen 104 → 152 ms |

**Falle: zwei Läufe reichen nicht.** Eine erste Kurzmessung zeigte „Suche öffnen“ von 64 auf 834 ms. Mit 40 Wiederholungen je Stand: 56 und 56 ms.

**Wächter:** `pipeline/check-datenbank-tippen.ts` (echte Ansicht auf dem Mini-DOM), Mutanten `datenbank-tippen.json`.
