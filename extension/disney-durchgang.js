/**
 * **„▶ alle durchgehen" für Disney+** (27.09.2026).
 *
 * Daniel am 25.09.2026: „hier wäre alles durchgehen trotzdem nice, dann kann er im hintergrund
 * weiter sammeln, während ich tab wechsele". Disney+ braucht keinen Player: Die Titelseite prüft
 * alle Folgen selbst (`disney.js`, `vielleichtPruefen`) und bietet danach „▸ … melden" an. Der
 * Durchgang tut nur, was Daniel von Hand täte — Titel öffnen, auf das Ergebnis warten, melden,
 * weiter. Kein zweiter Meldeweg: gemeldet wird über dieselbe Funktion wie beim Klick.
 *
 * - **Die sichtbare Seite navigiert** von Titel zu Titel. Frames wie bei Prime gehen hier nicht,
 *   Disney+ ist eine Einzelseiten-App mit Anmeldung.
 * - **Der Lauf gehört dem Tab** (`sessionStorage`), endet nach zwei Stunden und spätestens, wenn
 *   nichts mehr offen ist. Ein Titel, der nach drei Minuten kein Ergebnis hat (Umleitung, Fehlerseite,
 *   leere Antwort), wird übersprungen und steht am Ende in der Liste — „nicht da" bleibt eine
 *   Entscheidung von Hand: Der Lauf meldet nichts an den Worker (Disney+ kennt drei Gründe für
 *   ein Nein, `quellen.md`). Sagt Disney+ selbst „nicht in deinem Gebiet" oder leitet auf die
 *   Startseite um, merkt sich der Lauf das nur lokal (`zurueckstellung`, 7 Tage), damit nicht
 *   jeder Durchgang dieselben Titel wieder öffnet (13.10.2026).
 * - `disney.js` meldet über zwei Ereignisse: `ak-disney-geprueft` ({ url, zuMelden, fehler }) und
 *   `ak-disney-gemeldet` ({ ok }).
 */
