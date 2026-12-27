/**
 * Alles, was der Klick auf die Prime-Melden-Taste tut, festgehalten für 1500 vom festen Zufall erzeugte Zustände.
 *
 * Der Handler (`amazon.js`, samt den Hilfen vor ihm) läuft gegen eine Kulisse, die jeden Aufruf mit Argumenten,
 * jedes Setzen einer Variable, jede Knopfbeschriftung, jeden Zeitgeber (die 15-s-Frist wird gefeuert) und die
 * Abhängigkeiten des Meldungskörpers aufzeichnet. Je Zustand steht ein Kurzhash der Aufzeichnung in
 * `amazon-klick-schnappschuss.fixture.json`, aufgenommen am Stand vor der Zerlegung des Handlers
 * (`--schreiben` nimmt sie neu auf). Wer den Handler umbaut, sieht an der Fallnummer, welcher Zustand abweicht.
 * Zusätzlich muss jede Weiche in mindestens zwei Zuständen entschieden werden (Zähler unten), sonst taugt die Fixture nichts.
 */
const { createHash } = require('node:crypto')
const { readFileSync, writeFileSync } = require('node:fs')
const path = require('node:path')
const { lies, klickHandlerText } = require('./melde-geruest.cjs')
const { amazonQuelltext } = require('./test-lader.cjs')

const FIXTURE = path.join(__dirname, 'amazon-klick-schnappschuss.fixture.json')
const FIX = Date.UTC(2026, 10, 30, 12, 0, 0)
const FAELLE = 1500
const NATIV = new Set([
  'Promise', 'Math', 'JSON', 'Object', 'Error', 'String', 'Number', 'Array', 'Map', 'Set', 'undefined', 'console',
  'Symbol', 'Boolean', 'arguments', 'NaN', 'Infinity', 'isNaN', 'parseInt', 'RegExp', 'Intl', 'Reflect',
])

