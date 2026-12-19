## Lief nur noch früher im Fernsehen (09.10.2026)

Super Wings: Das Panel sagte „Kein Anbieter bekannt", die TV-Leiste kannte den Titel. Eine
TV-Pille ist ein Weg nur, solange eine Sendung läuft oder kommt (`tvAngabe`); ist alles vorbei,
zeigt das Panel statt der Leere den letzten Termin je Sender (`lib/tv-zuletzt.ts`,
`detail/tv-vorbei.tsx`) und „Lief zuletzt im Fernsehen — kein Termin in der Zukunft bekannt."
Nur wo sonst „Kein Anbieter bekannt" stünde (keine andere Pille); steht irgendein TV-Termin aus
oder läuft eine Sendung, entfällt die Anzeige. Stand 09.10.2026: 1 von 20 Titeln mit TV-Release
betroffen (Super Wings). Die Programmquelle hält nur den laufenden Tag, der Verlauf stammt aus
den bei uns gesichteten Terminen (`schedule.observed`, `sendungen`).
