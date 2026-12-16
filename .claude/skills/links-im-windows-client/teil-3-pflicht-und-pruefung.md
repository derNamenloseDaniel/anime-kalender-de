# Dateilinks im Claude-Windows-Client — Wann Link Pflicht ist, Web-Links, letzter Blick

Teil 3 von 4 des Skills `links-im-windows-client`; Einstieg: [SKILL.md](SKILL.md).

## Wann ein Link Pflicht ist — nicht nur, wie er aussieht

Der Abschnitt oben beantwortet, *wie* verlinkt wird. Genauso verbindlich ist, *dass* verlinkt wird:

**Jede Aufforderung, bei der Daniel selbst eine Datei oder einen Ordner anfassen soll, enthält den
Link.** Auslösewörter: öffne, klick, schau in, führ aus, leg ab unter, kopier nach, Rechtsklick auf,
„liegt unter". Ein Pfad ohne Link zwingt ihn, den Explorer zu öffnen und sich dorthin zu klicken —
für etwas, das ein einziger Klick erledigt.

**Verlinkt wird das Ziel der Handlung, nicht der genannte Gegenstand.** Genau hier geht es schief:

| Aufforderung | richtig verlinkt |
|---|---|
| „Rechtsklick auf `setup.bat` → Als Administrator ausführen" | der **Ordner** — ein Klick auf die Datei würde sie ausführen, statt das Kontextmenü erreichbar zu machen |
| „schau dir das Protokoll an" | die **Datei** |
| „leg die Bilder hier ab" | der **Ordner** |
| „öffne die Konfiguration im Editor" | die **Datei** |

Faustregel: Soll er die Datei *starten oder lesen*, verlinke die Datei. Soll er *etwas mit ihr tun*
— Kontextmenü, umbenennen, verschieben, etwas danebenlegen —, verlinke den Ordner.

**Und es braucht kein Auslösewort.** Am 23.08.2026 stand am Ende einer Antwort: „Zwei Listen warten
auf dich, wenn du mal Zeit hast: `data/youtube-pruefliste.md` und `data/rtlplus-pruefliste.md`" —
beide als Code gesetzt, keiner als Link. Daniels Reaktion: „youtube pruefliste klick im chat geht
nicht". Er hatte es zu Recht für einen Link gehalten: Der Satz sagt, dass er die Dateien ansehen
soll, nur eben ohne „öffne" davor.

Der Auslöser ist also **die Erwartung, nicht die Formulierung**. Prüffrage vor jedem Dateinamen im
Text: *Soll er da hineinsehen?* Wenn ja, ist es ein Link — auch im Nebensatz, auch im Footer, auch
wenn der Name nur beiläufig fällt.

**Ein Dateiname in Backticks ist die häufigste Falle**, weil er wie eine bewusste Auszeichnung
aussieht. Backticks gehören um Dateien, die er *nicht* anfassen soll — um Code, den ich selbst
bearbeite, oder um einen Pfad, der nur zur Erklärung dasteht.

Ordnerlinks tragen denselben Aufbau, mit Schrägstrich am Ende:
`[Ordner öffnen](file:///C:/code/ai/__assets/diagnose-log/)`

Anlass (14.08.2026): Aufforderung, eine `.bat` als Administrator auszuführen — Pfad im Fließtext,
kein Link. Daniels Ansage: „wenn du von mir willst das ich in explorer gehe und da was tue, dann
erstell im chat ein file link, sodass ich direkt hinspringe ohne umwege."

## Web-Links

Funktionieren normal als `[Text](https://…)`. Keine Sonderbehandlung nötig.

## Warum das eine eigene Regel ist

Ein nicht klickbarer Link sieht in der Antwort völlig in Ordnung aus — der Fehler fällt erst
auf, wenn Daniel darauf klickt und nichts passiert. Deshalb wird die Form nicht „nach Gefühl"
gewählt, sondern immer diese eine benutzt.

Kommt eine neue Form dazu, wird sie **real geklickt**, bevor sie hier steht (siehe Skill
`pruefen-und-belegen`) — die letzte falsche Zusicherung entstand genau dadurch, dass die
Darstellung für den Beweis gehalten wurde.

## Die Prüfung, die wirklich greift: der letzte Blick vor dem Absenden

Diese Regel wird nicht gebrochen, weil sie unbekannt wäre, sondern weil der Client beim
Schreiben in die andere Richtung zieht — seine eigene Anweisung verlangt Pfade **relativ zum
Arbeitsverzeichnis**, und im Schreibfluss gewinnt die Anweisung, die gerade im Kopf ist. Am
21.08.2026 ist genau das zweimal passiert; beim zweiten Mal war Daniels Rückmeldung:
„hast du schon wieder keine absoluten paths benutzt?"

**Deshalb eine mechanische Endkontrolle, kein guter Vorsatz.** Vor dem Absenden jede Antwort
nach `](` durchsehen. Jedes Ziel beginnt mit genau einem von drei Zeichenfolgen:

| beginnt mit | was es ist |
|---|---|
| `http://` oder `https://` | Adresse im Netz — in Ordnung |
| `file:///C:/` | lokale Datei oder Ordner — in Ordnung |
| **alles andere** | **falsch**, zeigt im Client ins Leere |

Ein Ziel wie `data/netflix-von-hand.md`, `./status.md` oder `pipeline/build.ts:42` ist damit
immer ein Fehler — auch wenn es im Terminal klickbar aussieht. Der Client löst es gegen
`C:\code\ai` auf, nicht gegen den Projektordner, und landet in jedem Unterprojekt im Nichts.

**Merksatz:** Ein Link ohne Doppelpunkt-Schrägstrich ist kein Link.
