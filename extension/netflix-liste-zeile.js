/*
  **Netflix-Prüfliste: eine Zeile je Titel** — aus `dialogOeffnen()` in `melder.js` herausgelöst (Umbau, Ausgabe gleich),
  weil die Funktion über der Zeilengrenze lag (check:umfang). Lädt laut Manifest vor `melder.js`.
  Die Zeile braucht Stand und Meldewege des Melders; sie kommen als `d` herein (`dialogZeilenAbh()` in `melder.js`):
  klick, schreiben, tab, staffelnVon, kuerzelErledigt, folgeZustand, zustandZeilen, alsBereiche, titelIdFuer,
  staffelWegMelden, totMelden, totGilt, fertig, zurueckgestellt.
*/
function listeTitelVerweis(d, id, eintrag) {
  const link = document.createElement('a')
  link.className = 'ak-titel'
  /*
    **Immer auf die Titelseite, auch bei einem Film** (Daniel, 30.08.2026:
    „die links in der prüfliste öffnen direkt die player, stattdessen sollen
    sie auf overview navigieren").

    Der Umweg über `/watch/` sparte einen Klick und kostete die Übersicht: Der
    Player startet sofort die Wiedergabe, und wer nur nachsehen wollte, steht
    mitten im Film. Auf der Titelseite entscheidet Daniel selbst, wann er
    abspielt — dort liest die Erweiterung dann die Tonspur.
  */
  link.href = `https://www.netflix.com/title/${id}`
  /*
    **Netflix bleibt im selben Tab**.

    Wer die Liste abarbeitet, öffnet Titel für Titel — bei zwanzig Einträgen
    sind das zwanzig Tabs, die alle offen bleiben. Und Netflix ist eine
    Einseiten-Anwendung: Im selben Tab wechselt sie ohne Neuladen, die Liste
    baut sich danach von selbst wieder auf.

    Der aniSearch-Verweis daneben behält `_blank`: Er ist zum Nachschlagen
    gedacht, nicht zum Weiterarbeiten — dort würde ein Wechsel die Netflix-
    Seite verlassen, auf der gerade gemeldet werden soll.
  */
  link.rel = 'noreferrer noopener'
  link.textContent = eintrag.titel || `Titel ${id}`
  /**
   * Merken, welchen Titel er gerade öffnet.
   *
   * Netflix nennt im Player nicht immer dieselbe Reihen-Kennung, unter der
   * wir den Titel führen: Bei Jujutsu Kaisen meldete sich die Seite als
   * `80237957`, unser Datensatz kennt `81278456` (22.08.2026). Gespeichert
   * würde dann unter einer Kennung, die in dieser Liste nicht vorkommt — und
   * nichts färbt sich.
   *
   * `chrome.storage.local` teilen alle Tabs. Der neue Tab findet hier also,
   * was von hier aus angeklickt wurde, und trägt seinen Befund an der
   * richtigen Zeile ein.
   */
  d.klick(link, () => {
    /*
      **Der Klick merkt sich auch, wohin er wollte.**

      Die Weiterleitung wurde bisher erst auf der Zielseite erkannt, und dafür
      brauchte es einen frischen Zeitstempel. Wer die Seite nur neu lädt oder
      die Erweiterung neu startet, verliert ihn — bei Daniel lagen zuletzt 8,5
      Minuten dazwischen, und die Zuordnung kam nie zustande (30.08.2026,
      vier Berichte in Folge).

      Deshalb wird hier gleich vermerkt, welcher Auftrag geöffnet wurde. Führt
      die Zielseite eine andere Kennung, trägt der nächste Takt sie als
      Weiterleitung nach — und zwar dauerhaft, unabhängig von jeder Frist.
    */
    void d.schreiben({ zuletztGeoeffnet: { id: String(id), zeit: Date.now(), tab: d.tab } })
  })
  return link
}

