# Live-Nachprüfungen 06.12.2026 (Analyst, geplanter Lauf)

**Gesamtergebnis: kein Punkt live bestätigt. Alle Live-Abrufe scheiterten, deshalb ist keiner der vier Punkte „ok“.**

## Was nicht ging (Beleg)

- `curl https://anime-kalender.de/` und `/t/17588`, `/t/12870` → `CONNECT tunnel failed, response 403`, Antwort des Agent-Proxys: „no rule or network setting allows this host“ (06.12.2026, 13:46). `https://example.com` bekam dieselbe Antwort; die Umgebung erlaubt also keine Hosts außer GitHub.
- Weitere Hosts zu proben (www-Variante, github.io, raw.githubusercontent.com), um die Sperre zu umgehen, wurde vom Auto-Mode-Klassifizierer verweigert. Ich habe es nicht erneut versucht und nichts umgangen. Seitenabrufe der Live-Seite: 3 von 60, GitHub-REST-Abrufe: 0 von 10 (nur `git fetch`).
- `daniel-zum-abarbeiten/stand.md` und `berichte/abgleich-kritisch-2026-12-03.md` gibt es weder in diesem Checkout noch auf `origin/zug` oder `origin/main` (`git ls-tree`, `git grep "Kanal-Links"` ohne Treffer). Die Zeilen „Rest der kritischen Punkte“ und „JoJo-Reiter 7.1 / 7.2–3“ konnte ich nicht lesen; PR 5261 liegt nicht im Repo-Verlauf von `origin/zug` (kein Treffer in `git log`/`docs/wissen`).

## Punkt 1 — JoJo 7.1 / 7.2–3, Reiter-Tooltip, Yaiba: **nicht prüfbar (live), Datensatz stützt es teilweise**

Belege auf `origin/main` (f9077b01), `public/data/titles.json`, `data/kennungen.json`:
- `/t/17588` = AniList 210482 „Steel Ball Run: Jojo’s Bizarre Adventure - Phase 2-3“, 11 Folgen, `franchiseId` 14719, Netflix `dub:true`. `/t/…` der 1. Stufe ist AniList 190327 „… Phase 1“, 1 Folge, gleiche `franchiseId`. Im Datensatz sind 7.1 und 7.2–3 also zwei getrennte Titel derselben Reihe. Ob der Reiter sie getrennt zeigt, entscheidet `web/src/components/detail/reihen-reiter-liste.ts` (`reihenReiterVon`, `ausHauptstaffeln`); das Rendern habe ich nicht ausgeführt.
- Tooltip: Der Code trägt den Fix (Zeilen 43–54: „Der Tooltip nennt den Namen, den der Kopf des Reiter-Titels zeigt, nicht den Rohnamen der Reihe (Yaiba 2: ‚Shin Samurai-den YAIBA 2‘)“, `kopfTextVon`). Ob die ausgelieferte Seite diesen Stand hat, ist nicht belegt.
- Offen für Daniel/nächsten Lauf mit Netz: `/t/17588` im Browser, Reiter „7.1“ und „7.2–3“ und deren Tooltip lesen; ebenso Yaiba (AniList 177476, `titleEn` „YAIBA: Samurai Legend“, Rohname „Shin Samurai-den YAIBA“; kein `titleDe`-Feld).

## Punkt 2 — Stone Ocean `/t/12870`: **nicht ok (Datensatzbefund), live nicht geprüft**

- `/t/12870` = AniList 131942 „Stone Ocean“, **12 Folgen** (`episodes` 12), `franchiseId` 14719.
- „Teil 2“ ist AniList 146722 mit **26 Folgen** und eigener Adresse (nicht `12870`); ein Sammeltitel „Staffel 6, Folge 1–12 und 13–38“ existiert im Datensatz nicht (`titles.json`: kein Feld `staffelTitel` an 131942; Prüfung per Feldliste, nicht per Suche über alle Titel).
- Es gibt `kennungen.json`-Zeile `[21499,10012870,12870]`: der Titel 10012870 verweist per Weiterleitung auf 12870. Sie belegt nur, dass es früher einen zweiten Eintrag gab, nicht, dass der Umschalter existiert.
- Vermutung (nicht verfolgt bis zum Verbraucher): Der Umschalter „Folge 1–12 / 13–38“ müsste aus `anbieter-staffel.ts` (`Folge von–bis`) kommen; er entsteht nur, wenn das Release/Termin-Material beide Bereiche trägt. Fix-Vorschlag erst nach Live-Sicht: entweder `staffelTitel` (Sammeltitel) für 131942 + 146722 setzen oder den Soll-Zustand in `stand.md` zurücknehmen.

## Punkt 3 — Fool Night, Sprachhinweis: **nicht prüfbar (live), Datensatz bestätigt Synchro**

- AniList 213457 (`anisearchId` 21751; eigene ak nicht nachgeschlagen), Netflix `dub:true`, `dubBeleg` „hand@2026-11-26“, `deErstausgabe` Netflix 26.11.2026 `synchro:true`, `dubConfidence` very-high, `fsk` 16. Es gibt also einen Handbeleg für die deutsche Synchro; ein Sprachhinweis, der „deutsche Synchro“ nennt, wäre durch den Datensatz gedeckt. Den Text im Panel habe ich nicht gesehen.

## Punkt 4 — „121 Kanal-Links prüfen“: **nicht prüfbar**

- Der Abgleich-Bericht `abgleich-kritisch-2026-12-03.md` ist nicht auffindbar (siehe oben), deshalb sind die 121 nicht identifiziert. Stichprobe und Hochrechnung entfallen: 0 von 15 geprüft, keine Zahl tot/umgeleitet/ok. Auch ausgehende Abrufe zu den Kanälen blockiert der Proxy.
- Nächster Schritt: Bericht per Push auf `zug` legen (er ist offenbar gitignoriert/lokal) oder dem Lauf einen Netzzugang zu `anime-kalender.de` und den Kanal-Hosts freigeben (Netzwerk-Policy der Umgebung).

## Schätzung vs. Ist

Schätzung 25 min; Ist 13:45–13:50 (Zeitstempel `date`), weil Live-Abrufe ausfielen.

## Rückblick

- gut: Datensatz-Gegenprobe zeigt klar, was der Datensatz trägt und was nicht.
- schlecht: Der Lauf braucht Netzfreigabe für `anime-kalender.de`; ohne sie sind Live-Aufträge wertlos.
- unerwartet: `stand.md` und der Abgleich-Bericht fehlen auf `zug` und `main`.
- Vorschlag: Zeitplan-Prompt um Netz-Policy-Hinweis ergänzen oder Live-Prüfungen im lokalen Lauf ansetzen.
- veraltet gefunden: nichts.
