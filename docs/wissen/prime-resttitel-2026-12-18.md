# Prime-Resttitel 18.12.2026 (PR 7286)

Aus `datensatz.md` und `erweiterung.md` ausgelagert, weil beide über 5 KB liegen und nicht wachsen dürfen (`tools/md-groesse.mjs`).

**Nachtrag 18.12.2026 (Higurashi Kai seit Wochen unter „Erneut melden“):** Die Prüfliste der Erweiterung rechnete „Beleg nennt Folgen bis N“ in `tools/verdacht.mjs` (`ausAnbieterZaehlung`) ohne `sonderfolgen`; Kai stand deshalb mit „bis 25, unser Titel hat 24“ auf der Liste, obwohl Folge 25 als Sonderfolge eingetragen ist. Jetzt nimmt sie dasselbe `hoechsteEchteFolge` wie `check:logic` (Test `tools/verdacht-sonderfolgen.test.mjs`; Erzeugerlauf: Amazon offen 30 → 29, nur Kai fällt heraus). Leser des Felds: `belegeUeberFolgenzahl`, `bereich-folgenzahl.ts`, `verdacht.mjs`.

**Nachtrag 18.12.2026 (Fischen Impossible, 3 Karten, 2 erkannt, aus PR 2557):** Die dritte Karte heißt „Fischen Impossible Uncut [dt./OV]“. `ohneBeiwerk` strich die Klammer, das nackte „Uncut“ blieb, also passte der Kopf vor dem Doppelpunkt nur auf zwei Karten, und `genauZeigen` bot nur diese an. Jetzt fällt ein „Uncut“ am Ende nach der Klammer mit weg (Test `extension/prime-titel-uncut.test.cjs`, Gegenproben „Gundam Uncut“ und „Uncut Gems“). Nachgerechnet mit dem echten Auftragstitel; ein selbstgewählter Suchbegriff „Fischen Impossible“ hätte den Fehler verdeckt.

