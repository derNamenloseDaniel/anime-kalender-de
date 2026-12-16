# Abbrechendes Patch-Skript; Schnellweg vor dem langen Weg (1)

*Teil des Skills `pruefen-und-belegen` (Einstieg: [SKILL.md](SKILL.md)). Wann lesen: bei Patch-Skripten und vor langen Läufen.*

## Ein Patch-Skript, das abbricht, hat nichts geschrieben — der Commit läuft trotzdem

Am 26.08.2026 habe ich eine Erweiterungsversion 3.11.0 veröffentlicht, die **die Änderung
nicht enthielt**. Das Patch-Skript prüfte drei Anker, der dritte fehlte, es brach ab — und
`writeFileSync` stand am Ende, wurde also nie erreicht. Der Befehl danach war mit `;` und `&&`
gemischt: Prüfung, Versionsnummer, Commit und Push liefen weiter, als wäre nichts gewesen.

Daniel hätte eine Version geladen, die exakt so aussah wie die vorige. Aufgefallen ist es nur,
weil ich hinterher zufällig nachgesehen habe.

**Drei Griffe, und alle drei sind billig:**

1. **Ein Patch-Skript schreibt zuerst, was es schon hat — oder gar nichts.** Entweder alle
   Anker vorab prüfen und erst dann schreiben, oder nach jeder Ersetzung schreiben. Ein
   Abbruch in der Mitte darf keinen halben Zustand hinterlassen, und ein Abbruch vor dem
   Schreiben darf nicht wie Erfolg aussehen.
2. **Die Kette bricht ab.** `patch && pruefen && commit && push` — mit `&&`, nie mit `;`.
   Ein Semikolon macht aus einer Kette eine Liste, und eine Liste läuft weiter.
3. **Vor jedem Commit wird das Ergebnis geprüft, nicht der Vorgang.** Nicht „das Skript sagte
   ok", sondern: *Steht die Änderung in der Datei?* Ein `grep` auf das neue Muster kostet eine
   Sekunde und ist der einzige Beleg, der zählt.

**Prüffrage vor jedem Commit nach einem Patch-Skript:** *Habe ich die geänderte Stelle
gesehen — oder nur die Erfolgsmeldung des Skripts?*

Dasselbe gilt für die Versionsnummer: Sie hochzuzählen ist ein Versprechen an den, der lädt.
Eine neue Nummer ohne neuen Inhalt ist schlimmer als keine, weil sie das Nachsehen beendet.

## Schnellweg vor dem langen Weg (Daniel, 25.10.2026)

**Anlass:** Crunchyroll-Synchros fehlten im Kalender. Der erste Fix (curated-Einträge) ging durch PR, Bestandsbau (~8 min) und Deploy, mit der Ansage „live gegen 18:20“. Erst die Live-Messung danach zeigte: Eine zweite Sperre (Widerlegung durch das Wochenprogramm) unterdrückte die Termine weiter. Daniel: „es geht nicht, dass du vor 20 min sagst, es wird gefixt, und dann sowas … eine mini-version, die instant zeigt, was rauskommt“.

**Die Regel:** Jeder Fix, dessen Wirkung erst nach einem langen Weg sichtbar wird (Bau, CI, Deploy, Datenlauf, App-Store), wird vorher über einen **Schnellweg** belegt: in Sekunden, am Endergebnis, nicht an der Zwischenstelle, die ich geändert habe.
