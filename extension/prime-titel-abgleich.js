/**
 * Der Titelabgleich der Prime-Suche (Kern, Wortfolge, Staffelangabe, Urteil über die Trefferliste), aus `amazon.js`
 * herausgelöst (reiner Umbau, Zeilen und Verhalten wie vorher). Rein rechnend, ohne Seitenzugriff.
 *
 * Lädt im Manifest vor `amazon.js`; `globalThis.akPrimeTitelAbgleich` liefert `titelKern`, `staffelImTitel`, `beurteileTreffer`.
 */
{
  /** Titel auf ihren Kern bringen — dieselbe Kürzung wie bei Crunchyroll. */
  const titelKern = (t) =>
    (t ?? '')
      .toLowerCase()
      .replace(/ß/g, 'ss')
      .normalize('NFKD')
      .replace(/\b(staffel|season|vol\.?|volume|teil|part)\s*\d+\b/g, '')
      .replace(/[^a-z0-9]/g, '')

  /**
   * **Prime zählt Teile, wo unser Bestand keinen Teil kennt.**
   *
   * Gemessen am 28.08.2026 an „Code Geass: Akito the Exiled — The Wyvern
   * Arrives". Die Karte auf Platz 1 der Trefferliste ist der richtige Titel,
   * der Kasten sagte trotzdem „2 Treffer gelesen, keiner passt":
   *
   *     Auftrag  codegeassakitotheexiled thewyvernarrives
   *     Karte    codegeassakitotheexiled1thewyvernarrivesova
   *
   * Zwei Abweichungen, beide von Prime hinzugefügt: die **Teilnummer** mitten
   * im Titel und das **Typ-Kürzel** am Ende. `titelKern` streicht „Teil 1" und
   * „Part 1", aber eine nackte Ziffer war nie vorgesehen — und weil sie in der
   * Mitte steht, greift auch der Rückfall über `includes` nicht.
   *
   * **Beide Regeln sind eng gefasst, und das mit Absicht.** Die Ziffer wird nur
   * einstellig und nur als eigenes Wort entfernt: „Mob Psycho 100" und
   * „Ranking of Kings" behalten ihre Zahlen, „Golden Kamuy 2" ebenfalls — dort
   * ist die Zahl die Staffel, und die trennt `staffelImTitel()` weiterhin. Das
   * Kürzel fällt nur am **Ende**; mittendrin trennt es Ausgaben voneinander
   * (siehe CLAUDE.md, „Wolf’s Rain OVA" gegen die Serie).
   */
  const titelKernLocker = (t) =>
    titelKern(
      (t ?? '')
        .toLowerCase()
        .replace(/(?<!\s)\s*[-–—:]\s*(ova|ona|oad|tv|movie|film)\s*$/i, ' ')
        .replace(/[[(]\s*(ova|ona|oad|tv)\s*[\])]\s*$/i, ' ')
        .replace(/\b\d\b/g, ' '),
    )

  /**
   * **Ein eingeschobener Reihenname macht aus demselben Titel keinen anderen.**
   *
   * Daniel am 28.08.2026 an „Arpeggio of Blue Steel - Cadenza": Die einzige
   * Karte der Trefferliste heißt bei Prime „Arpeggio of Blue Steel - **Ars
   * Nova** - Cadenza" — derselbe Film, mit dem Reihennamen dazwischen. Unser
   * eigener Bestand führt ihn übrigens auch, im japanischen Titel („Aoki
   * Hagane no Arpeggio: Ars Nova - Cadenza"); nur der deutsche lässt ihn weg.
   *
   * Ein Zusatz **am Rand** fangen `ohneBeiwerk` und der `includes`-Rückfall
   * längst ab. Steht er in der **Mitte**, greift keiner von beiden: Die
   * Zeichenkette ist an dieser Stelle aufgetrennt.
   *
   * Verglichen wird deshalb wortweise. Die Wörter des Auftrags müssen alle in
   * der Karte vorkommen, **in derselben Reihenfolge** — dazwischen darf stehen,
   * was will.
   *
   * **Zwei Riegel halten das eng**, denn sonst würde „Attack on Titan" auf
   * „Attack on Titan: Final Season" passen:
   *
   * - Höchstens zwei zusätzliche Wörter. Ein Titel, dem drei Wörter fehlen, ist
   *   ein anderer Titel.
   * - Keines davon darf eine Fortsetzung ankündigen. `staffelImTitel()` erkennt
   *   nur nummerierte Staffeln; „Final Season", „The Movie" und „Chapter"
   *   tragen keine Zahl und kämen sonst durch.
   */
  /*
    **Was eine Fortsetzung ankündigt — und was nur Satzbau ist.**

    `the`, `ova`, `ona` und `oad` standen hier bis 3.83 mit drin und haben
    „Code Geass: Akito the Exiled 4 — From the Memories of Hatred — OVA"
    blockiert. Ein Artikel kündigt keine Fortsetzung an,
    und ein Formatkürzel am Ende schneidet `titelKernLocker` ohnehin weg.

    `movie`, `film` und `special` bleiben: Sie trennen ein eigenes Werk von der
    Serie („Jujutsu Kaisen" gegen „Jujutsu Kaisen The Movie"), und genau das ist
    ein Unterschied, der zählt.
  */
  const REIHENFOLGE_SPERRE =
    /^(final|last|first|second|third|next|new|season|staffel|movie|film|part|teil|cour|chapter|kapitel|special|recap|origin|beginning|end|ending|zero|remake|reboot)$/i
  /**
   * **Gattungswörter sagen nichts über das Werk.**
   *
   * Daniel am 31.08.2026: „remove special characters from matching, just match
   * with words. instead of 'One Piece Film: Strong World' -> 'One Piece Strong
   * World'. remove generics and special characters."
   *
   * Sonderzeichen fielen schon vorher weg — der Split trennt an allem, was kein
   * Buchstabe und keine Ziffer ist. Die Gattungswörter blieben und haben den
   * Vergleich gekippt: Unser Titel führt „Film", Prime schreibt „One Piece –
   * Strong World", und schon zählte der Auftrag ein Wort mehr als die Karte.
   *
   * **Film und Serie trennt trotzdem niemand mehr über den Titel** — das macht
   * `typPasst()` über Amazons `data-card-entity-type`. Ein Datenfeld schlägt ein
   * Textmuster, hier wie überall in diesem Projekt.
   */
  /*
    **Gemessen am eigenen Bestand, nicht ausgedacht.**

    Ausgezählt wurden am 31.08.2026 alle Titelzusätze hinter dem letzten
    Doppelpunkt oder Gedankenstrich:

        40× the movie      18× the animation     17× der film
         7× the series      5× die serie          5× episoden

    „The Animation" ist der Fall, an dem es auffiel: Unser Titel lautet
    „Phantasy Star Online 2: The Animation", Prime schreibt „Phantasy Star
    Online 2".

    **Die Artikel gehören dazu.** Ohne sie bliebe „the" stehen, und der Auftrag
    hätte immer noch ein Wort mehr als die Karte — der Treffer fiele durch
    dieselbe Längenprüfung wie vorher. `FUELLWORT` führt sie ohnehin; hier
    fallen sie eine Stufe früher weg.
  */
  const GATTUNG = new Set([
    'film', 'movie', 'serie', 'series', 'anime', 'animation', 'staffel', 'season',
    'komplett', 'komplette', 'complete', 'gesamtausgabe', 'edition',
    'episoden', 'folgen',
    /* Artikel und Bindewörter — sie benennen nichts. */
    'the', 'der', 'die', 'das', 'des', 'dem', 'den', 'und', 'and',
  ])
  const titelWorte = (t) =>
    (t ?? '')
      .toLowerCase()
      .replace(/\b(staffel|season|vol\.?|volume|teil|part)\s*\d+\b/g, ' ')
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length > 2 && !GATTUNG.has(w))
  /*
    **Nicht jedes fremde Wort unterscheidet.** „Code Geass: Akito the Exiled —
    Memories of Hatred" gegen die Prime-Karte „… Akito the Exiled 4 — From the
    Memories of Hatred — OVA": drei Zusatzwörter, und damit
    über der Grenze — obwohl nur eines davon etwas aussagt.

        from   ein Wort des Satzbaus
        the    Füllwort, steht im Auftrag schon einmal
        ova    Typ-Kürzel am Ende, das `titelKernLocker` längst wegschneidet

    Gezählt werden deshalb nur Wörter, die eine Sache benennen. Die Grenze von
    zwei bleibt, sie misst jetzt nur das Richtige.
  */
  const FUELLWORT = new Set([
    'the', 'and', 'for', 'from', 'with', 'der', 'die', 'das', 'des', 'dem', 'den',
    'und', 'von', 'vom', 'zum', 'zur', 'ein', 'eine', 'einen', 'einer',
  ])
  const TYP_KUERZEL = new Set([
    'ova', 'ona', 'oad', 'omu', 'uncut', 'edition',
  ])
  const wortFolgePasst = (auftrag, karte) => {
    const a = titelWorte(auftrag)
    const k = titelWorte(karte)
    if (!a.length || k.length < a.length) return false
    /* Die Auftragswörter der Reihe nach in der Karte suchen. */
    let n = 0
    const zusatz = []
    for (const wort of k) {
      if (n < a.length && wort === a[n]) n++
      else zusatz.push(wort)
    }
    if (n !== a.length) return false
    /*
      Ein Fortsetzungswort sperrt weiterhin sofort, auch als Füllwort-Nachbar —
      sonst käme „Attack on Titan" auf „Attack on Titan: Final Season" durch.
    */
    if (zusatz.some((w) => REIHENFOLGE_SPERRE.test(w))) return false
    if (zusatz.some((w) => /^\d+$/.test(w))) return false
    const benennend = zusatz.filter((w) => !FUELLWORT.has(w) && !TYP_KUERZEL.has(w))
    return benennend.length <= 2
  }

  /**
   * **Welche Staffel meint dieser Titel?**
   *
   * `titelKern()` wirft die Staffelangabe weg — richtig, wenn es darum geht,
   * denselben Stoff wiederzuerkennen, und falsch, wenn es darum geht, die
   * richtige Staffel zu treffen. Bei Prime ist jede Staffel ein eigener
   * Eintrag mit eigener Kennung: „Call of the Night" (Staffel 1, aniverse,
   * deutsch) und „Call of the Night (OmU)" (zwei Staffeln, ADN, nur
   * untertitelt) sind zwei Seiten mit zwei ASINs.
   *
   * Ohne diese Unterscheidung meldete die Erweiterung am 27.08.2026 für
   * „Call of the Night: Season 2" die dreizehn deutschen Folgen der ersten
   * Staffel — auf einer Seite, die Staffel 2 gar nicht führt (Daniel, mit
   * drei Bildern).
   *
   * Ohne Angabe gilt Staffel 1: Ein Titel ohne Nummer meint die erste.
   */
  const staffelImTitel = (t) => {
    const s = (t ?? '').toLowerCase()
    /*
      **Anbieter schreiben Staffeln auf ein halbes Dutzend Arten.**

      „Staffel 2" und „Season 2" waren der einfache Fall. Daneben stehen im
      Bestand: „Golden Kamuy 2" (nackte Zahl), „Food Wars! The Second Plate"
      (ausgeschriebenes Zahlwort mit eigenem Substantiv), „2nd Season". Alle
      drei galten als Staffel 1 — und damit meldete die Erweiterung am
      27.08.2026 die erste Staffel für einen Auftrag, der die zweite meinte.

      Die nackte Zahl bleibt bewusst auf 2 bis 9 beschränkt: „Fate/Zero" und
      „Ranking of Kings" enden auch auf Ziffern, und eine dreistellige Zahl war
      noch nie eine Staffel.
    */
    const WORTE = { second: 2, zweite: 2, third: 3, dritte: 3, fourth: 4, vierte: 4, fifth: 5 }
    const treffer =
      /\b(?:staffel|season|teil|part|cour|plate)\s*(\d+)\b/.exec(s) ??
      /\b(\d+)(?:st|nd|rd|th)?\s*(?:staffel|season|plate)\b/.exec(s)
    if (treffer) return Number(treffer[1])
    const wort = /\b(second|zweite|third|dritte|fourth|vierte|fifth)\b/.exec(s)?.[1]
    if (wort) return WORTE[wort]
    /*
      **Die nackte Zahl steht am Ende — auch wenn ein Gattungswort folgt.**

      „Phantasy Star Online 2" gilt hier als Staffel 2 (die Zahl schließt den
      Titel ab), „Phantasy Star Online 2: The Animation" dagegen als Staffel 1
      — dort endet der Titel auf „animation". Damit galten Auftrag und Karte als
      verschiedene Staffeln, und der Treffer fiel auf „ähnlich" zurück (Daniel,
      31.08.2026).

      Gattungswörter sagen nichts über die Staffel; sie werden vorher
      abgeschnitten. Dass beide Seiten dieselbe Nummer bekommen, ist der ganze
      Zweck — welche es ist, entscheidet der Rest des Namens.
    */
    /* Im Rumpf, nicht daneben: Die Zusicherungen schneiden Funktionen einzeln aus. */
    const ohneGattung = s.replace(
      /(?<![\s:–—-])[\s:–—-]+(?:the\s+)?(?:animation|movie|film|serie|series|anime|edition)\s*$/i,
      '',
    )
    const nackt = /\s([2-9])\s*$/.exec(ohneGattung)?.[1]
    return nackt ? Number(nackt) : 1
  }

  /**
   * **Der Typ trennt, was der Name nicht trennt.**
   *
   * Prime nennt an jeder Karte `data-card-entity-type`: „TV Show" oder
   * „Movie". Film und Serie tragen oft denselben Namen — „Akira", „Ghost in
   * the Shell", „Fullmetal Alchemist" gibt es als beides. Ohne den Typ
   * bekäme eine Serie das Urteil ihres Films, und dessen Tonspur ist eine
   * andere Frage.
   *
   * Erwartet wird nach der Folgenzahl aus unserem Bestand: mehr als eine
   * Folge heißt Serie, genau eine heißt Film. Kennen wir sie nicht, zählt
   * der Typ nicht mit — dann ist Schweigen besser als eine Regel aus einer
   * fehlenden Zahl.
   */
  function typPasstFuer(auftrag) {
    const erwartetSerie = auftrag.folgen > 1
    const erwartetFilm = auftrag.folgen === 1
    return (t) => {
      if (!auftrag.folgen) return true
      const istSerie = /tv|show|serie|season/i.test(t.typ)
      const istFilm = /movie|film/i.test(t.typ)
      if (!istSerie && !istFilm) return true
      return erwartetSerie ? istSerie : erwartetFilm ? istFilm : true
    }
  }

  /*
    **Ein Doppeltitel ist derselbe Titel.**
    Wir führen „Beyond the Boundary: Kyoukai no Kanata" — englischer Titel,
    Doppelpunkt, japanischer Titel. Prime führt dieselbe Serie schlicht als
    „Beyond the Boundary". Der Vergleich auf Gleichheit fand sie nicht,
    obwohl sie in der Ergebnisliste ganz vorn stand (Daniel, 27.08.2026:
    „da ist der suchtreffer, warum wird es nicht gefunden?").

    Verglichen wird deshalb auch gegen den Teil vor dem ersten Doppelpunkt —
    aber nur, wenn der für sich trägt: mindestens zwei Wörter und zehn
    Zeichen. Sonst würde „Gundam: Iron-Blooded Orphans" jede Karte namens
    „Gundam" einsammeln, und das ist eine andere Serie.
  */
  function kernVorDemDoppelpunkt(titel) {
    const vorn = titel.split(':')[0].trim()
    /*
      Ein Untertitel, der die Staffel nennt, ist kein Untertitel: „Call of the
      Night: Season 2" auf „Call of the Night" zu kürzen träfe Staffel 1.
    */
    const untertitelIstStaffel = staffelImTitel(titel.split(':').slice(1).join(':')) > 1
    return !untertitelIstStaffel && vorn !== titel.trim() && vorn.split(/\s+/).length >= 2 && titelKern(vorn).length >= 10
      ? titelKern(vorn)
      : null
  }

  /*
    **Beiwerk vor und hinter dem Titel zählt nicht mit.**

    Prime führt „H.O.T.D. High School of the Dead" und „Highschool of the
    Dead [dt./OV]" — dieselbe Serie, einmal mit Abkürzung davor, einmal mit
    Fassungsangabe dahinter. Beide galten nur als „ähnlich" (Daniel,
    27.08.2026, mit zwei Bildern).

    Weggeschnitten wird deshalb, was erkennbar Beiwerk ist: eine Abkürzung
    aus Großbuchstaben mit Punkten am Anfang, eine Klammer- oder
    Fassungsangabe am Ende. Ein bloßes „enthält" wäre zu großzügig —
    „Naruto" steckt auch in „Naruto Shippuden", und das ist eine andere
    Serie.
  */
  function ohneBeiwerk(t) {
    return titelKern(
      (t ?? '')
        .replace(/^\s*(?:[A-Z]\.){2,}\s*/, '')
        /* Eine Jahreszahl bleibt: Sie trennt Neuauflagen — „Captain Tsubasa (1983)". */
        .replace(/(?<!\s)\s*[[(](?!\s*\d{4}\s*[\])])[^\])]*[\])]\s*$/, '')
        .replace(/(?<!\s)\s*[-–]\s*(?:dt\.?|omu|ov|uncut|subbed|dubbed)[\s\S]*$/i, '')
        /* „Fischen Impossible Uncut [dt./OV]“: nach der Klammer steht „Uncut“ ohne Strich am Ende. */
        .replace(/(?<=\S)\s+uncut\s*$/i, ''),
    )
  }

  /*
    **Der Suchbegriff zählt mit, nicht nur unser Anzeigetitel.**

    Wir führen „Captain Tsubasa" mit 52 Folgen; die Suchadresse in unserem
    Bestand lautet aber `k=Captain Tsubasa (2018)`. Prime nennt die Serie
    genau so — und der Vergleich gegen den Anzeigetitel fand sie nicht:
    „captaintsubasa" gegen „captaintsubasa2018".

    Der Begriff ist dabei die **bessere** Auskunft, nicht die schlechtere: Er
    wurde gezielt gesetzt, weil unser Eintrag die Fassung von 2018 meint und
    nicht die von 1983 — eine andere Serie mit 128 Folgen. Ein Jahr pauschal
    wegzuwerfen würde genau diese Unterscheidung zerstören.
  */
  function suchBegriffVon(auftrag) {
    return decodeURIComponent((/[?&]k=([^&#]*)/.exec(auftrag.suchUrl ?? '')?.[1] ?? '').replace(/\+/g, ' '))
  }

  /*
    Die lockere Form kommt als **weitere** Schreibweise dazu, nicht als
    Ersatz: Verglichen wird weiterhin zuerst streng, und die Typ- und
    Staffelprüfung in `beurteileTreffer` gilt unverändert für jeden Treffer.
  */
  function gleichNamigeTreffer(auftrag, gefunden, kern) {
    const kernVorn = kernVorDemDoppelpunkt(auftrag.titel)
    const begriff = suchBegriffVon(auftrag)
    const kernBegriff = begriff ? titelKern(begriff) : null
    const kernLocker = titelKernLocker(auftrag.titel)
    return gefunden.treffer.filter((t) => {
      const k = titelKern(t.titel)
      const roh = ohneBeiwerk(t.titel)
      const locker = titelKernLocker(t.titel)
      return (
        [k, roh, locker].some(
          (x) => x === kern || x === kernBegriff || (kernVorn !== null && x === kernVorn) || x === kernLocker,
        ) ||
        /* Ein Reihenname mitten im Titel — „Arpeggio of Blue Steel - Ars Nova - Cadenza". */
        wortFolgePasst(auftrag.titel, t.titel) ||
        globalThis.akPrimeKopfPasst(auftrag.titel, t.titel, titelKern, gefunden.treffer.map((x) => x.titel)) ||
        (begriff ? wortFolgePasst(begriff, t.titel) : false)
      )
    })
  }

  /**
   * Wie gut passt die Trefferliste zu dem, was wir suchen?
   *
   * Drei Ausgänge, und der mittlere ist der heikle:
   *
   * | Befund | Was er heißt |
   * |---|---|
   * | `genau` | Der Titel steht dort — die Tonspuren holt ein Klick |
   * | `aehnlich` | Etwas Verwandtes, aber nicht **dieses** Werk |
   * | `keiner` | Prime führt den Titel nicht |
   *
   * **`aehnlich` ist für den gesuchten Titel dasselbe wie `keiner`.** Eine
   * Suche nach „Cowboy Bebop" liefert bei Prime nur den Film von 2001; das
   * heißt, dass es **die Serie** dort nicht gibt. Der Film ist ein eigener
   * Eintrag in unserem Bestand und braucht seinen eigenen Verweis — er darf
   * nie das Urteil der Serie werden.
   *
   * Deshalb wird bei `aehnlich` nichts von selbst gemeldet: Der Fund gehört
   * jemandem, nur nicht dem, der gerade gesucht wurde.
   */
  function beurteileTreffer(auftrag, gefunden) {
    const kern = titelKern(auftrag.titel)
    if (!kern) return { art: 'unklar' }
    const typPasst = typPasstFuer(auftrag)
    const gleichNamig = gleichNamigeTreffer(auftrag, gefunden, kern)

    /*
      **Und die Staffel muss dieselbe sein.**

      Ab Staffel 2 zählt der Name allein nicht mehr: Prime führt jede Staffel
      als eigenen Eintrag, und der trägt ihre Nummer im Titel. Eine Karte ohne
      Nummer meint die erste — die ist für „Season 2" der falsche Eintrag,
      selbst wenn sie deutsche Folgen führt.

      Sie fällt damit nicht unter den Tisch, sondern auf „ähnlich": Daniel
      sieht sie samt Namen und entscheidet selbst.
    */
    const gesuchteStaffel = staffelImTitel(auftrag.titel)
    /*
      Die Reihenkarte nennt keine Staffel, führt aber mehrere („2021 · 2 Staffeln"): Prime zeigt für „The Detective Is
      Already Dead" nur sie, Staffel 2 hängt in ihrem Staffelwähler (13.12.2026). Sie ist ein Treffer der Reihe.
    */
    const reihePasst = (t) => gesuchteStaffel > 1 && staffelImTitel(t.titel) === 1 && Number(t.staffeln) >= gesuchteStaffel
    const staffelPasst = (t) => staffelImTitel(t.titel) === gesuchteStaffel || reihePasst(t)
    const genau = gleichNamig.filter((t) => typPasst(t) && staffelPasst(t))
    if (genau.length) return { art: 'genau', treffer: genau, namensgleich: gleichNamig }
    /*
      Gleicher Name, falscher Typ — das ist kein Treffer, sondern der
      Nachbar: der Film zur gesuchten Serie oder umgekehrt.
    */
    if (gleichNamig.length) {
      return { art: 'aehnlich', treffer: gleichNamig }
    }
    const aehnlich = gefunden.treffer.filter((t) => {
      const k = titelKern(t.titel)
      return k.length >= 4 && (k.includes(kern) || kern.startsWith(k))
    })
    if (aehnlich.length) return { art: 'aehnlich', treffer: aehnlich }

    /*
      Null Karten heißt nicht „null Treffer", sondern „nichts gelesen" — die
      Seite war vielleicht noch nicht fertig. Ein Befund „nichts gefunden"
      beantwortet nicht, ob überhaupt gesucht wurde.
    */
    if (!gefunden.gesehen && !gefunden.leerGemeldet) return { art: 'unklar' }

    /*
      Karten da, aber keine trägt den Namen: Der Titel ist nicht dabei. Das
      ist ein Befund, kein Zweifel — die Karten wurden gelesen.
    */
    return { art: 'keiner', treffer: [] }
  }

  globalThis.akPrimeTitelAbgleich = { titelKern, staffelImTitel, beurteileTreffer }
}
