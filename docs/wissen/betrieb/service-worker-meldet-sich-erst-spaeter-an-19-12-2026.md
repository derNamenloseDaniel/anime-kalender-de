## Service Worker meldet sich erst spät an und lädt nichts vor (19.12.2026, PR 7428)

Der Service Worker richtet sich erst ≥ 6 s nach dem Start im Leerlauf ein (`REGISTRIERUNG_FRUEHESTENS_MS` in `web/src/lib/sw-anmeldung.ts`, danach höchstens 2 s Leerlauf-Frist) und lädt keine Datendateien mehr vor. Das passt zu „erst auf Absicht“ in `ZIELE.md` (Budgets): der frühere Precache widersprach dem und stand dort als Folgeauftrag.

- **Wirkung:** Übertragung in den ersten 10 s von 1,27 auf 0,78 MB gzip.
- **Nicht im Startbudget gezählt:** das Nachladen der vollen Dateien (≈ 337 KB nach ≤ 6 s) und das Einrichten des Service Workers.
