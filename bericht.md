# Bericht reihe-de-zuerst-0312

- „Hat Synchro“ = `!FranchiseMember.ohneSynchro` (vorhandenes Feld). Neue Funktion `synchroZuerst` in `reihen-gruppen.ts`, angewandt auf eigene Serien, Filme, Specials; Hauptserie und Neuverfilmung bleiben chronologisch.
- Zweite Stelle: `reihen-uebersicht.tsx` liest dieselben `o.gruppen`, gilt dort automatisch mit; keine weitere Änderung nötig.
- Schnellweg: `tools/reihen-synchro-zuerst.test.ts` ruft `reihenGruppen` auf Gundam (Franchise 105595, Specials 26 Titel) auf: gegen origin/zug rot, mit Änderung grün.
- Patch Note angelegt. Zweig `fix/reihe-de-zuerst-0312` (Basis zug) gepusht, kein PR eröffnet.
- Offen: `tsc --noEmit` lief ohne node_modules nur teilweise (Fehler nur `vite/client` und `baseUrl`, keiner in den geänderten Dateien); die PR-Kette prüft vollständig.

Rückblick: gut: Gruppen-Zusammenstellung lag schon an einer Stelle. Schlecht: Tests im Repo laufen als `tools/*.test.ts` (node:assert), nicht vitest; Auftrag nannte vitest. Unerwartet: `/t/15213` ist keine Franchise-Kennung, Gundam steht unter 105595. Vorschlag: Auftragsvorlage um Testform ergänzen. Veraltet: nichts.