const fehler = []
function pruefe(name, ok, gefunden) {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

function prng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const fmt = (x) => JSON.stringify(x, (k, v) => {
  if (typeof v === 'function') return '[fn]'
  if (v instanceof Set) return { set: [...v] }
  if (v instanceof Map) return { map: [...v.entries()] }
  if (v instanceof Error) return { fehler: v.message }
  return v
})

/** Eine Funktion der Kulisse: schreibt Aufruf und Argumente ins Log und liefert `impl(...)`. */
const aufrufer = (log) => (name, impl) => (...a) => {
  log.push(`${name}(${a.map(fmt).join(',')})`)
  return impl ? impl(...a) : undefined
}

function knopfBauen(S, log) {
  const daten = {
    dataset: { ...S.knopfDataset },
    textContent: 'melden',
    title: '',
    disabled: false,
  }
  return new Proxy(daten, {
    set: (o, k, v) => {
      log.push(`knopf.${String(k)}=${fmt(v)}`)
      o[k] = v
      return true
    },
  })
}

/** Die `akPrime*`-Bausteine aus den Hilfsdateien, durch feste Antworten des Zustands ersetzt. */
function globaleBauen(S, auf, knopf) {
  return {
    /* Ohne Aufzeichnung: Der Grund steht schon im Aufruf von `abweisenMitGrund` (Wortlaut: amazon-melden-spa-wechsel). */
    akPrimeLeerGrund: () => 'keine Folge gelesen',
    akPrimeLeerAbweisen: ({ nichtAbrufbar, eintrag }) => !nichtAbrufbar || Boolean(eintrag.unbekannt),
    akPrimeGrundZeigen: auf('akPrimeGrundZeigen', (k, g) => `GZ:${g}:${k === knopf}`),
    akPrimeMeldungWiderspruch: auf('akPrimeMeldungWiderspruch', () => S.widerspruch),
    akPrimeGesperrteZahl: auf('akPrimeGesperrteZahl', () => S.gesperrtN),
    akPrimeSollFolgen: auf('akPrimeSollFolgen', () => S.soll),
    akPrimeMeldungVollstaendig: auf('akPrimeMeldungVollstaendig', () => S.vollstaendig),
    akPrimeMeldungErlaubt: auf('akPrimeMeldungErlaubt', () => S.erlaubt),
    akPrimeKeinDeutschSperre: auf('akPrimeKeinDeutschSperre', () => ({ text: 'SPERRTEXT', title: 'SPERRTITEL' })),
    akKontext: {
      lesen: auf('akKontext.lesen', () => {
        if (S.tokenModus === 'hang') return new Promise(() => {})
        if (S.tokenModus === 'wirf') return Promise.reject(new Error('Speicher kaputt'))
        if (S.tokenModus === 'nichts') return Promise.resolve(undefined)
        return Promise.resolve({ token: S.tokenModus === 'leer' ? '' : 'TOK' })
      }),
      keinTokenText: auf('akKontext.keinTokenText', () => 'KEIN-TOKEN-TEXT'),
      meldungKopf: auf('akKontext.meldungKopf', () => ({ v: 1 })),
    },
    akPrimeMeldungKoerper: auf('akPrimeMeldungKoerper', (teil, deps) => {
      const dep = {}
      for (const [k, v] of Object.entries(deps)) {
        dep[k] = typeof v === 'function' ? ['fn', fmt(v())] : v
      }
      return { teil, dep }
    }),
    akPrimeEintragVereinigen: auf('akPrimeEintragVereinigen', (a, b) => ({ vereint: [a ?? null, b ?? null] })),
    akPrimeMeldungEintragen: auf('akPrimeMeldungEintragen', (bisher, nr, symbol, geladen) => {
      bisher.staffeln = { ...(bisher.staffeln ?? {}), [nr]: `${symbol}${geladen}` }
    }),
    akPrimeVermerk: auf('akPrimeVermerk', (t) => `V${t}`),
    akPrimeTeilOffen: auf('akPrimeTeilOffen', () => S.teilOffen),
    akPrimeSeiteSichern: auf('akPrimeSeiteSichern', () => (S.sichernWirft ? Promise.reject(new Error('sichern')) : Promise.resolve())),
  }
}

/** Was die Seite über Titel, Folgen und Sprachen sagt. */
function seitenWerte(S, auf) {
  return [
    ['asinAusAdresse', auf('asinAusAdresse', () => 'ADR')],
    ['asinAusSeite', auf('asinAusSeite', () => 'SEITE')],
    ['asin', auf('asin', () => (S.asinDa ? 'B0HIER' : null))],
    ['eintrag', S.eintrag],
    ['seitenTitel', auf('seitenTitel', () => S.seitenTitel)],
    ['sprachenAusFolgen', auf('sprachenAusFolgen', () => S.sprachen)],
    ['geladeneFolgen', auf('geladeneFolgen', () => S.geladen)],
    ['deutschInFolgen', auf('deutschInFolgen', () => S.deutsch)],
    ['seitenLage', auf('seitenLage', () => ({ folgenLautSeite: S.lautSeite, regionFolgen: S.regionFolgen }))],
    ['gesehen', { gesamt: S.gesamt, gesperrt: S.gesperrtListe, jeFolge: S.jeFolge ? new Map(S.jeFolge) : S.jeFolge }],
    ['ueberKanal', auf('ueberKanal', () => S.kanal)],
    ['hatDeutsch', auf('hatDeutsch', (n) => (n ?? []).includes('Deutsch'))],
    ['suchauftrag', auf('suchauftrag', () => S.suchauftrag)],
    ['kennungAus', auf('kennungAus')],
    ['staffelNummer', auf('staffelNummer', () => 3)],
    ['gemeldeterBand', auf('gemeldeterBand', () => 'band')],
    ['zugangsart', auf('zugangsart', () => 'abo')],
    ['abos', ['a1']],
    ['id', 'ID9'],
    ['staffelAusAdresse', auf('staffelAusAdresse', () => 2)],
    ['ausgabenDieserStaffel', auf('ausgabenDieserStaffel', () => ['x'])],
    ['staffelSchluessel', auf('staffelSchluessel', () => S.schluessel)],
    ['staffelZahl', auf('staffelZahl', () => S.staffelZahl)],
    ['quelltextVonFruehererSeite', auf('quelltextVonFruehererSeite', () => S.frueher)],
    ['titelKern', auf('titelKern', (s) => String(s ?? '').toLowerCase())],
    ['listenId', 'LID1'],
    ['liste', { LID1: S.listeEintrag }],
  ]
}

/** Gemerkte Zustände des Tabs und die Mengen, die der Klick ergänzt. */
function standWerte(S, auf, speicher) {
  const aktiv = (da, menge) => (da ? menge : null)
  const bkAdressen = S.bkAdressenWirft ? { add: () => { throw new Error('bk') } } : new Set(['alt'])
  return [
    ['erledigt', JSON.parse(JSON.stringify(S.erledigt))],
    ['standGeladen', S.standGeladen],
    ['letzterStand', 'ALT'],
    ['letzteMeldung', 'KEINE'],
    ['gemeldeteStaffel', 'GS0'],
    ['sendetGerade', false],
    ['briefkastenAdressen', aktiv(S.bkAdressenDa, bkAdressen)],
    ['briefkastenSeiten', aktiv(S.bkSeitenDa, new Set(['s0']))],
    ['frischGemeldet', new Set(['f0'])],
    ['selbstGemeldeteSeiten', new Set()],
    ['frischGemeldeteSeiten', new Set()],
    ['wiedervorlageBeantwortet', { W0: 'x' }],
    ['briefkastenHolen', auf('briefkastenHolen', () => Promise.resolve())],
    ['erwartungNochOffen', auf('erwartungNochOffen', () => S.erwartungOffen)],
    ['suchAbhaken', auf('suchAbhaken', async () => {
      if (S.abhakenWirft) throw new Error('abhaken')
    })],
    ['suchauftragVergessen', auf('suchauftragVergessen')],
    ['uebersichtZeichnen', auf('uebersichtZeichnen')],
    ['vorfallMelden', auf('vorfallMelden', () => Promise.resolve())],
    ['speicherLesen', auf('speicherLesen', async () => {
      if (S.lesenWirft) throw new Error('lesen')
      return JSON.parse(JSON.stringify(speicher))
    })],
    ['speicherSchreiben', auf('speicherSchreiben', async (teil) => {
      if (S.schreibenWirft) throw new Error('schreiben')
      Object.assign(speicher, JSON.parse(JSON.stringify(teil)))
    })],
  ]
}

/** Netz und Zeitgeber: `fetch` antwortet nach Plan, `setTimeout` sammelt die Rückrufe. */
function netzWerte(S, auf, log, timer) {
  let nr = 0
  return [
    ['fetch', auf('fetch', () => {
      nr += 1
      const modus = S.fetchModi[(nr - 1) % S.fetchModi.length]
      if (modus === 'hang') return new Promise(() => {})
      if (modus === 'wirf') return Promise.reject(new Error('netz'))
      if (modus === 'wirflang') return Promise.reject(new Error('lang'.repeat(100)))
      if (modus === 'nichts') return Promise.resolve(undefined)
      return Promise.resolve({ ok: modus === 'ok', status: modus === 'ok' ? 200 : 503 })
    })],
    ['setTimeout', (cb, ms) => {
      timer.push({ cb, ms })
      log.push(`setTimeout(${ms})`)
      return timer.length
    }],
  ]
}

/** Sperren und Abweisungen des Klicks. */
function sperrWerte(S, auf, knopf) {
  let gueltigZaehler = 0
  const karte = { id: 'K1' }
  return [
    ['knopf', knopf],
    ['titelBindung', {
      karte: auf('titelBindung.karte', () => (S.karteDa ? karte : null)),
      gueltig: auf('titelBindung.gueltig', () => {
        gueltigZaehler += 1
        return !S.ungueltigAb || gueltigZaehler < S.ungueltigAb
      }),
    }],
    ['meldeSperre', { vermerken: auf('meldeSperre.vermerken'), mitSperre: (f) => f }],
    ['verbindungLebt', auf('verbindungLebt', () => S.lebt)],
    ['abweisen', auf('abweisen', () => 'ABW')],
    ['abweisenMitGrund', auf('abweisenMitGrund', (g) => `ABWG:${g}`)],
    ['wiedervorlage', () => null],
    ['standFertigHolen', () => (S.standWirft ? Promise.reject(new Error('stand')) : Promise.resolve())],
    ['zeichnen', auf('zeichnen')],
    ['htmlNeuLesen', auf('htmlNeuLesen')],
    ['titelVerlassen', 'TV'],
    ['WORKER', 'https://worker.test/p'],
    ['chrome', {}],
    ['document', { querySelector: () => null }],
    ['location', { pathname: '/gp/video/detail/B0TEST', reload: S.reloadDa ? auf('location.reload') : undefined }],
    ['Date', class extends Date {
      constructor(...a) {
        if (a.length) super(...a)
        else super(FIX)
      }
      static now() { return FIX }
    }],
  ]
}

function kulisseBauen(S, log, timer) {
  const auf = aufrufer(log)
  const knopf = knopfBauen(S, log)
  const speicher = { amazonErledigt: S.speicherLeer ? undefined : JSON.parse(JSON.stringify(S.speicher)).amazonErledigt }
  const werte = new Map([
    ['globalThis', globaleBauen(S, auf, knopf)],
    ...sperrWerte(S, auf, knopf),
    ...seitenWerte(S, auf),
    ...standWerte(S, auf, speicher),
    ...netzWerte(S, auf, log, timer),
  ])
  const unbekannt = new Set()
  const kulisse = new Proxy({}, {
    has: (_, name) => typeof name === 'string' && !NATIV.has(name),
    get: (_, name) => {
      if (name === Symbol.unscopables) return undefined
      if (name === 'standFertig') return werte.get('standFertigHolen')()
      if (werte.has(name)) return werte.get(name)
      unbekannt.add(String(name))
      return undefined
    },
    set: (_, name, wert) => {
      log.push(`SET ${String(name)}=${fmt(wert)}`)
      werte.set(name, wert)
      return true
    },
  })
  return { kulisse, unbekannt, werte, speicher, knopf }
}

const tick = async (n = 12) => {
  for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r))
}

