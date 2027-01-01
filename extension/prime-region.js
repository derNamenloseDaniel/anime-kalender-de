/**
 * **Prime: regionsgesperrte Folgen sind gelesen, nicht offen** (4.31.17, 24.10.2026, Beyblade Burst S1).
 * Eine gesperrte Folge nennt keine Tonspur und kommt nie nach; sie darf weder „kein Deutsch“ noch
 * die Meldung aufhalten. Reine Entscheidungen, von `amazon.js` (Knopf und Klick) aufgerufen.
 */
{
  /** Gesperrte Folgen: Zählwerk (JSON) oder Kacheln im DOM — beide zählen dieselben, das Größere gilt. */
  globalThis.akPrimeGesperrteZahl = (gesperrtMap, regionFolgenDom) =>
    Math.max(gesperrtMap?.size ?? 0, regionFolgenDom?.length ?? 0)

  /**
   * Wie viele Folgen die Staffel hat, gemessen an dem, was lesbar ist. Die Seitenzahl meint bei Bänden
   * die ganze Staffel (ZEXAL: 96 genannt, 48 erreichbar). Ohne bekannte Abschnitte bleibt die Seitenzahl;
   * der Satz zeigt beim Stillstand dann das Gelieferte (`akPrimeLeseStand`). Sind mindestens zwei Abschnitte
   * bekannt und alle wirklich gelesen (`offen` 0; ein fehlgeschlagener oder unlesbarer Abschnitt bleibt offen),
   * gilt das Gelesene. Sonst die größere Zahl von Zählwerk und Seite.
   */
  globalThis.akPrimeSollFolgen = (gesehen, lautSeite, gelesen) => {
    const genannt = Math.max(gesehen.gesamt || 0, lautSeite || 0)
    const abschnitte = gesehen.abschnitte
    const alleGelesen = abschnitte && abschnitte.gesamt >= 2 && abschnitte.offen === 0
    return alleGelesen && gelesen > 0 ? Math.min(genannt, gelesen) : genannt
  }

  /** Ist jede Folge gelesen oder gesperrt? (27 lesbar + 24 gesperrt von 51) */
  globalThis.akPrimeMeldungVollstaendig = (sollFolgen, geladen, gesperrt) =>
    geladen + gesperrt >= sollFolgen

  /**
   * **Eine Regel für Knopf und Klick** (24.10.2026, Dragon Quest: Dai): Der Knopf bot nach 15 s Stillstand
   * „melden“ an, der Klick verlangte die volle Zahl und stieg still aus. Ein „kein Deutsch“ aus einem
   * Ausschnitt entsteht nie; „Deutsch gefunden“ und „nicht abrufbar“ brauchen keine volle Zahl.
   */
  globalThis.akPrimeMeldungErlaubt = ({ nichtAbrufbar, deutsch, sollFolgen, geladen, gesperrt }) =>
    Boolean(nichtAbrufbar || deutsch || globalThis.akPrimeMeldungVollstaendig(sollFolgen, geladen, gesperrt))

  /**
   * Der Satz zum Lesestand ohne Deutsch (eine Regel für Ladephase und Stillstand, 25.10.2026). Solange die Seite
   * noch lädt, ist „fehlen N“ wahr; steht sie still (`fertig`), liefert sie nichts nach — bei Bänden nennt Amazon
   * die ganze Staffel (ZEXAL: 96 genannt, 48 erreichbar) —, dann steht nur, was geliefert ist.
   */
  globalThis.akPrimeLeseStand = ({ sollFolgen, geladen, gesperrt, fertig }) =>
    fertig
      ? `${geladen} Folgen gelesen — mehr zeigt die Seite nicht`
      : `${geladen} von ${sollFolgen} Folgen gelesen — für „kein Deutsch" fehlen ${Math.max(0, sollFolgen - geladen - gesperrt)}`

  /** Text und Hinweis, solange „kein Deutsch“ nicht über die ganze Staffel belegt ist (Seite steht still). */
  globalThis.akPrimeKeinDeutschSperre = ({ sollFolgen, geladen, gesperrt, kanal }) => ({
    text: globalThis.akPrimeLeseStand({ sollFolgen, geladen, gesperrt, fertig: true }),
    title: kanal
      ? 'Die übrigen Folgen laufen über ein Kanal-Abo; ohne das nennt Amazon ihre ' +
        'Tonspuren nicht. Ein „kein Deutsch" über die ganze Staffel wäre damit geraten.'
      : `Amazon nennt ${sollFolgen} Folgen, die Seite zeigt weniger (bei geteilten Staffeln liefert sie nur einen Teil). ` +
        '„Deutsch gefunden" gilt sofort — „kein Deutsch" erst, wenn jede Folge gelesen ist.',
  })

  /** Ausstieg des Klicks ohne Senden; der Durchgang erfährt den Grund sofort (`ok: true` = schon gemeldet). */
  globalThis.akPrimeAbweisung = (grund, ok, pfad, am) => ({ pfad, ok, am, abgewiesen: grund })

  /** Nennt `titel` dieselbe Serie wie `seitenTitel`? Verglichen wird der Kern (`kern`), „enthält" genügt. */
  globalThis.akPrimeTitelPasst = (kern, seitenTitel, titel) => {
    const serie = kern(seitenTitel)
    const k = kern(titel)
    return k.length >= 4 && (k === serie || k.includes(serie) || serie.includes(k))
  }

  /**
   * Gehört ein Listeneintrag (`eintraege`: Prüfliste, Erledigtes) zur Serie der Seite? Der Rückfall auf den bisherigen
   * Eintrag gilt nur für einen Staffelwechsel derselben Serie — nach dem Weg zu einem anderen Titel hielt er den der
   * Vorseite fest (Daniel, 07.11.2026). Ohne Seitentitel lässt sich nichts widerlegen.
   */
  globalThis.akPrimeEintragGehoertZurSeite = (kern, seitenTitel, eintraege) =>
    !kern(seitenTitel) ||
    eintraege.some((e) =>
      [e?.serie, e?.titel, ...(e?.eintraege ?? []).map((x) => x?.name)].some((t) => globalThis.akPrimeTitelPasst(kern, seitenTitel, t)),
    )

  /**
   * Weist ab (`abweisen`) und zeigt den Grund vier Sekunden am Knopf — ein Klick ohne Wirkung war stumm (07.11.2026).
   * Danach kommt Text und Hinweis zurück, sofern niemand den Knopf inzwischen neu beschriftet hat.
   */
  globalThis.akPrimeGrundZeigen = (knopf, grund, abweisen) => {
    abweisen(grund)
    const vorher = { text: knopf.textContent, title: knopf.title }
    const jetzt = `⚠ ${grund}`
    knopf.textContent = jetzt
    knopf.title = grund
    setTimeout(() => {
      if (knopf.textContent !== jetzt) return
      knopf.textContent = vorher.text
      knopf.title = vorher.title
    }, 4000)
  }

  /** Warum ohne gelesene Folge nicht gesendet wird; die Regionssperre nennt der Knopf selbst („in dieser Region …“). */
  globalThis.akPrimeLeerGrund = (knopfText) =>
    /in dieser Region/.test(String(knopfText ?? '')) ? 'in dieser Region gesperrt' : 'keine Folge gelesen'

  /**
   * **Die Seite ist geladen und führt keine Folgen** (01.01.2027, Kandagawa Jet Girls `B0B8RZ77M4`; Daniel: „‚nichts unter dieser Adresse‘
   * sollte möglich sein“). „Nichts gelesen“ heißt sonst „unbekannt“; hier ist es belegt: Der Kopf dieser Adresse nennt Titel und Staffel,
   * und weder Liste noch Abschnitt, Reiter oder Folgenzahl widersprechen. Nicht belegt ist es bei Film, Fehlerseite, Sperre, Suchtreffer
   * (die Suche geht weiter) und bei zwei Staffeln unter einer Kennung: Die Folgen stehen dann in der anderen.
   */
  globalThis.akPrimeLeerBelegt = ({ gesehen, seitenLage, asin, eintrag }) => {
    const s = gesehen?.seite
    const hier = asin()
    if (!s?.titel || !Number.isFinite(s.staffel) || !hier || eintrag?.ausSuche) return false
    if (s.sorte === 'movie' || s.sorte === 'episode') return false
    if (s.kennung !== hier && !String(gesehen.fuerAdresse ?? '').includes(hier)) return false
    const gelesen = (gesehen.jeFolge?.size ?? 0) + (gesehen.gesperrt?.size ?? 0) + (gesehen.rohFolgen?.length ?? 0)
    if (gelesen || gesehen.gesamt || gesehen.abschnitte?.gesamt) return false
    const staffeln = s.staffeln ?? []
    if (staffeln.filter((x) => x?.kennung === hier).length > 1 || (s.folgenGesamt && staffeln.length <= 1)) return false
    const l = seitenLage()
    return !(l.hatFolgenReiter || l.folgenLautSeite || l.fehlerseite || l.stoerung || l.regionWeg || l.nichtAbrufbar || l.hatLaufzeit)
  }

  /** Am Knopf, sobald das belegt ist; der Durchgang klickt erst, wenn der Text so lange steht (sonst nach `sonst`): Nachzügler kommen noch. */
  const LEER_TEXT = '✕ keine Folgen für diese Staffel — melden'
  globalThis.akPrimeLeerKnopf = (belegt) =>
    belegt
      ? { text: LEER_TEXT, title: 'Die Seite ist geladen und führt keine Folge. Die Meldung gilt nur dieser Adresse, nicht der Serie.' }
      : { text: 'Diese Staffel führt bei Amazon keine Folgen', title: '' }
  globalThis.akPrimeRuheMs = (text, sonst) => (text === LEER_TEXT ? 5000 : sonst)

  /**
   * **„Gesperrt“ gilt nur dieser Staffelseite, nicht der Serie** (27.12.2026, Naruto Shippuden: 19 von 24 Staffeln gesperrt).
   * Wahr, wenn die Seite in der Region gesperrt ist, keine Folge lesbar war und die Seite nicht die der Prüfliste ist: Ein „weg“ über
   * die Seite der Prüfliste selbst meint weiter den ganzen Weg. Eine belegt leere Seite (`akPrimeLeerBelegt`) gilt dagegen auch als
   * Seite der Prüfliste nur für sich: Dieselbe Staffel kann unter einer anderen Adresse laufen. Die Meldung trägt dann `nur-staffelseite=1`, und der Bau wertet sie nur
   * für diese Adresse aus. `asin()` ist die Kennung, auf der gelesen wurde; ohne sie gibt es keine Adresse und keine Meldung.
   */
  globalThis.akPrimeNurStaffelseite = ({ nichtAbrufbar, geladen, eintrag, gesehen, seitenLage, asin, kennungAus }) => {
    if (!nichtAbrufbar || geladen) return false
    if (globalThis.akPrimeLeerBelegt({ gesehen, seitenLage, asin, eintrag })) return true
    const lage = seitenLage()
    if (!globalThis.akPrimeStaffelRegionWeg(globalThis.akPrimeGesperrteZahl(gesehen.gesperrt, lage.regionFolgen), 0, lage.regionWeg)) return false
    const seite = asin()
    if (!seite) return false
    if (eintrag.unbekannt) return true
    const listenSeite = kennungAus(eintrag.url ?? '')
    return Boolean(listenSeite) && listenSeite !== seite
  }

  /**
   * Wird ein Klick ohne gelesene Folge abgewiesen? Senden darf der tote Verweis der Prüfliste („weg“) und eine gesperrte Staffelseite
   * außerhalb der Liste, die nur für sich gilt. Jedes andere „weg“ einer unbekannten Seite könnte der Bau per Namen einem Titel zuordnen.
   */
  globalThis.akPrimeLeerAbweisen = (stand) =>
    !stand.nichtAbrufbar || Boolean(stand.eintrag.unbekannt && !globalThis.akPrimeNurStaffelseite(stand))

  /** Antwort des Durchgangs auf eine Abweisung. */
  globalThis.akPrimeAbweisungAntwort = (m) => ({
    ok: m.ok,
    grund: m.ok ? m.abgewiesen : `nicht gesendet: ${m.abgewiesen}`,
  })

  /**
   * Bleibt der Melde-Knopf weg? (F109 = A, 07.11.2026: unbekannte Prime-Seiten dürfen melden.)
   * Weg bleibt er nur, wenn die Seite (serieBekannt, seiteGehtUnsAn: Funktionen, nur bei Bedarf gerufen) weder in der Prüfliste noch Suchauftrag noch Staffel einer bekannten Serie ist
   * UND uns nichts angeht (kein Prime-Video-Merkmal) oder die Prüfliste gar nicht geladen ist — sonst hieße jede Seite „unbekannt“.
   */
  globalThis.akPrimeKnopfVersteckt = ({ listeGeladen, inListe, ausSuche, serieBekannt, seiteGehtUnsAn }) =>
    !inListe && !ausSuche && !serieBekannt() && !(listeGeladen && seiteGehtUnsAn())

  /* Versteckt den Melde-Knopf und merkt, welcher Zweig es war: Der Frame nennt ihn statt nur „kein Knopf“. */
  globalThis.akPrimeKnopfAus = (knopf, weg) => {
    knopf.style.display = 'none'
    if (knopf.dataset) knopf.dataset.weg = weg
  }

  /* Diese Zweige verstecken den Knopf, weil hier schon gemeldet wurde. */
  const GEMELDET_WEGE = ['staffel-gemeldet', 'alles-gemeldet', 'seite-gemeldet', 'melde-sperre']
  /* Kein Zweig hat ihn versteckt, er hängt nur nicht (mehr) im Kasten: 11 schon gemeldete Filme standen so gelb da (28.12.2026). */
  const NICHT_IM_KASTEN = 'nicht-im-kasten'

  /*
    Warum ein Frame nichts sendete: welcher Zweig den Knopf versteckt hat, unter welcher Kennung der lokale Haken steht, wo die Umleitung
    landete. `schonGemeldet` nur mit Beleg: Der Briefkasten führt genau diese Seite (`seiteGemeldet`) und kein Zweig nennt einen anderen
    Grund für den fehlenden Knopf.
  */
  globalThis.akPrimeOhneKnopf = (knopf, lage) => {
    try {
      const { seiteGemeldet, listenId, haken, ziel } = lage()
      const versteckt = knopf.style.display === 'none'
      const text = String(knopf.textContent ?? '')
      const weg = versteckt ? (knopf.dataset.weg ?? null) : knopf.isConnected ? null : NICHT_IM_KASTEN
      const gemeldet = weg === NICHT_IM_KASTEN || (versteckt ? GEMELDET_WEGE.includes(weg) : /(?<!nicht )gemeldet/.test(text))
      return {
        weg,
        schonGemeldet: Boolean(seiteGemeldet && gemeldet),
        seiteGemeldet: Boolean(seiteGemeldet),
        text,
        listenId,
        haken,
        ziel,
      }
    } catch {
      return null
    }
  }

  /** Die Kopfzeile „was gemeldet wird“; eine Seite außerhalb der Prüfliste sagt das zuerst. */
  globalThis.akPrimeMeldetZeile = (unbekannt, name, kennung) => {
    const kopf = unbekannt ? 'Nicht auf der Prüfliste:' : 'meldet:'
    return name ? `${kopf} ${name} · ${kennung}` : kennung ? `${kopf} ${kennung}` : ''
  }

  /** Regionsweg nur, wenn Folgen gesperrt sind und keine lesbare übrig bleibt; ohne Kenntnis der Seitentext. */
  globalThis.akPrimeStaffelRegionWeg = (gesperrt, offen, seitenTextRegionWeg) =>
    gesperrt > 0 || offen > 0 ? gesperrt > 0 && offen === 0 : seitenTextRegionWeg
}
