## Amazon-Prüfliste: Meldung schließt den Eintrag nicht (24.12.2026, Issue 8047)

- **Heidi, Wickie:** Die Gründe aus `tools/prime-faellig.mjs` und die Verdachtsfälle ohne eigenen Weg rückten bei gleicher Meldung kein Datum vor; `pipeline/lib/beleg-datum-vorruecken.ts` nimmt jetzt beides (`primeFaelligSeit`, `verdachtsfaelle` mit `antwortAb`).
- **152677, Folgenzahl fehlt:** Bei Kanal-Titeln ohne zweite Quelle streicht der Lader Amazons Folgenbereiche, keine Meldung füllt die Zahl. `pipeline/lib/pillen-luecken-hand.ts` setzt `handGrund`, auch wenn die Meldung unter einer anderen Kennung derselben Seite liegt (`tools/prime-schwester-seiten.mjs`).
- **Wache:** Die Prime-Liste nennt je erneut vorgelegtem Eintrag die Schwester-Adressen (`auch`), `tools/briefkasten-wache.mjs` fragt sie mit.

**Regel:** Ein neuer Prüflisten-Grund braucht den Kreislauftest „gleiche Meldung noch einmal schließt den Eintrag“ (`tools/amazon-liste-schliesst.test.mjs`, `tools/wiedervorlage-schliesst.test.mjs`), gefahren über den echten Lader: Er verändert Belege (Kanal-Titel).
