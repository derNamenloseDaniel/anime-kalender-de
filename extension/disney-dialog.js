/**
 * Die Prüfliste („Übersicht“-Dialog) der Disney+-Seite, aus `disney.js` herausgelöst (reiner Umbau).
 *
 * Gleiche Bauart wie `amazon-dialog.js`: Der Zustand von `disney.js` liegt als `AK_DISNEY_DIALOG_WELT` bereit
 * (Getter, von `disney.js` gefüllt; `dialog`, `zeigeErledigte` und `zeigeZurueck` auch mit Setter); `with` löst
 * jeden bloßen Namen dort auf, die Rümpfe blieben Zeile für Zeile unverändert. Lädt im Manifest vor `disney.js`;
 * `disney.js` nimmt `AK_DISNEY_DIALOG` entgegen. Ein `let` von `disney.js`, das noch nicht angelegt ist, wirft über den
 * Getter dieselbe „before initialization“-Meldung wie vorher.
 */
globalThis.AK_DISNEY_DIALOG_WELT = { __proto__: null }
// @ts-expect-error TS2410: `with` ist hier Absicht (siehe Kopf); die Namen darin gelten als any
with (globalThis.AK_DISNEY_DIALOG_WELT) {
  function dialogSchliessen() {
    dialog?.remove()
    dialog = null
  }

  /** „▶ alle durchgehen" — der Ablauf steht in `disney-durchgang.js`. */
  function durchgangKnopf(kopf, nochOffen) {
    const lauf = globalThis.AK_DISNEY_DURCHGANG
    if (!lauf || (!nochOffen && !lauf.laeuft())) return
    const knopf = document.createElement('button')
    knopf.type = 'button'
    knopf.style.cssText =
      'padding:2px 9px;border-radius:6px;border:1px solid #ffffff33;background:none;color:#fff;font:11px system-ui,sans-serif;cursor:pointer'
    knopf.textContent = lauf.laeuft() ? '⏹ Durchgang beenden' : '▶ alle durchgehen'
    knopf.title = 'Öffnet die offenen Titel nacheinander, prüft und meldet sie — in diesem Tab.'
    knopf.onclick = () => {
      dialogSchliessen()
      if (lauf.laeuft()) lauf.beenden()
      else lauf.starten()
    }
    kopf.appendChild(knopf)
  }

  function dialogUebernahmeHinweis(kopf) {
    /* Wann das Gemeldete hier wieder verschwindet. */
    if ([...briefkasten.values()].some((n) => n.length >= 0) && briefkasten.size) {
      const lauf = document.createElement('span')
      lauf.style.cssText = 'font-size:11px;opacity:.65;margin-left:auto;white-space:nowrap'
      lauf.textContent = `Übernahme ab ${uhrzeit(naechsteUebernahme())}`
      lauf.title =
        'Der stündliche Datenlauf holt die Meldungen ab und schreibt sie in den Kalender. Danach sind die grünen Bereiche hier weg.'
      kopf.appendChild(lauf)
    }
  }

  function dialogUmschalter(kopf, erledigte, ruhende) {
    const neuZeichnen = () => (dialogSchliessen(), dialogOeffnen())
    /* Gemeldetes und Zurückgestelltes sind standardmäßig ausgeblendet, wie bei Netflix. */
    if (erledigte.length) {
      globalThis.akDisneyUmschalter(document, kopf, `${erledigte.length} gemeldet ${zeigeErledigte ? 'ausblenden' : 'zeigen'}`, () => (zeigeErledigte = !zeigeErledigte), neuZeichnen)
    }
    if (ruhende.length) {
      globalThis.akDisneyUmschalter(document, kopf, `${ruhende.length} zurückgestellt ${zeigeZurueck ? 'ausblenden' : 'zeigen'}`, () => (zeigeZurueck = !zeigeZurueck), neuZeichnen)
    }
  }

  function dialogZeile(e) {
    const zeile = document.createElement('div')
    zeile.style.cssText = 'padding:6px 0;border-top:1px solid #ffffff1a'

    const verweis = document.createElement('a')
    verweis.href = e.url
    verweis.textContent = e.titel
    verweis.style.cssText = 'color:#7dd3fc;text-decoration:none'
    /* Die Zielseite weiß nach einer Umleitung nicht mehr, welcher Titel gemeint war — der Klick hinterlegt ihn. */
    verweis.onclick = () => merkeZiel(e.id)
    zeile.appendChild(verweis)

    const gemeldet = briefkasten.get(e.url) ?? null
    if (gemeldet?.length) {
      const gruen = document.createElement('span')
      gruen.style.cssText = 'margin-left:8px;color:#4ade80'
      gruen.textContent = nachStaffeln(gemeldet)
      zeile.appendChild(gruen)
    } else {
      /* Ohne Meldung: was unser Bestand erwartet, mit „ca." — Disney+ teilt Staffeln anders ein. */
      const grau = document.createElement('span')
      grau.style.cssText = 'margin-left:8px;opacity:.6'
      const wartet = istErledigt(e)
      grau.textContent = wartet ? 'gemeldet, wartet auf Übernahme' : globalThis.akDisneyZeilenText(e, zurueckBis(e.url))
      zeile.appendChild(grau)
    }

    /* „Nicht da" steht in der Liste: Ein nicht verfügbarer Titel leitet auf die Startseite um (26.08.2026). */
    const wegKnopf = document.createElement('button')
    wegKnopf.type = 'button'
    wegKnopf.textContent = 'nichts da?'
    wegKnopf.style.cssText =
      'margin-left:8px;padding:1px 7px;border-radius:6px;border:1px solid #ffffff33;' +
      'background:none;color:#fca5a5;font:11px system-ui,sans-serif;cursor:pointer'
    wegKnopf.onclick = async (ev) => {
      ev.preventDefault()
      wegKnopf.disabled = true
      wegKnopf.textContent = '…'
      const ok = await meldeWeg(e)
      if (!ok) {
        wegKnopf.textContent = 'ging nicht'
        return
      }
      /* Die Zeile verschwindet, sobald der Briefkasten die Meldung kennt — deshalb neu holen. */
      await briefkastenHolen()
      zeigeUebersicht()
      dialogSchliessen()
      dialogOeffnen()
    }
    zeile.appendChild(wegKnopf)

    return zeile
  }

  function dialogOeffnen() {
    if (dialog) return dialogSchliessen()
    const alle = offeneEintraege()
    const erledigte = alle.filter(istErledigt)
    const ruhende = globalThis.akDisneyListe(alle, istErledigt, zurueckBis, { zurueck: true })
    if (!ruhende.length) zeigeZurueck = false /* ohne Zurückgestellte keine Ansicht, kein Knopf zurück */
    const eintraege = globalThis.akDisneyListe(alle, istErledigt, zurueckBis, { erledigte: zeigeErledigte, zurueck: zeigeZurueck })
    dialog = document.createElement('div')
    /* Über dem Kasten: Der Abstand kommt aus dessen Lage, der Kasten ist unterschiedlich hoch (13.09.2026). */
    const kastenOben = disneyKasten().getBoundingClientRect().top
    const unten = Math.max(16, Math.round(window.innerHeight - kastenOben + 12))
    dialog.style.cssText =
      `position:fixed;right:16px;bottom:${unten}px;z-index:2147483001;width:min(460px,92vw);` +
      `max-height:min(70vh,calc(100vh - ${unten + 16}px));overflow:auto;background:#111;color:#fff;border:1px solid #ffffff33;` +
      'border-radius:10px;padding:14px 16px;font:13px/1.5 system-ui,sans-serif;' +
      'box-shadow:0 8px 32px #000a'

    const kopf = document.createElement('div')
    kopf.style.cssText = 'display:flex;align-items:baseline;gap:10px;margin-bottom:10px;flex-wrap:wrap'
    const titelzeile = document.createElement('strong')
    const zaehlung = globalThis.akDisneyZaehlung(alle, istErledigt, zurueckBis)
    titelzeile.textContent = globalThis.akDisneyKopfText(zaehlung)
    kopf.appendChild(titelzeile)
    durchgangKnopf(kopf, zaehlung.offen)

    dialogUebernahmeHinweis(kopf)
    dialogUmschalter(kopf, zeigeZurueck ? [] : erledigte, ruhende)

    const zu = document.createElement('button')
    zu.textContent = '×'
    zu.title = 'Schließen (Esc)'
    zu.style.cssText =
      'background:none;border:none;color:#fff;font-size:18px;cursor:pointer;line-height:1'
    zu.onclick = dialogSchliessen
    kopf.appendChild(zu)
    dialog.appendChild(kopf)

    for (const e of eintraege) dialog.appendChild(dialogZeile(e))
    document.body.appendChild(dialog)
  }

  globalThis.AK_DISNEY_DIALOG = { schliessen: dialogSchliessen, oeffnen: dialogOeffnen }
}
