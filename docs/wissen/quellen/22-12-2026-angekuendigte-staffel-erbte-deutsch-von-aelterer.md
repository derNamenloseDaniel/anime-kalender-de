## 22.12.2026 — Angekündigte Staffel erbte bei Crunchyroll das Deutsch der älteren (Issue 7764, Sammel-PR 7662)

- **Ursache:** `fetch-crunchyroll-offene.ts` schrieb am 21.12. je Serienadresse „alle N Staffeln führen Deutsch“ nach `data/crunchyroll-offene.json`. Mashle, Shangri-La Frontier und Iruma-kun teilen die Adresse mit einer Staffel, die erst im Januar 2027 beginnt. Zwei der drei Leser hatten den Riegel `vorDemStart`, die Nachbewertung (`pipeline/bau/09-6-4-nachbewertung.ts`) nicht.
- **Zweite Lücke:** `startetNachDerMessung` verglich nur Jahre; ab 01.01.2027 hätte eine Messung vor dem Start am 09.01. wieder gegolten. Jetzt zählt der Starttag (`jpStartTag`), ohne ihn das Jahr.
- **Dritte Lücke:** Auch die Blockliste (`beurteileMitTeilDeutsch`) gibt vor dem Start kein Ja mehr (12 Folgen wie eine ältere Staffel).
- **Was gewinnt:** Handbeleg immer; Befund und Blockliste, sobald sie am oder nach dem Starttag gemessen sind.
- **Regel:** Ein neuer Leser von `data/crunchyroll-offene.json` oder `data/crunchyroll-dub.json` fragt `vorDemStart`. Wächter: `pipeline/check-cr-geplante-staffel.ts`.
