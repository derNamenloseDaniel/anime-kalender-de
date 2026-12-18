<!-- Fortsetzung von „Wie der Stand geprüft wird, ohne Daniels Rechner“ (Teil 3 von 4), Teil 1: wie-der-stand-geprueft-wird-ohne-daniels-rechner.md -->
Eine Meldung an mich, wenn ein Lauf **erfolgreich** durch ist, gibt es nicht — GitHub meldet nur
Fehler; rote Läufe findet `tools/laeufe-aufraeumen.mjs`. **Discord bekommt keine Laufmeldungen**
(Daniel, 13.10.2026: der News-Kanal lief mit „Bestand … fehlgeschlagen“ voll). In `#news` steht nur
eine Ankündigung, wenn ein großes neues Feature live ist — keine Kleinigkeiten, keine Bugfixes;
gepostet von Hand über `tools/discord-news.sh` (Kanal-ID 1559515427330068592, am 13.10.2026 neu geklont; Webhook-URL in `my_secrets.md`).

### Der stündliche Lauf läuft fünfmal am Tag, nicht vierundzwanzigmal

Gemessen am 03.09.2026 über die letzten zwanzig Läufe von „Stündlich —
Sendezeiten" (`refresh-hourly.yml`, `cron: '23 * * * *'`, heute ohne `cron`, siehe Stunden-Wecker):

    Abstand zwischen zwei Läufen:  min 2,5 h  ·  median 4,7 h  ·  max 8,3 h
    Läufe je Tag:                  5,2 statt 24

Das ist kein Fehler in unserer Konfiguration, sondern GitHubs dokumentiertes
Verhalten: Ein `schedule`-Lauf wird bei Last **verworfen**, nicht nachgeholt, und
öffentliche Repos ohne laufende Zahlung stehen dabei hinten an. Der Name des
Workflows behauptet also etwas, das die Plattform nicht einhalten kann.

**Drei Folgen, die man kennen muss, bevor man eine Zahl glaubt:**

- **Sendezeiten sind bis zu acht Stunden alt.** Wer prüft, ob ein Termin
  eingehalten wurde, misst gegen einen Stand, der einen halben Tag zurückliegen
  kann — nicht gegen „vor einer Stunde".
- **Eine Codeänderung erreicht die Daten ohne Verzug (seit 11.10.2026).** Der Bau
  (`bestand-bauen.yml`) hängt an den Sammel-Läufen und startet zusätzlich bei jedem
  Push auf `main`, der `data/**` (ohne `data/cache/`), `pipeline/**` oder `shared/**`
  berührt (am 10.10. vergingen 25 Minuten zwischen Merge und Baustart). Einen Hand-Anstoß
  braucht es nicht mehr; kurz vor dem Stundenlauf erzeugte er nur einen zweiten Vollbau.
  Sammler-Merges (`GITHUB_TOKEN`) lösen keinen Push-Lauf aus.
- **„Stündlich" in einer Notiz oder einem Footer ist eine falsche Angabe.**
  Richtig ist „mehrmals täglich, im Mittel alle viereinhalb Stunden".

Wer den Takt wirklich braucht, braucht einen anderen Auslöser — einen externen
Anstößer (`repository_dispatch` von einem Dienst, der pünktlich ist) oder einen
Lauf auf eigener Hardware. Solange niemand das gebaut hat, gilt die Zahl oben.
