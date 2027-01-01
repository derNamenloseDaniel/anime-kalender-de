/**
 * **Was wissen wir über eine Prime-Seite, die nicht auf der Prüfliste steht?** (Daniel, 30.12.2026: Gemeldetes ist nicht noch einmal meldbar,
 * außer es steht wieder auf der Liste; eine Seite, die wir nicht kennen, soll sofort auffallen.)
 *
 * Quellen: `prime-bekannt.json` (alle Seiten des Bestands, `tools/prime-bekannt.mjs`) und der Worker (`?seite=`: je gemeldet, ohne Zeitgrenze).
 * „Kennen wir nicht“ steht nur da, wenn beide geantwortet haben und der Leser die Kennungen der Seite geliefert hat. Fehlt eines davon, bleibt
 * alles wie ohne dieses Modul: Ein falsches „kennen wir nicht“ lüde zur Doppelmeldung ein.
 * Lädt im Manifest vor `amazon-knopf-zeichnen.js`; die Prüfliste und der Durchgang gehen immer vor.
 */
{
  const QUELLE = 'https://anime-kalender.de/data/prime-bekannt.json'
  const WORKER_SEITE = 'https://newsletter.animekalender.workers.dev/pruefung?seite='
  const FRISCH_MS = 6 * 60 * 60 * 1000

  /**
   * Das Urteil zu einer Seite: `art` und ob sie meldbar ist.
   *
   * @param daten `{ titel, seiten }` oder `null` (nicht geladen)
   * @param kennungen alle Kennungen der Seite (Adresse, Leser, gti), die erste bekannte zählt
   * @param jeGemeldet Antwort des Workers: `true`, `false`, sonst unbekannt (er wird erst gefragt, wenn Bestand und Leser geantwortet haben)
   * @param lesung `{ deutsch, geladen, vollstaendig }` der Folgen auf der Seite
   */
  globalThis.akPrimeSeitenUrteil = ({ daten, kennungen, gemeldet, jeGemeldet, lesung }) => {
    if (gemeldet) return { art: 'gemeldet', melden: false }
    const k = daten && kennungen.find((x) => x && Object.hasOwn(daten.seiten, x))
    if (k) {
      const [platz, stand] = daten.seiten[k]
      return { titel: daten.titel[platz] ?? null, ...bekannteSeite(stand, lesung) }
    }
    if (typeof jeGemeldet !== 'boolean') return { art: 'offen', melden: true }
    return jeGemeldet ? { art: 'gemeldet', melden: false } : { art: 'neu', melden: true }
  }

  /** Zeigt die Seite etwas anderes, als bei uns steht, ist sie meldbar: neue Synchro, Synchro weg, wieder Folgen da, keine Folgen mehr. */
  function bekannteSeite(stand, { deutsch, geladen, vollstaendig }) {
    if (stand === 'liegt') return { art: 'gemeldet', melden: false }
    if (stand === 'weg') return geladen ? { art: 'wieder-da', melden: true } : { art: 'leer', melden: false }
    if (stand === null) return { art: 'ton-offen', melden: true }
    if (!geladen) return { art: 'offen', melden: true }
    if (stand === 1 && !deutsch && vollstaendig) return { art: 'nicht-mehr-deutsch', melden: true }
    if (stand === 0 && deutsch) return { art: 'jetzt-deutsch', melden: true }
    return { art: stand === 1 ? 'deutsch' : 'kein-deutsch', melden: false }
  }

  const ZEILE = {
    neu: 'Kennen wir nicht. Anime oder Cartoon? Dann melden:',
    'ton-offen': 'Bei uns fehlt noch die Sprache, bitte melden:',
    'wieder-da': 'Bei uns steht „hier läuft nichts“, bitte neu melden:',
    'nicht-mehr-deutsch': 'Bei uns steht „deutsch“, bitte neu melden:',
    'jetzt-deutsch': 'Bei uns steht „kein Deutsch“, bitte neu melden:',
  }
  const MARKE = {
    deutsch: '✓ schon bei uns, deutsch',
    'kein-deutsch': '✓ schon bei uns, kein Deutsch',
    gemeldet: '✓ schon gemeldet, wird noch zugeordnet',
    leer: '✓ schon geprüft, hier läuft nichts',
  }

  let daten = null
  let abruf = null
  const jeGemeldet = new Map()
  let zuletzt = { kennung: null, urteil: null }

  /** Nach einer Antwort den Knopf neu zeichnen: Er zeichnet sonst nur, wenn sich die Seite ändert. */
  const neuZeichnen = () => {
    globalThis.AK_ZEICHNEN_WELT.letzterStand = ''
  }

  const brauchbar = (d) => Boolean(d?.seiten && Array.isArray(d.titel) && Object.keys(d.seiten).length)

  async function datenHolen() {
    try {
      const { primeBekannt } = (await globalThis.akKontext.lesen('primeBekannt')) ?? {}
      if (brauchbar(primeBekannt?.daten)) daten = primeBekannt.daten
      if (daten && Date.now() - primeBekannt.stand < FRISCH_MS) return neuZeichnen()
      const antwort = await fetch(QUELLE, { cache: 'no-cache' })
      const frisch = antwort.ok ? await antwort.json() : null
      if (brauchbar(frisch)) {
        daten = frisch
        await globalThis.akKontext.schreiben({ primeBekannt: { stand: Date.now(), daten } })
      }
    } catch {
      /* Ohne Netz gilt der gespeicherte Stand; ohne ihn sagt die Zeile wie bisher nur „Nicht auf der Prüfliste“. */
    }
    neuZeichnen()
  }

  /** Einmal je Kennung und Seitenaufruf; ein Fehler bleibt „unbekannt“. */
  async function workerFragen(kennung) {
    jeGemeldet.set(kennung, null)
    try {
      const antwort = await fetch(WORKER_SEITE + encodeURIComponent(kennung))
      const stand = antwort.ok ? await antwort.json() : null
      if (typeof stand?.gemeldet === 'boolean') jeGemeldet.set(kennung, stand.gemeldet)
    } catch {
      return
    }
    neuZeichnen()
  }

  /** Alle Kennungen zusammen: eine gemeldete genügt, „nie gemeldet“ braucht die Antwort zu jeder. */
  function jeGemeldetZu(kennungen) {
    for (const k of kennungen) if (!jeGemeldet.has(k)) void workerFragen(k)
    const antworten = kennungen.map((k) => jeGemeldet.get(k))
    if (antworten.includes(true)) return true
    return antworten.length && antworten.every((a) => a === false) ? false : null
  }

  /** Das Urteil für Knopf und Kopfzeile; holt beim ersten Mal die Daten. Auf der Liste oder im Durchgang: immer meldbar. */
  globalThis.akPrimeSeiteEinordnen = ({ eintrag, kennungen, seiteGelesen, gemeldet, lesung }) => {
    const alle = [...new Set(kennungen.filter(Boolean))]
    if (!eintrag?.unbekannt || window.name === 'ak-durchgang') {
      zuletzt = { kennung: alle[0] ?? null, urteil: null }
      return { art: 'liste', melden: true }
    }
    abruf ??= datenHolen()
    const fehlt = daten && seiteGelesen && !gemeldet && !alle.some((k) => Object.hasOwn(daten.seiten, k))
    const urteil = globalThis.akPrimeSeitenUrteil({ daten, kennungen: alle, gemeldet, jeGemeldet: fehlt ? jeGemeldetZu(alle) : null, lesung })
    zuletzt = { kennung: alle[0] ?? null, urteil }
    return urteil
  }

  const urteilZu = (kennung) => (kennung && zuletzt.kennung === kennung ? zuletzt.urteil : null)

  /** Kopfzeile des Kastens: das Urteil zu genau dieser Kennung, sonst die Zeile ohne Urteil. */
  globalThis.akPrimeSeitenZeile = (unbekannt, name, kennung) => {
    const urteil = unbekannt ? urteilZu(kennung) : null
    const kopf = ZEILE[urteil?.art]
    return kopf ? `${kopf} ${[urteil.titel ?? name, kennung].filter(Boolean).join(' · ')}` : globalThis.akPrimeMeldetZeile(unbekannt, name, kennung)
  }

  /** Dieselbe Auskunft als Marke, wo der Knopf fehlt. */
  globalThis.akPrimeSeitenMarke = (urteil) => (urteil.titel ? `${MARKE[urteil.art]}: ${urteil.titel}` : MARKE[urteil.art])

  /** Für `data-art` der Kopfzeile: `melder.css` hebt „neu“ hervor. */
  globalThis.akPrimeSeitenArt = (kennung) => urteilZu(kennung)?.art ?? ''
}
