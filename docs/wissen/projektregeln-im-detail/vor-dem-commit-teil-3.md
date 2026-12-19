<!-- Fortsetzung von „Vor dem Commit“ (Teil 3 von 3), Teil 1: vor-dem-commit.md -->
*(Das ist die Kette vom 06.09.2026. Stand 12.12.2026 ist `check:vor-commit` in `package.json` so aufgebaut, in dieser Reihenfolge:)*

```
data:validate · check:logic-1 · check:logic-2 · check:wachen · check:tests-1 · check:tests-2
typecheck · check:worker · check:hooks · check:vorlieben · check:extension · check:wiedervorlage
check:zugangsart · check:beleg-wand · check:beleg-sammelartikel · check:beleg-reihenfolge
check:woche-bild · check:pfade · check:search · build · check:install
```

*(`check:workflows` ist `check:wachen` plus `node tools/tests-alle.mjs`; `check:logic-1`/`-2` und `check:tests-1`/`-2` sind die zwei Hälften von `check:logic` und `tests-alle`.)*

**Jedes `tsc` hier braucht `--noEmit`, und die Skripte setzen es.** Ohne das legt `tsc -b`
neben jede `.ts`/`.tsx` eine übersetzte `.js` — 85 Dateien in `web/src` und `shared`. Sie
stehen in `.gitignore`, richten also keinen Schaden im Repo an, aber der **nächste** Schritt
der Kette fällt über sie: `eslint web/src` liest die erzeugten `.js` mit und bricht mit
„Definition for rule 'react-hooks/exhaustive-deps' was not found" ab (real am 22.08.2026). Der
Fehler zeigt dann auf eine Datei, die niemand geschrieben hat. Aufräumen lässt sich das nur von
Hand — deshalb steht `--noEmit` seit dem 22.08.2026 fest in `typecheck` und `build`.

**`npm run check:worker` nicht weglassen.** Das Haupt-`tsconfig.json` deckt nur `web/src`,
`pipeline` und `shared` ab — `worker/` hat ein eigenes und wird von `tsc -b` **nicht** erfasst.
Am 12.08.2026 meldete `tsc -b` „sauber" für Code, in dem fünfmal eine gelöschte Variable stand;
der Fehler wäre erst beim `wrangler deploy` aufgefallen.

**`npm run check:hooks` steht dort, weil `tsc` die Hooks-Regeln nicht sehen kann.** Für den
Compiler ist `useMemo(…)` ein gewöhnlicher Funktionsaufruf mit passenden Typen; dass React
seine Hooks über die Zahl und Reihenfolge der Aufrufe je Renderdurchlauf zuordnet, steht in
keinem Typ und lässt sich in keinem prüfen. Am 20.08.2026 lagen zwei `useMemo` hinter dem
`if (!title) return` des Detail-Panels: bei geschlossenem Panel liefen sie nicht, beim Öffnen
schon. React brach mit Fehler #310 die ganze Anwendung ab, die Seite war weiß — und der
Service Worker lieferte das kaputte Bundle weiter aus. Die vollständige Prüfkette war grün,
`tsc -b` auch. Der Lauf ist rot bei `react-hooks/rules-of-hooks`;
`react-hooks/exhaustive-deps` bleibt Warnung, weil die Regel bekannte Fehlalarme hat.

Dieselbe Prüfung hängt zusätzlich vorne in `npm run build` (Stand 12.12.2026: nach `check:umfang`, vor `check:folgen`) — dort, wo sie niemand vergessen
kann. Ein Deploy-Schritt schützt nur den einen Workflow, der ihn trägt; als erster Schritt des
Baus gilt sie überall, wo diese Seite entsteht. Der Deploy wird dadurch rot, bevor ein `dist/`
existiert. In der Prüfkette oben steht sie trotzdem eigens, damit ein Verstoß beim Namen
genannt wird und nicht als Baufehler erscheint.
