# Sprunghafte Fehler und berechnete Werte

*Teil des Skills `pruefen-und-belegen` (Einstieg: [SKILL.md](SKILL.md)). Wann lesen: bei Fehlern, die mal da sind und mal nicht, und wenn ein berechneter Wert als Beleg dienen soll.*

*Fortsetzung eines Abschnitts aus der alten SKILL.md.*

**Dazu gehört, den Weg dorthin zu ebnen.** Der Skill `befehle-fuer-daniel` sagt, wie ein Befehl
aussehen muss, damit er bei ihm funktioniert; `links-im-windows-client` sagt, wie die Datei
klickbar wird. Ein Messskript, dessen Link ins Leere zeigt, ist keine Messung — auch das ist in
derselben Nacht passiert.

## Ein sprunghafter Fehler ist ein Wettlauf, kein Zustand

**Tritt derselbe Fehler mal auf und mal nicht, ohne dass sich die Daten ändern, wird nicht der
Zustand gemessen, sondern die Geschwindigkeit variiert.** Der Zustand zeigt nur das *Ergebnis*
einer Reihenfolge, nie die Reihenfolge selbst — deshalb findet man dort eine plausible Ursache
nach der anderen, und keine hält.

**Der Griff dauert zwei Durchläufe:** dieselbe Handlung einmal so schnell wie möglich, einmal
mit großzügiger Pause. Unterscheiden sich die Ergebnisse, ist es Timing — und jede
Zustandsanalyse davor war verlorene Zeit.

**Real am 25.08.2026** (`anime-kalender-de`, Browser-Erweiterung auf Prime Video): Beim Wechsel
zwischen Titeln stand mal die richtige Folgenzahl da, mal die des vorigen. Vier Fassungen lang
wurden Ursachen gebaut und verworfen — ein hängender Zustandswert, ein zweiter, ein Vergleich,
der zweimal dieselbe Quelle abfragte. Jede passte zu den Daten, keine hielt. Gefunden hat es
Daniel durch Abwarten: sofort weiterklicken ergab „13 von 24", zwanzig Sekunden warten „24 von
24". Damit war klar, dass die noch laufenden Abrufe des vorigen Titels nach dem Wechsel
antworteten.

**Das gilt auch für die eigene Diagnose.** Ein Diagnosefeld, das den inneren Zustand ausgibt,
ist wertvoll — es hat an diesem Tag zwei echte Fehler gefunden. Aber es beantwortet die Frage
„was ist gerade" und nicht „was kam in welcher Reihenfolge". Wer nur hineinsieht, sucht weiter
am falschen Ort.

**Warnzeichen im eigenen Kopf:** „das war doch eben noch richtig", „nach dem Neuladen ist es
weg", „manchmal hängt es". Alle drei beschreiben eine Reihenfolge.


## Ein berechneter Wert ersetzt kein Hinsehen

**Sobald die Frage „wie sieht das aus" lautet, wird ein Bild erzeugt und angesehen.** Nicht
gemessen, nicht abgeleitet, nicht aus dem Quelltext geschlossen.

Real am 25.08.2026: Daniel meldete unlesbaren Text im hellen Thema. Im Browser-Pane wurde die
Textfarbe gegen den CSS-Hintergrund gemessen — Kontrast 17,8, „lesbar nach WCAG AA" — und der
Fehler für nicht vorhanden erklärt. **Er war da.** Hinter dem Text lag ein Hintergrundbild, das
`getComputedStyle` nicht kennt: Der CSS-Grund war weiß, tatsächlich stand dunkler Text auf
einem hellen Himmel. Daniel musste zweimal widersprechen, bis der Screenshot kam.

**Die Grenze ist scharf zu ziehen:** Ein berechneter Wert ersetzt eine sichtbare Eigenschaft nur
dort, wo er sie **vollständig bestimmt**. Farbe auf einfarbigem Grund — ja. Sobald ein Bild, ein
Verlauf, eine Transparenz, ein `mix-blend-mode`, ein `filter` oder ein überlappendes Element im
Spiel ist, misst man an der Sache vorbei und hält das Ergebnis für einen Beleg.

**Und der Preview-Pane taugt dafür nicht.** Er macht keinen Screenshot, solange er nicht sichtbar
ist („the Browser pane is not displayed, so the page is not compositing frames"), und ob er
sichtbar ist, entscheidet nicht der Agent. **Playwright** läuft headless, liefert immer ein Bild
und kann beide Themen in einem Lauf aufnehmen. Vorgehen und Fallen stehen in
`ai_agent_learnings.md`, Kategorie 4.

**Immer beide Themen nebeneinanderlegen.** Derselbe Fehler war im dunklen Thema unsichtbar: Dort
stand weißer Text auf einem dunklen Verlauf über dem Bild — im hellen war der Text dunkel, der
Verlauf aber derselbe. Wer ein Thema prüft, hat den halben Zustand gesehen.
