# Schritt 4 und Abschluss: Arbeitsquellen, Rückfragegrenzen, Melden, Beenden

*Teil des Skills `autonomer-modus` (Einstieg: [SKILL.md](SKILL.md)). Wann lesen: wenn die Liste leer ist, vor heiklen Handlungen und zum Abschluss.*

## Schritt 4 — woher die Arbeit kommt, wenn die Liste leer ist

Der Auftrag lautet „entscheide selbst, was dem Projekt am meisten hilft". Eine leere Liste ist
deshalb **kein** Grund aufzuhören, sondern der Anfang der eigentlichen Arbeit. In dieser
Reihenfolge:

1. **Offene Punkte in `stand.md`**, die auf eine eigene Vorarbeit warten (🟡) — ist die Vorarbeit
   jetzt fertig?
2. **Das Projektziel gegen den Bestand halten.** Die `CLAUDE.md` nennt es; wo klafft die größte
   Lücke, gemessen statt vermutet? So ist am 06.09.2026 die Detektiv-Conan-Lücke gefunden
   worden: 405 deutsche Folgen bei einem Anbieter, im Datensatz kein einziger Weg dorthin.
3. **Dokumentierte Fehlschläge nachmessen.** Was steht als „gescheitert" in `status.md`, und
   gilt der Grund heute noch?
4. **Prüfungen erweitern**, wo eine Regel bisher nur ein Vorsatz ist.
5. **Wissensbestände nachziehen** (`wissen-veraltet-nie`): veraltete Zahlen, erledigte
   Aufgaben, widerlegte Annahmen.

Was dabei entsteht, wird **sofort eingetragen**, nicht nur getan — sonst weiß die nächste
Wachphase nichts davon.

## Was auch im autonomen Modus nicht ohne Rückfrage passiert

Der Modus erweitert den Handlungsspielraum, nicht die Erlaubnisse. Unverändert vorher fragen:

- alles, was **Geld** kostet
- alles, was **nach außen** wirkt (Mails, Veröffentlichungen, fremde Server, Beiträge)
- **schwer Umkehrbares** (Löschungen, Force-Push, Datenverlust)
- das **Umkehren einer getroffenen Entscheidung** — auch einer eigenen, die dokumentiert ist
- **rechtliche Grauzonen** (Abrufe gegen Betreiber, die es untersagen)
- ein **Server**, der einen Port öffnet

Kommt so etwas auf, wird es als 🙋 eingetragen und die Wachphase macht mit etwas anderem
weiter — sie hält nicht an.

## Melden: während der Arbeit still, am Ende belegt

Es gilt weiter „während der Arbeit wird nicht erzählt": Gemeldet wird eine **Erkenntnis** oder
ein **Fehler**, sonst nichts. Eine Wachphase ohne Ergebnis meldet gar nichts und setzt nur den
nächsten Weckruf.

**Am Ende der Endzeit** steht eine Meldung, die zwei Fragen beantwortet: Was ist jetzt anders,
und was soll Daniel damit tun. **Kein Footer** — nie, auch nicht in der Abschlussmeldung (Daniel,
02.10.2026); der Stand steht in `status.md`. Kein Tagebuch der Wachphasen.

## Beenden

Beim Beenden den eigenen Marker `autonomer-modus/<Sitzungs-ID>.txt` löschen (Mod zeigt dann grau). Die Schleife endet, wenn eine dieser Bedingungen eintritt:

- **Die Endzeit ist erreicht** → Abschlussmeldung, dann `CronList` und jeden offenen Wecker per `CronDelete` löschen (danach `CronList` leer).
- **Daniel sagt Stopp** oder gibt einen neuen Auftrag, der den alten ersetzt → Schleife
  beenden, das sagen.
- **Es geht wirklich nicht weiter** — alles Offene hängt an Daniel oder an einem Lauf, der
  erst morgen kommt. Dann wird das gesagt, mit der Liste, und die Schleife endet; sie läuft
  nicht als leere Hülle bis zur Endzeit weiter.

**Abo-Verbrauch (Daniel 04.12.2026, „F172 Regel 40“):** Um 23:30 per `get_usage` den Wochenverbrauch (alle Modelle, %) als Zeile `JJJJ-MM-TT HH:MM · <n> %` in `daniel-zum-abarbeiten/berichte/abo-verbrauch.md` anhängen. Liegt die Woche im Monat nie über 40 %: F-Zeile „kleiner“ (Abo verkleinern?), sonst nur Zeile „behalten“. **Takt (Daniel 13.12.2026):** Die Zeile bekommt die Ausgabe von `node tools/kontingent-takt.mjs <n>` angehängt; über Takt setzt der Dirigent `orchester-sparen` und den Marker `~/.claude/sparmodus.txt` (im Home des Dirigenten), unter Takt löscht er beides. Beim Morgenstart ebenso prüfen (`docs/wissen/cloud-orchester.md`, „Kontingent-Takt“).

Ein neuer Auftrag von Daniel mitten in der Schleife hat **Vorrang**: erst seine Sache, dann
die Schleife fortsetzen. Der Weckruf wird dabei neu gesetzt, sonst endet der Turn mit seiner
Antwort und die Schleife ist tot.

## Die zwei Fehler, gegen die dieser Skill gebaut ist

1. **Der Turn endet ohne Wecker.** Genau das ist am 06.09.2026 passiert: acht Stunden
   Stillstand, obwohl Arbeit dalag. Prüffrage vor dem Absenden **jeder** Antwort im autonomen
   Modus: *Steht ein Weckruf, oder war das gerade das Ende?*
2. **Der Wecker wird gestellt, aber die Endzeit fehlt im Prompt.** Dann wacht die nächste
   Phase ohne Auftrag auf und hält sich für fertig. Die Endzeit gehört in den Text, nicht ins
   Gedächtnis.