async function lauf(text, S) {
  const log = []
  const timer = []
  const { kulisse, unbekannt, werte, speicher, knopf } = kulisseBauen(S, log, timer)
  const klick = new Function('kulisse', `with (kulisse) { return ${text} }`)(kulisse)
  let ergebnis = 'laeuft'
  let wurf = null
  Promise.resolve().then(() => klick(null)).then(
    () => { ergebnis = 'fertig' },
    (e) => {
      ergebnis = 'wurf'
      wurf = String(e && e.message)
    },
  )
  for (let i = 0; i < 6 && ergebnis === 'laeuft'; i++) {
    await tick()
    for (const t of timer.filter((x) => x.ms === 15000 && !x.gelaufen)) {
      t.gelaufen = true
      log.push('FEUER 15000')
      t.cb()
    }
  }
  await tick()
  for (const t of timer.filter((x) => !x.gelaufen)) {
    t.gelaufen = true
    log.push(`FEUER ${t.ms}`)
    t.cb()
  }
  await tick(4)
  const wert = (k) => JSON.parse(fmt(werte.get(k)) ?? 'null')
  return {
    unbekannt: [...unbekannt],
    ausgabe: {
      ergebnis,
      wurf,
      log,
      knopf: JSON.parse(fmt(knopf)),
      erledigt: wert('erledigt'),
      speicher: JSON.parse(fmt(speicher)),
      werte: ['letzterStand', 'sendetGerade', 'gemeldeteStaffel', 'letzteMeldung', 'wiedervorlageBeantwortet'].map((k) => [k, wert(k)]),
      mengen: ['briefkastenAdressen', 'briefkastenSeiten', 'frischGemeldet', 'selbstGemeldeteSeiten', 'frischGemeldeteSeiten'].map((k) => [k, wert(k)]),
    },
  }
}

