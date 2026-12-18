<!-- Fortsetzung von „Eine falsche TMDB-Kennung verteilt fremde Wege über den ganzen Titel“ (Teil 5 von 12), Teil 1: eine-falsche-tmdb-kennung-verteilt-fremde-wege-ueber-den.md -->
**Der Probelauf über zehn unserer „unklar"-Adressen zeigt aber auch die Grenze**
(20.09.2026, während Amazon uns gesperrt hatte): Alle zehn `/dp/`-Adressen kamen
als „404 page not found" zurück — und die Gegenprobe über die **Video**-Adresse
derselben ASINs lieferte für zwei von drei volle Seiten (Space Dandy mit 24
Folgentiteln, Anti-Magic Academy mit deutscher Tonspur), für die dritte „Error
fetching content". Zweierlei folgt daraus: Der Befund ist plausibel, denn
`/dp/` ist bei Prime-Titeln regelmäßig tot, während die Video-Seite lebt. Und
**Tavily hat seine eigene Nichtauskunft** — „Error fetching content" ist
dasselbe wie unser `unklar` und darf keinen Befund setzen.

**Die Gegenprobe ist inzwischen gemacht: zehn von zehn** (20.09.2026, 20:55,
nach drei Stunden Ruhe über die freie Leitung). Alle zehn `/dp/`-Adressen
antworteten mit HTTP 404 und 2.299 Zeichen — genau das, was Tavily gemeldet
hatte. Tavilys „404 page not found" ist damit Amazons 404, und der Dienst taugt
als Rückfallebene für Befunde.

**Und die Sperre stoppt nur Amazon (17.09.2026).** Vom GitHub-Runner aus sperrt Amazon
nach wenigen Dutzend Abrufen; der alte Abbruch ließ dadurch zehn Tage lang auch alle
übrigen Anbieter ungeprüft (1.037 fällig, 41 geprüft). Seitdem überspringt der Lauf nach
der Sperre nur die Amazon-Adressen. Amazon selbst liefert Befunde praktisch nur von einer
deutschen Leitung (07.09.: 552 gute von hier, 14.09.: 2 aus der Cloud).

**Die allgemeine Form:** Bei einer Quelle mit Bot-Abwehr ist die erste Frage
nicht „wie schnell darf ich fragen", sondern **„wie viel darf ich in einer
Sitzung fragen"**. Ein Takt schützt vor Überlast, nicht vor einem Kontingent —
und ein Lauf, der nach der Sperre weiterläuft, erzeugt keine Daten, sondern nur
den Anschein von Arbeit.

### Ein Adressbeleg ist kein Sprachbeleg — und hat einen verdrängt

`data/dub-confirmed.yaml` führt zwei Arten von Einträgen, und sie sehen fast
gleich aus:

```yaml
- anilistId: 21856          # Sprachurteil — trägt dub, keine url
  platform: netflix
  dub: false
  note: "Tonspuren: ja|Japanisch [Original], fr|Französisch, … 7 Tonspuren"

- anilistId: 21856          # Adressbeleg — trägt url, kein dub
  platform: netflix
  url: https://www.netflix.com/title/80135674
  note: "Verweis aus Netflix' eigener Staffelliste erschlossen"
```

Solange `loadDubChecks()` beide zu **einem** Eintrag verschmolz, fiel das nicht
auf: Adresse und Urteil landeten in derselben Zeile. Seit der Trennung je
Ausgabe (07.09.2026, wegen Date a Live IV) stehen sie nebeneinander — und
`belegFuer()` wählte nach der Regel „Beleg mit derselben Adresse zuerst". Die
hatte nur der Adressbeleg. Das Urteil kam nie zum Zug.

Fünf Staffeln „My Hero Academia", auf Netflix nachweislich ohne deutsche
Tonspur, standen deshalb weiter im Datensatz.

**Zwei Dinge sind hier gut gegangen, und beide gehören genannt:**

- `check:handbelege` hat es gefunden und den Datenlauf rot gemacht — eine
  Prüfung, die genau ihren Zweck erfüllt hat. Ohne sie wäre der Fehler still
  gewesen.
- Der Fehler entstand aus einem **richtigen** Fix. Die Trennung je Ausgabe war
  nötig; sie hat nur eine zweite Bedeutung derselben Datenstruktur offengelegt.

**Die Lehre:** Wo eine Datei zwei Arten von Zeilen führt, muss jede Auswahl
sagen, welche Art sie meint. `belegFuer()` sucht eine Aussage über den Verweis
und filtert deshalb auf `dub` **oder** `available`. Was der Adressbeleg
beiträgt, wird an anderer Stelle gelesen.

**Und die Sorten sind nicht zwei, sondern drei.** Der erste Anlauf filterte nur
auf `dub` — und warf damit 262 `available: false`-Belege weg, die Verweise
entfernen sollen. Aus sechs Meldungen in `check:handbelege` wurden 268. Beide
Felder sind verschiedene Aussagen („kein deutscher Ton" gegen „dort gibt es gar
nichts"), aber beide sind Aussagen; nur der Adressbeleg ist keine. Wer eine
Sorte benennt, zählt besser einmal durch, wie viele es wirklich gibt.

**Und die allgemeinere:** Ein Feld, das in der Hälfte der Zeilen fehlt,
unterscheidet zwei Sorten — auch wenn niemand sie je benannt hat. Beim nächsten
Umbau derselben Struktur ist die erste Frage: *Welche Sorten liegen hier
eigentlich, und meint dieser Zugriff alle?*
