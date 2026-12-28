/*
  **Endkasten „Durchgang fertig" — eine Darstellung für Netflix, Prime und Disney+** (13.12.2026).

  Daniel, 13.12.2026 (4.32.268): „warum wird durchgang fertig bei amazon anders dargestellt als bei anderen
  seiten? … insgesamt soll es gleich aussehen vom style". Bis dahin baute jede Plattform ihren Bericht selbst:
  Prime als Fließtext mit rohen Adressen in der Prüfliste, Disney+ als Text im roten Melde-Knopf, Netflix als
  graue Zeile. Jetzt liefert jede Plattform nur Daten (`daten`, Aufbau unten), Ort, Aufbau und Farbe kommen von hier.

  `daten`: { fertig, grund, fehler?, zahlen: [{ n, wort, achtung? }], gruppen: [{ art, eintraege: [{ titel, url?, grund? }] }], hinweis? }
  `art`: 'pruefen' (selbst prüfen), 'uebersprungen', 'wartet' (schon gemeldet), 'zurueck' (zurückgestellt), 'gemeldet'.
  Gelb macht nur, was der Mensch tun kann: 'pruefen', 'uebersprungen' und Zahlen mit `achtung`.
*/
{
  /* Reihenfolge der Gruppen: was Arbeit macht, zuerst (design-regeln E4: Häufiges und Grobes zuerst). */
  const GRUPPEN = [
    ['pruefen', 'selbst prüfen'],
    ['uebersprungen', 'übersprungen, bleiben offen'],
    ['wartet', 'schon gemeldet, wird noch zugeordnet'],
    ['zurueck', 'zurückgestellt'],
    ['gemeldet', 'gemeldet'],
  ]
  const ZEICHEN = { gut: '✓', neutral: '■', pruefen: '!', fehler: '✕' }
  /* Was bei einer gelben Gruppe zu tun ist. */
  const TUN = {
    pruefen: 'Titel anklicken und auf der Seite nachsehen.',
    uebersprungen: 'Noch einmal durchgehen; bleibt einer stehen, Titel anklicken.',
  }
  /* Abbruch von Hand und Tageslimit sind keine Fehler; jeder andere Abbruchgrund ist einer (Störung, Schutz, kein Token …). */
  const KEIN_FEHLER = /^(?:von Hand|abgebrochen$|Tageslimit)/
  /* Ab so vielen Einträgen bleibt eine Gruppe zu (design-regeln E4: Listen über 12 klappen ein). */
  const OFFEN_BIS = 12
  const ZU_SCHLUESSEL = 'ak-durchgang-ende-zu'

  const gruppenVon = (daten) =>
    GRUPPEN.map(([art, name]) => ({ art, name, eintraege: (daten.gruppen ?? []).filter((g) => g.art === art).flatMap((g) => g.eintraege ?? []) })).filter(
      (g) => g.eintraege.length,
    )

  /** Farbstufe: rot nur bei echtem Fehler, gelb wenn etwas von Hand zu prüfen ist, grün bei regulärem Ende, sonst neutral. */
  const stufe = (daten) => {
    if (daten.fehler || (!daten.fertig && !KEIN_FEHLER.test(String(daten.grund ?? '')))) return 'fehler'
    const arbeit = gruppenVon(daten).some((g) => g.art === 'pruefen' || g.art === 'uebersprungen') || (daten.zahlen ?? []).some((z) => z.achtung && z.n)
    if (arbeit) return 'pruefen'
    return daten.fertig ? 'gut' : 'neutral'
  }

  /** Das Modell des Kastens, ohne DOM: Stufe, Kopf, Grund, Zahlen und die nicht leeren Gruppen in fester Reihenfolge. */
  const modell = (daten) => ({
    stufe: stufe(daten),
    kopf: daten.fertig ? 'Durchgang fertig' : 'Durchgang abgebrochen',
    grund: daten.fertig ? null : String(daten.grund ?? 'ohne Angabe'),
    fehler: typeof daten.fehler === 'string' ? daten.fehler : null,
    zahlen: (daten.zahlen ?? []).filter((z) => Number.isFinite(z.n)),
    gruppen: gruppenVon(daten),
    hinweis: daten.hinweis ?? null,
  })

  /** Derselbe Inhalt als Text (Tooltip, Kopie, Tests): eine Zeile je Teil, je Eintrag „• Titel – Grund". */
  const text = (daten) => {
    const m = modell(daten)
    const zeilen = [m.grund ? `${m.kopf} · ${m.grund}` : m.kopf]
    if (m.fehler) zeilen.push(m.fehler)
    if (m.zahlen.length) zeilen.push(m.zahlen.map((z) => `${z.n} ${z.wort}`).join(' · '))
    for (const g of m.gruppen) {
      zeilen.push(`${g.name} (${g.eintraege.length}):`)
      for (const e of g.eintraege) zeilen.push(`• ${e.titel || 'ohne Titel'}${e.grund ? ` – ${e.grund}` : ''}`)
    }
    if (m.hinweis) zeilen.push(m.hinweis)
    return zeilen.join('\n')
  }

  const el = (doc, tag, klasse, inhalt) => {
    const e = doc.createElement(tag)
    if (klasse) e.className = klasse
    if (inhalt != null) e.textContent = String(inhalt)
    return e
  }

  /* Nur http(s): Ein Titel aus fremden Daten soll keinen `javascript:`-Verweis bekommen. */
  const sichereAdresse = (url) => (/^https:\/\//.test(String(url ?? '')) ? String(url) : null)

  const eintragBauen = (doc, e) => {
    const li = el(doc, 'li', 'ak-ende-eintrag')
    const adresse = sichereAdresse(e.url)
    const titel = el(doc, adresse ? 'a' : 'span', 'ak-ende-name', e.titel || 'ohne Titel')
    if (adresse) {
      titel.href = adresse
      titel.target = '_blank'
      titel.rel = 'noopener'
      titel.title = adresse
    }
    li.appendChild(titel)
    if (e.grund) li.appendChild(el(doc, 'span', 'ak-ende-warum', e.grund))
    return li
  }

  const gruppeBauen = (doc, g) => {
    const d = el(doc, 'details', `ak-ende-gruppe ak-ende-g-${g.art}`)
    /* Was Arbeit macht, steht offen; Gemeldetes und Zurückgestelltes nur auf Nachfrage. */
    d.open = (g.art === 'pruefen' || g.art === 'uebersprungen') && g.eintraege.length <= OFFEN_BIS
    const s = el(doc, 'summary', 'ak-ende-gruppenkopf', g.name)
    s.appendChild(el(doc, 'span', 'ak-ende-anzahl', g.eintraege.length))
    d.appendChild(s)
    if (TUN[g.art]) d.appendChild(el(doc, 'div', 'ak-ende-tun', TUN[g.art]))
    const ul = el(doc, 'ul', 'ak-ende-liste')
    for (const e of g.eintraege) ul.appendChild(eintragBauen(doc, e))
    d.appendChild(ul)
    return d
  }

  /** Baut den Kasten. `schliessen()` wird beim Klick auf × gerufen. */
  const bauen = (doc, daten, schliessen) => {
    const m = modell(daten)
    const kasten = el(doc, 'section', `ak-ende ak-ende-${m.stufe}`)
    kasten.setAttribute('role', 'status')
    kasten.setAttribute('aria-label', 'Ergebnis des Durchgangs')
    kasten.title = text(daten)
    const kopf = el(doc, 'div', 'ak-ende-kopf')
    const zeichen = el(doc, 'span', 'ak-ende-zeichen', ZEICHEN[m.stufe])
    zeichen.setAttribute('aria-hidden', 'true')
    kopf.appendChild(zeichen)
    kopf.appendChild(el(doc, 'strong', 'ak-ende-titel', m.kopf))
    const zu = el(doc, 'button', 'ak-ende-zu', '×')
    zu.type = 'button'
    zu.setAttribute('aria-label', 'Bericht schließen')
    zu.title = 'Bericht schließen'
    zu.addEventListener('click', schliessen)
    kopf.appendChild(zu)
    kasten.appendChild(kopf)
    if (m.grund) kasten.appendChild(el(doc, 'div', 'ak-ende-grund', m.grund))
    if (m.fehler) kasten.appendChild(el(doc, 'div', 'ak-ende-meldung', m.fehler))
    if (m.zahlen.length) {
      const ul = el(doc, 'ul', 'ak-ende-zahlen')
      for (const z of m.zahlen) {
        const li = el(doc, 'li', z.achtung && z.n ? 'ak-ende-zahl ak-ende-achtung' : 'ak-ende-zahl')
        li.appendChild(el(doc, 'b', null, z.n))
        li.appendChild(el(doc, 'span', null, ` ${z.wort}`))
        ul.appendChild(li)
      }
      kasten.appendChild(ul)
    }
    for (const g of m.gruppen) kasten.appendChild(gruppeBauen(doc, g))
    if (m.hinweis) kasten.appendChild(el(doc, 'div', 'ak-ende-hinweis', m.hinweis))
    return kasten
  }

  const sitzung = () => {
    try {
      return globalThis.sessionStorage ?? null
    } catch {
      return null
    }
  }

  /**
   * Zeigt den Kasten im Platz `.ak-z-ende` des Plattform-Kastens (`akBox`), entfernt ihn bei `daten = null`.
   * Gleicher Inhalt wird nicht neu gebaut (sonst klappt jede Gruppe beim Takt wieder zu); einmal geschlossen,
   * bleibt derselbe Bericht in diesem Tab zu.
   */
  const zeigen = (box, daten) => {
    try {
      if (!box) return
      const doc = box.ownerDocument ?? globalThis.document
      let platz = box.querySelector('.ak-z-ende')
      const schluessel = daten ? text(daten) : null
      let zu = null
      try {
        zu = sitzung()?.getItem(ZU_SCHLUESSEL) ?? null
      } catch {
        /* Ohne Speicher bleibt er offen. */
      }
      if (!daten || zu === schluessel) return platz?.replaceChildren()
      if (!platz) {
        platz = el(doc, 'div', 'ak-z-ende')
        const fuss = box.querySelector('.ak-such-fuss')
        if (fuss) box.insertBefore(platz, fuss)
        else box.appendChild(platz)
      }
      if (platz.firstChild?.dataset?.schluessel === schluessel) return
      const kasten = bauen(doc, daten, () => {
        try {
          sitzung()?.setItem(ZU_SCHLUESSEL, schluessel)
        } catch {
          /* Dann geht er nur bis zum nächsten Zeichnen zu. */
        }
        platz.replaceChildren()
      })
      kasten.dataset.schluessel = schluessel
      platz.replaceChildren(kasten)
    } catch {
      /* Eine Anzeige darf keinen Durchgang aufhalten. */
    }
  }

  globalThis.akDurchgangEndeModell = modell
  globalThis.akDurchgangEndeText = text
  globalThis.akDurchgangEndeBauen = bauen
  globalThis.akDurchgangEndeZeigen = zeigen
}
