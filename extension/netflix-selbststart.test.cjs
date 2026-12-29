/**
 * Die zwei Teilschritte des selbsttätigen Durchgangs (`netflix-selbststart.js`), mit Attrappen für den Zustand aus `melder.js`.
 * Der Anschluss in `melder.js` (`selbstStartHelfer`) hängt an der Reihenfolge der Aufrufe: erst der Lauf, dann das Abhaken.
 */
const { readFileSync } = require('node:fs')
const { resolve } = require('node:path')
const vm = require('node:vm')

const fehler = []
const pruefe = (name, bedingung, gefunden) => {
  if (bedingung) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.log(`  ✗ ${name}${gefunden === undefined ? '' : ` — ${JSON.stringify(gefunden)}`}`)
}

const gemerkt = []
const ctx = { console: { log() {} }, }
ctx.globalThis = ctx
vm.createContext(ctx)
const ablage = {}
ctx.sessionStorage = { getItem: (n) => ablage[n] ?? null, setItem: (n, w) => { ablage[n] = String(w) }, removeItem: (n) => { delete ablage[n] } }
ctx.akNetflixStaffelUnklar = () => null
for (const d of ['netflix-durchgang-steuerung.js', 'netflix-abzug.js', 'netflix-selbststart.js']) vm.runInContext(readFileSync(resolve(__dirname, d), 'utf8'), ctx)
ctx.akNetflixFilmVersuchMerken = (r) => gemerkt.push(String(r)) // nach der Steuerung, die die echte Fassung mitbringt

const hilfe = (opt = {}) => {
  const spuren = []
  const w = {
    DURCHLAUF: { folgen: [], alleFolgen: [], gemeldet: new Set(['a', 'b']) },
    offeneTitel: { 7: { titel: 'T' } },
    selbstVersuche: new Map(),
    gesendet: new Set(opt.gesendet ?? []),
    netflixStaffelnImMenue: async () => opt.menue ?? [],
    selbstStaffelnGeprueft: new Set(),
    selbstAn: () => opt.an ?? true,
    spur: (was, dazu) => spuren.push([was, dazu]),
    fertig: () => opt.fertig ?? false,
    standHolen: async () => spuren.push(['standHolen']),
    folgenJeStaffel: () => new Map([[1, [1, 2, 3]], [2, [4]]]),
    staffelnDerGruppe: () => ['k'],
    durchlaufStarten: async () => Object.assign(w.DURCHLAUF, { gesamt: opt.gesamt ?? 3, fertig: 2, vollLauf: opt.vollLauf ?? false }),
    randPruefungen: (g) => Math.min(2, g.length),
  }
  return { w, spuren }
}
const staffel = (w, film) => ({ reihe: 7, seasonId: 1, gruppe: [{ nummer: 1 }, { nummer: 2 }, { nummer: 3 }], filmHier: film, zaehler: { gesamt: 4, fertig: 1 }, schluessel: '7:g:1' })

