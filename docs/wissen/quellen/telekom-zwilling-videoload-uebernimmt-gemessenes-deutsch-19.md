## Telekom-Zwilling: Videoload übernimmt gemessenes Deutsch (19.10.2026)

Anlass: „Your Name“ (21519) zeigte bei Videoload „Deutsch angenommen“, obwohl MagentaTV mit derselben Gracenote-Kennung laut JustWatch deutschen Ton trägt (Bericht `daniel-zum-abarbeiten/berichte/2026-10/telekom-annahme-messen.md`). Der Zwilling, den der Abschnitt vom 13.10. nur als Prüfweg nannte, ist jetzt der Beleg.

- **Regel** (`uebernehmeZwilling` in `pipeline/lib/telekom-annahme.ts`, am Anfang von `setzeTelekomAnnahme`, aufgerufen in `bau/11-2-justwatch.ts`): Ein Videoload-Weg eines Films ohne eigene Angabe übernimmt die `dubRanges` des MagentaTV-Wegs mit gleicher `GN_…`-Kennung, wenn dieser gemessen ist (reine Deutsch-Bereiche, kein `dubAbgeleitet`). Der Weg trägt dann keine Kennzeichnung und zeigt „✓ Deutsch“; die Spur zur Messung ist die gemeinsame Kennung in beiden Adressen.
- **Nicht:** Serien (JustWatch-Ton gilt nur je Staffel, Regel 07.09.2026; Ansatz A2 bewusst nicht umgesetzt) und Wege ohne Kennung (themoviedb-Adresse); sie bleiben „Deutsch angenommen“.
- **Wächter:** `check-telekom-annahme-bestand.ts` (`zwillingFehler`): Annahme neben gemessenem Zwilling gleicher Kennung ist rot (Soll 0).
- **Legende:** „…gilt als deutsch; belegt ist die Tonspur dort nicht.“ (vorher „zu diesem Titel nennt er keine Tonspur“, in 147 Fällen falsch).
