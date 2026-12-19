/**
 * Der Diagnosebericht der Amazon-Seite (`bericht`, `berichtHerunterladen` samt Hilfen), aus `amazon.js`
 * herausgelöst (reiner Umbau).
 *
 * Gleiche Bauart wie `amazon-knopf-zeichnen.js`: Der Zustand von `amazon.js` liegt als `AK_BERICHT_WELT`
 * bereit (Getter, von `amazon.js` gefüllt); `with` löst jeden bloßen Namen dort auf, die Rümpfe blieben
 * Zeile für Zeile unverändert. Lädt im Manifest vor `amazon.js`; `amazon.js` nimmt `AK_BERICHT` entgegen.
 * Ein `let` von `amazon.js`, das beim Bericht noch nicht angelegt ist, wirft über den Getter dieselbe
 * „before initialization“-Meldung wie vorher (`berichtSicher`).
 */
globalThis.AK_BERICHT_WELT = { __proto__: null }
// @ts-expect-error TS2410: `with` ist hier Absicht (siehe Kopf); die Namen darin gelten als any
with (globalThis.AK_BERICHT_WELT) {
  /** Ein Abschnitt des Berichts darf scheitern, ohne den Rest zu verlieren; der Fehler steht dann im Bericht. */
  const berichtSicher = (f) => {
    try {
      return f()
    } catch (e) {
      return /before initialization/.test(e?.message) ? 'noch nicht angelegt: die Seite wartet auf eine Titel-Kennung' : `FEHLER: ${e?.message ?? e}`
    }
  }

  /* Warum der Kasten fehlt: Player oder fremde Seite? Auf der Prime-Startseite war er am 26.09.2026 unsichtbar. */
  const berichtSichtbarkeit = () => {
    return {
      imPlayer: imPlayer(),
      seiteGehtUnsAn: seiteGehtUnsAn(),
      fensterHoehe: window.innerHeight,
      container: [...document.querySelectorAll('.webPlayerSDKContainer, [data-testid="player-container"]')].map((e) => ({
        klasse: String(e.className).slice(0, 80),
        hoehe: e.offsetHeight,
      })),
      videos: [...document.querySelectorAll('video')].map((v) => ({
        stumm: v.muted,
        lautstaerke: v.volume,
        bereit: v.readyState,
        hoehe: v.offsetHeight,
        imContainer: Boolean(v.closest('.webPlayerSDKContainer, [data-testid="player-container"]')),
      })),
    }
  }

  const berichtZustand = () => {
    const sicher = berichtSicher
    return {
      id: sicher(() => id),
      listenId: sicher(() => listenId),
      eintrag: sicher(() => (eintrag ? { titel: eintrag.titel, ausSuche: Boolean(eintrag.ausSuche) } : null)),
      letzteKennung: sicher(() => letzteKennung),
      staffelKennung: sicher(() => staffelKennung()),
      staffelNummer: sicher(() => staffelNummer()),
      /* Damit der nächste Bericht zeigt, welche der drei Quellen geantwortet hat. */
      staffelAusAdresse: sicher(() => staffelAusAdresse()),
      staffelAusSeite: sicher(() => staffelAusSeite()),
      gemeldeteStaffelNummer: sicher(() => gemeldeteStaffelNummer ?? null),
      gabStaffelwechsel: sicher(() => gabStaffelwechsel),
      letzteZahl: sicher(() => letzteZahl),
      letzterStand: sicher(() => letzterStand),
      letzterFortschritt: sicher(() => new Date(letzterFortschritt).toISOString()),
      wartetSeitMs: sicher(() => Date.now() - letzterFortschritt),
      langsam: sicher(() => langsam),
      leerlauf: sicher(() => leerlauf),
      taktMs: sicher(() => taktMs),
      taktMax: sicher(() => taktMax),
      takte: sicher(() => takte),
    }
  }

  const berichtZaehlstand = () => {
    return {
      gesamt: gesehen?.gesamt ?? null,
      fuerAdresse: gesehen?.fuerAdresse ?? null,
      nummern: [...(gesehen?.nummern ?? [])].sort((a, b) => a - b),
      jeFolge: [...(gesehen?.jeFolge ?? new Map())].map(([nr, sp]) => [nr, sp]),
      /* Ohne `abschnitte` war der Bericht vom 30.08.2026 nicht auswertbar: `istVollstaendig()` zählt dort allein `offen`. */
      abschnitte: gesehen?.abschnitte ?? null,
    }
  }

  const bericht = () => {
    const sicher = berichtSicher
    return {
      erwartungsLage: erwartungsLage(),
      sichtbarkeit: sicher(berichtSichtbarkeit),
      /*
        Was der Knopf sagt — und was die Sperren dazu beitragen. Am 02.09.2026 stand dort „✓ alles gemeldet",
        während die Checkliste „offen" zeigte; von außen war nicht zu sehen, welche Bedingung greift.
      */
      knopfLage: sicher(() => ({
        text: knopf?.textContent ?? null,
        gesperrt: Boolean(knopf?.disabled),
        sichtbar: knopf?.style?.display !== 'none',
        imKasten: Boolean(knopf?.closest?.('.ak-amazon-suchhinweis')),
        /* Die drei Bedingungen, die ihn sperren — einzeln, damit erkennbar ist, welche. */
        seiteOffen: seiteOffen(),
        gemeldeteStaffel: gemeldeteStaffelNummer,
        lokalAbgehakt: Object.keys(erledigt[listenId]?.staffeln ?? {}),
        fertigLaut: fertig(listenId),
      })),
      /* Alle gtis im Quelltext der Seite: steht JustWatchs gti irgendwo, auch wenn der Kopf eine andere trägt (19.09.2026, Air Gear)? */
      gtisImQuelltext: sicher(() => [
        ...new Set(String(seitenHtml() ?? '').match(/amzn1\.dv\.gti\.[0-9a-f-]{36}/g) ?? []),
      ].slice(0, 80)),
      erzeugtAm: new Date().toISOString(),
      version: globalThis.akKontext.version() ?? 'unbekannt',
      /* Der Durchgang und wie der letzte endete — die Spur überlebt den Seitenwechsel. */
      durchgang: sicher(() => ({ lauf: primeLaufLesen(), ende: primeLaufEndeLesen() })),
      adresse: location.href,
      zustand: berichtZustand(),
      zaehlstand: sicher(berichtZaehlstand),
      /* Die Seitenlage entscheidet, ob ein Film oder eine Staffel vor uns liegt (Halo: Legends, 27.08.2026). */
      lage: sicher(() => seitenLage()),
      istFilmSeite: sicher(() => istFilmSeite()),
      quelltextVeraltet: sicher(() => quelltextVeraltet()),
      seite: sicher(() => ({
        titel: document.title,
        folgenImDom: document.querySelectorAll('[data-testid="episode-list-item"], li[data-automation-id^="ep-"]').length,
        knopfText: document.querySelector('.ak-amazon-knopf')?.textContent ?? null,
      })),
      /* Was sonst das Verhalten erklärt: Größe der Listen, laufender Suchauftrag, Zugangsart — knapp, der Bericht soll gelesen werden. */
      umfeld: sicher(() => ({
        eintraegeInListe: Object.keys(liste ?? {}).length,
        erledigteEintraege: Object.keys(erledigt ?? {}).length,
        offeneSuchen: Object.keys(suchliste ?? {}).length,
        suchauftrag: suchauftrag(),
        zugangsart: zugangsart(),
        abos: abos(),
        ueberKanal: ueberKanal(),
      })),
      tagebuch,
    }
  }

  /**
   * **Der Auslöser ist ein DOM-Ereignis, keine Variable.**
   *
   * `window.AK = …` war der falsche Weg: Ein Content-Script läuft in einer
   * eigenen Welt mit eigenem `window`. In der Konsole der Seite kam nur
   * „AK is not defined" an (Daniel, 27.08.2026, mit Bild).
   *
   * Das `document` teilen beide Welten, und DOM-Ereignisse gehen hindurch.
   * Der Befehl für die Konsole lautet deshalb:
   *
   *     document.dispatchEvent(new CustomEvent('ak-report'))
   */
  /**
   * **Der Bericht landet als Datei — zwei Wege dorthin.**
   *
   * Das Ereignis geht aus jedem Scope, auch aus `top`: Beide Welten teilen
   * sich das `document`.
   *
   *     document.dispatchEvent(new CustomEvent('ak-report'))
   *
   * `AK.report()` bleibt daneben stehen. Es funktioniert nur, wenn die Konsole
   * auf den Scope der Erweiterung umgeschaltet ist — dafür war es gedacht, und
   * genau so hat Daniel es benutzt. In 3.61 habe ich es ersatzlos gestrichen,
   * statt beide Wege zu lassen; die Folge war „AK is not defined" an einer
   * Stelle, an der es vorher ging (27.08.2026).
   */
  const berichtHerunterladen = () => {
    const daten = JSON.stringify(bericht(), null, 2)
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([daten], { type: 'application/json' }))
    a.download = `anime-kalender-diagnose-${new Date().toISOString().replace(/[:.]/g, '-')}.json`
    document.body.appendChild(a)
    a.click()
    a.remove()
    console.log('[Anime-Kalender] Diagnosebericht heruntergeladen.')
    return 'Bericht heruntergeladen.'
  }

  globalThis.AK_BERICHT = { bericht, herunterladen: berichtHerunterladen }
}
