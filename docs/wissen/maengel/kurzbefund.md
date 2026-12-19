## Kurzbefund

1. **Gemessen wird viel, gemeldet wird wenig.** Nur `mitStreamingWeg` (Rückgang > 1 %) und drei HART-Zahlen lösen `DATEN_WARNUNG` oder Abbruch aus. Alle übrigen Kennzahlen aus `check-qualitaet.ts` (ohne Verweis 1.208, ohne Sprachurteil 166, ohne deutschen Namen 77, Serien ohne Folgenzahl 16) haben keinen Leser außer der Verlaufsdatei.
2. **Der Cover-Fall war „gemessen und abgenickt".** Beide heute coverlosen Titel (10019697 „nicht-gefunden", 10020137 „ohne-adresse") stehen auf `data/cover-luecken.json`. Diese Liste schreibt der Bau selbst aus dem Befund; `check-cover-luecken-bestand.ts` warnt nur bei *neuen* Titeln ohne Cover (Exit 0) und wird rot nur bei veralteten Einträgen. Wer auf der Liste steht, ist für jede Wache erledigt.
3. **Je-Titel-Listen ohne Leser:** `data/luecken-titel.json` (166 Titel mit Lücke) liest nur die Gegenprobe der Handlisten; die Listen je Panel-Feld (`data:lueckenlisten`) laufen in keinem Workflow und liegen außerhalb des Repos.
4. **Ratschen decken nur Wege und Discs ab**, nicht Cover, Handlung, FSK, Folgentitel, Sprecher, Banner.
5. **Größte unbeobachtete Lücken** (Abschnitt 2/3): FSK (1.232), Streaming-Weg (990), Sprecher (412), Banner (310), Folgentitel unvollständig (217).
