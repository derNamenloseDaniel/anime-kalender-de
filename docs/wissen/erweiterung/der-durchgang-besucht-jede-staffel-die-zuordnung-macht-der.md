## Der Durchgang besucht jede Staffel — die Zuordnung macht der Zuordner (24.09.2026)

Bis 4.21.7 suchte die Automatik je Titel die eine richtige Netflix-Staffel (über die Prüfliste,
dann die Folgenzahl im Menü, dann Netflix-Staffel 1) und übersprang den Titel, wenn die angezeigte
keiner unserer Staffeln eindeutig zuzuordnen war. Naruto, Baki Hanma und JoJo fielen so durch.
Daniel: „man kann die extension einfach alle staffeln durchgehen und melden lassen wenn möglich
(wenn nicht bereits getan), das geht schneller und ist sowieso das ziel alles zu melden".

Seit 4.21.8 prüft sie die angezeigte Staffel, wenn dort etwas offen ist, und geht danach jede
noch nicht besuchte Staffel im Menü durch (`selbstStaffelnBesucht` [11.12.: entfallen, Commit acf0d1864], Schlüssel über
`menueSchluessel()` [11.12.: entfallen, Commit acf0d1864], weil Menüeintrag „Staffel 2 (27 Folgen)" und Knopf „Staffel 2" sich
unterscheiden). Ein Lauf ohne neue Meldung macht die Staffel fertig (`selbstStaffelnGeprueft`),
sonst drehte eine uneinheitliche Randprobe endlos.

**Warum das ohne Zuordnung in der Erweiterung trägt:** `fetch-pruefungen.ts` ordnet
Netflix-Meldungen über den Folgentitel zu (`lib/folgentitel-anker.ts`, PoC 18.09.2026: 466
Treffer, alle eindeutig). Das gilt aber nur unter den Titeln, die die Meldung zulässt: Eine
mitgeschickte `titelId` legt sie fest. **Die Staffelzahl des Players ist Netflix' Zählung.** Bei
JoJo ist „Golden Wind" Netflix-Staffel 4 und bei uns Staffel 5; `staffelFuerFolge()` machte daraus
unsere 4, „Diamond Is Unbreakable", und die `titelId` hätte dem Zuordner den richtigen Titel
entzogen. Die Player-Zahl gilt deshalb nur noch, wo unsere Zählung Netflix' ist
(`rechnetInNetflixStaffeln()`: gespeicherte Anbieter-Staffeln oder `laut: anbieter-gerechnet`).
Sonst geht eine unklare Meldung ohne Staffel und ohne `titelId` hinaus.

Das Ende des Durchgangs steht im Kasten („Durchgang fertig · übersprungen: …"), nicht nur in der
Konsole — Daniel hielt das stille Ende für ein Hängen.

**Nachtrag 4.21.9 (24.09.2026), drei Lehren aus dem JoJo-Durchgang:**

- **Ein umbenannter Parameter trifft eine gleichnamige Konstante.** `netflixStaffelWaehlen(nr)`
  wurde zu `(ziel)`, im Rumpf stand schon `const ziel = eintraege.find(…)`. Der Vergleich im
  Rückruf griff auf die Konstante vor ihrer Belegung zu, jeder Wechsel warf `Cannot access 'ziel'
  before initialization`. Der Takt schluckte den Fehler (`.catch(() => {})`), `selbstVersucht`
  blieb gesetzt, und die Automatik stand still, das Menü offen. Seitdem endet ein Fehler im
  Durchgang sichtbar (`vielleichtSelbstStarten` als Hülle um `selbstStartenSchritt`, Spur
  „Fehler", Kasten „Durchgang abgebrochen"), und `durchgang-fremde-liste.test.cjs` führt die Wahl
  mit Daniels echten Menüeinträgen aus.
- **Der Zuordner liest `staffel` in Netflix' Zählung, sobald die Meldung Netflix' Staffelliste
  trägt** (`ordneMeldungZu`: `anbieter.seq === meldung.staffel`). Bei Titeln, deren Folgen nur
  Nummern als Titel haben, ist das der einzige Weg (Daniel). Bei unklarer eigener Staffel geht
  deshalb Netflix' Zahl mit — nur zusammen mit der Liste (`netflixStaffelFuerZuordner`; 11.12.: entfallen, Commit 255e6cec1), ohne
  `titelId`.
- **Der Staffelname aus dem Menü geht mit jeder Meldung hinaus** — in der Notiz („— Netflix:
  Golden Wind") und als `staffelText`. Dabei gemessen: Die Notiz der Einzelmeldung lautete
  „Folge 3 — Titel", und `folgentitelAusNotiz()` liest nur „Folge 3: Titel" — der Anker hat
  Einzelmeldungen nie erkannt, nur Randproben. Das Format ist jetzt dasselbe.
- Lokales Abhaken ohne Staffel rät nur noch bei durchgezählten Reihen (`merkeErledigt`); bei JoJo
  hakte es sonst Folgen in Staffel 1 und „Diamond Is Unbreakable" ab.