function listeAsVerweis(eintrag) {
  /*
    **Ein zweiter Verweis: aniSearch.**

    Daniel am 28.08.2026: „kannst du die anilist links mit anisearch ersetzen
    in der melde extension?" Hier gab es bis dahin gar keinen. aniSearch fuehrt
    deutsche Titel und eine Episodenliste mit deutschen Folgentiteln — bei
    einer Reihe, die Netflix anders schneidet als wir, ist das die Seite, die
    es klaert. Der Titel-Link fuehrt weiterhin zu Netflix, denn dort wird
    gearbeitet.
  */
  let asLink = null
  if (eintrag.asId) {
    asLink = document.createElement('a')
    asLink.className = 'ak-quelle'
    asLink.href = 'https://www.anisearch.de/anime/' + eintrag.asId + '/episodes'
    asLink.target = '_blank'
    asLink.rel = 'noreferrer noopener'
    asLink.textContent = 'aniSearch'
    asLink.title = 'Deutsche Folgentitel und Anbieter bei aniSearch nachsehen'
  }
  return asLink
}

function listeFilmZeile(d, id, staffeln, st) {
  /* Dasselbe Kürzel wie in `empfohleneFolgen()` und `fertig()` — sonst
     finden Meldung und Abgleich einander nicht. */
  const kuerzel = staffeln.length > 1 ? `Film ${st.nr}` : 'Film'
  const durch = d.kuerzelErledigt(id, kuerzel)
  const zeileFilm = document.createElement('div')
  zeileFilm.className = 'ak-staffelzeile'
  const marke = document.createElement('span')
  marke.className = durch ? 'ak-folge ak-fertig' : 'ak-folge'
  marke.textContent = durch ? 'Film gemeldet' : 'Film — öffnen und melden'
  marke.title = 'Ein Film wird nicht je Folge geprüft: öffnen, Tonspur ansehen, melden.'
  zeileFilm.appendChild(marke)
  return zeileFilm
}

function listeStaffelNr(st) {
  const nr = document.createElement("span")
  nr.className = "ak-st"
  /*
    **Was der Anbieter nicht als Staffel führt, trägt seinen Namen.**

    Seit dem 09.09.2026 hängt die Liste Einträge an, die über die Zählung
    des Anbieters hinausgehen — „BAKI-DOU: The Invincible Samurai Part 2"
    ist bei Netflix keine eigene Staffel, bei uns ein eigener Titel. „S6"
    wäre dort eine Nummer, die es dort nicht gibt; der Name sagt, was
    gemeint ist.
  */
  nr.textContent = st.ausserhalb && st.name ? String(st.name).slice(0, 42) : `S${st.nr}`
  return nr
}

function listeFolgenMarken(d, pille, erledigt, zuMelden, erneut) {
  if (erledigt.length) {
    const marke = document.createElement("span")
    marke.className = "ak-folge ak-fertig"
    /* Ein Häkchen statt des Wortes: Die Pille trägt beides, und
       „gemeldet:" davor kostet die Hälfte des Platzes. */
    marke.className = "ak-durch"
    /*
      **Ein E vorn, danach nur Zahlen**. Das E sagt einmal, was die Zahlen sind.
    */
    marke.textContent = `✓ E${d.alsBereiche(erledigt).join(", ")}`
    pille.appendChild(marke)
  }
  if (zuMelden.length) {
    const marke = document.createElement("span")
    marke.className = "ak-folge"
    marke.textContent = `E${d.alsBereiche(zuMelden).join(", ")}`
    pille.appendChild(marke)
  }
  /* Erneut zu melden: Es gibt ein Urteil, aber eine zweite Quelle widerspricht. */
  if (erneut.length) {
    const marke = document.createElement("span")
    marke.className = "ak-folge ak-erneut"
    marke.textContent = `↻ E${d.alsBereiche(erneut).join(", ")}`
    pille.appendChild(marke)
  }
}

