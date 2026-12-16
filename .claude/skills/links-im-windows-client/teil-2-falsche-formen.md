# Dateilinks im Claude-Windows-Client — Die drei Formen, die nicht funktionieren

Teil 2 von 4 des Skills `links-im-windows-client`; Einstieg: [SKILL.md](SKILL.md).

## Die drei Formen, die nicht funktionieren

1. **Spitze Klammern — nie.** Weder die Autolink-Form `<https://example.com>` noch eine in
   spitze Klammern gekapselte Zieladresse `[Datei](<pfad mit leerzeichen>)` wird klickbar
   dargestellt; beides landet als reiner Text. Das gilt auch, wenn die Adresse für sich schon
   lesbar wäre.
2. **Leerzeichen roh im Pfad.** Ein Ordner wie `mein projekt` bricht den Link still ab —
   prozentkodieren (`%20`).
3. **Relative Pfade — niemals, in keinem Kontext.** Das ist seit dem 21.08.2026 keine
   Vorsichtsmaßnahme mehr, sondern zweimal belegt, und zwar mit **zwei verschiedenen**
   Fehlerbildern:

   - **08.08.2026:** `[datei](mein%20projekt/status.md)` wurde gar nicht erst klickbar
     dargestellt. Eine frühere Fassung dieser Regel hatte die Form für „geprüft" erklärt — die
     Prüfung hatte die Darstellung bestätigt, nicht den Klick.
   - **21.08.2026:** `data/dub-batches.md` war klickbar, führte aber ins Leere: „Diese Datei
     konnte nicht gelesen werden … oder sie befindet sich außerhalb des Arbeitsverzeichnisses."
     Die Datei existierte und war committet, nur eben in einem **Unterordner** des
     Arbeitsverzeichnisses (siehe Abschnitt oben).

   Daniels Anweisung dazu (21.08.2026): „mach die links immer absolut, nie relative, so wird
   das immer in jedem kontext verhindert." Es gibt also keinen Fall mehr, in dem ein relativer
   Link probiert wird — auch nicht, wenn er im aktuellen Ordner zufällig aufginge.

**Und das gilt auch gegen die Anweisung des Clients.** Der Claude-Code-Client hängt seinem
Systemprompt diesen Absatz an — er stammt nicht von Daniel:

> When referencing files in your responses, format them as markdown links so the user can
> click to open them. **Use the path relative to the working directory as the href**, with an
> optional `:line` suffix. Examples: `[foo.ts](src/utils/foo.ts)`,
> `[Bar.tsx:42](app/components/Bar.tsx:42)`

Genau dieser Anweisung bin ich am 21.08.2026 gefolgt, und genau daraus entstand der tote Link.
Sie ist nicht falsch gemeint — sie setzt nur voraus, dass das Arbeitsverzeichnis der Ordner
ist, in dem die Datei liegt. Bei Daniel ist es `C:\code\ai`, und jedes Projekt liegt eine Ebene
tiefer.

Daniels Regel gewinnt: Sie ist an seinem Gerät geprüft und die einzige, die in jedem Kontext
trägt. Wo beide sich widersprechen, gilt `file:///`.

Ein absoluter Windows-Pfad **ohne** `file:///` (`C:\code\…`) ist ebenfalls nicht klickbar.
