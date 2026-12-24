## Amazon-Prüfliste: alte Meldungen verdecken fällige Seiten (24.12.2026, Issue 8065)

`?stand=1` nannte 6 offene Amazon-Seiten, der Prüfstand 22: Die Prime-Liste führt den Antworttag als `antwortAb` oder `faellig`, `tools/pruefstand.mjs` las nur `seit`. Ohne ihn deckt jede wartende Meldung das Ziel. Jetzt `antwortTagVon` (`tools/briefkasten-wache-logik.mjs`), dieselbe Rechnung wie die Wache.

**Regel:** Ein neuer Listengrund braucht den Antworttag bis in `pruefstand.json` (`tools/amazon-stand-seit.test.mjs`).
