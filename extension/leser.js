/**
 * Läuft in der Seitenwelt: liest den Player und hört mit, was Netflix selbst lädt.
 *
 * **Warum getrennt vom Knopf:** Ein gewöhnliches Content-Skript läuft in einer
 * eigenen, abgeschotteten Welt. Es sieht das DOM, aber **nicht** die
 * JavaScript-Objekte der Seite — `window.netflix` ist dort schlicht nicht da.
 * Genau daran ist die erste Fassung gescheitert: Der Knopf fand nie Tonspuren,
 * auch nicht in einer laufenden Folge (Daniel, 22.08.2026, mit Bild).
 *
 * **Warum zusätzlich mitgehört wird:** Die Seite weiß mehr, als sie anzeigt.
 * Daniels Frage, 22.08.2026: „nutze die extension um daten zu sammeln, was dort
 * alles im netzwerktab auslesbar ist, und vielleicht existieren ja dort bereits
 * alle infos, und ich muss noch weniger machen." Genau die Prüfung, die der
 * Skill `netzwerkverkehr-statt-scraping` vorschreibt — nur diesmal von innen,
 * weil Netflix von außen nicht abgefragt werden darf.
 *
 * Mitgehört wird ausschließlich, was die Seite ohnehin lädt, weil Daniel sie
 * geöffnet hat. Es wird nichts angefordert.
 */
