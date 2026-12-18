## „Alle Folgen anzeigen" lädt jede Staffel einzeln nach — das Menü bleibt vorerst (24.09.2026)

Gemessen mit dem Abrufverlauf aus 4.21.10 an JoJo: Die Ansicht „Alle Folgen anzeigen" lädt jede
Netflix-Staffel über dieselbe `data.videos`-Abfrage wie das Menü, nur alle auf einmal, je
Staffel mit eigener Kennung. Nachgeladen wird beim Scrollen: Beim ersten Versuch kamen
Diamond Is Unbreakable und Stone Ocean mit 30 Folgen an, beim zweiten mit langsamem Scrollen alle
fünf vollständig (26, 48, 39, 39, 38). **Die 30er-Schnitte lagen am Scrollen, nicht an Netflix**
— meine erste Deutung „bricht bei 30 ab" war falsch und stand kurz so in dieser Datei. Andere
Antworten mit Folgen waren nur Empfehlungsleisten (`unifiedEntities`, `playbackEntities`).

Folge für den Durchgang: Die Ansicht liefert alles auf einer Seite, braucht aber vollständiges
Nachladen je Staffel und einen Durchgang über Gruppen statt über die angezeigte Staffel
(`angezeigteFolgenSetzen` wählt heute die sichtbarste Gruppe). Der Menüweg läuft seit 4.21.9;
die Ansicht wird erst gebaut, wenn der Menüweg wieder Probleme macht.

**Und die Staffelzahl hat zwei Zählungen.** Sobald ein Titel einmal gemeldet wurde, liegt
Netflix' Staffelliste in `anbieterStaffeln`, und `staffelnDerGruppe` rechnet in Netflix-Staffeln.
Die Prüfliste rechnet in unseren, solange sie nicht `anbieter-gerechnet` ist. `titelIdFuer()`
übersetzte die Netflix-Zahl über unsere Liste: Stardust Crusaders (Netflix-Staffel 2, 48 Folgen)
bekam die `titelId` unserer Staffel 2, die Folgen 40–48 gehören zu „Battle in Egypt". In diesem
Fall gibt es jetzt keine `titelId` mehr, der Zuordner entscheidet über den Folgentitel.
