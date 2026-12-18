## Alles, was Hörer und Takt vor dem Warten erreichen, steht vor dem `await` (18.11.2026)

Auf der Startseite steht `amazon.js` bis zu 5 min am `id = await new Promise` (Z. ~6200), während
`primeHoerer`, `primeTakt`, `beiAenderung`, Klick-Hörer und Rückrufe schon laufen. Jedes `const`/`let`/
`class`, das erst NACH dem `await` deklariert wird und von dort aus erreichbar ist, wirft
„Cannot access … before initialization" (Daniel, 18.11.2026: `primeLaufName`; dieselbe Klasse mit
`letzterStand`, `eintrag`, `gesehen`, `knopf`, `meldeSperre` u. a.). Deshalb stehen diese Zustände
im Block bei `primeFehler` (zugewiesen wird weiter unten), und `leererStand`/`primeLaufName` sind
Funktionsdeklarationen. Wächter: `node tools/amazon-tdz-pruefen.cjs` (statisch, Aufrufgraph, auch
try/catch-verschluckte Fälle) und der Durchgangs-Fall in `tools/amazon-startseite-pruefen.cjs`
(Frame-Antwort und hängender Frame während des Wartens).

Grenze des Wächters: Er prüft nur bis zum ersten top-level `await` der async-IIFE. Ein späteres `await`
im Skript erzeugt kein zweites Fenster, das er beobachtet. Verschachtelte Rückrufe einer früh erreichten
Funktion zählen mit; Zugriffe anderer Module über die `globalThis`-Getter (`AK_ZEICHNEN_WELT`, Z. ~7100)
sind erst nach dem Warten möglich und deshalb nicht Gegenstand. Zustände mit Uhr-Wert (`letzterFortschritt`)
werden nach dem Warten neu gesetzt, sonst beginnt ihre Frist beim Skriptstart.
