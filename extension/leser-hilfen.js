/**
 * Die reinen Lese-Helfer des Netflix-Lesers (`leser.js`), aus ihm herausgelöst (reiner Umbau).
 *
 * Läuft wie `leser.js` in der Seitenwelt (`world: MAIN`) und lädt im Manifest direkt davor. Die Helfer lesen nur
 * Browser-Namen (`window`, `document`, `location`, `URLSearchParams`) und keinen Zustand von `leser.js`; die beiden
 * Zustände, die sie brauchen (`letzteReihe`, `staffelNummern`), gehören ihnen allein und sind hierher gewandert.
 * `leser.js` nimmt `AK_LESER_HILFEN` entgegen. Die Rümpfe blieben Zeile für Zeile unverändert.
 */
;
(() => {
  // --- Der Player ----------------------------------------------------------

  function netflixSpuren() {
    // Nur im echten Abspieler. Auf einer Titelseite läuft die Vorschau, und
    // deren Sprachen haben mit der Reihe nichts zu tun.
    if (!location.pathname.startsWith('/watch/')) return null
    // @ts-expect-error TS2339: `window.netflix` ist die Seitenschnittstelle von Netflix, nicht im DOM-Typ
    const api = window.netflix?.appContext?.state?.playerApp?.getAPI?.()
    const alle = api?.videoPlayer?.getAllPlayerSessionIds?.() ?? []
    // „motion-billboard" ist die Vorschau auf der Titelseite, „trailer" spricht
    // für sich. Beide haben eigene Tonspuren, die mit der Reihe nichts zu tun
    // haben.
    const sitzungen = alle.filter((id) => !/motion-billboard|trailer|preview/i.test(String(id)))
    if (!sitzungen.length) return null
    const player = api.videoPlayer.getVideoPlayerBySessionId(sitzungen[0])
    const spuren = player?.getAudioTrackList?.() ?? []
    if (!spuren.length) return null
    return spuren.map((s) => ({ code: s.bcp47 ?? s.language ?? '', name: s.displayName ?? '' }))
  }

  /**
   * Die Reihe, zu der eine Meldung gehört — und warum das nicht der Player weiß.
   *
   * Ein Klick auf `/watch/<reihe>` leitet Netflix intern auf `/watch/<folge>`
   * um. In der Adresse steht danach die **Folge**, und genau die wurde gemeldet:
   * Neun von zwölf Meldungen aus Batch 1 trugen eine Kennung, die unser
   * Datensatz nicht kennt (22.08.2026).
   *
   * Der Player hilft nicht weiter. Gemessen im laufenden Abspieler: Die Sitzung
   * kennt nur `movieId` — die Folge —, keine `ancestorId`, keine `seriesId`,
   * und im Seitenzustand steht dazu nichts. Deshalb drei Quellen in dieser
   * Reihenfolge, und wenn keine trägt, wird **nichts** gemeldet:
   *
   * 1. Die Adresse, wenn sie eine Titelseite ist (`/title/<nummer>` oder `?jbv=`).
   * 2. Die zuletzt gesehene Titelseite dieser Sitzung — wer von dort auf
   *    „Abspielen" klickt, hat sie eben noch offen gehabt.
   * 3. Ein Verweis auf `/title/<nummer>` im Seiteninhalt. Im Abspieler führt
   *    der Weg zurück zur Reihe über einen solchen Link.
   */
  let letzteReihe = null

  function reihenNummer() {
    const ausPfad = /\/title\/(\d+)/.exec(location.pathname)?.[1]
    const ausQuery = new URLSearchParams(location.search).get('jbv')
    const ausTitelseite = ausPfad || ausQuery
    if (ausTitelseite) {
      letzteReihe = ausTitelseite
      return ausTitelseite
    }
    if (letzteReihe) return letzteReihe
    const ausInhalt = /\/title\/(\d+)/.exec(
      Array.from(document.querySelectorAll('a[href*="/title/"]'))
        .map((a) => a.getAttribute('href') ?? '')
        .join(' '),
    )?.[1]
    if (ausInhalt) {
      letzteReihe = ausInhalt
      return ausInhalt
    }
    return null
  }

  /**
   * Welche Folge gerade läuft — aus der Titelzeile des Abspielers.
   *
   * Die Player-Schnittstelle gibt es nicht her: Gemessen am 22.08.2026 kennt
   * die Sitzung nur `movieId`, und im Seitenzustand steht weder
   * `episodeNumber` noch `seasonNumber`. Netflix baut die Zeile aber aus festen
   * Bausteinen, und die stehen in seinen eigenen Übersetzungen:
   *
   *     player.status.bar.episodic.single.season
   *       "<h4>{SHOW_TITLE}</h4><span>Flg. {EPISODE_NUMBER}</span><span>{EPISODE_TITLE}</span>"
   *     player.season.episode.title
   *       "{SEASON_ABR}: Flg. {EPISODE} „{TITLE}“"
   *
   * Gelesen wird deshalb „St. 2" und „Flg. 5" — auf Englisch „S2" und „E5".
   * Fehlt die Staffel, ist es eine Reihe ohne Staffelzählung; dann zählt allein
   * die Folgennummer, und das ist ohnehin die Größe, mit der wir rechnen.
   */
  function folgeUndStaffel() {
    const knoten =
      document.querySelector('[data-uia*="video-title"]') ??
      document.querySelector('.video-title') ??
      document.querySelector('.ltr-1472ymd')
    // @ts-expect-error TS2339: `knoten` ist hier ein `Element` (kein `HTMLElement`); zur Laufzeit trägt es `innerText`
    const text = (knoten?.innerText ?? '').replace(/\s+/g, ' ')
    if (!text) return { folge: null, staffel: null, zeile: null }

    // Erst Netflix' eigenes Kürzel, dann das ausgeschriebene Wort.
    //
    // Der Episodentitel darf selbst „Folge 1" heißen — real bei „The Cleaning
    // Lady": „The Cleaning LadyFlg. 1Folge 1". Wer nur
    // nach der ersten Zahl sucht, trifft dort zufällig richtig; steht die Zahl
    // aber im Serientitel, trifft er daneben. Deshalb hat das Kürzel Vorrang.
    const kuerzel = /(?:Flg\.|Ep\.|\bE)\s*(\d{1,4})/i.exec(text)?.[1]
    const wort = /(?:Folge|Episode)\s*(\d{1,4})/i.exec(text)?.[1]
    const folge = kuerzel ?? wort
    const staffel = /(?:St\.|Staffel|Season|\bS)\s*(\d{1,2})\s*[:.]?\s*(?:Flg\.|E)/i.exec(text)?.[1]
    return {
      folge_nr: folge ? Number(folge) : null,
      staffel: staffel ? Number(staffel) : null,
      zeile: text.slice(0, 120),
    }
  }

  /** Die laufende Folge — nur als Beleg, nie als Ersatz für die Reihe. */
  function folgenNummer() {
    return /\/watch\/(\d+)/.exec(location.pathname)?.[1] ?? null
  }

  /**
   * **Alle kleinen Felder eines Knotens — ungefiltert, weil ungemessen.**
   *
   * Daniel am 11.09.2026: „alle folgen maximal mögliche infos sammeln, also ep
   * titel sehr wichtig für zuordnung später, besonders wegen ova. auch runtime
   * und release date und original release date".
   *
   * Wie Netflix Laufzeit und Datum nennt, ist nicht gemessen — und geratene
   * Feldnamen haben hier schon einmal einen Tag gekostet (`seasonSeq`,
   * `seasonNumber`, 31.08.2026). Deshalb geht **alles** mit, was klein ist:
   * Zahlen, Wahrheitswerte, kurze Texte, bis zwei Ebenen tief. Listen und
   * Bildadressen bleiben draußen, sie sind groß und sagen nichts über die Folge.
   * Welche Felder davon Laufzeit und Datum sind, liest man an der ersten echten
   * Meldung ab (Spalte `roh` in `prime_folge`).
   */
  function flach(o, tiefe = 0, raus = {}, vorsatz = '') {
    if (!o || typeof o !== 'object' || tiefe > 2) return raus
    for (const [k, v] of Object.entries(o)) {
      if (Object.keys(raus).length >= 80) break
      if (v == null) continue
      const name = vorsatz + k
      if (typeof v === 'string') {
        if (v.length <= 400 && !/^https?:/.test(v)) raus[name] = v
      } else if (typeof v === 'number' || typeof v === 'boolean') {
        raus[name] = v
      } else if (!Array.isArray(v)) {
        flach(v, tiefe + 1, raus, name + '.')
      }
    }
    return raus
  }

  /** Feldpfade einer Antwort — nur zur Diagnose, gekürzt. */
  function pfadeMitZahlen(o) {
    const raus = []
    const lauf = (x, p, t) => {
      if (!x || typeof x !== 'object' || t > 8 || raus.length > 80) return
      for (const [k, v] of Object.entries(x)) {
        const pfad = Array.isArray(x) ? p + '[]' : (p ? p + '.' : '') + k
        if (v && typeof v === 'object') lauf(v, pfad, t + 1)
        else if (!raus.includes(pfad)) raus.push(pfad)
      }
    }
    lauf(o, '', 0)
    return raus
  }

  /**
   * Jeden Knoten nehmen, der Nummer **und** Kennung zusammen trägt.
   *
   * Ein fester Pfad (`data.videos.episodes.edges`) bricht bei der ersten
   * Umbenennung, und bei Daniel hat er am 26.08.2026 gar nicht erst gegriffen:
   * 32 Antworten liefen durch, keine passte. Gesucht wird deshalb nach dem
   * Paar, nicht nach seinem Ort — dieselbe Regel wie bei Amazon.
   */
  /**
   * **Die Staffel steht über der Folge, nicht an ihr.**
   *
   * Netflix zählt jede Staffel neu bei 1: „7 Seeds" hat zweimal die Folgen 1
   * bis 12, „Beastars" dreimal eine Folge 1. Die Folgenknoten selbst tragen
   * keine Staffelnummer — sie hängt am umgebenden Knoten (`seasonSeq`,
   * `seasonNumber`, oder als `seasonId` in den Abfragevariablen).
   *
   * Bis zum 31.08.2026 nahm der Durchlauf sie stattdessen aus dem **Player**,
   * während er lief. Der hinkt hinterher, und das Ergebnis war Zufall: Von 24
   * geprüften Folgen bei „7 Seeds" landeten 22 unter Staffel 1 und zwei unter
   * Staffel 2. Bei „Beastars" begann Staffel 3 dadurch bei Folge 1 statt 25.
   *
   * Deshalb wird sie beim Sammeln mitgeführt: Trägt ein Knoten auf dem Weg nach
   * unten eine Staffelangabe, gilt sie für alles darunter. Findet sich keine,
   * bleibt das Feld leer — eine geratene Staffel ist schlimmer als keine.
   */
  /**
   * **Die Reihenfolge, in der Staffeln gesehen wurden — das ist ihre Nummer.**
   *
   * Netflix vergibt dem Staffelknoten eine `videoId`, aber keine Nummer. Die
   * Anzeige leitet sie aus der Position im Auswahlfeld ab, und genau in dieser
   * Reihenfolge lädt die Seite sie auch nach: Bei „Dorohedoro" kam zuerst
   * `81054852` mit dreizehn Folgen, danach die zweite.
   *
   * Die Kennung reist trotzdem mit. Sie ist das Eindeutige; die Nummer ist eine
   * Ableitung, und wer sie später anzweifelt, hat mit der Kennung noch etwas
   * in der Hand.
   */
  const staffelNummern = new Map()
  function staffelNummerFuer(kennung) {
    if (!staffelNummern.has(kennung)) staffelNummern.set(kennung, staffelNummern.size + 1)
    return staffelNummern.get(kennung)
  }

  /**
   * **Die Staffel steckt im `Season`-Knoten — als Kennung, nicht als Zahl.**
   *
   * Gemessen am 31.08.2026 an „Dorohedoro" (Diagnosebericht, Version 4.8.2):
   *
   *     data.videos[0] = { __typename: "Season", videoId: 81054852, episodes: … }
   *     Pfad je Folge  = [0].episodes.edges[0].node
   *
   * Der erste Anlauf suchte nach `seasonSeq`, `seasonNumber` und
   * `seasonSequenceNumber` — drei geratene Namen, keiner davon existiert. Der
   * Knoten nennt nur seinen Typ und seine Kennung.
   */
  function staffelAus(o) {
    if (!/^season$/i.test(String(o?.__typename ?? ''))) return null
    const kennung = o.videoId ?? o.id
    return Number(kennung) > 0 ? String(kennung) : null
  }

  function sammleFolgen(o, raus, tiefe, staffel = null, pfad = '', eltern = null) {
    if (!o || typeof o !== 'object' || tiefe > 10) return raus
    if (Array.isArray(o)) {
      for (const [i, x] of o.entries()) {
        sammleFolgen(x, raus, tiefe + 1, staffel, `${pfad}[${i}]`, eltern)
      }
      return raus
    }
    /* Von hier ab gilt die Staffel dieses Knotens — falls er eine nennt. */
    const hier = staffelAus(o) ?? staffel
    const nummer = o.number ?? o.episodeNumber ?? o.seq
    const kennung = o.videoId ?? o.id
    const istFolge = /episode/i.test(String(o.__typename ?? ''))
    /*
      **Nur echte Folgen — der Typ entscheidet, nicht die Zahl.**

      Die erste Fassung nahm jeden Knoten mit Nummer und großer Kennung. Damit
      fielen die Empfehlungsleisten, "Weiter ansehen" und die Startseiten-Reihen
      mit hinein: Daniel sah am 26.08.2026 fremde Serien im Player, mitten in
      einem Durchlauf über One Piece. Eine Kennung über einer Million hat jeder
      Netflix-Titel.
    */
    /*
      **Null ist keine Kennung.**

      `Number.isFinite(0)` ist wahr, und so geriet ein Knoten mit
      `videoId: 0` in die Liste. Der Durchlauf öffnete daraufhin
      `/watch/0?origId=…`, und Netflix antwortete mit UI3003 — „Dieser Titel
      ist in Ihrem Land derzeit nicht verfügbar" (Daniel, 26.08.2026, mit Bild).

      Dieselbe Falle wie bei jeder Prüfung auf Vorhandensein: Eine Zahl kann
      gültig und trotzdem unbrauchbar sein.
    */
    /*
      **Was nicht abspielbar ist, gehört nicht in die Liste.**

      Die Antwort trägt je Folge `isAvailable` und `isPlayable` — beides stand
      im Mitschnitt vom 26.08.2026, und beides habe ich übergangen. Der
      Durchlauf öffnete daraufhin `/watch/82757184`, und Netflix antwortete mit
      E103: „Dieser Titel steht nicht zum Streaming zur Verfügung."

      Eine Kennung kann echt sein und trotzdem ins Leere führen. Die Seite weiß
      das vorher; man muss sie nur fragen.
    */
    const abspielbar = o.isPlayable !== false && o.isAvailable !== false
    if (abspielbar && istFolge && Number.isFinite(nummer) && nummer > 0 && Number(kennung) > 0) {
      raus.push({
        nummer,
        videoId: Number(kennung),
        titel: o.title ?? null,
        /* Alles Kleine aus der Folgenliste — Laufzeit, Datum, was Netflix nennt. */
        felder: flach(o),
        seasonId: hier,
        staffel: hier ? staffelNummerFuer(hier) : null,
        /*
          **Woher die Folge kam — für die Messung, nicht für die Auswertung.**

          Am 31.08.2026 blieb die Staffelzuordnung falsch, obwohl der Leser sie
          angeblich mitführte: Die Feldnamen waren geraten, nicht gemessen
          (`seasonSeq`, `seasonNumber`, `seasonSequenceNumber` — keiner traf).
          Ohne den Pfad ist nicht zu sehen, welcher Knoten die Staffel wirklich
          trägt, und ein zweiter Rateversuch wäre keinen Deut besser als der
          erste.
        */
        pfad,
        elternFelder: eltern ? Object.keys(eltern).slice(0, 24).join(',') : null,
      })
    }
    for (const [name, v] of Object.entries(o)) {
      sammleFolgen(v, raus, tiefe + 1, hier, `${pfad}.${name}`, o)
    }
    return raus
  }

  globalThis.AK_LESER_HILFEN = {
    netflixSpuren,
    reihenNummer,
    folgeUndStaffel,
    folgenNummer,
    flach,
    pfadeMitZahlen,
    sammleFolgen,
  }
})()