/** Was je Titel festgehalten wird und welcher Grund daraus folgt (27.12.2026). */
async function ausgaenge() {
  const leeren = () => ctx.akNetflixZaehlerSetze(0, 1)
  const ausgang = () => ctx.akNetflixAusgaenge()['7']
  leeren()
  let { w, spuren } = hilfe({ gesamt: 2 })
  await ctx.akNetflixStaffelLauf(staffel(w, false), w)
  pruefe('Ausgang: ein sauberer Lauf, nichts ohne Ton, nichts abgelehnt', JSON.stringify(ausgang()) === JSON.stringify({ laeufe: 1, nichtGestartet: 0, gelesen: 2, ohneTon: 0, fremd: 0, abgelehnt: 0 }), ausgang())
  w.durchlaufStarten = async () => Object.assign(w.DURCHLAUF, { gesamt: 2, fertig: 0, ohneSpur: 1, fremde: 3, fehler: 4, vollLauf: '7', abbruchGrund: 'Seite gewechselt' })
  await ctx.akNetflixStaffelLauf(staffel(w, false), w)
  pruefe('Ausgang: ein zweiter Lauf kommt dazu, samt uneinheitlicher Randprobe und Abbruch', JSON.stringify(ausgang()) === JSON.stringify({ laeufe: 2, nichtGestartet: 0, gelesen: 2, ohneTon: 1, fremd: 3, abgelehnt: 4, uneinheitlich: true, abbruch: 'Seite gewechselt' }), ausgang())
  await ctx.akNetflixStaffelLauf(staffel(w, false), w)
  pruefe('Ausgang: gezählt wird nur, was in diesem Lauf dazukam', ausgang().ohneTon === 1 && ausgang().fremd === 3 && ausgang().abgelehnt === 4 && ausgang().laeufe === 3, ausgang())

  let b = await ctx.akNetflixTitelBilanz(7, w)
  pruefe('Bilanz: offen, ohne Ton, nichts gesendet: Grund „Ton nicht lesbar“, ein zweiter Anlauf lohnt', b.grund === 'Ton nicht lesbar' && b.endgueltig === false && ausgang().gesendet === false && ausgang().grund === 'Ton nicht lesbar', [b, ausgang()])
  pruefe('Bilanz: die Spur trägt den Ausgang', spuren.at(-1)[1].ausgang?.laeufe === 3, spuren.at(-1))
  w.gesendet.add('7')
  b = await ctx.akNetflixTitelBilanz(7, w)
  pruefe('Bilanz: gesendet und trotzdem offen: kein eigener Grund, der Ausgang sagt „gesendet, noch offen“', b.grund === null && ausgang().gesendet === true && ausgang().grund === 'noch offen', [b, ausgang()])

  leeren()
  w = hilfe({ fertig: true }).w
  b = await ctx.akNetflixTitelBilanz(7, w)
  pruefe('Bilanz: der Worker führt ihn nicht mehr: kein Grund, der Ausgang sagt es', b.grund === null && b.endgueltig === false && ausgang().grund === 'laut Worker erledigt', [b, ausgang()])

  leeren()
  w = hilfe().w
  b = await ctx.akNetflixTitelBilanz(7, w)
  pruefe('Bilanz: kein Lauf und keine geladene Folge: nicht „schon gemessen“', b.grund === null, b)
  w.DURCHLAUF.alleFolgen = [{ videoId: 'a' }, { videoId: 'b' }]
  b = await ctx.akNetflixTitelBilanz(7, w)
  pruefe('Bilanz: kein Lauf, alle geladenen Folgen gemeldet: „schon gemessen“', /^schon gemessen/.test(b.grund), b)
  w.DURCHLAUF.alleFolgen = [{ videoId: 'a' }, { videoId: 'c' }]
  b = await ctx.akNetflixTitelBilanz(7, w)
  pruefe('Bilanz: eine Folge nicht gemeldet: nicht „schon gemessen“', b.grund === null, b)
  await staffelFehlt()
}

/** Das Urteil über die fehlende Staffel: nur bei offenem Titel, das Menü wird nur dafür geöffnet. */
async function staffelFehlt() {
  const FEHLT = 'Staffel gibt es bei Netflix nicht'
  const mit = async (staffeln, opt) => {
    const { w } = hilfe(opt)
    let geoeffnet = 0
    w.offeneTitel = { 7: { titel: 'T', staffeln } }
    w.netflixStaffelnImMenue = async () => (geoeffnet++, opt.menue)
    const b = await ctx.akNetflixTitelBilanz(7, w)
    return { ...b, geoeffnet }
  }
  const angehaengt = [{ nr: 1, offen: false }, { nr: 2, offen: false }, { nr: 3, offen: true, ausserhalb: true }]
  const menue = [{ nr: 1 }, { nr: 2 }]
  let b = await mit(angehaengt, { menue })
  pruefe('Urteil: Menü nennt 1 und 2, offen ist 3: endgültig', b.grund === FEHLT && b.endgueltig === true && b.geoeffnet === 1, b)
  b = await mit(angehaengt, { menue: [...menue, { nr: 3 }] })
  pruefe('Urteil: nennt das Menü die 3, bleibt der Titel offen', b.grund !== FEHLT && b.endgueltig === false, b)
  b = await mit(angehaengt, { menue, fertig: true })
  pruefe('Urteil: ein erledigter Titel bekommt keins', b.grund === null && b.endgueltig === false && b.geoeffnet === 0, b)
  b = await mit([{ nr: 1, offen: true }], { menue })
  pruefe('Urteil: ohne angehängten Titel bleibt das Menü zu', b.geoeffnet === 0 && b.grund !== FEHLT, b)
}

