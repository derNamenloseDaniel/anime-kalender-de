# robots.txt ohne Rendering, Prüffrage, vorhandener Weg

*Teil des Skills `netzwerkverkehr-statt-scraping` (Einstieg: [SKILL.md](SKILL.md)). Wann lesen: vor jedem Scraper und beim Prüfen eines schon vorhandenen Abrufs.*

## Gilt robots.txt auch ohne Rendering?

**Ja.** Die Frage kam am 21.08.2026 auf, als der Umstieg vom HTML-Lesen auf die
JSON-Schnittstelle anstand — sie ist berechtigt und die Antwort eindeutig.

`robots.txt` regelt nicht, **wie** abgerufen wird, sondern **wer** abruft. Der Standard
(RFC 9309) spricht von „automatic clients". Ob dahinter ein Headless-Browser mit Rendering
steht, einer ohne, oder ein nacktes `fetch`, kommt darin nicht vor.

Die Trennlinie verläuft woanders: **Sieht ein Mensch eine einzelne Seite an, oder geht ein
Programm systematisch tausend Adressen durch?** Das Zweite ist Crawling, egal mit welcher
Technik.

Praktische Folge — am selben Tag entschieden:

| Ziel | robots.txt | erlaubt? |
|---|---|---|
| Crunchyroll `/content/`, `/auth/` | nicht gesperrt | ja, mit und ohne Rendering |
| Netflix `Disallow: /` | alles gesperrt außer benannten Suchmaschinen | nein — auch ein JSON-Abruf wäre ein Verstoß |

Der Umstieg auf die Schnittstelle ändert an der Rechtslage also **nichts**. Er macht denselben
erlaubten Zugriff nur schneller. Wäre `/content/` gesperrt gewesen, wäre der ganze Weg trotz
hundertfacher Geschwindigkeit zu.

**Und `robots.txt` ist nicht das Ende der Prüfung.** Sie ist der ausgesprochene Wille des
Betreibers; rechtlich bindend sind die Nutzungsbedingungen. Beide werden gelesen, nicht nur
die erste. Die Deutsche Synchronkartei etwa hat keine sperrende `robots.txt`, verbietet
automatisiertes Auslesen aber ausdrücklich in ihren Bedingungen — und ist deshalb aus.

**Feed- und JSON-Pfade nicht raten (12.10.2026):** Erst die Skriptdatei der Seite lesen (ein `fetch(`/`.json`-Aufruf darin nennt die Datenquelle), dann gezielt abrufen — geratene Pfade wie `/feed/`, `/rss.xml` kosten Abrufe am Limit (snowballearth.net: Liste stand in `/en/news/newslist.json`, ein Abruf über dem Limit).

## Prüffrage vor jedem Scraper

**„Woher hat die Seite selbst diese Angabe?"**

Wer sie nicht beantworten kann, hat den Netzwerkverkehr nicht angesehen — und baut
wahrscheinlich gerade etwas Langsameres und Ungenaueres nach, als schon da ist.

## Ein vorhandener Weg wird genauso geprüft wie ein neuer

Diese Regel greift beim **Neubauen** — und genau deshalb hat sie beim
**Weiterbauen** nicht getragen.

Daniel am 25.08.2026, nachdem er die JSON-Antwort selbst im Netzwerk-Tab
gefunden hatte: „warum hast du nicht selbst sowas vorgeschlagen direkt am
anfang, das hätte uns viel arbeit erspart."

Der Ablauf davor: Eine Chrome-Erweiterung las Prime-Video-Seiten über Muster
auf 2,2 Millionen Zeichen Quelltext. Zwei Tage lang wurden daran Fehler
behoben — Abstände zwischen Feldern, Kennungslängen, veraltete Quelltexte,
Wettläufe zwischen Antworten. **Jeder einzelne dieser Fehler existierte nur,
weil überhaupt geparst wurde.** Die Seite selbst holt dieselben Daten als
gültiges JSON, mit allem, was gebraucht wurde: Tonspuren je Folge,
Folgennummer, Zugang, Kennung, Laufzeit, Beschreibung, Altersfreigabe.

**Der Grund, warum die Regel nicht griff, ist banal:** Der Parser war schon da.
Es stand keine Entscheidung „wie holen wir die Daten" an, sondern „warum stimmt
diese Zahl nicht". Und eine Frage nach dem Fehler stellt die Frage nach dem Weg
nicht mehr.

**Die Prüffrage gehört deshalb an den Fehler, nicht an den Anfang:**

> Beim **zweiten** Fehler in derselben Auswertung: *Woher hat die Seite selbst
> diese Angabe — und warum lese ich sie nicht von dort?*

Zwei Fehler in derselben Auswertung sind das Signal. Der erste ist ein Fehler,
der zweite ist ein Hinweis auf den Weg.

Dazu ein Handgriff, der drei Minuten kostet: **die Bitte an den Menschen, den
Netzwerk-Tab zu öffnen und zu sagen, welche Abrufe beim Seitenaufruf laufen.**
Wo eine Messung nur in einer angemeldeten Sitzung möglich ist, wird sie erbeten,
nicht ersetzt — das steht in `pruefen-und-belegen` und gilt hier genauso.

**„Lädt nur per JavaScript“ ist kein Befund (06.11.2026, OFDb):** Bevor ein Bericht eine Quelle so verwirft, steht darin, welches Skript der Seite gelesen und welcher Abruf (JSON/XHR) gesucht wurde. OFDb galt als JS-only; das Such-Skript `quicksearch_filme.min.js` führte zu `quicksearch.php` (JSON), die Detailseiten sind statisches HTML.