;(() => {
  const LAUF = 'ak-disney-lauf'
  const ENDE = 'ak-disney-lauf-ende'
  const LAUF_HOECHSTENS_MS = 2 * 60 * 60 * 1000
  const SEITE_HOECHSTENS_MS = 3 * 60 * 1000
  /* Zeit, die eine Seite zum Laden und Umleiten bekommt, bevor ihr Zustand zählt. */
  const ANKOMMEN_MS = 10_000

  /* Wie lange ein Titel nach „nicht verfügbar" im Durchgang ruht; danach fragt der Lauf wieder (Disney+ kann ihn aufnehmen). */
  const ZURUECK = 'ak-disney-zurueck'
  const ZURUECK_MS = 7 * 24 * 60 * 60 * 1000

  /**
   * Das lokale Gedächtnis (`dauer` = localStorage, über Durchgänge hinweg): Adresse → Zeit, zu der
   * ein Durchgang „nicht verfügbar" sah. Es ändert nichts am Worker und nichts an der Wiedervorlage.
   */
  function zurueckstellung({ dauer, jetzt }) {
    const lesen = () => {
      try {
        return JSON.parse(dauer.getItem(ZURUECK) ?? '{}')
      } catch {
        return {}
      }
    }
    const gilt = (url) => jetzt() - (lesen()[url] ?? -Infinity) < ZURUECK_MS
    return {
      gilt,
      /** Bis wann (ms) die Rückstellung gilt; `null`, wenn der Titel nicht zurückgestellt ist. */
      bis: (url) => (gilt(url) ? lesen()[url] + ZURUECK_MS : null),
      merke(url) {
        const frisch = Object.fromEntries(Object.entries(lesen()).filter(([u]) => gilt(u)))
        try {
          dauer.setItem(ZURUECK, JSON.stringify({ ...frisch, [url]: jetzt() }))
          /* Der Worker zählt Zurückgestellte nicht (`disney-zurueck-melden.js`, 13.12.2026). */
          globalThis.akDisneyZurueckGeaendert?.()
        } catch {
          /* Ohne Speicher gilt die Rückstellung nur für diesen Lauf (`erledigt`). */
        }
      },
      /** Die zurückgestellten unter den offenen Einträgen, die dieser Lauf nicht selbst abgehakt hat. */
      uebrige: (offene, erledigt) => offene.filter((e) => !erledigt.includes(e.url) && gilt(e.url)).map((e) => e.url),
    }
  }

  /** Die Angaben der Endanzeige (`endeText`). */
  const endeInfo = (lauf, grund, zurueck) => ({
    grund,
    erledigt: lauf.erledigt.length,
    uebersprungen: lauf.uebersprungen,
    schon: lauf.schon ?? [],
    gebiet: lauf.gebiet ?? [],
    zurueck,
  })

  /**
   * Der Hinweistext „nicht in deinem Gebiet verfügbar" ist Disney+' eigene Auskunft und der einzige
   * Fall, den der Durchgang meldet (Daniel, 21.10.2026: sechs von Hand geprüfte Titel blieben in der
   * Liste). Startseiten-Umleitung und Zeitablauf melden weiter nichts (Rooster Fighter, 13.10.2026).
   */
  function gebietMelden({ lauf, meldeGebiet, lesen, schreiben, zurueck, nichtDa, abhaken }) {
    const url = lauf.aktuell
    lauf.meldet = true
    schreiben(lauf)
    Promise.resolve(meldeGebiet(url)).catch(() => false).then((ok) => {
      const jetztLauf = lesen()
      if (jetztLauf?.aktuell !== url) return
      if (!ok) return nichtDa(jetztLauf, 'nicht in deinem Gebiet verfügbar (Meldung kam nicht an)')
      zurueck.merke(url)
      jetztLauf.gebiet = [...(jetztLauf.gebiet ?? []), url]
      abhaken(jetztLauf, null)
    })
  }

  /** Der Lauf im Tab-Speicher: `lesen` liefert nur einen Lauf, der noch keine zwei Stunden alt ist. */
  function laufSpeicher({ speicher, jetzt }) {
    const lesen = () => {
      try {
        const lauf = JSON.parse(speicher.getItem(LAUF) ?? 'null')
        return lauf && jetzt() - lauf.seit <= LAUF_HOECHSTENS_MS ? lauf : null
      } catch {
        return null
      }
    }
    const schreiben = (lauf) => {
      try {
        speicher.setItem(LAUF, JSON.stringify(lauf))
      } catch {
        /* Ohne Speicher endet der Lauf mit dem nächsten Seitenwechsel. */
      }
    }
    return { lesen, schreiben }
  }

  /** Ein Takt: was die Seite über den aktuellen Titel sagt, entscheidet über Rückstellung, Übernahme oder Zeitablauf. */
  function taktPruefen({ lauf, seitenStart, jetzt, zustand, meldeGebiet, lesen, schreiben, zurueck, nichtDa, abhaken, beenden }) {
    const seit = jetzt() - lauf.seiteSeit
    /* Eine Seite, die vor dem Öffnen des Ziels geladen wurde, läuft bis zum Seitenwechsel weiter: ihr Zustand gehört dem Titel davor. */
    const z = seitenStart >= lauf.seiteSeit ? zustand(lauf.aktuell) : {}
    /* Disney+ sagt es selbst („nicht in deinem Gebiet verfügbar", Dialog mit „OK"): kein Warten auf die Schonzeit der Startseite. */
    if (z.gebiet && seit > 1000 && !lauf.meldet) return gebietMelden({ lauf, meldeGebiet, lesen, schreiben, zurueck, nichtDa, abhaken })
    /* Disney+ leitet einen nicht verfügbaren Titel auf die Startseite um (Dialog „Je nach Standort …"). */
    if (z.startseite && seit > ANKOMMEN_MS) return nichtDa(lauf, 'nicht verfügbar (Startseite)')
    /* Eine andere Titelseite heißt: Daniel hat übernommen — der Lauf zieht ihm den Tab nicht weg. Die Zielseite selbst ist keine andere, auch wenn ihr Eintrag fehlt. */
    if (z.kennung && !z.amZiel && z.eintragUrl !== lauf.aktuell && seit > ANKOMMEN_MS) return beenden(lauf, 'von Hand übernommen')
    if (seit > SEITE_HOECHSTENS_MS) abhaken(lauf, 'kein Ergebnis nach 3 Minuten')
  }

  /** Die Ablauflogik ohne Browser — `disney-durchgang.test.cjs` spielt sie im Sandkasten. */
  function durchgang({ speicher, dauer, seitenStart = Infinity, jetzt, offene, oeffne, melde, meldeGebiet = async () => false, ende, zustand = () => ({}), limit = () => null }) {
    const zurueck = zurueckstellung({ dauer, jetzt })
    const { lesen, schreiben } = laufSpeicher({ speicher, jetzt })
    function beenden(lauf, grund) {
      const info = endeInfo(lauf, grund, zurueck.uebrige(offene(), lauf.erledigt))
      try {
        speicher.removeItem(LAUF)
        speicher.setItem(ENDE, JSON.stringify(info))
      } catch {
        /* Das Ende wird trotzdem angezeigt. */
      }
      ende(info)
    }
    function weiter(lauf) {
      /* Das Tageslimit des Workers (tageslimit.js) hält den Durchgang an, statt Meldungen ins Leere zu schicken. */
      if (limit()) return beenden(lauf, limit())
      const naechster = offene().find((e) => !lauf.erledigt.includes(e.url) && !zurueck.gilt(e.url))
      if (!naechster) return beenden(lauf, 'nichts mehr offen')
      lauf.aktuell = naechster.url
      lauf.seiteSeit = jetzt()
      lauf.meldet = false
      schreiben(lauf)
      oeffne(naechster)
    }
    function abhaken(lauf, uebersprungen, schon = false) {
      if (uebersprungen) lauf.uebersprungen.push({ url: lauf.aktuell, grund: uebersprungen })
      /* Schon gemeldet ist kein Überspringen: Der Titel war beantwortet, nur die Liste wusste es nicht. */
      if (schon) (lauf.schon ??= []).push(lauf.aktuell)
      lauf.erledigt.push(lauf.aktuell)
      weiter(lauf)
    }
    /* Disney+ führt den Titel hier offenbar nicht: lokal merken und weiter — gemeldet wird nichts. */
    function nichtDa(lauf, grund) {
      zurueck.merke(lauf.aktuell)
      abhaken(lauf, grund)
    }
    return {
      laeuft: () => Boolean(lesen()),
      starten: () => weiter({ seit: jetzt(), erledigt: [], uebersprungen: [], aktuell: null }),
      beenden() {
        const lauf = lesen()
        if (lauf) beenden(lauf, 'von Hand')
      },
      geprueft(d) {
        const lauf = lesen()
        if (!lauf || lauf.meldet || d?.url !== lauf.aktuell) return
        if (!(d.zuMelden > 0)) return abhaken(lauf, d.fehler ? `keine Antwort (${d.fehler})` : null, d.schon > 0)
        lauf.meldet = true
        schreiben(lauf)
        melde()
      },
      gemeldet(d) {
        const lauf = lesen()
        if (lauf?.meldet && !d?.ok && limit()) return beenden(lauf, limit())
        if (lauf?.meldet) abhaken(lauf, d?.ok ? null : 'Meldung kam nicht an')
      },
      takt() {
        const lauf = lesen()
        if (lauf?.aktuell) taktPruefen({ lauf, seitenStart, jetzt, zustand, meldeGebiet, lesen, schreiben, zurueck, nichtDa, abhaken, beenden })
      },
    }
  }
  /**
   * Daten des gemeinsamen Endkastens (`durchgang-ende.js`): Störungen sind „selbst prüfen“ und rot, Auskünfte zurückgestellt,
   * Gebiet und „schon gemeldet“ stehen unter „gemeldet“. `titelFuer(url)` liefert den Namen. Auskunft und Störung trennt
   * `AUSKUNFT` (unten, bei `akDisneyEndeRot`): „nicht verfügbar (Startseite)“ stellt `nichtDa` 7 Tage zurück, jeder andere Grund ist Störung.
   */
  function endeDaten({ grund, erledigt, uebersprungen, schon = [], gebiet = [], zurueck = [] }, titelFuer) {
    const eintrag = (url, warum) => {
      const name = titelFuer(url)
      return { titel: name && name !== url ? name : 'Titel ohne Namen', url, grund: warum }
    }
    const auskunft = uebersprungen.filter((u) => AUSKUNFT.test(String(u.grund ?? '')))
    const stoerung = uebersprungen.filter((u) => !auskunft.includes(u))
    return {
      fertig: grund === 'nichts mehr offen',
      grund,
      fehler: stoerung.length ? `${stoerung.length} Titel mit Störung, bitte selbst prüfen` : null,
      zahlen: [{ n: erledigt, wort: 'Titel' }],
      gruppen: [
        { art: 'pruefen', eintraege: stoerung.map((u) => eintrag(u.url, u.grund)) },
        { art: 'zurueck', eintraege: auskunft.map((u) => eintrag(u.url, `${u.grund}, 7 Tage`)) },
        { art: 'zurueck', eintraege: zurueck.map((u) => eintrag(u, '7 Tage, Disney+ zeigte „nicht verfügbar“')) },
        { art: 'gemeldet', eintraege: [...schon.map((u) => eintrag(u, 'schon gemeldet')), ...gebiet.map((u) => eintrag(u, 'nicht in deinem Gebiet verfügbar'))] },
      ],
    }
  }
  /**
   * Zeigt die Seite Disney+' Hinweis „Dieser Inhalt ist zurzeit nicht in deinem Gebiet verfügbar."?
   * Nur der deutsche Wortlaut ist belegt (Daniel, 13.10.2026, `/de-de/home`); ein Fehlercode in der
   * Netzwerkantwort liegt nicht vor.
   */
  const gebietGesperrt = (text) => /nicht in deinem Gebiet verfügbar/i.test(String(text ?? ''))
  globalThis.akDisneyDurchgang = durchgang
  globalThis.akDisneyZurueckBis = (dauer, url, jetzt) => zurueckstellung({ dauer, jetzt: () => jetzt }).bis(url)
  /** Schlüssel und Dauer der Zurückstellung für die Meldung an den Worker (`disney-zurueck-melden.js`). */
  globalThis.AK_DISNEY_ZURUECK = { SCHLUESSEL: ZURUECK, MS: ZURUECK_MS }
  /**
   * Zählung der Liste: zurückgestellte Titel sind nicht offen (Daniel, 31.10.2026: Anzeige „6 zurückgestellt“ neben „6 offen“).
   * `bisFuer(url)` liefert das Ende der Rückstellung oder `null`; `bis` ist das früheste Ende.
   */
  globalThis.akDisneyZaehlung = (eintraege, istErledigt, bisFuer) => {
    const ruhend = eintraege.filter((e) => !istErledigt(e) && bisFuer(e.url) !== null)
    const bis = ruhend.length ? Math.min(...ruhend.map((e) => bisFuer(e.url))) : null
    return { offen: eintraege.filter((e) => !istErledigt(e)).length - ruhend.length, zurueck: ruhend.length, bis }
  }
  const tag = (ms) => new Date(ms).toLocaleDateString('de-DE', { day: 'numeric', month: 'numeric', timeZone: 'Europe/Berlin' })
  globalThis.akDisneyBisText = (ms) => `bis ${tag(ms)}`
  /** Kopfzeile der Liste: nennt nur die offenen Titel; die Zurückgestellten stehen mit Datum in ihren Zeilen, die Pille nennt sie zusätzlich. */
  globalThis.akDisneyKopfText = (z) =>
    z.offen ? `${z.offen} Titel zu prüfen` : z.zurueck ? `${z.zurueck} zurückgestellt ${globalThis.akDisneyBisText(z.bis)}` : 'Alles gemeldet'
  /** Zeile eines offenen Titels: zurückgestellt mit Datum, sonst was der Bestand erwartet (mit „ca.“ — Disney+ teilt Staffeln anders ein). */
  globalThis.akDisneyZeilenText = (e, bis) => {
    if (bis !== null) return `zurückgestellt ${globalThis.akDisneyBisText(bis)}`
    const folgen = e.staffeln.filter((st) => st.offen).reduce((n, st) => n + (st.folgen ?? 0), 0)
    return `${e.offen} Staffel${e.offen === 1 ? '' : 'n'}` + (folgen ? `, ca. ${folgen} Folgen` : '')
  }
  /** Text der Pille am Kasten. */
  globalThis.akDisneyPilleText = (offen, z) => {
    const ruhend = z.zurueck ? `${z.zurueck} zurückgestellt ${globalThis.akDisneyBisText(z.bis)}` : ''
    if (offen) return `Anime-Kalender: ${offen} offen${ruhend ? ` · ${ruhend}` : ''}`
    return ruhend ? `Anime-Kalender: ${ruhend}` : 'Anime-Kalender ✓'
  }
  globalThis.akDisneyEndeDaten = endeDaten
  /**
   * Rot ist der Endkasten nur bei einer Störung (Daniel, 13.12.2026). Eine Auskunft ist keine: „nicht verfügbar
   * (Startseite)“ heißt, Disney+ führt den Titel nicht (wie bei Netflix „nicht bei Netflix“); Gebiet-Meldungen,
   * Zurückgestellte und Gemeldete stehen gar nicht unter `uebersprungen`. Jeder andere Grund (keine Antwort,
   * Meldung kam nicht an, Zeitablauf) ist eine Störung — auch ein unbekannter, damit nichts still grün wird.
   */
  const AUSKUNFT = /^nicht verfügbar \(Startseite\)$/
  globalThis.akDisneyEndeRot = (info) => (info?.uebersprungen ?? []).some((u) => !AUSKUNFT.test(String(u.grund ?? '')))
  /**
   * Welche Titel die Liste als Zeilen zeigt (wie bei Netflix, Daniel 13.12.2026): zurückgestellte sind keine Einträge,
   * sie stehen hinter „N zurückgestellt“ (`zurueck`); `erledigte` nimmt die Gemeldeten dazu.
   */
  globalThis.akDisneyListe = (eintraege, istErledigt, bisFuer, { erledigte = false, zurueck = false } = {}) => {
    const ruht = (e) => !istErledigt(e) && bisFuer(e.url) !== null
    if (zurueck) return eintraege.filter(ruht)
    return eintraege.filter((e) => (istErledigt(e) ? erledigte : !ruht(e)))
  }
  /** Umschaltknopf der Prüfliste (`gemeldet zeigen`, `zurückgestellt zeigen`): hängt ihn an `kopf`, Klick schaltet um und zeichnet neu. */
  globalThis.akDisneyUmschalter = (dok, kopf, text, umschalten, neuZeichnen) => {
    const knopf = dok.createElement('button')
    knopf.type = 'button'
    knopf.style.cssText =
      'padding:2px 9px;border-radius:6px;border:1px solid #ffffff33;background:none;' +
      'color:#fff;font:11px system-ui,sans-serif;cursor:pointer'
    knopf.textContent = text
    knopf.onclick = () => (umschalten(), neuZeichnen())
    kopf.appendChild(knopf)
  }
  globalThis.akDisneyGebietGesperrt = gebietGesperrt
  if (typeof document === 'undefined' || typeof location === 'undefined') return

  const seite = () => globalThis.AK_DISNEY
  const lauf = durchgang({
    speicher: sessionStorage,
    dauer: localStorage,
    seitenStart: Date.now(),
    jetzt: () => Date.now(),
    offene: () => seite()?.offene() ?? [],
    oeffne: (e) => {
      seite()?.merkeZiel(e.id)
      location.href = e.url
    },
    melde: () => void seite()?.melden(),
    meldeGebiet: (url) => seite()?.meldeGebiet(url),
    ende: (info) => seite()?.zeigeEnde(info),
    zustand: (ziel) => ({ ...seite()?.zustand(ziel), gebiet: gebietGesperrt(document.body?.innerText) }),
    limit: () => globalThis.AK_TAGESLIMIT?.text() ?? null,
  })
  globalThis.AK_DISNEY_DURCHGANG = lauf
  document.addEventListener('ak-disney-geprueft', (ev) => lauf.geprueft(ev.detail))
  document.addEventListener('ak-disney-gemeldet', (ev) => lauf.gemeldet(ev.detail))
  /* 5 s, ohne laufenden Durchgang nur ein Lesen des Tab-Speichers; ruht im verdeckten Tab, solange kein Durchgang läuft. */
  globalThis.akSichtbarerTakt(lauf.takt, 5000, { auchVerdeckt: lauf.laeuft })
})()
