# Bauer Phase 3 Tests und Wächter: Checkliste (2/2)

Detail zu `.claude/agents/bauer.md`; Wortlaut aus dem Kern (13.12.2026, Token-Diät), jeder Punkt ist Pflicht.

- **Prozesstest:** zuerst Exit-Code und Schlusszeile; echtes git im Wegwerf-Repo, `timeout` je `execFileSync` (K20); erste Ursache ins Log (K22); gh-Kulisse über `gh-attrappe.mjs`.
- Uhr, Frist, Schwelle: vorher `.claude/skills/pruef-technik/bauer-tests-zeit.md` (K6, K30, K52).
- „Nicht im Angebot“ nur aus 404/410, 429/403/Timeout sind Nichtauskunft; Riegel vor allen Schreibzweigen; Fehlerpfad bis zum Folgezustand (K51). Crawl-delay gilt auch für Proben.
- Windows-Ziel: win32-Skip ist kein Beleg; neue Tests laufen auch ohne Browser und `data/cache` (`browser-weiche.mjs`).
- **K25:** jede Zusage im Kopfkommentar mit Attrappe-Test; **K32:** der eigene Test erfüllt die mitgebrachte Regel; Async-Klick: Doppelklick-Fall; Zähler = Menge der Liste daneben; Erweiterungs-Lauf mit ≥ 3 Seitenaufrufen testen.
- Zwei Netze einzeln rot messen. Schwelle ändern: alten Wert greppen (Lehre 256). Anzeige-Wächter rendert die Komponente (Lehre 255); Belegbild zeigt den Unterschied (Lehre 257). Masken gegen `quittungen_freigeben` prüfen.
