/**
 * Reine Namens- und Kennungshelfer der Amazon-Prüfliste (aus `extension-offene-amazon.mjs`
 * wörtlich herausgelöst, Umbau ohne Verhaltensänderung).
 */

/**
 * Die Kennung aus einer Amazon-Adresse.
 *
 * Beide Formen kommen im Bestand vor: `/dp/B0CQ4VL364` und
 * `/gp/video/detail/B0DDJ1CH7R`. Suchadressen (`/s?k=…`) tragen keine und
 * fallen damit heraus — dort gibt es nichts zu öffnen.
 */
export function kennung(url) {
  /*
    **Zehn Zeichen sind die ASIN — Prime Video führt daneben GTIs mit 26.**

    Dieselbe Annahme steckte in sieben Mustern der Erweiterung und hier noch
    einmal. Sie schnitt die Kennung ab, und weil beide Seiten gleich falsch
    kürzten, fiel es nicht auf. Erst als die Erweiterung am 25.08.2026 die
    volle Kennung las, fand sie den gekürzten Schlüssel dieser Liste nicht
    mehr: „Babylon" stand darin und galt trotzdem als „nicht auf der
    Prüfliste".

    Zwei gleich falsche Seiten sehen aus wie eine richtige — der Fehler wird
    erst sichtbar, wenn eine davon in Ordnung kommt.

    **Und eine dritte Form gibt es auch.** Neben ASIN und GTI fuehrt Prime
    Adressen der Bauart `/gp/video/detail/amzn1.dv.gti.d1c0…` — Kleinbuchstaben
    und Punkte, also weder das eine noch das andere. Vier Verweise im Bestand
    tragen sie (05.09.2026: „Starship Troopers: Invasion", „Cats", „Detektiv
    Conan: Die scharlachrote Kugel", „Nukitashi"), und fuer die Prueflisten
    waren sie damit unsichtbar: keine Kennung, kein Auftrag, kein Klick. Sie
    standen still im Bestand, ohne Sprachurteil und ohne dass sie jemand
    vorgelegt bekommen haette.

    Aufgefallen ist es bei der Frage, warum alle drei Listen leer sind, obwohl
    103 Verweise noch kein Urteil tragen. Die Antwort war zu 29 Faellen
    „Kanal-Titel, schon angesehen" — und zu vier Faellen diese Zeile hier.
  */
  return (
    /\/(?:dp|detail)\/([A-Z0-9]{10,32}|amzn1\.dv\.gti\.[a-z0-9-]+)/i.exec(url)?.[1] ??
    /*
      **Und JustWatchs Form `watch.amazon.de/detail?gti=…`** (19.09.2026). Sie leitet
      auf eine Seite mit eigener Kennung weiter; die Erweiterung findet den Auftrag
      dort über die gti, die die Seite im Hydration-Block nennt (`listenSchluessel`).
      Ohne diese Zeile standen solche Verweise auf keiner Liste — Edens Zero S2 und
      die JustWatch-Kandidaten zeigten keinen Melde-Knopf.
    */
    /[?&]gti=(amzn1\.dv\.gti\.[a-z0-9-]+)/i.exec(url)?.[1]
  )
}

/**
 * **Der Name, unter dem Daniel den Titel wiedererkennt — und der auf der Seite steht.**
 *
 * Hier stand `titleRomaji ?? titleEn`, also der japanische Name in lateinischer
 * Schrift. Am 05.09.2026 fuehrte die Pille auf eine Amazon-Seite mit dem Titel
 * „Cats", waehrend die Liste daneben „Mao Yu Tao Hua Yuan" zeigte — dieselbe
 * Sache, zwei Namen, und kein Hinweis darauf. Daniels Reaktion war die richtige:
 * „link fuehrt zu cats, statt zum anime."
 *
 * Beide gehoeren hin. Der deutsche Name ist der, unter dem er den Titel kennt;
 * der fremde ist der, den Amazon anschreibt. Sie in **Klammern** zu verbinden
 * ist kein Zufall: Der Gedankenstrich trennt in diesem Projekt Daniels eigene
 * Zusaetze ab (`fetch-rohfolgen.ts` schneidet dort), und die Klammern wirft
 * `ohneBeiwerk()` beim Namensabgleich ohnehin weg — der Abgleich sieht also
 * weiterhin den deutschen Namen allein.
 */
