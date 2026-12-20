### pruefer: Kennung K5d

- [P47] **K5d Reihenfolge-Bindung:** Hängt Code an seiner Stelle im Renderbaum („muss hinter allen Bereichen stehen“), verlangt der Prüfer einen Renderlauf-Test mit Treffern im ersten und im letzten Bereich; ein Kommentar sichert nichts (PR 2346, 29.10.2026: nur ein Suchwort hätte die halbe Verschiebung durchgelassen).

### pruefer: Kennung K5e

- [P48] **K5e Titelabgleich-Regeln:** Jede neue oder gelockerte Treffer-Regel (Kern, Kopf, Teilstring) bekommt Pflichtfälle „Film/Spin-off gegen Serienkarte“ (darf nicht „genau“ werden) und „Fortsetzung Teil 2 gegen Teil 1“; nur kurze Köpfe zu prüfen lässt Folgewerke durch (Prüfer 2499, 31.10.2026: Dragon Ball Z gegen „Kampf der Götter“ wurde „genau“). Auch ein exakter Name ohne Auftrag braucht den Pflichtfall „gleicher Name, andere Folgenzahl oder anderes Format“ (Realfilm, Remake, Staffel 1 einer Fortsetzung); „Messpunkte nach N Fällen“ ist kein Schutz, sondern ein Befund (Prüfer 3117, 07.11.2026).

### pruefer: Kennung K5f

- [P49] **K5f Neuer Frame-/Seitenpfad in der Erweiterung:** verlangt einen Takt-Test mit dem vollständig geladenen Skript auf genau dieser Pfadart (z. B. `/s`); ein Test, der die Schrittfunktion direkt ruft, beweist die Verdrahtung nicht (Prüfer 2501, 31.10.2026: Such-Frame startete live nie, `asin()` leer).

### pruefer: Kennung K5g

- [P50] **K5g Neuer Eingang der Knopf-Entscheidung in der Erweiterung (Sperrzweige, `seiteOffen()`):** verlangt Test am ganzen `amazon.js` für zweite Seite desselben Titels ohne Briefkasten-Antwort und Neuladen nach Meldung; neuer Eingang muss in den Stand von `zeichnen()` (`letzterStand`), sonst zeichnet der Takt bei gleichem Stand nicht neu (PR 2557, 31.10.2026).
- [P55] **K5g Keine sichtbaren Fenster:** Gegenproben mit Browser oder Electron laufen headless bzw. außerhalb aller Bildschirme ohne Fokus (Laufstatus-App: `LAUFSTATUS_UNSICHTBAR=1`); ein PR, dessen Test sichtbare Fenster öffnet, bekommt eine Auflage (31.10.2026, Laufstatus-Test über Daniels Video).

### pruefer: Kennung K5h

- [P51] **K5h Klick-Fix an Erweiterungsknöpfen auf fremden Seiten:** verlangt eine Ereignismessung der echten Seite im PR (welche Phase erreicht `click`?) und einen Test, der die Seite nachstellt (Capture-Listener mit `stopPropagation` an document); ein Fix ohne Messung ist Auflage (PR 2763 wirkungslos, Netflix-Profilauswahl, 03.11.2026). Der Test klickt **jeden** Knopf der Ansicht samt Dialogen mit echter Maus in Chromium; der Bauer zählt vorher alle Registrierungen derselben Art (`grep -n "addEventListener('click'" extension/*.js`) — ein Fake-DOM für einen Knopf ist Auflage (PR 2796 ließ Prüfliste und Dialog tot, 05.11.2026).

### pruefer: Kennung K5l

- [P52] **K5l Attrappen gegen echte Dienstausgabe (PR 3827, 14.11.2026):** Attrappen-Werte (gh, API, Fremdskript) werden gegen die echte Ausgabe des Dienstes geprüft, auch den Zwischenzustand (`mergeStateStatus: UNKNOWN`); eine Fixture, die nur den Wunschwert (CLEAN) liefert, ist Auflage. Liest eine Anzeige aus einer gecachten Antwort (Briefkasten, Edge 7200 s), was sie gerade selbst geschrieben hat, braucht der Test eine Attrappe mit der alten Antwort (Lehre 172, PR 4394).

### pruefer: Kennung K5i

- [P53] **K5i „erstmals/endlich/neu“ in News und Kacheln:** fragen, welcher Weg des Titels an diesem Tag schon belegt war (Kauf, anderer Anbieter, Kanal); fehlt ein Testfall „schon kaufbar, später Kanal-Start“, ist das Auflage (PR 2792 Angel’s Egg, 03.11.2026).

### pruefer: Kennung K5j

- [P54] **K5j Zeitpunkt-Funktionen (erschienen, heute, Push):** verlangen Fälle Starttag-Morgen, Starttag-Abend und Folgetag je Veröffentlichungsart (weekly, batch, movie), auch ohne Uhrzeit; fehlt einer, ist das Auflage (PR 2814, Katalogstart „0 von 6“ nur am Starttag, 04.11.2026). Eine neue Zwischenform braucht zusätzlich einen Fall mit mehreren Terminen am selben Weg (früherer Teil schon erschienen) und einen mit künftigem Termin auf anderem Weg (2814 R2).

### pruefer: Kennung K2c

- [P56] **K2c Sperre mit mehreren Lesern:** Verspricht ein PR „der Bau hängt nicht mehr von X ab“ oder „Liste sperrt Y“, zählt nur ein voller Bau (mit/ohne X), keine Simulation einer Einzelfunktion; jeder Leser der gesperrten Daten muss auf dieselbe Quelle zeigen (Prüfer 1613, 19.10.2026: Simulation „459 → 0“, voller Bau 272 → 256). Behauptet ein PR „Restfall 0 im Bestand“, auch alte Stände der Quelldatei aus der Git-Historie dagegenhalten (1598 R3: 0 war 3). Probe: `grep -rn "loadDubChecks\|ladeHandbelege" pipeline/bau` und je Treffer mit Kanal-/Seitenbezug einordnen (1613 R3: `09-7-prime-teilseiten.ts` las am Kanal-Wissen vorbei, erst R3 fand es).