;(() => {
  // Seit dem 22.08.2026 laeuft dieses Skript nur auf Netflix. Crunchyroll
  // lesen wir ueber die Content-API; dort hat die Erweiterung nichts mehr zu
  // suchen, und was sie nicht anfasst, kann sie auch nicht stoeren.
  const MARKE = 'ak-spuren'
  /** Die Folgenliste einer Staffel — Nummer und Kennung je Folge. */
  const MARKE_FOLGEN = 'ak-folgenliste'
  /** Steuerbefehle vom Melder: Videodaten zu/auf, Liste nachfragen. */
  const MARKE_STEUER = 'ak-steuer'

  /* Woher die Folgenliste kommt — gemessen am 26.08.2026 an Beyblade X. */
  const GRAPHQL = 'https://web.prod.cloud.netflix.com/graphql'
  const FOLGEN_OPERATION = 'PreviewModalEpisodeSelectorSeasonEpisodes'
  const FOLGEN_QUERY = { id: '4cf0a279-dd32-454d-9758-486359c0d48b', version: 102 }

  // --- Der Player ----------------------------------------------------------

  /* Die Lese-Helfer stehen in `leser-hilfen.js` (lädt im Manifest davor). */
  const { netflixSpuren, reihenNummer, folgeUndStaffel, folgenNummer, flach, pfadeMitZahlen, sammleFolgen } = globalThis.AK_LESER_HILFEN

  // --- Netflix' eigene Auskunft über die Reihe ------------------------------

  /**
  // Ohne Aufrufer, seit der Mitschnitt heraus ist. Der Auswerter bleibt
  // stehen, weil er an Daniels echter Antwort geprueft ist — es fehlt nur
  // der Weg, auf dem die Antwort hereinkommt.
   * Was die Seite selbst über Serie, Staffeln und Folgen weiß.
   *
   * Beim Abspielen holt Netflix
   * was das Raten überflüssig macht (Daniel hat den Aufruf am 22.08.2026 im
   * Netzwerkverkehr gefunden):
   *
   *     video.id            die **Serie** — nicht die Folge
   *     video.currentEpisode die gerade laufende Folge
   *     video.seasons[]     je Staffel: seq, shortName, episodes[]
   *     episodes[].seq      die Folgennummer **innerhalb** der Staffel
   *
   * Damit ist die Zuordnung exakt: Wir wissen, welche Folge welcher Staffel
   * gerade läuft und wie viele Folgen jede Staffel hat. Der Umweg über die
   * Titelzeile des Abspielers entfällt.
   */
  let metadaten = null

  function lesMetadaten(text) {
    let daten
    try {
      daten = JSON.parse(text)
    } catch {
      return
    }
    const v = daten?.video
    if (!v?.id || !Array.isArray(v.seasons)) return

    const staffeln = v.seasons.map((s) => ({
      seq: s.seq,
      name: s.shortName ?? s.longName ?? null,
      folgen: (s.episodes ?? []).length,
      erste: (s.episodes ?? [])[0]?.seq ?? null,
      /*
        **Die Kennungen der Folgen — daran erkennt die Titelseite die Staffel.**
        Dort kommt die Folgenliste ohne Staffelnummer an, nur mit `videoId`
        (11.09.2026, Haikyu!!: „nur E2 + E25" statt „Episode 26"). Welche der
        beiden Angaben die `videoId` ist, zeigt `laufend` darunter: verglichen
        wird mit beiden, also werden beide mitgegeben.
      */
      ids: [
        ...new Set(
          (s.episodes ?? [])
            .flatMap((e) => [e.id, e.episodeId])
            .map(Number)
            .filter((n) => n > 0),
        ),
      ],
    }))

    let laufend = null
    for (const s of v.seasons) {
      for (const e of s.episodes ?? []) {
        if (e.episodeId === v.currentEpisode || e.id === v.currentEpisode) {
          laufend = { staffel: s.seq, folge: e.seq, titel: e.title ?? null, roh: flach(e) }
        }
      }
    }

    metadaten = {
      reihe: String(v.id),
      titel: v.title ?? null,
      art: v.type ?? null,
      staffeln,
      laufend,
      /* Die Reihe selbst: Jahr, Freigabe, was Netflix sonst dazu sagt. */
      reiheRoh: flach(v),
    }
    // Zum Nachsehen in der Konsole — sonst ist von aussen nicht zu erkennen,
    // ob die Metadaten ankamen oder die Titelzeile aushelfen musste.
    window.__akMeta = metadaten
  }

  // --- Mitlesen -------------------------------------------------------------

  /**
   * Die Metadaten-Antwort mitlesen — am Ergebnis, nicht am Aufruf.
   *
   * Zwei Anläufe sind gescheitert, beide mit Fehlercode NSES-UHX:
   *
   * 1. `window.fetch` und `XMLHttpRequest.prototype.open` ersetzen — Netflix
   *    setzt beide danach selbst neu, unsere Hüllen waren weg. Harmlos, aber
   *    wirkungslos.
   * 2. Dieselben Stellen hinter einen Zugriffsschutz legen — Netflix liest beim
   *    eigenen Wrappen zuerst den bestehenden Wert, bekam unsere Hülle, und
   *    beide riefen einander auf. *Maximum call stack size exceeded*, die Seite
   *    lud nicht mehr.
   *
   * Der Unterschied jetzt: `responseText` ist eine Eigenschaft, die Netflix
   * **liest** und nie ersetzt. Der native Getter liegt in einer Closure, damit
   * kann ihn niemand verdrängen, und niemand verwendet unseren Wert als
   * „Original" weiter — die Schleife von Anlauf 2 kann nicht entstehen.
   *
   * **Und es darf nichts kosten:** Gelesen wird nur bei einer einzigen Adresse,
   * jede Zeile liegt in einem `try`, und der Rückgabewert ist immer der native.
   * Geht bei uns etwas schief, merkt die Seite davon nichts.
   */
  const METADATEN_ADRESSE = 'memberapi/release/metadata'

  try {
    const beschreibung = Object.getOwnPropertyDescriptor(XMLHttpRequest.prototype, 'responseText')
    const nativGetter = beschreibung?.get
    if (nativGetter) {
      Object.defineProperty(XMLHttpRequest.prototype, 'responseText', {
        configurable: true,
        enumerable: beschreibung.enumerable,
        get() {
          const text = nativGetter.call(this)
          try {
            const url = String(this.responseURL ?? '')
            if (url.includes(METADATEN_ADRESSE) && typeof text === 'string' && text.length > 100) {
              window.__akGesehen = (window.__akGesehen ?? 0) + 1
              lesMetadaten(text)
            }
          } catch (err) {
            window.__akMetaFehler = err.message
          }
          return text
        },
      })
    }
  } catch {
    /* Ohne Mitlesen bleibt der Weg über die Titelzeile. */
  }

  /**
   * Derselbe Griff für den `fetch`-Weg — am Ergebnis, nicht am Aufruf.
   *
   * Der XHR-Griff darüber ist am 22.08.2026 harmlos durchgelaufen (JJK-Test),
   * hat aber nichts gesehen: `serientitel` und `staffeln` fehlten in allen
   * Meldungen. Netflix holt die Metadaten also per `fetch`; der Header
   * `ui/xhrUnclassified` aus Daniels curl ist nur ein Name, den der Client
   * selbst setzt, keine Aussage über XMLHttpRequest.
   *
   * `Response.prototype.json` zu umhüllen ist aus demselben Grund sicher wie
   * der Getter: Die native Funktion liegt in einer Closure, Netflix ersetzt sie
   * nicht, und der Rückgabewert ist unverändert der native. **Kein `clone()`
   * nötig** — wir lesen das fertige Objekt, nicht den Datenstrom, und
   * verbrauchen damit nichts.
   */
  try {
    const urJson = Response.prototype.json
    Response.prototype.json = function () {
      const versprechen = urJson.call(this)
      try {
        const url = String(this.url ?? '')
        if (url.includes(METADATEN_ADRESSE)) {
          void versprechen
            .then((daten) => {
              window.__akGesehen = (window.__akGesehen ?? 0) + 1
              lesMetadaten(JSON.stringify(daten))
            })
            .catch(() => {})
        }
        /*
          **Die Folgenliste ist die Kennungsquelle — und sie kommt genau einmal.**

          Netflix holt sie beim ersten Öffnen einer Staffel und bedient sich
          danach aus seinem Zwischenspeicher. Ein Skript aus der Konsole kam
          deshalb zweimal zu spät (26.08.2026); dieses hier läuft bei
          `document_start` und ist vor dem ersten Abruf da.

          Je Folge stehen dort Nummer und `videoId` beieinander — genau das
          Paar, das für einen Durchlauf fehlte.
        */
        if (url.includes('/graphql')) {
          window.__akGraphql = (window.__akGraphql ?? 0) + 1
          void versprechen.then((daten) => lesFolgenliste(daten)).catch(() => {})
        }
      } catch (err) {
        window.__akMetaFehler = err.message
      }
      return versprechen
    }
  } catch {
    /* Ohne Mitlesen bleibt der Weg über die Titelzeile. */
  }

  /**
   * Die Folgen einer Staffel, wie Netflix sie liefert.
   *
   * Gesammelt wird über Staffeln hinweg: Wer im Auswahlfeld wechselt, bekommt
   * eine neue Liste, und die alte bleibt gültig — beide gehören zur Reihe.
   */
  const folgenliste = new Map()
  /** Für welche Adresse die Liste gilt — wechselt sie, wird geleert. */
  let folgenFuer = null

  /** Woher jede Folge kam — für die Diagnose, nicht für die Auswertung. */
  const herkunft = []

  /** Die letzten GraphQL-Anfragen mit ihren Variablen — nur zur Diagnose. */
  const anfragen = []

  function merkeAnfrage(koerper) {
    if (typeof koerper !== 'string' || !koerper.includes('operationName')) return
    try {
      const d = JSON.parse(koerper)
      anfragen.push({
        operation: d.operationName ?? null,
        variables: d.variables ?? null,
        query: d.extensions?.persistedQuery ?? null,
      })
      if (anfragen.length > 30) anfragen.shift()
    } catch {
      /* Keine JSON-Anfrage — dann ist sie nicht für uns. */
    }
  }

  /**
   * **Die übrigen Folgen nachladen — Netflix liefert dreißig auf einmal.**
   *
   * Bei „Beyblade X" fehlten dadurch die Folgen 31 bis 48, bis Daniel die
   * Liste von Hand aufklappte (26.08.2026). Bei 49 Folgen geht das noch; One
   * Piece hat 1.175.
   *
   * Wie die Fortsetzung angefordert wird, stand nicht in der Antwort, sondern
   * in der **Anfrage** — deshalb schneidet der Leser sie seit 3.14 mit. Ein
   * Aufklappen von Hand hat es geklärt:
   *
   * ```
   * 1. { seasonId, count: 30 }
   * 2. { seasonId, count: 50, cursor: "Mjk=" }
   * ```
   *
   * `Mjk=` ist base64 für **29** — der Index der letzten geladenen Folge,
   * null-basiert. Die Antwort beginnt danach, also bei Folge 31. Ein
   * `pageInfo` gibt es nicht; nachgeladen wird, bis nichts Neues mehr kommt.
   *
   * Das ist Zeichen für Zeichen der Abruf, den ein Klick auf „mehr" auslöst —
   * in Daniels angemeldeter Sitzung, mit Pause, und mit einer Obergrenze.
   */
  const NACHLADE_PAUSE_MS = 400
  /** 40 Runden × 50 Folgen — reicht für 2.000 und verhindert eine Endlosschleife. */
  const NACHLADE_RUNDEN = 40

  /*
    **Je Staffel nachladen, eine nach der anderen** (24.09.2026). Bis 4.21.12 stand hier ein
    Riegel `laedtNach`: Lud die Seite eine zweite Staffel, während die erste noch nachlud, wurde
    die zweite übergangen. Und die Position für das Nachladen war `folgenliste.size` — die Zahl
    **aller** geladenen Folgen, nicht die dieser Staffel. In „Alle Folgen anzeigen" (JoJo, fünf
    Staffeln) blieben deshalb zwei Staffeln bei 30 Folgen stehen, und bei Shaman King begann der
    Durchgang mit 30 von 52.
  */
  let nachladeKette = Promise.resolve()
  const nachladeOffen = new Set()

  function folgenNachladen(seasonId) {
    if (!Number.isFinite(seasonId) || nachladeOffen.has(seasonId)) return
    nachladeOffen.add(seasonId)
    verlaufSenden()
    nachladeKette = nachladeKette
      .then(() => staffelNachladen(seasonId))
      .finally(() => {
        nachladeOffen.delete(seasonId)
        verlaufSenden()
      })
  }

  function folgenDerStaffel(seasonId) {
    let n = 0
    for (const f of folgenliste.values()) if (Number(f.seasonId) === seasonId) n++
    return n
  }

  async function staffelNachladen(seasonId) {
    try {
      let stand = folgenDerStaffel(seasonId)
      for (let runde = 0; runde < NACHLADE_RUNDEN; runde++) {
        await new Promise((r) => setTimeout(r, NACHLADE_PAUSE_MS))
        const antwort = await fetch(GRAPHQL, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-netflix.context.locales': 'de-DE',
            'x-netflix.context.operation-name': FOLGEN_OPERATION,
          },
          credentials: 'include',
          body: JSON.stringify({
            operationName: FOLGEN_OPERATION,
            variables: {
              seasonId,
              count: 50,
              opaqueImageFormat: 'WEBP',
              artworkContext: {},
              /* Der Index der letzten bekannten Folge, base64 — so macht es die Seite. */
              cursor: btoa(String(stand - 1)),
            },
            extensions: { persistedQuery: FOLGEN_QUERY },
          }),
        })
        const daten = await antwort.json()
        lesFolgenliste(daten, true)
        /* Kommt nichts Neues, ist die Staffel vollständig. */
        const jetzt = folgenDerStaffel(seasonId)
        if (jetzt === stand) break
        stand = jetzt
      }
    } catch {
      /* Ein Fehlschlag lässt die Liste unvollständig — der Knopf sagt es. */
    }
  }

  /** Der ganze Abrufverlauf in Kurzform — für den Diagnosebericht, unabhängig davon, ob Folgen neu waren. */
  function verlaufSenden() {
    window.postMessage(
      {
        marke: 'ak-leserverlauf',
        /* Wie viele Staffeln noch nachladen — der Durchgang wartet, bis es null sind. */
        nachladen: nachladeOffen.size,
        verlauf: herkunft.map((h) => ({
          typ: h.typ,
          seasonId: h.seasonId ?? null,
          anzahl: h.anzahl,
          episoden: h.episoden ?? null,
          von: h.nummern?.[0] ?? null,
          titel: h.titel?.[0] ?? null,
          anfang: h.anzahl ? undefined : h.anfang,
        })),
      },
      '*',
    )
  }

  /*
    Nur auf einer Titelseite. Auf der Startseite und im Player kommen
    dieselben Antworten, gehören aber zu allem Möglichen.
  */
  function reiheAusAdresse() {
    return /\/title\/(\d+)/.exec(location.pathname + location.search)?.[1]
      ?? new URLSearchParams(location.search).get('jbv')
  }

  /*
    **Auch Antworten mit Folgen, die nicht `data.videos` heißen, gehören in den Verlauf**
    (24.09.2026): Ob „Alle Folgen anzeigen" eine eigene Abfrage schickt, war nicht zu sehen.
    Gezählt wird hier nur — übernommen wird weiterhin nichts davon.
  */
  function fremdeFolgenZaehlen(daten) {
    if (!daten?.data || daten.data.videos) return
    try {
      const text = JSON.stringify(daten)
      const episoden = (text.match(/"__typename":"Episode"/g) ?? []).length
      if (episoden) {
        herkunft.push({ typ: Object.keys(daten.data).join(','), anzahl: 0, episoden, anfang: text.slice(0, 300) })
        if (herkunft.length > 40) herkunft.shift()
        verlaufSenden()
      }
    } catch {
      /* Diagnose, kein Abbruch. */
    }
  }

  function herkunftMerken(daten, gefunden) {
    herkunft.push({
      adresse: location.pathname + location.search,
      /* Was die Antwort über sich selbst sagt. */
      typ: daten?.data ? Object.keys(daten.data).join(',') : typeof daten,
      seasonId: daten?.data?.videos?.videoId ?? null,
      typname: daten?.data?.videos?.__typename ?? null,
      anzahl: gefunden.length,
      nummern: gefunden.slice(0, 5).map((f) => f.nummer),
      titel: gefunden.slice(0, 5).map((f) => f.titel),
      /* Wo die Folgen im Baum liegen — daran ist die Staffel abzulesen. */
      pfade: gefunden.slice(0, 3).map((f) => f.pfad),
      elternFelder: gefunden.slice(0, 3).map((f) => f.elternFelder),
      staffeln: gefunden.slice(0, 5).map((f) => f.staffel),
      /* Die ersten 600 Zeichen der Antwort — daran sieht man, was es war. */
      anfang: JSON.stringify(daten).slice(0, 600),
    })
    if (herkunft.length > 40) herkunft.shift()
    verlaufSenden()
  }

  function folgenSenden() {
    window.postMessage(
      {
        marke: MARKE_FOLGEN,
        fuerReihe: folgenFuer,
        folgen: [...folgenliste.values()].sort((a, b) => a.nummer - b.nummer),
        /*
          **Die Herkunft reist mit, weil sie sonst nicht ankommt.**

          `window.__akDiagnose` setzt der Leser — der läuft in der Seiten-Welt,
          der Melder im Content-Script. Die beiden teilen kein `window`, und im
          Diagnosebericht stand deshalb dauerhaft „nicht erreichbar" (belegt am
          31.08.2026 im Bericht zu „Beastars"). Ohne diese Angabe war die
          Staffelzuordnung nicht zu messen.
        */
        herkunft: herkunft.slice(-3),
      },
      '*',
    )
  }

  function lesFolgenliste(daten, ausNachladen) {
    const kennung = reiheAusAdresse()
    if (!kennung) return

    if (folgenFuer !== kennung) {
      folgenliste.clear()
      folgenFuer = kennung
    }

    /*
      **Nur `data.videos` — das ist die Folgenliste einer Staffel.** Auch `unifiedEntities` (Empfehlungsleisten
      der Startseite) tragen `__typename: "Episode"`, aber Folgen fremder Serien (Kakegurui-Diagnose 26.08.2026:
      Nummern `1,13,1,1`). Der Ort entscheidet, nicht der Typ.
    */
    fremdeFolgenZaehlen(daten)
    const gefunden = daten?.data?.videos ? sammleFolgen(daten.data.videos, [], 0) : []
    if (!gefunden.length) return
    herkunftMerken(daten, gefunden)
    let neu = 0
    for (const k of gefunden) {
      if (!folgenliste.has(k.videoId)) neu++
      folgenliste.set(k.videoId, k)
    }
    window.__akFolgen = folgenliste.size
    if (!neu) return
    folgenSenden()
    /*
      Ein voller Block heißt: Es gibt wahrscheinlich mehr. Ein halber heißt:
      Das war das Ende. Nachgeladen wird nur aus dem ersten Abruf heraus —
      sonst riefe sich die Kette selbst auf.
    */
    if (!ausNachladen && gefunden.length >= 30) {
      const seasonId = daten?.data?.videos?.[0]?.videoId ?? daten?.data?.videos?.videoId
      folgenNachladen(Number(seasonId))
    }
  }

  /**
   * **Videodaten abdrehen, sobald die Tonspur feststeht.**
   *
   * Gemessen am 26.08.2026: Weder `pause()` noch das Verlassen der Seite hält
   * das Vorausladen auf — der Player füllt seinen Puffer weiter (129 Segmente
   * in fünf Sekunden, 42 MB). Was greift, ist, ihm die Segmente gar nicht erst
   * zu geben.
   *
   * Der Player bricht dann ab, und genau das ist gewollt. **Für Netflix
   * bedeutet es weniger Last, nicht mehr** — abgewiesen wird hier, bevor der
   * Abruf die Leitung erreicht.
   */
  let videoZu = false
  const istVideoAbruf = (u) => typeof u === 'string' && /nflxvideo.net/.test(u)

  try {
    const urFetch = window.fetch
    window.fetch = function (...args) {
      const url = typeof args[0] === 'string' ? args[0] : args[0]?.url
      if (videoZu && istVideoAbruf(url)) return Promise.reject(new Error('ak-abgedreht'))
      if (typeof url === 'string' && url.includes('/graphql')) merkeAnfrage(args[1]?.body)
      return urFetch.apply(this, args)
    }
    const urOeffnen = XMLHttpRequest.prototype.open
    XMLHttpRequest.prototype.open = function (m, u, ...rest) {
      this.__akVideo = istVideoAbruf(u)
      return urOeffnen.call(this, m, u, ...rest)
    }
    const urSenden = XMLHttpRequest.prototype.send
    XMLHttpRequest.prototype.send = function (koerper) {
      if (videoZu && this.__akVideo) return this.abort()
      merkeAnfrage(koerper)
      return urSenden.call(this, koerper)
    }
  } catch {
    /* Ohne den Griff läuft der Durchlauf teurer, aber er läuft. */
  }

  /* Der Melder steuert den Durchlauf und sagt, wann zu ist. */
  window.addEventListener('message', (e) => {
    if (e.source !== window || e.data?.marke !== MARKE_STEUER) return
    if (typeof e.data.videoZu === 'boolean') videoZu = e.data.videoZu
    if (e.data.frage === 'folgen') {
      window.postMessage(
        {
        marke: MARKE_FOLGEN,
        fuerReihe: folgenFuer,
        folgen: [...folgenliste.values()].sort((a, b) => a.nummer - b.nummer),
      },
        '*',
      )
    }
  })

  try {
    const urText = Response.prototype.text
    Response.prototype.text = function () {
      const versprechen = urText.call(this)
      try {
        const url = String(this.url ?? '')
        if (url.includes('/graphql')) {
          window.__akGraphqlText = (window.__akGraphqlText ?? 0) + 1
          void versprechen
            .then((text) => {
              if (typeof text !== 'string') return
              /* Was für Antworten kommen hier überhaupt an? */
              const op = /"__typename"\s*:\s*"([^"]+)"/.exec(text)?.[1]
              window.__akOps = window.__akOps ?? []
              if (op && !window.__akOps.includes(op)) window.__akOps.push(op)
              if (!text.includes('episodes')) return
              window.__akMitEpisodes = (window.__akMitEpisodes ?? 0) + 1
              let daten
              try {
                daten = JSON.parse(text)
              } catch {
                return
              }
              /* Die erste solche Antwort einmal vollständig aufheben. */
              if (!window.__akRoh) {
                window.__akRoh = text.slice(0, 4000)
                window.__akPfade = pfadeMitZahlen(daten)
              }
              lesFolgenliste(daten)
            })
            .catch(() => {})
        }
      } catch (err) {
        window.__akMetaFehler = err.message
      }
      return versprechen
    }
  } catch {
    /* Ohne diesen Weg bleibt der über `json()`. */
  }

  /*
    3. Und derselbe für XMLHttpRequest.

    Der vorhandene Getter oben filtert auf die Metadaten-Adresse. Die
    Folgenliste kommt woanders her, also braucht sie ihre eigene Bedingung.
  */
  try {
    const beschreibung2 = Object.getOwnPropertyDescriptor(XMLHttpRequest.prototype, 'responseText')
    const nativ2 = beschreibung2?.get
    if (nativ2) {
      Object.defineProperty(XMLHttpRequest.prototype, 'responseText', {
        configurable: true,
        enumerable: beschreibung2.enumerable,
        get() {
          const text = nativ2.call(this)
          try {
            const url = String(this.responseURL ?? '')
            if (url.includes('/graphql') && typeof text === 'string' && text.includes('episodes')) {
              window.__akGraphqlXhr = (window.__akGraphqlXhr ?? 0) + 1
              try {
                lesFolgenliste(JSON.parse(text))
              } catch {
                /* Keine JSON-Antwort. */
              }
            }
          } catch (err) {
            window.__akMetaFehler = err.message
          }
          return text
        },
      })
    }
  } catch {
    /* Ohne diesen Weg bleiben die beiden anderen. */
  }

  /**
   * Alles, was der Leser über die Folgenliste weiß — für die Konsole.
   *
   * Aufruf: `__akDiagnose()` auf der Titelseite.
   */
  window.__akDiagnose = () => {
    const raus = {
      adresse: location.pathname + location.search,
      folgenFuer,
      gesammelt: folgenliste.size,
      /*
        Was Netflix über die Staffeln sagt — und ob die laufende Folge einer
        zugeordnet ist. Die Meldungen des ersten Kakegurui-Durchlaufs trugen
        alle staffel: null, und die Pipeline verteilte sie daraufhin über zwei
        Staffeln (Folge 1 zu Staffel 1, 2-12 zu Staffel 2).
      */
      metadaten: metadaten,
      staffelIds: (metadaten?.staffeln ?? []).map((x) => JSON.stringify(x)),
      folgen: [...folgenliste.values()].sort((a, b) => a.nummer - b.nummer),
      antworten: herkunft,
      /*
        Die Anfragen — daran hängt das Nachladen. Gesucht wird die zweite
        `PreviewModalEpisodeSelectorSeasonEpisodes`: Was steht in ihren
        `variables`, das die erste nicht hatte?
      */
      anfragen,
      zaehler: {
        graphqlJson: window.__akGraphql ?? 0,
        graphqlText: window.__akGraphqlText ?? 0,
        graphqlXhr: window.__akGraphqlXhr ?? 0,
        mitEpisodes: window.__akMitEpisodes ?? 0,
      },
    }
    console.log('%c[Anime-Kalender] Diagnose', 'font-weight:bold')
    console.log('Adresse:', raus.adresse, '| Liste gilt für:', raus.folgenFuer, '| gesammelt:', raus.gesammelt)
    const folgenAnfragen = raus.anfragen.filter((x) => /Episode/i.test(x.operation ?? ''))
    console.log(`Folgenlisten-Anfragen: ${folgenAnfragen.length}`)
    for (const x of folgenAnfragen) console.log('  ', x.operation, JSON.stringify(x.variables))
    console.table(
      raus.antworten.map((h) => ({
        Adresse: h.adresse,
        'data-Felder': h.typ,
        Typname: h.typname,
        seasonId: h.seasonId,
        Folgen: h.anzahl,
        Nummern: h.nummern.join(','),
        Titel: h.titel.join(' | ').slice(0, 60),
      })),
    )
    try {
      const blob = new Blob([JSON.stringify({ anbieter: 'netflix', ...raus }, null, 1)], { type: 'application/json' })
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = `anime-kalender-netflix-leser-${new Date().toISOString().replace(/[:.]/g, '-')}.json`
      a.click()
    } catch {
      /* Ohne Datei bleibt die Ausgabe in der Konsole. */
    }
    return raus
  }

  function melden() {
    // Die Nummer in der Adresse ist beim Abspielen die der Folge — genau die
    // erwartet der Metadaten-Endpunkt als `movieid`.
    // Was Netflix selbst sagt, schlägt jede Ableitung aus der Titelzeile.
    const ausMeta = metadaten
      ? {
          reihe: metadaten.reihe,
          folge_nr: metadaten.laufend?.folge ?? null,
          staffel: metadaten.laufend?.staffel ?? null,
          staffeln: metadaten.staffeln,
          serientitel: metadaten.titel,
          art: metadaten.art,
          folgeRoh: metadaten.laufend?.roh ?? null,
          reiheRoh: metadaten.reiheRoh ?? null,
        }
      : {}
    window.postMessage(
      {
        marke: MARKE,
        spuren: netflixSpuren(),
        /* Zu welcher Folge die Spuren gehören. Nicht `folge`: das überschreibt `folgeUndStaffel()` mit null, solange der Player keine Titelzeile zeigt. */
        spurenFuer: folgenNummer(),
        reihe: reihenNummer(),
        folge: folgenNummer(),
        ...folgeUndStaffel(),
        ...ausMeta,
        titel: document.title,
      },
      '*',
    )
  }

  /**
   * Vier Blicke pro Sekunde statt einem alle anderthalb.
   *
   * Daniel am 22.08.2026: „der text sollte schneller den echten zustand
   * anzeigen, da ist irgendeine random verzögerung eingebaut." Die Verzögerung
   * war nicht zufällig, sondern genau dieser Takt — zwischen dem Umschalten der
   * Tonspur und der nächsten Prüfung lagen bis zu 1,5 Sekunden, und so lange
   * zeigte der Knopf den alten Stand.
   *
   * Der Preis ist gering: Gelesen wird die Tonspurliste des Players und eine
   * Überschrift, kein Netzabruf. Verdeckt ruht er, außer ein Durchgang oder ein Handlauf („N Folgen prüfen") läuft:
   * beide brauchen die Meldungen auch dort.
   */
  globalThis.akSichtbarerTakt(melden, 250, { auchVerdeckt: () => globalThis.akMerkerDa('ak-netflix-lauf') || globalThis.akHandlaufDa() }) // Merker wie LAUF_SCHLUESSEL in melder.js
  melden()
})()
