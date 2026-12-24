## Zug-Tor: gestartet wie in der Kette, ohne Umweg über wirkungslose Dateien (24.12.2026)

**Anlass.** „Frist reicht nicht“ in den Läufen 51441889375 (PR 7918: 52 von 209), 51395045050 (PR 7916: 50 von 238) und 51428424696 (PR 7935: 42 von 130). In allen dreien endete das Tor nach 4 bis 6 s: Es hatte nichts gefahren, schon die Planung sagte ab.

**Was die Zeit fraß**

| Ursache | Beleg | Jetzt |
|---|---|---|
| Der Läufer startete über `tsx/cli`, ohne gemeinsame Speicher und Vorwärmen; `check:logic` hat beides seit PR 7784 | 248 Prüfungen: 397 s Rechenzeit, mit dem Start der Kette 276 s; 209 Prüfungen: 384 s und 266 s | `zug-tests-lauf.mjs` nutzt `lauf-tempo.mjs` und `tsx-tempo.cjs` |
| Messdauern von vor PR 7784: das Tor plant danach | `tools/pruef-dauern.json`, 352 gleiche `logik`-Einträge: 1481 s alt, 1190 s neu | aufgefrischt; **nach jeder Änderung am Start der Prüfungen** `node tools/pruef-dauern.mjs` |
| Geplant für so viele Plätze wie Kerne, die Messdauern stammen aus Läufen mit einem mehr | `check-logic-alle.mjs`, `n` | ein Wert `PLAETZE` für Planen und Fahren |
| Ein `export` mehr in `shared/logic.ts` zog 168 von 248 Prüfungen herein | PR 7918 | `ohne-wirkung.mjs`, siehe unten |
| Gleichzeitige Kapseln zählten ihre Prozesse alle ab 1 und teilen `/tmp`: `EADDRINUSE` bei `tsx-<uid>/<pid>.pipe`, erst rot, dann grün, jedes Mal eine Gegenprobe mehr | nachgestellt; Warnzeile bei PR 7884, 7922, 7924 | jede beginnt woanders (`PID_SCHRITT`) |

**Dateien ohne Wirkung.** Steht nach dem Übersetzen (ohne Typen und Kommentare) derselbe Code da oder kam nur `export` vor eine Deklaration, sieht jede andere Datei dasselbe wie vorher. Über so eine Datei hängt keine Prüfung mehr an einer Seite. Ausgenommen sind Prüfungen, die selbst geändert sind, den Text der Datei lesen (Name im Code außerhalb eines Imports) oder Ordner durchgehen. Im Zweifel hat eine Änderung Wirkung, etwa jede `.tsx`. Was entfällt, steht als Zeile im Protokoll: `118 Prüfungen entfallen: …` mit den Dateien.

**Grenze.** Den Vergleich macht `module.stripTypeScriptTypes` mit `transform`; Node 26 hat das nicht mehr. Dann zählt jede Datei wie früher, mit Warnzeile, und `ohne-wirkung.test.mjs` ist rot.

**Wirkung.** 62 echte Fälle vom 21. bis 23.12.2026: Die Planung hielt vorher bei 8 nicht alle Prüfungen für machbar, jetzt bei einem (PR 7821).

Das Tor selbst an PR 7918, im Wechsel auf 4 Kernen, die andere Läufe mitbenutzten (Last 13 bis 21; der Läufer von GitHub hat 4 Kerne für sich):

| Fall | vorher | nachher |
|---|---|---|
| vor dem Nachzug | ohne Lauf abgesagt, 52 von 209 offen | 91 gewählt, geplant 303 von 510 s; grün 91 (108 s), bei weniger Rechenzeit 90 und 89, offen die zwei langen |
| nach dem Nachzug | 82 und 63 von 248 grün, 166 und 184 offen | 103 gewählt, geplant 203 s; grün 103 (78 s), 103 (62 s) und 100 |

Lang sind `pr-vorpruefung-lauf.test.mjs` (82 s in der Kette) und `pr-einreichen.test.mjs` (39 s): Sie bestimmen, wie viel Luft bleibt. Beide liefen im Tor auf GitHub schon durch (PR 7887, 66 von 66, Lauf 51359812775).