const FOLGEN_KARTEN = {
  keine: null,
  einheitlich: [[1, ['Deutsch']], [2, ['Deutsch', '日本語']], [3, ['Deutsch']]],
  gemischt: [[5, ['日本語']], [1, ['Deutsch', '日本語']], [3, ['日本語']], [2, ['Deutsch']]],
  leere: [[1, ['Deutsch']], [2, []], [3, ['Deutsch']]],
  eins: [[1, ['日本語']]],
  allesleer: [[1, []], [2, []]],
  zwei: [[1, ['Deutsch']], [2, ['日本語']]],
}
const EINTRAEGE = [
  { url: 'https://amazon.test/dp/B0X', titel: 'Serie A', ausSuche: true },
  { url: 'https://amazon.test/dp/B0X', titel: 'Serie A', ausSuche: false },
  { titel: 'Serie B', ausSuche: true },
  { url: 'https://amazon.test/dp/B0Y', unbekannt: true },
  { titel: 'Serie C' },
]

/** Zufällige Antworten der Seite: Folgen, Sprachen, Sperren, Eintrag. */
function zustandSeite(r) {
  const wahl = (a) => a[Math.floor(r() * a.length)]
  const wsch = (p) => r() < p
  const jeFolge = FOLGEN_KARTEN[wahl(['keine', 'keine', 'keine', 'einheitlich', 'gemischt', 'leere', 'eins', 'allesleer', 'zwei'])]
  return {
    lebt: wsch(0.94),
    karteDa: wsch(0.93),
    standGeladen: wsch(0.6),
    standWirft: wsch(0.2),
    schluessel: wahl(['S1', 'S1', 'S2', 'S9']),
    staffelZahl: wahl([0, 1, 2, 4]),
    knopfDataset: {
      wechselt: wsch(0.15) ? 'true' : undefined,
      neuLaden: wsch(0.15) ? 'true' : undefined,
      tot: wsch(0.2) ? 'true' : 'false',
    },
    widerspruch: wsch(0.1) ? 'WIDERSPRUCH' : null,
    frueher: wsch(0.3),
    reloadDa: wsch(0.7),
    eintrag: wahl(EINTRAEGE),
    seitenTitel: wahl([null, 'Seitentitel', undefined]),
    asinDa: wsch(0.8),
    sprachen: wahl([[], ['Deutsch'], ['日本語']]),
    geladen: wahl([0, 0, 3, 12, 24]),
    deutsch: wsch(0.5),
    lautSeite: wahl([0, 12, 51]),
    regionFolgen: wahl([0, 2]),
    gesamt: wahl([0, 3, 12, 51]),
    gesperrtListe: wahl([[], [1, 2]]),
    gesperrtN: wahl([0, 0, 2]),
    soll: wahl([0, 3, 12, 51]),
    vollstaendig: wsch(0.7),
    erlaubt: wsch(0.75),
    kanal: wsch(0.3),
    jeFolge,
    listeEintrag: wahl([{ erneut: 'grund-1' }, { erneut: '' }, {}, undefined]),
  }
}