function listeStaffelWeg(d, id, eintrag, st, staffelTitelId, pille) {
  const weg = document.createElement('button')
  weg.type = 'button'
  weg.className = 'ak-staffel-weg'
  weg.textContent = '✕'
  weg.title = st.ausserhalb && st.name
    ? `„${st.name}" gibt es hier nicht — nur diese Ausgabe melden`
    : `Staffel ${st.nr} gibt es hier nicht — nur diese Staffel melden`
  d.klick(weg, async (ereignis) => {
    ereignis.stopPropagation()
    ereignis.preventDefault()
    /* Zweistufig wie „nichts da?": Ein Fehlklick streicht eine Staffel. */
    if (weg.dataset.sicher !== 'ja') {
      weg.dataset.sicher = 'ja'
      weg.textContent = 'wirklich?'
      weg.classList.add('ak-frage')
      setTimeout(() => {
        if (weg.dataset.sicher !== 'ja') return
        weg.dataset.sicher = ''
        weg.textContent = '✕'
        weg.classList.remove('ak-frage')
      }, 4000)
      return
    }
    weg.disabled = true
    weg.textContent = '…'
    const { ok, text } = await d.staffelWegMelden(id, st, staffelTitelId, eintrag.titel)
    weg.classList.remove('ak-frage')
    weg.textContent = ok ? '✓' : text
    weg.disabled = ok
    if (ok) pille.classList.add('ak-abgehakt')
  })
  return weg
}

function listeStaffel(d, id, eintrag, staffeln, st) {
  /*
    **Ein Film hat keine Folge zum Anklicken — „offen: E1" war eine
    Anweisung ins Leere** (Daniel, 30.08.2026, an „Gintama the Movie" und
    „Pokémon: Blauer Himmel in der Ferne!").

    `empfohleneFolgen()` kennt den Fall seit dem 22.08. und schreibt dort
    „Film". Diese Anzeige hier kannte ihn nicht: Sie baut ihre Kacheln aus
    `folgen`, und bei einem Film ist das die Eins. Wer darauf klickte,
    landete auf einer Seite ohne Folgenliste — und ohne Melde-Knopf.
  */
  if (st.film) return listeFilmZeile(d, id, staffeln, st)
  const erste = Number.isFinite(st.erste) ? st.erste : 1
  const alle = []
  for (let i = 0; i < (st.folgen ?? 0); i++) alle.push(erste + i)
  if (!alle.length) return null

  /*
    **Je Folge genau ein Zustand, aus `folgeZustand()`** (Daniel, 11.09.2026:
    „zustände sind schließlich nur: gemeldet (+datum wann zuletzt), zu
    melden, erneut melden"). Vorher rechnete der Dialog aus dem lokalen
    Speicher und hielt alles Ungemeldete für offen — bei Haikyu!! S1 „E2–25",
    obwohl der Bestand sie belegt und der Knopf daneben „erledigt" sagte.
  */
  const zustaende = alle.map((n) => ({ n, ...d.folgeZustand(id, st.nr, n) }))
  const erledigt = zustaende.filter((z) => z.zustand === 'gemeldet').map((z) => z.n)
  const zuMelden = zustaende.filter((z) => z.zustand === 'melden').map((z) => z.n)
  const erneut = zustaende.filter((z) => z.zustand === 'erneut').map((z) => z.n)
  const offen = [...zuMelden, ...erneut]

  /*
    **Eine Pille je Staffel.** Nummer, Erledigtes und Offenes stehen darin
    nebeneinander — zusammen ergeben sie die Staffel, und getrennt kosteten
    sie den doppelten Rahmen und die doppelte Zeile.
  */
  const pille = document.createElement("span")
  pille.className = offen.length ? "ak-folge" : "ak-folge ak-fertig"
  pille.title = d.zustandZeilen(zustaende).join('\n')

  if (staffeln.length > 1) pille.appendChild(listeStaffelNr(st))

  listeFolgenMarken(d, pille, erledigt, zuMelden, erneut)
  /**
   * **Eine Staffel, die es hier nicht gibt — und nur sie.**
   *
   * Daniel am 06.09.2026: „prüfliste fragt nach s3, netflix hat keine s3,
   * was jetzt? wie melde ich s3 nicht auf netflix? prüfliste bietet keine
   * option dafür." Netflix führt „Sword Art Online" mit zwei Staffeln,
   * unsere Liste mit drei — Alicization läuft dort nicht.
   *
   * Der Knopf „nichts da?" am Zeilenende gilt dem **Verweis**, und der
   * gehört allen Staffeln: Ihn zu drücken hätte S1 und S2 mit gestrichen,
   * die vorhanden und gemeldet sind.
   *
   * Dieser hier meldet **titelgenau**. `titelIdFuer(id, st.nr)` löst die
   * Staffel in unsere AniList-Kennung auf, die Meldung trägt sie als
   * `titelId` — und `fetch-pruefungen.ts` arbeitet damit genau diesen Titel
   * ab, statt über die Adresse zu gehen. Ohne aufgelöste Kennung erscheint
   * er gar nicht: Eine Meldung, die nicht zuzuordnen ist, richtet mehr
   * Schaden an als der fehlende Knopf.
   */
  const staffelTitelId = d.titelIdFuer(id, st.nr)
  if (staffelTitelId && staffeln.length > 1 && offen.length) {
    pille.appendChild(listeStaffelWeg(d, id, eintrag, st, staffelTitelId, pille))
  }
  return pille
}

