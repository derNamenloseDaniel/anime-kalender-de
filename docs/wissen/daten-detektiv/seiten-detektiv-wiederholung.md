## Seiten-Detektiv: „Staffelstart“ trotz früherer deutscher Fassung, DD-51 (23.12.2026)

Anlass: Issue 7909 (Oshi no Ko, Joyn ab 26.12., Crunchyroll führt 1–11 seit Jahren). Regel: `tools/daten-detektiv/regeln-seite-wiederholung.ts`, Test `pipeline/check-wiederholung-start.ts`, Mutanten `tools/mutationen/wiederholung-start.json`.

- Eine Belegregel (`shared/wiederholung.ts`) für Kasten, Bau und Detektiv: Weg mit deutschem Ja **und** Folgenbereichen, vor dem Termin.
- „Vor dem Termin“: Hat der andere Anbieter eigene Termine, liegen alle davor (auch Ende und Beobachtungen). Sonst Abrufstand (`dubBeleg`) davor oder deutsche Erstausgabe über ein Jahr alt.
- **Grenze:** Ohne eigene Termine und mit junger Erstausgabe fällt die Marke an einem vergangenen Termin zurück, sobald ein neuer Abruf den Stand hinter den Termin schiebt.
- Funde am 23.12. vor dem Fix: 2 (Oshi no Ko 26.12., Das Band der Unterwelt 12.12., Netflix-Finale nach Crunchyrolls Ende).