/** Zufällige Antworten von Speicher, Netz und Briefkasten. */
function zustandNetz(r) {
  const wahl = (a) => a[Math.floor(r() * a.length)]
  const wsch = (p) => r() < p
  const gemeldet = { LID1: { staffeln: { SX: '✕1' }, gesamt: 3, serie: 'S' }, FREMD: { staffeln: { S4: '🇩🇪2' }, gesamt: 1, serie: 'Z' } }
  return {
    erledigt: wsch(0.5)
      ? { LID1: { staffeln: wsch(0.5) ? { S1: '🇩🇪3' } : {}, gesamt: wahl([1, 2, 5]), serie: 'S' }, ANDERE: { staffeln: { S2: '✕2' }, gesamt: 2, serie: 'X' } }
      : {},
    tokenModus: wahl(['ok', 'ok', 'ok', 'ok', 'ok', 'leer', 'nichts', 'wirf', 'hang']),
    ungueltigAb: wahl([0, 0, 0, 0, 0, 1, 2, 3, 4]),
    fetchModi: wahl([['ok'], ['ok'], ['ok'], ['nicht'], ['wirf'], ['hang'], ['nichts'], ['ok', 'nicht'], ['ok', 'ok', 'wirf'], ['wirflang']]),
    suchauftrag: wsch(0.7) ? { titel: 'Serie A', folgen: wahl([3, 12, 26]), suchUrl: wsch(0.7) ? 'https://amazon.test/s?k=a' : undefined } : null,
    teilOffen: wsch(0.3),
    erwartungOffen: wsch(0.3),
    abhakenWirft: wsch(0.1),
    bkAdressenDa: wsch(0.7),
    bkAdressenWirft: wsch(0.1),
    bkSeitenDa: wsch(0.6),
    speicherLeer: wsch(0.2),
    speicher: { amazonErledigt: wsch(0.5) ? gemeldet : {} },
    lesenWirft: wsch(0.08),
    schreibenWirft: wsch(0.08),
    sichernWirft: wsch(0.2),
  }
}

const zufallZustand = (r) => ({ ...zustandSeite(r), ...zustandNetz(r) })

