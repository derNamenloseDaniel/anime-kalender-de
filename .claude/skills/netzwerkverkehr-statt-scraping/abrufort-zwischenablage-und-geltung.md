# Abrufort, Zwischenablage, was trotzdem gilt

*Teil des Skills `netzwerkverkehr-statt-scraping` (Einstieg: [SKILL.md](SKILL.md)). Wann lesen: beim Festlegen, von wo abgerufen wird, und beim Übergeben von Ergebnissen.*

## Von wo abgerufen wird, ist Teil der Frage

Eine Schnittstelle antwortet nicht der Welt, sondern **dem Anrufer** — und der steht irgendwo.
Bei Streamingdiensten, Shops, Preisseiten und allem mit Lizenzen ist die Region kein Detail,
sondern die halbe Antwort.

**Cloud-Läufe stehen fast immer in den USA.** GitHub-Runner, die meisten CI-Dienste, viele
Funktionslaufzeiten. Wer von dort abruft und die Antwort für die eigene Region hält, misst das
falsche Land — und merkt es nicht, weil die Daten vollständig und plausibel aussehen.

Real am 21./22.08.2026: Ein Lauf las 693 Crunchyroll-Serien über die Content-API und schrieb
die Rohantworten mit. Jede einzelne trug `eligible_region: "US"` — 1.655 geprüfte Folgen, keine
Ausnahme. Aufgefallen ist es erst, als ein Mensch zwei Befunde von Hand nachprüfte: eine Serie,
die laut Antwort keine deutsche Tonspur hat, hatte in Deutschland 277 deutsche Folgen; eine
andere lieferte vollständige Daten, während die deutsche Seite „nicht mehr verfügbar" zeigte.

**Die beiden Richtungen sind unterschiedlich verlässlich**, und das ist die brauchbare
Faustregel:

| | aus fremder Region |
|---|---|
| „Es gibt X" | oft trotzdem gültig — Objektlisten sind meist global |
| „Es gibt X nicht" | **wertlos** — es kann am Katalog der Region liegen |

**Prüfgriff, bevor die erste Zeile ausgewertet wird:** In der Rohantwort nach `region`,
`eligible_region`, `country`, `locale`, `market`, `geo` suchen. Steht dort etwas anderes als
erwartet, ist die Messung eine andere als die geplante. Und `locale=de-DE` in der Adresse regelt
in aller Regel nur die **Sprache der Texte**, nicht den Katalog — der hängt an der IP.

**Wege zur richtigen Region**, in der Reihenfolge, in der man sie prüfen sollte: ein
Regionsparameter der Schnittstelle selbst; ein angemeldeter Zugang, dessen Konto die Region
trägt; ein Lauf vom eigenen Rechner; zuletzt ein Proxy. Geht keiner davon, wird die Auswertung
auf die belastbare Richtung beschränkt — und das gehört dokumentiert, nicht stillschweigend
angenommen.

## Ergebnisse in die Zwischenablage: nicht aus einem Promise heraus

`copy(...)` in den DevTools und `navigator.clipboard.writeText(...)` verlangen einen
**Benutzerkontext**. Steht der Aufruf am Ende einer Promise-Kette, ist dieser Kontext verbraucht:
Die Konsole zeigt `Promise {<pending>}`, das Ergebnis erscheint später — und die Zwischenablage
bleibt leer. Real am 22.08.2026, zweimal hintereinander; Daniel musste beide Ausgaben von Hand
herauskopieren.

**Der Weg, der trägt** (Daniels Vorschlag, 22.08.2026): ein Eingabefeld auf der Seite, das der
Skriptlauf füllt. Auf dessen `input`-Ereignis hört ein Handler, der **synchron** kopiert — dort
gilt der Benutzerkontext wieder.

```js
const feld = Object.assign(document.createElement('textarea'), {
  style: 'position:fixed;left:-9999px',
})
feld.addEventListener('input', () => {
  feld.select()
  document.execCommand('copy')   // synchron, deshalb erlaubt
  feld.remove()
})
document.body.appendChild(feld)

holeDaten().then((ergebnis) => {
  feld.value = JSON.stringify(ergebnis, null, 1)
  feld.dispatchEvent(new Event('input'))
  console.log(feld.value)        // zusätzlich, falls doch etwas klemmt
})
```

**Immer zusätzlich `console.log`.** Was in der Zwischenablage landet, sieht niemand; was in der
Konsole steht, lässt sich notfalls markieren.

## Was trotzdem gilt

- **`robots.txt` gilt auch für die Schnittstelle.** Sie ist Teil derselben Seite. Prüfen, ob
  der Pfad gesperrt ist — bei Crunchyroll waren `/content/` und `/auth/` frei, Suche, Konto
  und Bezahlseiten nicht.
- **Die Taktung bleibt rücksichtsvoll.** Dass ein Abruf jetzt 200 Millisekunden dauert, ist
  kein Grund, mit voller Geschwindigkeit über tausend Adressen zu fahren.
- **Rohantworten archivieren.** Bei JSON gilt das doppelt: Es sind alle Felder da, auch die
  heute ungenutzten. Ein später gebrauchtes Feld ist dann eine Änderung am Parser statt eines
  zweiten Laufs.
- **Der alte Weg bleibt als Rückfallebene** hinter einem Schalter. Eine undokumentierte
  Schnittstelle kann sich ohne Ankündigung ändern.
