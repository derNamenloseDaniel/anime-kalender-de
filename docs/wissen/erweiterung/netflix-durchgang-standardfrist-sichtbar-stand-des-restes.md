## Netflix-Durchgang: Standardfrist sichtbar, Stand des Restes aus 4190/4581/4155 (23.11.2026)

- **Frist-Anzeige:** Nennt Netflix beim „Erinnern“ kein Datum, gilt die 7-Tage-Frist (`zurueckBis`); Melde-Knopf („Zurückgestellt bis 30.11. (7 Tage) ✓ — Erinnern-Knopf ohne Datum“) und Spalte „zurück bis“ der Prüfliste tragen jetzt „(7 Tage)“. Eine Entscheidung (`akNetflixStandardFrist`, `netflix-erinnern.js`), zwei Leser. Test: `netflix-tot-vermerk-melder.test.cjs`, `netflix-liste-ansicht.test.cjs`.
- **Stand des Restes:** Leiste ohne Folgenliste, Test-Lader und die 17 Mutanten waren seit 19.11. erledigt (Abschnitt oben); A3b aus PR 4155 (Urteil „nicht bei Netflix“ bleibt einen Tag zurückgestellt, `dauerhaft` in `netflix-zurueckgestellt.js`) ist gebaut.
