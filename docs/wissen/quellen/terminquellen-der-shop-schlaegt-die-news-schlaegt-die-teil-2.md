<!-- Fortsetzung von „Terminquellen: der Shop schlägt die News schlägt die Datenbank“ (Teil 2 von 4), Teil 1: terminquellen-der-shop-schlaegt-die-news-schlaegt-die.md -->
### Ein Katalog, der Adressen repariert, kann auch welche anlegen

Am 16.09.2026 stand über „Code Geass: Akito the Exiled - The Brightness Falls" ein „Noch keine
deutsche Fassung" — während Crunchyroll die Reihe unter `GRP585ZQR` mit „Audio: Japanese,
**Deutsch**, Français" führt und alle fünf Folgen als „Synchro | Untertitel" ausweist. Vier der
fünf Teile hatten einen Prime-Weg, der fünfte gar keinen (Daniel: „Sogar auf crunchyroll
existent, wo wir 100%-ige abdeckung haben sollten").

**Zwei bekannte Muster trafen sich in einem Titel:**

- `data/cr-katalog-de.json` liegt seit dem 22.08.2026 im Repo und wurde nur benutzt, um eine
  **vorhandene** kaputte Adresse zu ersetzen („Eine Datei zu schreiben ist nicht dasselbe wie
  sie zu benutzen").
- Die Warteschlange des Dub-Laufs bildet sich aus den vorhandenen Verweisen — ohne Verweis
  keine Prüfung, ohne Prüfung kein Verweis („Eine Warteschlange, die sich aus dem Bestand
  bildet, kann eine Lücke nie schließen").

Gemessen: 2.142 Titel ohne Crunchyroll-Verweis, 304 mit Katalogtreffer, **75 davon in einem
Eintrag mit `de-DE`**. Nach den Riegeln (früher entfernt, tote Serienkennung, verneinender
Handbeleg) legt der Bau **33** an.

**Angelegt wird ohne Sprachurteil.** Die Tonspurliste des Katalogs gilt der Reihe, nicht der
Folge — Wegweiser, nicht Zeuge (dieselbe Trennung wie bei JustWatch, 10.09.2026). Das Urteil
holt der nächste `data:cr-dub`-Lauf, der den Verweis jetzt überhaupt erst sieht. Die Kette hat
am selben Tag durchgetragen: Katalog → Verweis → Dub-Lauf (16 offene Adressen) → alle fünf
Akito-Teile mit belegtem „DE ✓".

### Eine Folgenzahl am Weg braucht einen Sprachbeleg an genau diesem Weg

Am 16.09.2026 stand an der Prime-Pille von „Dragon Quest: Die Abenteuer von Dai" eine
Folgenzahl mit „DE", obwohl der Prime-Kanal nur Untertitel führt (Daniel, mit Bild). Die
deutsche Synchro gibt es nur auf Disc (DVD-Gesamtausgabe Folgen 1–75). Die Zahl gehörte der
**Reihe** — `folgenAngabeFuer()` fand sie über einen Verweis desselben Titels, nicht über den
Weg, an dem sie stand.

Seitdem zeigt eine Weg-Pille eine Folgenzahl nur, wenn ein Verweis mit **derselben Adresse**
`dub: true` trägt; sonst steht dort „DE ?". 160 Titel verloren damit eine Zahl, die nichts
über ihren Weg sagte. Dieselbe Trennung wie „Ein Beleg gehört einer Ausgabe, nicht einem
Titel" (07.09.2026), diesmal in der Anzeige.

### Die Folgenzahl einer Disc sagt der Herausgeber, nicht der Händler — die EAN verbindet beide

Animeversand führte die DVD-Gesamtausgabe von „Dragon Quest: The Adventure of Dai" mit
„Episoden: 1-75"; eingetragen, und im Panel stand „Folgen 76–100 führt kein bekannter
Anbieter". Daniel hatte den richtigen Verdacht („eig sind es 25 je volume"): Der Herausgeber
(crunchyroll-vertrieb.de) nennt für **dieselbe EAN** 100 Folgen, Volume 1 = 1–25. Ein
Händlerfeld ist eine Abschrift; vor einer Folgenspanne aus einem Shop wird die EAN beim
Verlag nachgeschlagen. Und aniSearch nennt auf Artikelseiten **keine** Folgen, nur Sprache,
Untertitel und EAN (geprüft 16.09.2026).

### Was MyDubList nicht kennt, kommt über `synchro-von-hand.yaml` in den Bestand

„Yu-Gi-Oh! Capsule Monsters" stand am 16.09.2026 als „Noch keine deutsche Fassung" hinter
dem Toggle. Die Serie wurde nie in Japan ausgestrahlt (4Kids-Auftragsproduktion), lief aber
auf RTL II und steht bei TOGGO — in der deutschen Zählung als **Staffel 6 von „Yu-Gi-Oh!",
Folgen 225–236** (fernsehserien.de). aniSearch führt sie gar nicht; der Suchlink im Panel
lief deshalb ins Leere.

Der Hauptbestand entsteht aus MyDubList, und für Titel, die dort fehlen, gab es keinen Weg
hinein — `watch-links.yaml` ergänzt nur, was schon da ist. `data/synchro-von-hand.yaml` ist
dieser Weg: zwei Quellen je Eintrag, `fetch.ts` holt die AniList-Daten mit, der Bau nimmt
den Titel auf.

**Prüfgriff bei „Noch keine deutsche Fassung" für einen alten Titel:** die deutsche Zählung
der Hauptreihe ansehen. Fernsehsender und Streamer zählen Nebenserien oft als weitere
Staffel mit — dasselbe Muster wie „Der Anbieter zählt kumulativ".
