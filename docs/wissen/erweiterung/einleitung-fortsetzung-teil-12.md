<!-- Fortsetzung von „Einleitung (Fortsetzung)“ (Teil 12 von 14), Teil 1: einleitung-fortsetzung.md -->
### In die Prüfliste kommen Werke, keine Staffeln

Daniel am 28.08.2026: „mach das die prüfliste generell nur hauptserien, filme und
specials prüft, weil sowas wie bungo stray dogs 2, staffel 2 ist … zuordnung
kannst du getrennt von prüfliste machen, ist viel einfacher und unkomplizierter."

Der Anlass war ein Auftrag „Bungo Stray Dogs 2". Die Suche führt zur
**Serienseite**, und die zeigt Staffel 1 — Staffel 2 ließ sich von dort nicht
melden, und beim Wechsel stand am Knopf weiter „Staffel 1 melden", obwohl die
längst gemeldet war. Kein Fehler der Erweiterung: ein Auftrag, der eine
Unterscheidung verlangt, die auf dieser Seite nicht zu treffen ist.

**Aussortiert wird über zwei Signale zusammen**, und beide werden gebraucht:

| Signal | allein zu grob |
|---|---|
| gleiche `franchiseId` | „Digimon Frontier" fiel heraus — eigene Reihe, eigene Prime-Seite |
| Staffelnummer im Namen | „Digimon Adventure 02" und „Mob Psycho 100" tragen auch Ziffern |

Zusammen sind sie eindeutig: dasselbe Werk laut Datensatz **und** ein Name, der
sich selbst als Fortsetzung ausweist. Filme, Specials, OVAs und ONAs sind
ausgenommen — sie haben eigene Seiten und eigene Tonspuren. Gemessen fallen
damit sechs Fortsetzungen heraus; „Bungo Stray Dogs" bleibt, „Bungo Stray Dogs 2"
und „3" gehen, die OVA „Der Einzelgänger" bleibt.

Welche Folge zu welcher Staffel gehört, entscheidet danach der Bau über TMDBs
Folgentitel (`pipeline/fetch-rohfolgen.ts`) — sammeln und zuordnen sind zwei
Arbeiten, und nur die erste passiert im Browser.

### Ein Datenfeld schlägt ein Textmuster — auch beim eigenen Fix

„5 Centimeters per Second" zeigte am 28.08.2026 erst „1 Film melden" und eine
Sekunde später „1 von 3 — Abschnitte selbst öffnen", dann hing es. Der Knopf war
also zuerst richtig.

Anonym nachgemessen nennt der Hydration-Block `entityType: Movie`, vier
Tonspuren, eine Laufzeit — und **kein** `episodeCount`, keine Staffeln. Im
Quelltext steht nirgends „3 Folgen". Die Zahl entsteht erst im **gerenderten**
Text: Der Beschreibungstext spricht von „drei miteinander verbundenen
Kurzfilmen", daneben laufen Empfehlungsleisten. `seitenLage()` liest
`body.innerText` — und was dort nachträglich erscheint, kippte die Erkennung.

Seit 3.82 fragt `istFilmSeite()` deshalb zuerst den Block. Sagt der „Movie" und
nennt Tonspuren, ist es ein Film; der Textweg bleibt Rückfall für Seiten ohne
brauchbaren Block. Dieselbe Messung entlastet auch „Code Geass: Akito the Exiled 5
— OVA": Trotz „OVA" im Namen steht dort `entityType: Movie` mit deutscher
Tonspur — die Vermutung, das Format sei schuld, ist widerlegt.

### Eine Abweichung ist kein Ereignis — daran hing der Staffelwechsel fest

Fünfter Anlauf an demselben Symptom, und diesmal aus einer Messung statt aus
einer Vermutung. Daniels Bericht vom 28.08.2026 (Digimon Adventure, Staffel 2)
trug ein Tagebuch mit siebzehn Einträgen:

    13:57:01  staffelwechsel      ?|1|B0CHHNJJW3  ->  2|1|B0CGXX7FNC
    13:57:05  stand-gekappt       gesamt 50, gelesen 72, weg: 55…78
    13:57:13  wartet-auf-staffel  wartetSeitMs 8010, gesamt 50, gelesen 48
    13:57:25  Bericht             wartetSeitMs 20262, Knopf „Staffel wechselt“

**Was nicht schuld war:** Die Kappungsregel hat sauber gearbeitet — die
durchlaufenden Nummern 55 bis 78 sind weg, 48 von 50 bleiben stehen. Der
naheliegende Verdacht (sie leere den Stand bei jedem Takt) ist damit widerlegt.

**Zwei Regeln hoben einander auf.** `gesamtGeaendertAm` wurde bei jedem Takt
erneuert, weil der Quelltext 54 Folgen nennt und der Zählstand 50. Nach einem
Staffelwechsel ist der Quelltext der der **alten** Staffel (siehe oben) — die
Abweichung ist damit ein Dauerzustand, kein Ereignis. `zahlenStehen` konnte nie
wahr werden; und weil es in der Signatur von `zeichnen()` steht, stieg die
Funktion bei jedem Takt vorzeitig aus. Die Freigabe nach zwölf Sekunden stand
hinter diesem Ausstieg und wurde nie erreicht.

Der Fix ist zweiteilig, und der zweite Teil ist die eigentliche Lehre:

1. Ein Merker (`letzteQuelltextGesamt`) unterscheidet **Abweichung** von
   **Änderung**. Erst wenn der Quelltext eine andere Zahl nennt als beim letzten
   Mal, ist etwas passiert.
2. Die Freigabe steht jetzt selbst in der Signatur (`freigabeReif`).

**Punkt 2 stand als Lehre schon im Code — für die andere Regel.** Der Kommentar
über `zahlenStehen` sagt seit dem 24.08.2026: „Eine Anzeige, die von der Zeit
abhängt, braucht die Zeit in ihrer Signatur." Genau daneben wurde vier Tage
später eine zweite zeitabhängige Regel eingebaut — ohne sie. Eine Regel, die nur
greift, während sich etwas bewegt, greift nie bei Stillstand; und für den ist sie
gedacht.
