## Netflix-Meldung ohne Staffel (25.12.2026)

Netflix lieferte der Erweiterung keine Staffelliste mehr: 547 Folgen kamen mit `staffel: null`, viele mit der Titelkennung der
falschen Staffel. Der Ton stimmt, die Zuordnung nicht. Die Titelzeile behält die alte Liste, die neue Folge erbt sie.

**Regel** (`pipeline/lib/netflix-ohne-staffel.ts`, angewandt in `-wege.ts` auf Einleser, Rohfolgen, Folgenzuordnung, Urteile):
führt Netflix laut Liste oder führen wir laut Bestand (Adresse samt Reihe) mehr als eine Staffel, zählen weder Folgennummer noch
`titelId`. Es zählen der Folgentitel und die Staffel, die eine frühere Meldung derselben Folgenkennung nannte
(`data/netflix-folgen-staffel.json`, ab 19.09.2026). Ausnahme: genau ein Titel an der Adresse und Netflix zählt durch (One Piece).

**Geerbte Liste** (`erbtStaffelliste`): aus ihr entsteht kein neues `gemeldetAm` und kein `available: false`.

**Zurückgehalten** bleibt offen und steht je Adresse mit Zahl im Log, in `data/meldungs-auffaelligkeiten.json` (gelbe
Statuswarnung), in `meldungen-liegen.json` und `prime-unzugeordnet.json`.
