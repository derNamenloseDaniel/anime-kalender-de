## Nacht-Merger: PR-Code läuft nur in einer Kapsel (23.12.2026)

**Anlass.** Prüfer-Befund an PR 7831: Das Tor „zug + PR“ führt im Job mit dem Merge-Token Code aus dem PR aus (`npm ci`, Prüfdateien). Die Umgebung des Kindes ohne Token genügt nicht: Unter demselben Benutzer liest es die Umgebung des Mergers in `/proc`, ändert dessen Werkzeuge im Checkout und darf `sudo`. Nachgestellt am Kopf ccaa3ec16: alle vier Angriffe gelangen.

**Wer kann was.** Angreifer ist, wer einen Zweig in dieses Repo pusht und dafür grüne Kette und Prüfer-ok bekommt (auch ein übernommenes Konto oder ein Paket aus `package-lock.json`). Ziel ist das Merge-Token oder ein Eingriff in den Merger, der die nächsten PRs betrifft.

| Weg | Was ihn aufhält (`tools/zug-tests-kapsel.mjs`) |
|---|---|
| Token aus der Umgebung des Mergers | eigener PID-Raum mit eigenem `/proc`, Benutzer nobody (65534) |
| Zugänge aus `.git/config`, Heimatordner, `gh` | Heim, Checkout und Runner-Ordner sind leer überdeckt |
| Werkzeuge, `GITHUB_ENV`, `GITHUB_PATH`, `/opt`, `/usr/share` ändern | ganze Platte nur lesbar; schreibbar sind Werk, dessen `/tmp` und ein leeres Heim |
| `sudo`, setuid-Programme, Docker | `no_new_privs`, keine Gruppen, keine Fähigkeiten, `/run` überdeckt |
| Prozess läuft nach Ende oder Frist weiter | der PID-Raum endet mit der Prüfung, der Kernel beendet alles darin |
| git-Haken oder Pakete für den nächsten Stand hinterlassen | jeder Stand bekommt ein neues Werk; der Merger führt darin nie git aus; Pakete sind nur lesbar |

**Fail closed.** Vor dem ersten PR-Code fährt der Merger eine Selbstprobe in der Kapsel, die jeden dieser Wege versucht. Meldet sie etwas, fehlt `sudo` oder steht die Kapsel nicht, läuft kein PR-Code: „nachziehen“, Grund im Protokoll (`keine Trennung vom Merger (…)`), die Kette ohne Token fährt alles. Ist der Kopf schon ein frischer Nachzug, hat sie das bereits getan; dann ist er mit Warnzeile frei, ohne dass etwas lief. Fiele die Kapsel ganz aus, bekämen 13 der 30 gemessenen PRs einen Nachzug statt einem.

**Was offen bleibt.** Das Netz (`npm ci` und einige Prüfungen brauchen es), Verbrauch von Platte und Speicher (der Job endet nach 20 min) und eine Lücke im Kernel. Ein PR kann sein eigenes Ergebnis fälschen, das kann er in der Kette auch; an andere PRs kommt er nicht.

**Zweiter Nutzer (27.12.2026).** Die Abfahrt des Zugs fährt `npm ci` und die Wächter gesenkter Grenzen in derselben Kapsel ([Abfahrt](zug-abfahrt-gesenkte-grenzen-26-12-2026.md)).

**Handweg.** `pr-mergen.mjs` und `pr-nachrechnen.mjs` nutzen dieselbe Kapsel. Ausnahme ist Windows (Daniels Rechner), dort gibt es sie nicht. Hinnehmbar, weil der Aufruf nichts Neues erlaubt: Hierher kommen nur PRs aus diesem Repo mit grüner Kette und Prüfer-ok (sonst Exit 5), und nach dem Merge holt `git pull` denselben Code in den Hauptordner, dessen Werkzeuge derselbe Benutzer fährt.

**Fallen beim Bau.** Der Runner hat unter `/proc` eine beschreibbare Einhängung (`/proc/sys/fs/binfmt_misc`), die Cloud-Sitzung nicht; die Selbstprobe fand sie in der Kette. Seither fällt das geerbte `/proc` ganz weg, alles andere wird nur lesbar, bevor etwas verdeckt wird, und der Test stellt fremde Einhängungen unter `/proc`, `/sys`, `/mnt` und `/run` nach. Der Übersetzungsspeicher von tsx liegt in `/tmp`: mit frischem `/tmp` je Prüfung schafften es nur 31 von 61 in die Frist, darum gehört `/tmp` zum Werk. Weil Dateien dort nach der Prozessnummer heißen, zählt jede gleichzeitige Kapsel ab einer anderen (`PID_SCHRITT`, 24.12.2026). Und fehlt tsx, ist jede Prüfung rot, auch auf zug allein, und zählte als „schon rot“; jetzt ist das „nicht messbar“.

Test `tools/zug-tests-kapsel.test.mjs`: jeder Angriff einmal ohne Kapsel (muss gelingen) und einmal darin (muss scheitern). Ohne `sudo -n` sagt er, was nicht geprüft wurde, und ist in der Kette rot.
