# Web-Best-Practice — vor der Entscheidung lesen, nicht nachher messen — Messrezept

Teil 2 von 2 des Skills `web-best-practice`; Einstieg: [SKILL.md](SKILL.md).

## Messrezept (Playwright, gedrosselt) — jede sichtbare Änderung nach dem Deploy
1. Handy-Fenster (390 × 844, `isMobile`), CDP `Network.emulateNetworkConditions` (≈ 1,6 Mbit/s, 150 ms) und `Emulation.setCPUThrottlingRate` 4.
2. `PerformanceObserver` für `longtask`, `largest-contentful-paint`, `layout-shift`; Netzwerkvolumen aus den Antworten summieren.
3. Ergebnis als Zahl melden; wird ein Budget gerissen, ist die Änderung nicht fertig.
