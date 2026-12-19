## Service Worker meldet sich erst spät an und lädt nichts vor (19.12.2026, PR 7428)

Der Service Worker richtet sich erst ≥ 6 s nach dem Start im Leerlauf ein (`REGISTRIERUNG_FRUEHESTENS_MS` in `web/src/lib/sw-anmeldung.ts`, danach höchstens 2 s Leerlauf-Frist) und lädt keine Datendateien mehr vor. Das passt zu „erst auf Absicht“ in `ZIELE.md` (Budgets): der frühere Precache widersprach dem und stand dort als Folgeauftrag.

- **Wirkung:** Übertragung in den ersten 10 s von 1,27 auf 0,78 MB gzip.
- **Nicht im Startbudget gezählt:** das Nachladen der vollen Dateien (≈ 337 KB, ohne Bedienung frühestens nach 10 s) und das Einrichten des Service Workers.
- **Lighthouse sah vorher nichts davon:** der früh angemeldete Worker beantwortete die Abrufe der Seite selbst, ihr Netzverkehr zählt im Bericht nicht (Kalender 492 KB, volle Dateien „0 B“). Ohne Worker im Messfenster zählte das Nachladen (Kalender 1,47 MB). Seit dem Nachladen frühestens nach 10 s liegt der Kalender wieder bei ≈ 0,52 MB, ohne dass etwas versteckt wird.
