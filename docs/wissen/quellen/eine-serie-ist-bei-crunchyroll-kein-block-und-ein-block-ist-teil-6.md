<!-- Fortsetzung von „Eine Serie ist bei Crunchyroll kein Block — und ein Block ist kein Beleg über die Serie“ (Teil 6 von 7), Teil 1: eine-serie-ist-bei-crunchyroll-kein-block-und-ein-block-ist.md -->
### ADN antwortet jedem Skript mit 403 — und sein Katalog gibt eine Seite heraus, keinen Katalog

Zwei Messungen vom 06.09.2026, beide gegen eine naheliegende Vermutung.

**Der Fehlercode sagt nichts.** 65 der 135 ADN-Verweise zeigen auf die alte
Domain `animationdigitalnetwork.de/video/<slug>`, und alle antworten mit HTTP
403. Der Schluss „die Adresse ist tot" liegt nahe und ist falsch: Die **neue**
Adresse antwortet genauso. Beide Domains liegen hinter CloudFront, das jeden
Aufruf ohne Browser abweist — selbst `robots.txt` ist nicht lesbar. Was
antwortet, ist die Schnittstelle: `gw.api.animationdigitalnetwork.com/show/<id>`
mit `X-Target-Distribution: de` gibt Titel, Sprachen (`vde`/`vostde`) und die
kanonische Adresse heraus.

**Nachtrag 21.09.2026 — im Browser ist die alte Domain doch tot.** Der 403 sagte
nichts, der Schluss oben stimmt insoweit. Aber Daniel hat den Folgenverweis von
„Sister New Devil Burst" (`animationdigitalnetwork.de/video/…/25604-ova-11`) im
Browser geöffnet: Weiterleitung auf die Startseite. Für ein Skript sind beide
Domains gleich stumm; entscheiden kann das nur ein Browser. Seitdem stellt der Bau
jeden Folgenverweis auf der alten Domain auf die Adresse um, die ADN selbst im
Archiv zu genau dieser Folge ausgibt (`adnFolgenAdresse`), und Slug-Verweise
bekommen ihre Kennung wie bisher über den Katalog oder `data/adn-adressen.yaml`.

**Der Katalog kann einen Film einem fremden Titel zuordnen.** Gemessen am
21.09.2026: 882 („One Piece • Le Film") → AniList 18617 (Girls und Panzer der
Film), 904 → 8184, 924 → 2679. Die drei One-Piece-Filme im Bestand (459, 460,
2107) blieben deshalb auf der alten Domain, bis `adn-adressen.yaml` sie von Hand
bekam — und „Girls und Panzer der Film" trug einen One-Piece-Link, weil beide nur
„film" teilten. Seitdem zählt ein Werkwort (`WERKWOERTER` in `lib/adn.ts`) nicht als
gemeinsamer Name, und der Bau verwirft solche Katalogzuordnungen selbst.

**Und `/show?limit=100` ist keine Katalogabfrage.** Sie liefert 96 Serien und
meldet dabei `total: 252`; über drei Seiten gesammelt sind es 184 eindeutige.
Die Zahl 96 als „der deutsche Katalog" zu lesen, hat am selben Vormittag vier
Serien als „gibt es hier nicht" eingetragen — alle vier existieren, sie standen
nur nicht auf der ersten Seite. Dieselbe Falle wie beim Briefkasten
(`LIMIT 500`, 26.08.2026), diesmal mit einem Feld daneben, das die Wahrheit
sagt.

Der Sammellauf war davon nicht betroffen: `fetchCatalog()` paginiert bis zwei
Seiten nichts Neues mehr bringen und führt den Katalog über Läufe hinweg fort —
der Kommentar dort beschreibt genau dieses Verhalten seit dem 20.08.2026. Wer
also von Hand misst, misst schlechter als der Lauf, wenn er nur eine Seite holt.

**Praktische Folge für Adressen ohne Kennung.** `animationdigitalnetwork.de/video/<slug>`
trägt keine Serienkennung, und der Namensteil ist teils französisch
(`50-nuances-de-gras` für „Plus-Sized Elf", `a-quoi-tu-joues-ayumu`). Damit
findet `beurteileAdnVerweis` nichts im Archiv, und der Verweis bleibt bei
„🇩🇪 ?", obwohl ADN die Antwort je Folge längst geliefert hat. Von 135
ADN-Verweisen bekamen am 06.09.2026 **48 kein Urteil aus dem Archiv** (viele
davon tragen ihr `dub` aus einer anderen Quelle, sichtbar offen waren zwölf),
und 33 dieser 48 gingen allein auf die fehlende Kennung zurück.

Die Kennung wird **nachgeschlagen, nicht gesucht**: Der Katalog trägt je Serie
eine `anisearchId` (dieselbe Zuordnung, aus der die übrigen ADN-Adressen
stammen), und `data/adn-adressen.yaml` hält die wenigen Serien fest, die er
gerade nicht führt. Ein zweiter Namensabgleich wäre hier der falsche Weg — die
Fallen stehen weiter oben (`To Love-Ru`, `Wolf's Rain OVA`).

**Ein Folgenverweis wird dabei nicht angefasst.** `…/clannad/12851-folge-24-…`
nennt eine Folgen-Id aus ADNs alter Ablage; an eine neue Serienkennung gehängt
entstünde eine Adresse, die niemand geprüft hat, und der Verweis verlöre seine
Aussage über genau diese Folge.
