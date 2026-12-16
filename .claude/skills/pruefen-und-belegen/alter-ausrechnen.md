# Wie alt etwas ist, wird ausgerechnet

*Teil des Skills `pruefen-und-belegen` (Einstieg: [SKILL.md](SKILL.md)). Wann lesen: bei jeder Aussage über Alter, Abstand oder „wie lange her“.*

## Wie alt etwas ist, wird ausgerechnet — nie gefühlt

Das aktuelle Datum ist die eine Hälfte. Die andere, gefährlichere: **jede Aussage darüber,
wie lange etwas her ist.** Sie fühlt sich nicht wie eine Behauptung an, sondern wie eine
Nebenbemerkung — und rutscht genau deshalb ohne einen einzigen Blick durch.

**Prüffrage, vor dem Absenden:** *Habe ich für diese Zeitangabe zwei Zeitstempel gesehen —
den von jetzt und den von damals?* Wer sie nicht beide nennen kann, schreibt keine
Zeitangabe, sondern lässt sie weg. Eine fehlende Altersangabe hat noch nie jemandem
geschadet.

**Die Regel gilt auch für den einzelnen Zeitstempel, nicht nur für Zeiträume.** Dieser
Abschnitt stand lange nur gegen Aussagen der Art „zwei Stunden alt" — die andere Hälfte
fehlte: **eine Uhrzeit, die etwas datiert, wird gelesen, nie geschätzt.**

Real am 24.08.2026: In die Versionsmarke eines Mockups ging „v5 — 24.08.2026, 15:47", als es
15:45 war. Zwei Minuten in der Zukunft, aus dem Gefühl geschrieben, weil die Zahl ja
„ungefähr stimmt". Daniel hat es sofort bemerkt: *„wieso steht da v5 15:47? das ist in der
zukunft"*.

Das Tückische ist nicht der Fehler, sondern sein Ort. Eine Versionsmarke existiert
**ausschließlich**, um Verlässlichkeit zu behaupten — sie soll die Frage „sehe ich die
richtige Fassung?" beenden. Eine erfundene Zahl darin beantwortet sie falsch und zerstört
genau das Vertrauen, für das sie gebaut wurde. Dasselbe gilt für `checkedAt`-Felder,
Änderungsnotizen, Protokollzeilen und Dateinamen mit Datum.

**Der Griff ist einer:** `date '+%d.%m.%Y, %H:%M'` ausführen und den Wert übernehmen. Er
kostet eine Sekunde. Eine geschätzte Uhrzeit ist von einer gemessenen nicht zu unterscheiden
— bis sie in der Zukunft liegt.

**Warnwörter, bei denen die Regel sicher greift.** Nicht das Prinzip erkennt man beim
Schreiben, sondern diese Wörter:

> „zwei Stunden alt" · „X Minuten/Stunden/Tage alt" · „vor X Minuten" · „gerade eben" ·
> „vorhin" · „eben noch" · „kürzlich" · „frisch" · „seit heute Morgen" · „noch keine
> Stunde her" · „von gestern" · „inzwischen" · „mittlerweile"

Die Liste ist offen — **jede** Formulierung, die eine Dauer oder eine Nähe zur Gegenwart
behauptet, gehört dazu. Die Regel nannte früher nur „gerade eben" und „vor X Minuten", und
genau daran ist sie gescheitert: „zwei Stunden alt" stand in keiner Aufzählung und wurde
deshalb nicht als Behauptung erkannt.

**Der reale Fall, 13.08.2026.** Begründung dafür, ein Release zurückzustellen:
„Version A ist zwei Stunden alt, und für eine reine Layout-Korrektur würde ich Discord nicht
erneut behelligen." Nachgesehen — von Daniel, nicht von mir:

| | |
|---|---|
| behauptet | „zwei Stunden alt" |
| Release real | 12.08.2026, 21:07 UTC = **23:07** Berliner Zeit |
| Zeitpunkt der Behauptung | 13.08.2026, **07:13** |
| tatsächlich | **gut acht Stunden** |

Die Zahl war frei erfunden, aus dem Gefühl heraus, es sei „im selben Gespräch" gewesen.
**Gesprächsnähe ist keine Zeitnähe:** Zwischen zwei Nachrichten kann eine Nacht liegen,
und der Verlauf sieht danach genauso aus wie nach zwei Minuten. Der Verlauf ist als
Zeitquelle unbrauchbar — er kennt nur Reihenfolge, nicht Dauer.

**Die Griffe, zusammen unter fünf Sekunden:**

```bash
date +"%d.%m.%Y %H:%M"                                    # jetzt
gh release view <tag> --json publishedAt --jq .publishedAt # Release (UTC!)
git log -1 --format=%cd --date=format-local:"%d.%m.%Y %H:%M" <ref>   # Commit, lokal
gh run list --limit 1                                      # Workflow-Lauf (UTC!)
```

**Zeitzone mitdenken:** `gh` und die GitHub-API antworten in **UTC**, die Systemuhr läuft in
Berliner Zeit — im Sommer zwei Stunden Unterschied. Wer beide Zahlen unbesehen vergleicht,
verrechnet sich um genau diese zwei Stunden und merkt es nicht.
