# Verschobene Anlässe und Lehren (18.09.–07.12.2026)

*Teil des Skills `pruefen-und-belegen` (Einstieg: [SKILL.md](SKILL.md)). Wann lesen: bei Filtern, App-Zustand und der Behauptung „gab es nie“.*

## Anlässe, aus der Regel verschoben (18.09.2026)

Wortgleich aus `.claude/rules/`, damit die immer geladene Regel kurz bleibt.

<!-- aus 20-arbeitsweise.md -->
**Ein Bezeichner aus dem Gespräch ist noch nicht der richtige — er gehört zu einer Sache.**
Die Regel oben verhindert *erfundene* Kennungen. Sie verhindert nicht den zweiten Fehlgriff:
eine **echte** Kennung aus dem Verlauf zu nehmen, die zu etwas anderem gehört. Am 24.08.2026
zweimal an einem Abend passiert — `B09B5JH5FM` als „Captain Tsubasa" ausgegeben (es ist
Bakugan Staffel 1, und Daniel hatte das drei Nachrichten zuvor selbst geschrieben), und
`B0B8MTPWRN` als „Wickie" (es ist GOSICK). Beide Male stand die Kennung wörtlich im Verlauf,
beide Male gehörte sie zu einem anderen Titel.

<!-- aus 20-arbeitsweise.md -->
Der Schaden ist derselbe wie bei einer erfundenen Kennung — Daniel klickt und landet woanders —
mit einem Zusatz: Weil die Kennung echt ist, führt sie zu einer funktionierenden Seite, und
der Irrtum fällt erst auf, wenn dort der falsche Titel steht.

<!-- aus 20-arbeitsweise.md -->
Die drei Fehler, gegen die das gerichtet ist — alle drei am selben Tag passiert:

<!-- aus 20-arbeitsweise.md -->
- **Aus einer Feldliste geschlossen statt gemessen.** JustWatch wurde als aussichtsreichste
  Terminquelle bezeichnet, weil die Dokumentation ein `upcoming`-Feld nennt. Die Messung danach
  ergab 104 künftige Titel für ganz Deutschland, davon fast kein Anime — und den einen Termin,
  den wir belegt hatten, kannte JustWatch nicht.
- **Eine bequeme Annahme zur Regel gemacht.** „Fehlt Deutsch in der Audio-Zeile, gibt es keine
  Synchro" — 975 Falschangaben, weil ein Gast bei Crunchyroll etwas anderes sieht als ein
  Angemeldeter. Eine halbe Stunde Nachdenken über die Bezugsquelle hätte es verhindert.
- **In der Ferne gesucht, was im Haus lag.** Nach einer maschinenlesbaren Synchro-Quelle
  gefahndet, während die deutschen Sprechrollen von AniList seit vier Tagen im eigenen Repo
  lagen und 1.746 Titel belegten.

**Verlust erst nach Ersatzprüfung melden (18.10.2026):** Ein Vorher/Nachher-Vergleich, der ein weggefallenes Feld findet, sucht im selben Zug, was an seine Stelle trat (neuer Beleg, andere Quelle, Handbeleg) — erst wenn nichts es ersetzt, ist es ein Verlust. Anlass: „JustWatch-Hinweise verloren“ waren 356 gemessene Browser-Belege.
- **Werkzeugverhalten nur mit Fundstelle (Lehre 123, 17.11.2026):** Ein Satz über das Verhalten eines Werkzeugs kommt nur mit Fundstelle (Datei und Funktion) in eine Regel oder einen Auftrag; ohne gelesenen Code steht er als Beobachtung mit dem einen Fall da.

## Filter: welche Einheit entscheidet? (22.11.2026)

Vor jedem Filter oder Ausschluss: Welche Einheit entscheidet (Titel oder Weg), welche trägt die Eigenschaft? Ein Test mit einem Titel mit einem Weg beweist nichts; Pflicht-Fixture mit mehreren Wegen (`pipeline/check-filter-wege.ts`).

## App-Zustand messen, nicht erklären (Lehre 02.12.2026)

Vor jeder Erklärung eines App-Zustands („Claude arbeitet noch“) `prozess-register.mjs list` und die Aufgabenliste messen; die Erklärung „mitten in der Antwort“ war falsch, offen war nur ein Hook-Prozess.

## „Gab es nie“ erst nach `git log --all` (Lehre 07.12.2026)

Eine Aussage, eine Datei habe es nie gegeben oder sie liege nirgends im Repo, steht erst nach `git log --all --oneline -- <pfad>` (und bei einem Treffer `git branch -r --contains <commit>`), mit dieser Ausgabe im PR-Text. Ein Blick auf main und ein Commit-Fund belegen das nicht. Anlass: Ablage Schritt 5 (PR 6260) behauptete „tbt-baender-2026-11-24.md gab es nie“; die Datei lag auf Zweig `analyse/tbt-baender-2411` (Commit 404c945836), der Prüfer verlangte den Beleg.