export function listenName(t) {
  const de = t.titleDe
  const fremd = t.titleEn ?? t.titleRomaji
  if (!de) return fremd ?? '?'
  if (!fremd || de.toLowerCase() === fremd.toLowerCase()) return de
  return `${de} (${fremd})`
}

/**
 * **Ein Titel, der seinen Teil verschweigt, ist in der Liste wertlos.**
 *
 * Daniel am 28.08.2026: „ich hab girls und panzer: das finale part 1-3 bereits
 * gemeldet, wofür ist dieser eintrag? … im suchtreffer gibt es noch part 4,
 * dafür sehe ich keinen prüfliste eintrag."
 *
 * Es **war** Teil 4. Sein deutscher Titel lautet „Girls und Panzer: Das Finale"
 * — ohne Nummer, obwohl der englische „Part 4" nennt und die Geschwister sauber
 * „Teil 1", „Teil 2", „Teil 3" heißen. In der Liste stand Teil 4 damit unter dem
 * Namen der Reihe, und Daniel suchte einen Eintrag, den er längst vor sich hatte.
 *
 * Trägt eine der anderen Schreibweisen eine Teilnummer, die im gewählten Titel
 * fehlt, wird sie angehängt. Der **Suchbegriff** bleibt unberührt — er geht an
 * Prime, und dort findet „Das Finale" mehr als „Das Finale Part 4".
 */
const TEILNUMMER = /\b(?:part|teil|movie|film)\s*([1-9])\b/i

export function mitTeilnummer(name, t) {
  if (!name || TEILNUMMER.test(name)) return name
  for (const andere of [t?.titleEn, t?.titleRomaji, t?.titleDe]) {
    const treffer = andere ? TEILNUMMER.exec(andere) : null
    if (treffer) return name + ' — Teil ' + treffer[1]
  }
  return name
}

/**
 * **Gesucht wird mit dem deutschen Titel, ohne Gattungswörter.**
 *
 * Daniel am 31.08.2026: „alle titel sollen im search mit ihrem deutschen titel
 * gesucht werden … und die generics sollen aus der search rausgenommen werden,
 * also in diesem fall movie und :"
 *
 * Gemessen: Von 51 Prime-Suchadressen im Bestand tragen **26 den englischen**
 * Titel. Der findet oft nichts — „Sailor Moon S Movie: Hearts in Ice" gibt bei
 * Prime null Anime-Treffer, obwohl der Film dort als „Sailor Moon S:
 * Schneeprinzessin Kaguya" liegt.
 *
 * **Die Adresse bleibt, wie sie ist.** Sie ist der Schlüssel, unter dem
 * Meldungen zugeordnet werden; wer sie ändert, verliert den Bezug zu allem, was
 * schon gemeldet wurde. Der Suchbegriff steht deshalb als eigenes Feld daneben,
 * und die Erweiterung baut daraus die Adresse, die sie **öffnet**.
 *
 * Dieselben Gattungswörter wie beim Titelabgleich in `amazon.js` — sie stehen
 * dort als `GATTUNG`. Zwei Listen liefen auseinander, also steht die
 * maßgebliche hier und wird mitgeliefert.
 */
const GATTUNG = new Set([
  'film', 'movie', 'serie', 'series', 'anime', 'animation', 'staffel', 'season',
  'komplett', 'komplette', 'complete', 'gesamtausgabe', 'edition', 'episoden', 'folgen',
  'the', 'der', 'die', 'das', 'des', 'dem', 'den', 'und', 'and',
])

/** „Sailor Moon S Movie: Hearts in Ice" → „Sailor Moon S Hearts in Ice" */
export function suchbegriffAus(name) {
  const worte = (name ?? '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w && !GATTUNG.has(w.toLowerCase()))
  return worte.join(' ') || (name ?? '')
}