void (async () => {
  console.log('Netflix-Durchgang: Teilschritte')
  let { w, spuren } = hilfe()
  let s = staffel(w, true)
  let leer = await ctx.akNetflixStaffelLauf(s, w)
  pruefe('Lauf: Zähler fertig + 2, gesamt + (3 − 2)', s.zaehler.fertig === 3 && s.zaehler.gesamt === 5, s.zaehler)
  pruefe('Lauf: Film merkt sich, Staffel gilt als geprüft, kein Weitergehen nötig', gemerkt.join() === '7' && w.selbstStaffelnGeprueft.has('7:g:1') && leer === false, [gemerkt, leer])
  pruefe('Lauf: Spur nennt Grenzen und Kandidaten', spuren[0][0] === 'Durchlauf startet' && spuren[0][1].von === 1 && spuren[0][1].bis === 3 && spuren[0][1].kandidaten[0] === 'k', spuren[0])
  w = hilfe({ vollLauf: true }).w
  s = staffel(w, false)
  await ctx.akNetflixStaffelLauf(s, w)
  pruefe('Lauf (vollLauf): Serie merkt nichts, Staffel bleibt offen, Zähler + gesamt + Prüfungen', gemerkt.length === 1 && !w.selbstStaffelnGeprueft.has('7:g:1') && s.zaehler.gesamt === 4 + 1 + 2, s.zaehler)
  w = hilfe({ gesamt: 0 }).w
  leer = await ctx.akNetflixStaffelLauf(staffel(w, false), w)
  pruefe('Lauf ohne Arbeit bei laufendem Durchgang: Staffel geprüft, Weitergehen verlangt', leer === true && w.selbstStaffelnGeprueft.has('7:g:1'), leer)
  w = hilfe({ gesamt: 0, an: false }).w
  leer = await ctx.akNetflixStaffelLauf(staffel(w, false), w)
  pruefe('Lauf ohne Arbeit, Durchgang aus: nichts weiter', leer === false, leer)

  const zweit = hilfe({ fertig: false })
  w = zweit.w
  spuren = zweit.spuren
  let b = await ctx.akNetflixTitelBilanz(7, w)
  pruefe('Bilanz: erst Stand holen, offen laut Prüfliste, erster Versuch', spuren[0][0] === 'standHolen' && b.nochOffen === true && b.versuche === 1 && w.selbstVersuche.get('7') === 1, [spuren[0], b])
  pruefe('Bilanz: Spur „Titel fertig“ mit Staffelgrößen und Gemeldetem', spuren[1][0] === 'Titel fertig' && spuren[1][1].staffeln.join() === '3,1' && spuren[1][1].gemeldet === 2 && spuren[1][1].versuche === 1, spuren[1])
  b = await ctx.akNetflixTitelBilanz(7, w)
  pruefe('Bilanz: zweiter Aufruf zählt weiter', b.versuche === 2, b)
  w = hilfe({ fertig: true }).w
  b = await ctx.akNetflixTitelBilanz(7, w)
  pruefe('Bilanz: laut Prüfliste erledigt', b.nochOffen === false, b)

  await ausgaenge()

  /* Anschluss: jeder Name, den das Modul aus `w` liest, steht im Helfer-Objekt von `melder.js`. */
  const modul = readFileSync(resolve(__dirname, 'netflix-selbststart.js'), 'utf8')
  const melder = readFileSync(resolve(__dirname, 'melder.js'), 'utf8')
  const von = melder.indexOf('const selbstStartHelfer = {')
  const literal = melder.slice(von, melder.indexOf('\n}\n', von))
  const gebraucht = new Set([...modul.matchAll(/\bw\.(\w+)/g)].map((m) => m[1]))
  gebraucht.add('DURCHLAUF')
  const fehlt = [...gebraucht].filter((n) => !new RegExp(`^  ${n}\\b`, 'm').test(literal))
  pruefe('melder.js reicht dem Modul jeden gelesenen Namen', von > 0 && fehlt.length === 0, fehlt)

  if (fehler.length) {
    console.log(`\n${fehler.length} Prüfung(en) fehlgeschlagen.`)
    process.exit(1)
  }
  console.log('\nAlle Prüfungen bestanden.')
})()
