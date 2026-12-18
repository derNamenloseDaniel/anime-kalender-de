## Ein geklärter roter Lauf wird entfernt

Daniel am 24.08.2026: „du hast die läufe im status geprüft, warum sind die immer noch sichtbar.
wenn die geprüft wurden, können die dort entfernt werden, sonst bekomme ich einen falschen
eindruck."

**Und dasselbe gilt für den Pull Request, den der Reparatur-Lauf dazu aufmacht.** Am
02.09.2026 wurde ein Bau rot (Slug-Kappung), `claude-reparatur.yml` sprang an und öffnete
PR #43 — mit demselben Fix, den ich fünf Minuten später von Hand auf `main` gebracht habe,
Zeile für Zeile. In Daniels Statusanzeige stand daraufhin **„WARTET AUF DICH — 1 OFFENER
PULL REQUEST"**, und seine Frage war die richtige: „warum steht wartet auf dich, was soll ich
tun". Nichts — die Sache war behoben, bevor er sie ansehen konnte.

**Wer einen roten Lauf selbst behebt, sieht im selben Zug nach, ob der Reparatur-Lauf schon
einen PR dazu aufgemacht hat**, und schließt ihn mit einem Satz, warum er überholt ist:

```bash
gh pr list --repo derNamenloseDaniel/anime-kalender-de
gh pr close <nr> --repo derNamenloseDaniel/anime-kalender-de --delete-branch --comment "<warum überholt>"
```

Der Reparatur-Lauf ist nicht falsch gebaut — dass er einen PR öffnet statt zu pushen, ist
genau richtig. Falsch ist nur, ihn stehen zu lassen: Eine Anzeige, die zur Handlung auffordert,
wo es nichts zu tun gibt, ist derselbe Fehler wie ein roter Lauf, der längst geklärt ist.

Die Liste der Läufe ist eine **Statusanzeige**, kein Archiv. Steht dort ein rotes Kreuz, heißt
das „hier ist etwas zu tun" — und wenn nichts mehr zu tun ist, lügt es.

Also: Sobald ein roter Lauf **geprüft und die Ursache behoben oder festgehalten** ist, wird er
gelöscht:

```bash
gh run delete <id> --repo derNamenloseDaniel/anime-kalender-de
```

**Erst prüfen, dann löschen — nie umgekehrt.** Was in dem Lauf stand, ist danach weg; die
Erkenntnis daraus muss vorher woanders stehen, in einem Commit, in `status.md` oder hier. Am
24.08.2026 waren es drei: ein AniList-Ausfall, ein Typfehler von mir und ein abgebrochener
Seitenaufruf bei Crunchyroll. Alle drei sind behoben und beschrieben; die Läufe selbst brauchte
niemand mehr.

**Und das GitHub-Löschen ist nur die Hälfte.** Daniels Laufstatus-App liest den Worker, nicht
GitHub — dort bleibt ein Lauf mit `zustand: 'fehler'` stehen, bis ihn jemand ausdrücklich
abnimmt. Das ist so gebaut und richtig so: Ein roter Lauf, der von selbst verschwindet, ist
schlimmer als keine Anzeige. Nur muss die Abnahme dann auch passieren.

```bash
curl -X POST https://newsletter.animekalender.workers.dev/lauf \
  -H "Content-Type: application/json" -H "X-Lauf-Token: <LAUF_TOKEN>" \
  -d '{"lauf_id":"<id>","zustand":"erledigt","notiz":"<warum geklärt>"}'
```

Am 25.08.2026 standen dort **elf** rote Läufe, der älteste 13 Stunden alt — alle längst
behoben, jeder mit Commit. Daniel: „räum die status app auf, warum so viele rote läufe, gab es
kein erfolgreichen deploy?" Es gab einen, zwanzig Minuten vorher; er war nur nicht zu sehen.

**Die Regel gehört an den Fix, nicht an eine Aufräumrunde:** Wer einen roten Lauf behebt,
nimmt ihn im selben Zug ab. Sonst sammelt sich eine Anzeige, die etwas anderes sagt als der
Zustand — und dann ist sie wertlos, obwohl jede einzelne Zeile einmal stimmte.
**Und weil ein Vorsatz das zweimal nicht getragen hat, gibt es jetzt ein Werkzeug.** Am
25.08.2026 musste Daniel dieselbe Aufräumung **zweimal an einem Tag** anmahnen — vormittags
elf rote Läufe, nachmittags zehn: „räum die status app auf, furchtbar diese ganzen roten läufe
die ich da sehe." Danach die Verschärfung: „räum immer auf, wenn du bereits drüber geschaut
hast."

```
LAUF_TOKEN=… node tools/laeufe-aufraeumen.mjs [--auch-github]
```
**Seit 18.10.2026 meldet es auch `ROT im Verlauf: <Art>`:** Die App-Liste führt seit 28.09. nur noch laufende Läufe, ein roter Lauf steht nur im `verlauf`; „0 rot“ allein sagte elf Stunden lang nichts (Bestandsbau rot seit 17.10. 22:07 UTC).
