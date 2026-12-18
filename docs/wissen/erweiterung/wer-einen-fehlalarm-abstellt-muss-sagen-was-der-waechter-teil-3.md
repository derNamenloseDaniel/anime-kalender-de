<!-- Fortsetzung von „Wer einen Fehlalarm abstellt, muss sagen, was der Wächter noch fangen soll“ (Teil 3 von 10), Teil 1: wer-einen-fehlalarm-abstellt-muss-sagen-was-der-waechter.md -->
### Eine Kulisse, die ein Feld von Hand setzt, prüft an der Stelle vorbei, die es löscht

Am 10.09.2026 sollte der Netflix-Knopf bei Haikyu!! „▶ Episode 26 prüfen"
zeigen. Der Fix las die Staffel aus der Folgenliste (`f.staffel`), die
Zusicherung baute diese Liste mit `staffel: 1` und war grün. Am 11.09.2026 stand
auf Daniels Bildschirm trotzdem „nur E2 + E25".

Zwischen Leser und Knopf liegt `staffelnBereinigen()`, und die löscht die
Staffel, sobald die Liste nur **eine** Staffel enthält. Auf der Titelseite ist
das der Normalfall. Die Kulisse hat das Feld also genau dort gesetzt, wo der
echte Ablauf es entfernt. Die Zusicherung prüfte damit einen Zustand, den es auf
der Seite nie gab.

**Prüffrage vor jeder Kulisse:** *Durch welche Funktionen läuft der Wert auf dem
echten Weg, bevor er hier ankommt?* Die Kulisse schickt ihn durch dieselben
Funktionen, statt das Ergebnis vorwegzunehmen. `netflix-auftrag.test.cjs` baut
die Liste deshalb roh und lässt `staffelnBereinigen()` laufen; die erste
Zusicherung hält fest, dass danach wirklich keine Staffel mehr dasteht.

Zwei Befunde am selben Fall gehören dazu:

- **Die Staffelnummer des Lesers ist eine Ladereihenfolge**
  (`staffelNummerFuer()`), keine Anbieterzählung. Sie taugt nur, solange jemand
  bei Staffel 1 anfängt. Tragfähig ist die **Folgenkennung**: Der Player nennt
  je Staffel seine Folgen (`ids` in `anbieterStaffeln`), die Titelseite dieselben
  Kennungen als `videoId`. Eine Meldung aus dem Player trägt Kennung **und**
  Staffel und verrät sie damit ebenfalls. Erst danach gilt der Abgleich über
  Folgenzahl, erste und letzte Nummer; er ist bei Haikyu!! mehrdeutig (S1 und
  S2 je 26 Folgen), und dann gilt der strengere Zustand der beiden.
- **Die Kennungen bleiben in der Erweiterung.** Der Worker kappt `staffeln` bei
  4000 Zeichen; mit den Kennungen von One Piece käme abgeschnittenes JSON in den
  Briefkasten. `ohneKennungen()` nimmt sie vor jeder Meldung heraus.

**Und eine Stichprobe sagt, was sie annimmt.** Stimmen erste und letzte Folge
überein, meldet `randMelden()` alle dazwischen mit, als Annahme in der Notiz.
Auf dem Knopf stand bis 4.19.0 nur „nur E2 + E25". Daniel am 11.09.2026:
„wenn es dazu führt das e2-e25 als dub true gekennzeichnet werden muss es besser
kommuniziert werden." Seit 4.19.1 heißt es vorher „▶ E2 + E25 prüfen → gilt für
E2-25" und danach „✓ E2 + E25 deutsch · E3-24 angenommen". Das Plus bleibt: Es
sagt, dass zwei Folgen gemessen werden und nicht der ganze Bereich (Daniel,
10.09.2026: „erst stand auf button 1-26, ich hab geklickt … jetzt steht 2-25").

### Drei Zustände je Folge, zwei Quellen, eine Funktion

Derselbe Vormittag hat gezeigt, warum die Zusicherungen allein nicht reichten:
Knopf und Dialog rechneten „schon gemeldet" **je für sich**. Der Dialog las den
lokalen Speicher `erledigt` und hielt alles Ungemeldete für offen (bei Haikyu!!
S1 „E2–25", obwohl der Bestand sie über die Streaming Availability API belegt).
Der Knopf las den Briefkasten, glich aber über die Nummer allein ab: Die Meldung
von **S2** E26 vom 22.08. machte S1 E26 zu „✓ geprüft". Nachgesehen im
Briefkasten war S1 E26 nie gemeldet. Daniel hatte es gleich gesagt („laut auftrag
müsste e26 erneut gemeldet werden"), und seine Vorgabe danach war: „zustände
sind schließlich nur: gemeldet (+datum wann zuletzt), zu melden, erneut melden …
pro episode … single source of truth".

Seit 4.19.2 gilt:

| Quelle | sagt | wo |
|---|---|---|
| Briefkasten | gemeldet, je Folge mit Datum und Kennung | `?gemeldet=` → `paare[].am`, `.folge` |
| Prüfliste | zu melden · erneut · belegt (+ Datum eines Handbelegs) | `zustand`, `am`, `seit` je Eintrag |

`folgeZustand()` in `melder.js` führt beides zu **einem** Zustand je Folge
zusammen, und Dialog, Knopf und Durchlauf lesen nur diese Funktion. Eine
Stichprobe meldet jede abgeleitete Folge einzeln (`randMelden()`), sie ist im
Briefkasten also eine Meldung wie jede andere und braucht keinen Sonderfall.

**Die Prüffrage, die den Fehler verhindert hätte:** *Woher nimmt diese Anzeige
ihren Stand — und nimmt die Anzeige daneben ihn von derselben Stelle?* Zwei
Anzeigen desselben Sachverhalts mit zwei Leitungen laufen auseinander, sobald
eine der Leitungen einen Sonderfall anders behandelt.

Bild dazu: `npm run check:netflix-dialog` rechnet die Zustände mit den echten
Funktionen gegen die ausgelieferte Liste und zeichnet den Dialog.