/** Beschriftung der erreichten Weiche, aus der Aufzeichnung (nicht aus dem Code) abgeleitet. */
function etiketten(a) {
  const l = a.log.join('\n')
  const menge = (k) => a.mengen.find((m) => m[0] === k)?.[1]?.set ?? []
  const treffer = [
    ['abweisen:Erweiterung neu geladen', /abweisen\("Erweiterung neu geladen"/],
    ['grund:Kein Titel geöffnet', /abweisenMitGrund\("Kein Titel geöffnet"/],
    ['abweisen:schon gemeldet', /abweisen\("schon gemeldet"/],
    ['grund:Staffelwechsel läuft', /abweisenMitGrund\("Staffelwechsel läuft"/],
    ['grund:Widerspruch', /abweisenMitGrund\("WIDERSPRUCH"/],
    ['abweisen:Seite lädt neu', /abweisen\("Seite lädt neu"/],
    ['reload-gerufen', /location\.reload/],
    ['grund:keine Folge gelesen', /abweisenMitGrund\("keine Folge gelesen"/],
    ['keindeutsch-sperre', /SPERRTEXT/],
    ['frist-gefeuert', /FEUER 15000/],
    ['abweisen:kein Token', /abweisen\("kein Token"/],
    ['abweisen:Speicher kaputt', /abweisen\("Speicher kaputt"/],
    ['grund:Seite verlassen', /abweisenMitGrund\("Seite verlassen — nicht gemeldet"/],
    ['sende-mehrere', /knopf\.textContent="sende \d+ Folgen/],
    ['teilmeldung', /akPrimeMeldungKoerper\(\{"folgeNr"/],
    ['einzelmeldung', /akPrimeMeldungKoerper\(null/],
    ['antwort-nicht-ok', /Fehler 503/],
    ['nicht-erreichbar', /Nicht erreichbar/],
    ['vorfall', /vorfallMelden\("melden_fehlgeschlagen"/],
    ['verlassen-in-schleife', /Seite verlassen, Rest nicht gemeldet/],
    ['abgehakt', /speicherSchreiben\(\{"amazonErledigt/],
    ['wiedervorlage', /speicherSchreiben\(\{"amazonWiedervorlage/],
    ['such-abhaken', /suchAbhaken\(/],
    ['such-vergessen', /suchauftragVergessen/],
    ['vermerkt', /meldeSperre\.vermerken/],
    ['seite-sichern', /akPrimeSeiteSichern/],
    ['endzeitgeber-1200', /FEUER 1200/],
    ['zeitgeber-4000', /FEUER 4000/],
    ['zeitgeber-3000', /FEUER 3000/],
  ]
  const x = treffer.filter(([, re]) => re.test(l)).map(([name]) => name)
  if (menge('briefkastenSeiten').includes('B0HIER')) x.push('bk-seite-ergaenzt')
  if (menge('briefkastenAdressen').some((s) => /amazon\.test/.test(s))) x.push('bk-adresse-ergaenzt')
  return x
}

const kurzHash = (ausgabe) => createHash('sha256').update(JSON.stringify(ausgabe)).digest('hex').slice(0, 10)

async function alleFaelle(text) {
  const r = prng(20261130)
  const hashes = []
  const zaehler = new Map()
  const unbekannt = new Set()
  let wuerfe = 0
  for (let i = 0; i < FAELLE; i++) {
    const { ausgabe, unbekannt: u } = await lauf(text, zufallZustand(r))
    hashes.push(kurzHash(ausgabe))
    u.forEach((n) => unbekannt.add(n))
    if (ausgabe.wurf) wuerfe += 1
    for (const e of etiketten(ausgabe)) zaehler.set(e, (zaehler.get(e) ?? 0) + 1)
  }
  return { hashes, zaehler, unbekannt, wuerfe }
}

async function main() {
  console.log('Klick auf „melden" (Prime): 1500 Zustände, Aufzeichnung gegen die Fixture\n')
  const text = klickHandlerText(amazonQuelltext())
  pruefe('Handler im Quelltext gefunden', text.includes('return async (befundBeimKlick) => {') && text.length > 1000, text.length)
  const { hashes, zaehler, unbekannt, wuerfe } = await alleFaelle(text)
  if (process.argv.includes('--schreiben')) {
    writeFileSync(FIXTURE, JSON.stringify({ faelle: FAELLE, hashes }) + '\n')
    console.log(`Fixture geschrieben: ${hashes.length} Zustände`)
    return
  }
  const soll = JSON.parse(readFileSync(FIXTURE, 'utf8'))
  const abweichend = hashes.map((h, i) => (h === soll.hashes[i] ? -1 : i)).filter((i) => i >= 0)
  pruefe(`alle ${FAELLE} Zustände wie aufgenommen`, soll.faelle === FAELLE && abweichend.length === 0, abweichend.slice(0, 10))
  pruefe('kein Zustand wirft', wuerfe === 0, wuerfe)
  pruefe('die Kulisse kennt jeden Namen des Handlers', unbekannt.size === 0, [...unbekannt])
  const duenn = [...zaehler.entries()].filter(([, n]) => n < 2)
  pruefe('jede Weiche wird in mindestens zwei Zuständen entschieden', duenn.length === 0 && zaehler.size >= 30, duenn)
  if (fehler.length) {
    console.error(`\n${fehler.length} Zusicherung(en) verletzt.`)
    process.exit(1)
  }
  console.log('\nAlle Zusicherungen halten.')
}
main().catch((e) => {
  console.error(e)
  process.exit(1)
})