function listeFolgen(d, id, eintrag) {
  const folgen = document.createElement('div')
  folgen.className = 'ak-folgen'
  const staffeln = d.staffelnVon(id, eintrag)

  /**
   * **Alle Folgen als Bereiche — gemeldet und offen getrennt.**
   *
   * Daniel am 26.08.2026: „der dialog muss alle episoden auflisten, nicht
   * nur erste und letzte der staffel nach unserer umstellung … weil das evtl
   * zu viele zum auflisten sind, sollte ein von bis aufzählung sein."
   *
   * Vorher standen dort zwei Kacheln je Staffel — die erste und die letzte
   * Folge, als Empfehlung, wo anzufangen sei. Seit der Durchlauf jede Folge
   * einzeln meldet, ist das die falsche Auskunft: Es zählt, **welche** Folgen
   * durch sind.
   *
   * Bei One Piece wären das über tausend Kacheln, deshalb Bereiche:
   * `S1 E1-10, E12` statt elf Kästchen.
   */
  for (const st of staffeln) {
    const staffelEl = listeStaffel(d, id, eintrag, staffeln, st)
    if (staffelEl) folgen.appendChild(staffelEl)
  }

  if (!folgen.childElementCount) {
    const leer = document.createElement("span")
    leer.className = "ak-hinweis"
    leer.textContent = "keine Folgenangabe"
    folgen.appendChild(leer)
  }
  return folgen
}

function listeTotKnopf(d, id, eintrag, zeile) {
  /**
   * Der Knopf für einen Verweis, der ins Leere führt.
   *
   * Er steht bewusst am Rand und ohne Farbe: Er wird selten gebraucht, und
   * ein Fehlklick meldet eine Serie als verschwunden, die es noch gibt.
   * Deshalb fragt er einmal nach.
   */
  const tot = document.createElement('button')
  tot.className = 'ak-tot'
  tot.textContent = d.totGilt(id) ? 'nichts da ✓' : 'nichts da?'
  tot.disabled = d.totGilt(id)
  /**
   * „Tot" heißt hier: dort ist nichts abzuspielen.
   *
   * Das trifft drei Fälle, und alle drei sind Daniel begegnet: Die Adresse
   * leitet auf die Startseite um; die Titelseite bietet nur „Erinnern"; oder
   * Netflix zeigt eine Folgenliste, die leer ist und beim Klick mit einem
   * Fehler antwortet (One Punch Man, 22.08.2026). In allen dreien führt der
   * Verweis zu nichts, und genau das wird gemeldet.
   */
  tot.title =
    'Dort ist nichts abzuspielen — Adresse leitet um, keine Folgen, oder Netflix meldet einen Fehler'
  d.klick(tot, async () => {
    if (tot.dataset.sicher !== 'ja') {
      tot.dataset.sicher = 'ja'
      tot.textContent = 'wirklich?'
      tot.classList.add('ak-frage')
      setTimeout(() => {
        if (tot.dataset.sicher !== 'ja') return
        tot.dataset.sicher = ''
        tot.textContent = 'nichts da?'
        tot.classList.remove('ak-frage')
      }, 4000)
      return
    }
    tot.disabled = true
    tot.textContent = '…'
    const { ok, text } = await d.totMelden(id, eintrag.titel)
    tot.classList.remove('ak-frage')
    tot.textContent = ok ? 'nichts da ✓' : text
    tot.disabled = ok
    if (ok) zeile.classList.add('ak-abgehakt')
  })
  return tot
}

