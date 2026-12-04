/**
 * Die Zeilen der Prime-Übersicht (Titelzeile, Suchzeile, Fortschrittsmarken, Ergebniszeile des Durchgangs),
 * aus `amazon.js` herausgelöst (reiner Umbau, Zeilen und Verhalten wie vorher).
 *
 * Was `amazon.js` im Zustand hält, reicht es als `welt` herein: Lesefunktionen und den Melde-Aufruf. Lädt im Manifest vor
 * `amazon.js`; Aufruf: `globalThis.akPrimeListenZeilen(welt)` liefert die Bauer der Zeilen.
 */
{
  /**
   * „✕ nicht da": Ich habe nachgesehen, den Titel gibt es bei Prime nicht — dasselbe Ergebnis wie der Knopf auf der
   * Seite (`befund: 'weg'`), eine Aussage über das Angebot, nicht über unsere Liste (05.09.2026).
   */
  function nichtDaKnopf(welt, e) {
    const { nichtBeiPrimeMelden } = welt
    const nichtDa = document.createElement('button')
    nichtDa.className = 'ak-umschalter ak-nichtda'
    nichtDa.type = 'button'
    nichtDa.textContent = '✕ nicht da'
    nichtDa.title =
      'Ich habe nachgesehen: Diesen Titel gibt es bei Prime Video nicht.\n' +
      'Wird als „nicht verfügbar" gemeldet, der Verweis verschwindet aus dem Bestand.'
    nichtDa.addEventListener('click', (ev) => {
      ev.stopPropagation()
      void nichtBeiPrimeMelden({ suchUrl: e.url, titel: e.titel }, { art: 'liste' }, nichtDa)
    })
    return nichtDa
  }

  /** Text der Fortschrittsmarke: zwei Aussagen („2 von 9 gemeldet" und der lokale Stand), ausgeschrieben statt „2/9". */
  function fortschrittText(welt, asinEintrag, stand) {
    const gemeldet = welt.gemeldetKurz(asinEintrag)
    if (gemeldet) return stand.includes('/') ? `${gemeldet} gemeldet · ${stand.replace('/', ' von ')}` : `${gemeldet} gemeldet`
    return stand === '✓' ? '✓ gemeldet' : `${stand.replace('/', ' von ')} gemeldet`
  }

  /**
   * Fortschritt und Sendezustand einer Zeile. Lokal abgehakt, beim Worker nichts, muss dastehen („nur auf diesem
   * Rechner", 30.08.2026): die Marke zeigt den lokal gemerkten Befund, die Zeile bleibt, weil keine Meldung liegt.
   */
  function fortschrittMarken(welt, asinEintrag, stand, zeile) {
    const { fertig, nichtAngekommen, staffelUebersicht } = welt
    const marke = document.createElement('span')
    const verloren = nichtAngekommen(asinEintrag)
    marke.className = fertig(asinEintrag) ? 'ak-folge ak-fertig' : 'ak-folge ak-angefasst'
    /* Steht der Titel als Wiedervorlage offen, nennt die Pille den Grund; „gemeldet“ wäre die Aussage von vorher (04.12.2026). */
    const grund = welt.wiedervorlage?.(asinEintrag)
    marke.textContent = grund ? `offen: ${grund.replace(/^Wiedervorlage: /, '')}` : fortschrittText(welt, asinEintrag, stand)
    // Beim Überfahren steht da, welche Staffeln durch sind.
    marke.title = staffelUebersicht(asinEintrag)
    zeile.appendChild(marke)
    if (verloren) {
      const sende = document.createElement('span')
      sende.className = 'ak-folge ak-verloren'
      sende.textContent = 'nur auf diesem Rechner'
      sende.title =
        'Der Befund steht lokal, im Briefkasten liegt dazu nichts. Kurz nach dem Melden ist das normal — bleibt es stehen, ist die Meldung nicht angekommen.'
      zeile.appendChild(sende)
    }
  }

  /** Der Ergebnisbericht des letzten Durchgangs, wenn es einen gibt. */
  function durchgangEndeZeile(welt, kasten) {
    const { primeLaufEndeLesen, suchOffen } = welt
    const ende = primeLaufEndeLesen()
    if (!ende) return
    const zeile = document.createElement('div')
    zeile.className = 'ak-hinweis ak-durchgang-ende'
    zeile.textContent = akPrimeEndeText({ ...ende, suchen: suchOffen().length })
    kasten.appendChild(zeile)
  }

  /** Eine Titelzeile der Liste: Verweis, „nicht da", Zahl der Einträge, Fortschritt. */
  function listenZeileBauen(welt, asinEintrag, e, listenIdJetzt) {
    const { fertig, fortschritt, gtiSprungMerken } = welt
    const zeile = document.createElement('div')
    zeile.className = 'ak-zeile'
    if (fertig(asinEintrag)) zeile.classList.add('ak-abgehakt')

    const verweis = document.createElement('a')
    verweis.className = 'ak-titel'
    verweis.href = e.url
    verweis.textContent = e.titel
    if (asinEintrag === listenIdJetzt) verweis.textContent = `▸ ${e.titel}`
    if (String(asinEintrag).startsWith('amzn1.dv.gti.')) {
      verweis.addEventListener('click', () => gtiSprungMerken(asinEintrag))
    }
    zeile.appendChild(verweis)

    // Getroffen wird die ganze Zeile, nicht nur der Linktext; der Klick auf den Verweis selbst bleibt unberührt (sonst ginge er doppelt auf).
    zeile.style.cursor = 'pointer'
    zeile.addEventListener('click', (ev) => {
      if (/** @type {Element} */ (ev.target).closest('a')) return
      if (/** @type {Element} */ (ev.target).closest('button')) return
      verweis.click()
    })
    zeile.appendChild(nichtDaKnopf(welt, e))

    // Mehrere Staffeln unter einer Seite sind der Regelfall, nicht die Ausnahme.
    const offeneNamen = e.eintraege.filter((x) => x.offen)
    if (offeneNamen.length > 1) {
      const zusatz = document.createElement('span')
      zusatz.className = 'ak-folge'
      zusatz.textContent = `${offeneNamen.length} Einträge`
      zeile.appendChild(zusatz)
    }

    // Der Fortschritt gehört sichtbar in die Zeile: „1/5" sagt, dass hier noch vier Staffeln warten.
    const stand = fortschritt(asinEintrag)
    if (stand) fortschrittMarken(welt, asinEintrag, stand, zeile)
    return zeile
  }

  /**
   * Suchzeilen: Aussichtsreiches oben, abgehakt unten, wackelig ganz unten (die Reihenfolge von `vorschlaege-anbieter.ts`);
   * ein wackeliger Vorschlag wird nicht ausgeblendet, er sagt in der Zeile, woran es liegt.
   */
  function suchZeilenSortiert(welt, suchZeilen) {
    const { istGemeldet } = welt
    return suchZeilen.sort((a, b) => {
      const d = Number(istGemeldet(a[0])) - Number(istGemeldet(b[0]))
      if (d) return d
      const u = Number(Boolean(a[1].unsicher)) - Number(Boolean(b[1].unsicher))
      if (u) return u
      return a[1].titel.localeCompare(b[1].titel, 'de')
    })
  }

  /** Eine Suchzeile: Titel mit Suche nach dem deutschen Begriff, Folgenzahl als Erkennungsmerkmal, „wackelig". */
  function suchZeileBauen(welt, url, e) {
    const { istGemeldet, erwartungZu } = welt
    const zeile = document.createElement('div')
    zeile.className = 'ak-zeile ak-suchzeile'
    // `.ak-abgehakt` blendet die Zeile aus; `istGemeldet` ist dieselbe Quelle wie der Zähler (02.09.2026).
    if (istGemeldet(url) || erwartungZu(url)) zeile.classList.add('ak-abgehakt')

    const verweis = document.createElement('a')
    verweis.className = 'ak-titel'
    // Die Adresse bleibt der Schlüssel; gesucht wird mit dem deutschen `suchbegriff` ohne Gattungswörter (31.08.2026).
    verweis.href = e?.suchbegriff
      ? `https://www.amazon.de/s?k=${encodeURIComponent(e.suchbegriff)}&i=instant-video`
      : url
    verweis.textContent = e.titel
    zeile.appendChild(verweis)

    // Die Folgenzahl ist hier kein Fortschritt, sondern das Erkennungsmerkmal: Die Suche nach „Cowboy Bebop" liefert nur den Film.
    if (e.folgen) {
      const marke = document.createElement('span')
      marke.className = 'ak-folge'
      marke.textContent = `${e.folgen} Folgen`
      marke.title = 'So viele Folgen führt unser Bestand. Zeigt der Treffer deutlich weniger, ist es ein anderes Werk — meist der Film zur Serie.'
      zeile.appendChild(marke)
    }

    // Der Hinweis steht schon hier, nicht erst auf der Suchseite: Hier entscheidet Daniel, was er anfasst.
    if (e.unsicher) {
      const marke = document.createElement('span')
      marke.className = 'ak-folge ak-unsicher'
      marke.textContent = 'wackelig'
      marke.title = e.unsicher + ' — der Anbieter gehört vielleicht einem anderen Werk. Findest du hier nichts, ist das die wahrscheinliche Erklärung.'
      zeile.appendChild(marke)
    }

    zeile.style.cursor = 'pointer'
    zeile.addEventListener('click', (ev) => {
      if (/** @type {Element} */ (ev.target).closest('a')) return
      verweis.click()
    })
    return zeile
  }

  /** Das Suchfeld blendet Zeilen aus, deren Text den Begriff nicht enthält. */
  function listenFilter(suche, inhalt) {
    return () => {
      const q = suche.value.trim().toLowerCase()
      for (const z of inhalt.children) {
        z.style.display = !q || z.textContent.toLowerCase().includes(q) ? '' : 'none'
      }
    }
  }

  globalThis.akPrimeListenZeilen = (welt) => ({
    durchgangEndeZeile: (kasten) => durchgangEndeZeile(welt, kasten),
    listenZeileBauen: (asinEintrag, e, listenIdJetzt) => listenZeileBauen(welt, asinEintrag, e, listenIdJetzt),
    suchZeilenSortiert: (suchZeilen) => suchZeilenSortiert(welt, suchZeilen),
    suchZeileBauen: (url, e) => suchZeileBauen(welt, url, e),
    listenFilter,
  })
}
