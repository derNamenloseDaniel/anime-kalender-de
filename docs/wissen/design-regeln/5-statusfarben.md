## 5. Statusfarben

| Status | Darstellung |
|---|---|
| Läuft jetzt / Live | Punkt `ak-akzent` mit Puls + Wort „Läuft“; Überschrift `ak-akzent-text` |
| Neu, ungelesen | Punkt `ak-akzent` am Knopf (Patch Notes), Marke „Neu“ `ak-akzent-text` |
| Geschätzt, unsicher, vermutlich | **Text `ak-leise` + Zeichen** („≈“, „Vermutlich“, „?“). Nicht amber — Unsicherheit ist keine Warnung |
| Warnung, Handlungsbedarf | Kasten `bg-ak-warnung-grund border-ak-warnung text-ak-warnung-text`, Zeichen ⚠ oder „Hinweis“ |
| Fehler | `ak-fehler-*`, Zeichen ✕ oder Wortlaut |
| Erfolg, belegt | `ak-gut-*`, Zeichen ✓ |
| Info, Nachtrag | `ak-info-*`, Wort („Nachtrag“, „Schnell“) |
| TV, Katalog, Finale | Kennfarben (`ak-tv`, `ak-katalog`, `ak-finale`; Gold ist seit 17.10.2026 nur noch `ak-favorit`), je genau eine Bedeutung |
| Kino | kein Rot als Kennfarbe (Rot ist Fehler/Ausschluss): Kino-Knopf ist ein Primär- oder Sekundärknopf, der Saal bleibt (`.ak-saal`) |