function listeZeile(d, id, eintrag) {
  const zeile = document.createElement('div')
  zeile.className = 'ak-zeile'
  zeile.dataset.suchtext = eintrag.titel.toLowerCase()
  /* Wiedervorlage: gelb wie ihre ↻-Pillen, Grund im Tooltip. */
  if (eintrag.wiedervorlage) {
    zeile.classList.add('ak-wiedervorlage')
    zeile.title = eintrag.wiedervorlage
  }

  const link = listeTitelVerweis(d, id, eintrag)
  const asLink = listeAsVerweis(eintrag)
  zeile.appendChild(link)

  /*
    **Die Fußzeile trägt beides: links die Staffeln, rechts das Tun.**

    Vorher standen Titel, Verweis, Kürzel und Knopf alle im selben Fluss und
    brachen unregelmäßig um. Zwei Behälter halten das auseinander, ohne dass
    etwas um dieselbe Zeile konkurriert.
  */
  const fuss = document.createElement('div')
  fuss.className = 'ak-fuss'

  fuss.appendChild(listeFolgen(d, id, eintrag))

  /* Rechts, in fester Reihenfolge: nachschlagen, dann melden. */
  const aktionen = document.createElement('div')
  aktionen.className = 'ak-aktionen'
  if (asLink) aktionen.appendChild(asLink)
  fuss.appendChild(aktionen)
  zeile.appendChild(fuss)

  /*
    **Die ganze Zeile öffnet den Titel, nicht nur seine drei Wörter.**

    Der Titel-Link war das einzige Ziel — bei „7 Seeds" sind das neun Zeichen
    in einer Zeile von siebenhundert Pixeln. Daniel am 31.08.2026: „zeile muss
    klickbar sein."

    Die Knöpfe rechts behalten ihr eigenes Verhalten: Ein Klick, der dort
    landet, ist keiner auf die Zeile.
  */
  d.klick(zeile, (ereignis) => {
    if (ereignis.target.closest('a, button')) return
    link.click()
  })
  aktionen.appendChild(listeTotKnopf(d, id, eintrag, zeile))

  // Was durch ist, bleibt sichtbar, tritt aber zurück.
  /*
    `fertig()` beantwortet dieselbe Frage und kennt die Sonderfälle — etwa,
    dass ein Titel ohne empfohlene Folgen nicht als erledigt gilt. Beim Umbau
    auf Bereiche fiel die lokale Variable `empfohlen` weg; diese Zeile blieb
    stehen und riss den ganzen Dialog mit.
  */
  if (d.fertig(id, eintrag)) {
    zeile.classList.add('ak-abgehakt')
  }
  /* Zurückgestellte stehen in ihrer eigenen Ansicht, nicht in der Liste. */
  if (d.zurueckgestellt(id)) zeile.classList.add('ak-zurueck')
  return zeile
}

globalThis.akNetflixListeZeile = { zeile: listeZeile }
