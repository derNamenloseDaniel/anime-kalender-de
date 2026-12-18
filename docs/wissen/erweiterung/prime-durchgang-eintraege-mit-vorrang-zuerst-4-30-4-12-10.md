## Prime-Durchgang: Einträge mit `vorrang` zuerst (4.30.4, 12.10.2026)

Der Durchgang nahm die offenen Titel nach Titelname (`primeNaechsterTitel`). Für die Kanal-Nachmessung (`quellen.md`, Nachtrag 12.10.2026) trägt ein Listeneintrag jetzt `vorrang`
(1 vor 2, ohne Feld zuletzt); `tools/verdacht.mjs` reicht es aus `data/erneut-melden.yaml` durch (`verdachtsFelder()`), `akPrimeVergleich()` in `prime-titelseite.js` sortiert.
Test: `prime-vorrang.test.cjs`. Ohne `vorrang` bleibt die Folge alphabetisch, wie vorher.
