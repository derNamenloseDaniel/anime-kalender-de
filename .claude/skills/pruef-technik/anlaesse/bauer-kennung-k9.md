### bauer: Kennung K9

- [B78.1] **K9 Oberfläche:** Bilder mit dem schlimmsten Fall (längster Wert, meiste Chips), 360 px, beide Themen; Überlagerungen mit Trefferprobe (`elementFromPoint`), CSS-Reihenfolge im gebauten CSS; eine Entscheidung von Anzeige und Handlung hat genau eine Funktion.
- [B78.2] Handy-Emulation immer mit `isMobile` und `hasTouch` (sonst zählt sie als Mausgerät: Bildlaufleiste, Hover); Layoutsprünge mit sichtbarer Leiste messen (`ignoreDefaultArgs: ['--hide-scrollbars']`, 18.10.2026).
- [B78.3] Bekommt eine Kachel Rand oder Rundung: Pixelmessung von Unterkante und Ecken (auch die Zeile unter dem letzten Element), hell und dunkel, 360 px (PR 1452); ein neues Bauteil braucht eine eigene Messzeile in `PR-Aussehen` (`ansicht-bild.mjs`), Wegwerfskripte zählen nicht (2334, 29.10.2026).
- [B78.4] Bei Bruchhöhen (113,5 px) fällt eine Randlinie zwischen zwei Pixelzeilen — die Zeile mit dem größten Abstand zum Grund suchen, nie eine feste Zeile (2334).
- [B78.5] Liegt etwas über einer Kachel (Abzeichen, Badge), gilt dieselbe Pixelmessung, und zwar für dieselbe Kachel mit und ohne das Element; Vorbild `tools/ansicht-abzeichen.mjs` (29.10.2026, PR 2366).
- [B78.6] Vor jeder Oberflächenänderung `grep -rn "<Bauteil oder Klasse>" tools/*.mjs` auf Playwright-Leser fahren und deren Klickpfad mitziehen (29.10.2026, PR 2371: `such-chip-messen.mjs` fand den Chip nach dem Umbau nicht mehr); ebenso `grep -rn "<alte Klassenfolge>" pipeline/check-*.ts` auf Quelltextprüfungen und die Treffer lokal fahren, z.
- [B78.7] B. `npx tsx pipeline/check-logic.ts` (Lehre 170, PR 4391).
- [B78.8] Vor jeder Messung mit Aussehen-Werkzeugen im eigenen Worktree frisch bauen — ein fremdes `dist` (Hauptordner) kann Wochen alt sein und zeigt den Fehler nicht (14.11.2026, PR 3834: erste Messung lief gegen ein `dist` vom 11.10.).
- [B78.9] Geänderte geteilte Klassenkonstante (z.
- [B78.10] B. `MERKEN_ZEILE_KNOPF`): jeden Aufrufer im Bild zeigen, nicht nur den Anlassfall (Lehre 169).

### bauer: Kennung K10

- [B79] **K10 Auftrag:** Vor dem Bauen prüfen: gibt es das schon (offene PRs, main, Docs), widerspricht der Auftrag einer Doku-Regel (melden, nicht bauen), sind Kennungen mit Quelle genannt (aniSearch/AniList/MAL), stimmen die Prämissen an der Datei selbst (baut Code auf einem Beleg auf, zuerst die geladene Belegzeile des echten Titels ausgeben, Lehre 137, 17.11.2026), braucht der Auftrag eine Meldungskopie (der Bauer hat kein LAUF_TOKEN; `tools/worker-*.ts` für Dateien, die `worker/src` einbinden). Fehlermeldung von Daniel: Bericht nennt Ursache, Klasse (gemessen), dauerhaften Fix, Wächter mit Mutationsprobe plus Lehre-Zeile, einführenden PR samt Grund (Skill `korrektur-schaerft-die-regel` 4c). Bei „erschien nicht“-Fehlern zuerst: welche Quelle belegt das Erscheinen schon, die der Lauf nicht liest (26.10.2026, `crunchyroll-neu` las nur die Widerlegung).

### bauer: Kennung K11

- [B80] **K11 Runden:** Auflagen aus R1 vollständig und einzeln (auch aus allen Kommentaren „Prüfer Runde N: ändern“ und vom CI-Prüfer; fehlt eine Nummer im Auftrag, `gh pr view <PR> --json comments` lesen und melden; Lehre 144, 18.11.2026) mit der Ausgabe ihrer Abnahmeprobe als `A1`…`An` abhaken, so wenig neue Zeilen wie möglich; Mutationen des Prüfers zuerst auf dem alten, dann auf dem neuen Kopf, danach alle der Vorrunden erneut. Vor dem Nachtrag: selbst genannte Lücken schließen oder gleichwertig begründen, eigenen Testcode mitmutieren, `gh pr view <N> --json mergeable` (CONFLICTING: erst main hineinmergen; `merge=union` wendet GitHub nicht an), CI-Zeile des neuen Kopfs zitieren; Funde, die der Prüfer nicht hatte, als „**Prüfer-Lücke:**“ (Datei:Zeile, Klasse, welche Probe sie gefunden hätte). Ändert ein Commit die Auslegung (Grenzwert, Geltungsbereich, Feldbedeutung), kommt im selben Push ein Nachtrag, der den neuen Stand vollständig beschreibt (18.10.2026: Beschreibung zwei Umbauten zurück, R3 „ändern“ nur deswegen).
