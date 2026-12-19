## 7e. Fall Berserk – Das goldene Zeitalter I–III (10218, 12113, 12115) — von Daniel geprüft, 02.10.2026 ~23:55: bestätigt, nur Disc

**Ergebnis:** Deutsche Synchro **nur auf Disc**, **kein Streaming** gefunden (Daniel). Videobuster nennt je Teil „Deutsch Dolby Digital 5.1, Japanisch Dolby Digital 5.1" mit deutschen Untertiteln
(Teil 1 Erscheinen 26.10.2012, Teil 2 16.08.2013, Teil 3 laut Videobuster-Verleih 08.08.2014); Wikipedia: Universum Anime, Teil 3 am 27.06.2014, Sprecher Guts Marcel Collé, Griffith Nico Mamone, Casca Anja Stadlober;
„anders als die Serie (1997) enthalten die Filme eine deutsche Tonspur". Gefunden hat Daniel die Angebote über werstreamt.es ([Film 110269](https://www.werstreamt.es/film/details/110269/berserk-das-goldene-zeitalter/)) —
dessen robots.txt untersagt das automatische Auslesen, deshalb nur von Hand übernommen.
**Weg zu den Daten:** *Nicht* über MyDubList und nicht über aniSearch — alle drei Filme haben **keine aniSearch-Kennung** in der Brücke (drei weitere Fälle der Lücke aus §3.4, diesmal Filme), und
`watchLinks` waren leer. Eingetragen (live erst mit dem nächsten Datenlauf, `check:handbelege` danach):
`data/erstausgabe-von-hand.yaml` (deutsche Erstausgabe + `synchro: true`, 3 Einträge) und `data/watch-links.yaml` (Videobuster, Verleihshop, Amazon Blu-ray/DVD/Trilogie, alles `kind: buy`; Videobuster/Verleihshop sind Leih-Discs per Post).
Amazon: Blu-ray B008UE8ICK / B00JCG4ZXG / B00JCG4ZZO, DVD B00A7W8WYC / (Teil 2: nicht gefunden) / B00JCG501C, Trilogie (3 DVDs) B075YL2RJ6. Verleihshop-Seiten sind hinter Cloudflare nicht lesbar; Daniels URLs tragen keine Parameter (nichts zu bereinigen),
die Zuordnung Teil 1/2/3 folgt seiner Reihenfolge.
**Zweiter Befund — Trailer:** Die Seite zeigt für alle drei Filme **englische** Trailer (Warner Bros., vizmedia, Crunchyroll Store Australia; mit Hinweis „Trailer in Englisch"). Daniel fand deutsche:
[I](https://www.youtube.com/watch?v=WcBrfOmBb7Q) „Deutscher Trailer" (Kanal BerserkFanVideo — Fan-Kanal), [II](https://www.youtube.com/watch?v=Yw_fs-O_-Ck) „Trailer (Deutsch | German)" (Movieport), [III](https://www.youtube.com/watch?v=mOPE5FpsfKA) „Niedergang – Deutscher Trailer" (BerserkFanVideo).
Unser Trailer-Lauf (`pipeline/fetch-trailer.ts`: KinoCheck, TMDB-Videoliste, Label-Kanäle) findet Fan-Uploads nicht. **Offen/geparkt:** Handüberschreibung für Trailer (data/trailer-von-hand.yaml?, noch nicht angelegt) und Regel, ob Fan-Kanäle zulässig sind.
**Lehre für das Zählwort:** Alle drei Filme sind belegt, aber **ohne** MyDubList und aniSearch; MyDubList hat sie nur zufällig richtig geführt. Zusammen mit Cat's Eye und Monsuno: kein einziger Fall, in dem MyDubList etwas wusste, was Wikipedia, Videobuster, fernsehserien.de oder Daniels Sichtung nicht auch lieferte — spricht für Streichen, sobald die Brücke steht.
