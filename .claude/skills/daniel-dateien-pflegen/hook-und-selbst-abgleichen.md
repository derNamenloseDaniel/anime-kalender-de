# Hook, Überschriften, Testlinks, erst selbst abgleichen

*Teil des Skills `daniel-dateien-pflegen` (Einstieg: [SKILL.md](SKILL.md)). Wann lesen: bei der Hook-Meldung und vor jeder Frage an Daniel.*

## Hook
`.claude/hooks/daniel-dateien.mjs` (UserPromptSubmit) meldet Messbares: `stand.md` deutlich älter als die jüngste Arbeit (`mockups/index.html` ändert sich nur bei Mockup-Ereignissen, dafür gibt es die OFFEN- und die Navigator-Prüfung), alter Stempel, abgelaufenes „wartet auf“, „entschieden/erledigt“ unter „Daniel-Todo“, Mockup-Datei ohne Navigator-Eintrag. Meldung → vor der Antwort beheben; dieselbe Meldung kommt je Sitzung nur einmal (Minutenzahlen zählen nicht). Das Urteil bleibt bei mir; bei einem Ereignis wird nachgeführt, auch ohne Meldung.

**Überschriften nie umformulieren (11.10.2026):** Die Mod liest die Abschnitte per Präfix (`## In Arbeit`, `## Als Nächstes (Todo)`, `### Jetzt` …). Zusätze nur hinter dem vollständigen Präfix anhängen; nach jeder Überschriftsänderung die Mod-Zählung prüfen (Arbeitsliste zeigte „Als Nächstes 0“, weil `(Todo;` statt `(Todo)` stand).

**Testlinks zeigen direkt das Ergebnis (Daniel, 11.10.2026 16:18):** Jeder Eintrag unter „Neu und live testbar“ verlinkt die Stelle, an der man die Änderung sofort sieht — bei Titeländerungen das Detail-Panel eines Beispieltitels, bei Filtern die Ansicht mit gesetztem Filter, nie bloß die Startseite oder „Kalender“. Jeder Link wird vor dem Eintragen live geöffnet und geprüft (Panel zeigt den Titel, nicht „keine Metadaten“). **Den Link baut `node tools/testlink.mjs <Titel> [--ansicht woche|datenbank] [--datum JJJJ-MM-TT]`** (Repo anime-kalender-de) und gibt ihn nur aus, wenn das Panel den Titel zeigt: Die Seite kennt seit 05.10.2026 nur die eigene Kennung `ak`, nicht die AniList-Kennung aus `public/data` (`?t=20464` ist Fehlbau, Haikyu!! = `?t=7031`) — nie von Hand bauen. Auch ein Link `/t/<Nummer>/` kommt nur aus `tools/testlink.mjs`, nie von Hand: HTTP 200 genügt nicht, `/t/21/` ist Evangelion, nicht One Piece (24.12.2026).

**Mockup-Links (Daniel, 11.10.2026 17:29):** Ein Link auf eine Mockup-Variante hat die Form `https://daniel-mockups.pages.dev/mockups/<projekt>/#<ordner>/<datei-ohne-.html>#<variante>`, z. B. `…/mockups/anime-kalender-de/#panel-gestaltung/panel-gestaltung#v2` — der Navigator öffnet so das Mockup in seinem Rahmen. Der direkte Dateipfad (`…/panel-gestaltung/panel-gestaltung`) zeigt das Mockup ohne Navigator und ist falsch.

## Erst selbst abgleichen, dann fragen (Daniel, 11.10.2026)

Eine Liste „gehört das zusammen?“ geht erst an Daniel, wenn ein Agent alle abrufbaren Merkmale verglichen hat: Tagesdatum, Folgenzahl, Folgenlänge, alle Titelvarianten samt markanter Namensteile, Fremdkennungen. Stimmen diese überein oder widerlegt eines das Paar, entscheidet der Agent selbst; je verbleibender Zeile steht das fehlende Merkmal. Anlass: 18 „unklare“ Katalogpaare, das letzte (gleiches Datum, gleiche Folgen und Länge, beide „Cosmos in the Lostbelt“) war eindeutig.

**Patch-Skripte an `stand.md` (18.10.2026):** Jeder Filter gilt nur zwischen der eigenen `## `-Überschrift und der nächsten, nie über die ganze Datei; das Skript gibt die entfernten Zeilen aus und bricht ab, wenn eine aus einem anderen Abschnitt stammt (ein Datumsfilter für „Neu und live testbar“ nahm 20 Zeilen aus „In Pipeline“ mit, aus `~/.claude/file-history` zurückgeholt).

**Auslagern heißt nur Erledigtes (18.10.2026):** Wer `stand.md` kürzt, verschiebt nur Abgeschlossenes in Berichte; eine offene Sache (PR, Auflage, Auftrag) bleibt als Zeile mit Link stehen, notfalls einzeilig. Jeder offene PR braucht eine Zeile mit `pull/N`; der Hook `daniel-dateien.mjs` gleicht das mit `gh pr list` ab. Anlass: Ein ausgelagerter In-Arbeit-Kopf machte 14 PRs unsichtbar, darunter Daniels Kachelrand-Auftrag, der 24 h lag.

**Daniels Fehlermeldung nie nach „Als Nächstes“ (24.10.2026):** Zwei Meldungen (Netflix-Zahl, Beyblade-Regionssperre 21.10.) lagen Tage in „Als Nächstes“ bzw. nirgends, Daniel hielt sie für gefixt. Eine Fehlermeldung von Daniel kommt als 🔴-Zeile nach „In Arbeit“ mit Datum seiner Meldung und bleibt dort, bis ein PR gemergt und live gemessen ist.
