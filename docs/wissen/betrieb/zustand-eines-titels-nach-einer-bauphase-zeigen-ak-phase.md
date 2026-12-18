## Zustand eines Titels nach einer Bauphase zeigen: `AK_PHASE_ZUSTAND` (28.10.2026)

Wächter-Fixtures für Bauphasen kommen aus dem Zustand der Phase, nicht aus dem fertigen `titles.json` (Anlass: 2294 → 2302). `haltePunkt()` (`pipeline/bau/phasen-zustand.ts`) steht in `build.ts` und `09-synchro.ts` nach den Phasen und tut ohne Schalter nichts:

```
AK_PHASE_ZUSTAND=09-4-crunchyroll-dub AK_PHASE_TITEL=152677 npx tsx pipeline/build.ts | grep ^AK_PHASE_ZUSTAND
```

Ausgabe: eine Zeile `AK_PHASE_ZUSTAND {"152677": {…}}` (ohne `AK_PHASE_TITEL` alle Titel, unbekannte Kennung = `null`), danach Exit 0 vor `public/data/`. Ein unbekannter Name oder eine nicht numerische `AK_PHASE_TITEL` endet vor dem Bau mit Exit 1 (Liste `PHASEN` in `pipeline/bau/phasen-zustand.ts`, vom Check gegen die Aufrufe gehalten). Frischer Cache vorher (`node tools/cache-holen.mjs`, Abschnitt oben): mit dem Cache vom 03.09. war `episodes` von 152677 überall leer, mit dem vom 28.10. schon nach `02-titel` gesetzt (13). **Jeder Halt, schon der bei `02-titel`, hinterlässt geänderte Dateien** (Prüflisten unter `data/`, ab 09-5 mehr, ab 09-6 auch `public/data/`); der Halt druckt den Hinweis dazu. Danach immer `git restore data public/data && git clean -fdq public/data`. Probe: `pipeline/check-phasen-zustand.ts` (in `check:logic`).
