/**
 * Die zwei Teilschritte von `durchlaufStandLaden` (`netflix-stand-laden.js`), mit Attrappen für den Zustand aus `melder.js`.
 * Der Anschluss in `melder.js` (`standLadenHelfer`) hängt an der Reihenfolge: erst der Worker-Stand, dann die Abhakliste.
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

const ctx = { console: { log() {} } }
ctx.globalThis = ctx
vm.createContext(ctx)
vm.runInContext(readFileSync(resolve(__dirname, 'netflix-stand-laden.js'), 'utf8'), ctx)

const folgen = (...nummern) => nummern.map((n, i) => ({ nummer: n, videoId: `v${i}` }))
const hilfe = (opt = {}) => {
  const aufrufe = []
  const w = {
    DURCHLAUF: { folgen: opt.folgen ?? folgen(1, 2, 3), gemeldet: null, gemeldeteNummern: null },
    offeneTitel: { 7: { titel: 'T' } },
    erledigt: opt.erledigt ?? {},
    meldungenMerken: (r, p) => aufrufe.push(['merken', r, p]),
    geladeneZustaende: () => (opt.geladen === undefined ? null : opt.geladen),
    staffelnVon: (r, e) => {
      aufrufe.push(['staffelnVon', r, e.titel])
      return 'S'
    },
    kuerzelFuerNummern: (s, n) => {
      aufrufe.push(['kuerzel', s, [...n].join()])
      return opt.kuerzel ?? ['1e01']
    },
    speicherSchreiben: async (x) => {
      aufrufe.push(['speichern', JSON.stringify(x)])
      if (opt.speicherWirft) throw new Error('voll')
    },
  }
  return { w, aufrufe }
}

void (async () => {
  console.log('Netflix-Stand laden: Teilschritte')
  let { w, aufrufe } = hilfe()
  let s = ctx.akNetflixStandAusWorker(7, { nummern: ['1', 3] }, w)
  pruefe('Worker-Stand: Nummern als Zahlen, keine Staffelwiederholung', [...s.nummern].join() === '1,3' && s.jeStaffelNeu === false && s.paare.length === 0, [[...s.nummern], s.jeStaffelNeu])
  pruefe('Worker-Stand: ohne geladene Liste gilt die Nummer', [...w.DURCHLAUF.gemeldet].join() === 'v0,v2' && [...w.DURCHLAUF.gemeldeteNummern].join() === '1,3', [...w.DURCHLAUF.gemeldet])
  pruefe('Worker-Stand: Meldungen werden mit den Paaren gemerkt', aufrufe.length === 1 && aufrufe[0][0] === 'merken' && aufrufe[0][1] === 7, aufrufe)

  const geladen = [
    { zustand: 'gemeldet', ausBestand: false, f: { videoId: 'a' } },
    { zustand: 'gemeldet', ausBestand: true, f: { videoId: 'b' } },
    { zustand: 'offen', ausBestand: false, f: { videoId: 'c' } },
    { zustand: 'gemeldet', ausBestand: false, f: { videoId: 'd' } },
  ]
  w = hilfe({ geladen }).w
  ctx.akNetflixStandAusWorker(7, { nummern: [1, 2, 3] }, w)
  pruefe('Worker-Stand: mit geladener Liste zählt nur „gemeldet“ ohne Bestand', [...w.DURCHLAUF.gemeldet].join() === 'a,d', [...w.DURCHLAUF.gemeldet])
  w = hilfe({ geladen: [] }).w
  ctx.akNetflixStandAusWorker(7, { nummern: [1] }, w)
  pruefe('Worker-Stand: leere geladene Liste ist keine fehlende (nichts gemeldet)', w.DURCHLAUF.gemeldet.size === 0, [...w.DURCHLAUF.gemeldet])

  ;({ w } = hilfe({ folgen: folgen(1, 2, 1, 2) }))
  s = ctx.akNetflixStandAusWorker(7, { nummern: [], paare: [{ staffel: 2, nummer: 1 }] }, w)
  pruefe('Worker-Stand: doppelte Nummern in der Liste → je Staffel, Paare durchgereicht', s.jeStaffelNeu === true && s.paare.length === 1, s)
  s = ctx.akNetflixStandAusWorker(7, { nummern: [], paare: 'x' }, w)
  pruefe('Worker-Stand: Paare, die kein Feld sind, werden zu leer', Array.isArray(s.paare) && s.paare.length === 0, s.paare)
  s = ctx.akNetflixStandAusWorker(7, {}, w)
  pruefe('Worker-Stand: Antwort ohne Nummern ergibt leere Menge', s.nummern.size === 0, [...s.nummern])

  /* Abhakliste */
  ;({ w, aufrufe } = hilfe({ erledigt: { 7: ['1e01'], 9: ['x'] }, kuerzel: ['1e02', '1e03'] }))
  await ctx.akNetflixAbhakenAbgleichen(7, { nummern: new Set([2, 3]), paare: [], jeStaffelNeu: false }, w)
  pruefe('Abhaken: ergänzt die Kürzel und schreibt den Speicher', w.erledigt[7].join() === '1e01,1e02,1e03' && aufrufe.some((a) => a[0] === 'speichern'), w.erledigt)
  pruefe('Abhaken: fremde Reihen bleiben', w.erledigt[9].join() === 'x', w.erledigt)
  pruefe('Abhaken: Kürzel kommen aus den Staffeln der Prüfliste', aufrufe[0].join() === 'staffelnVon,7,T' && aufrufe[1].join() === 'kuerzel,S,2,3', aufrufe)

  ;({ w, aufrufe } = hilfe({ erledigt: { 7: ['1e01'] }, kuerzel: ['1e01'] }))
  await ctx.akNetflixAbhakenAbgleichen(7, { nummern: new Set([1]), paare: [], jeStaffelNeu: false }, w)
  pruefe('Abhaken: nichts Neues → kein Schreiben', !aufrufe.some((a) => a[0] === 'speichern'), aufrufe)

  ;({ w, aufrufe } = hilfe({ kuerzel: ['9e99'] }))
  await ctx.akNetflixAbhakenAbgleichen(7, { nummern: new Set([1, 2]), paare: [{ staffel: 2, nummer: 1 }, { nummer: 5 }], jeStaffelNeu: true }, w)
  pruefe('Abhaken: wiederholte Nummern → Kürzel aus den Paaren (Staffel 1 als Vorgabe, zweistellig)', w.erledigt[7].join() === '2e01,1e05', w.erledigt)
  ;({ w, aufrufe } = hilfe({ kuerzel: ['1e07'] }))
  await ctx.akNetflixAbhakenAbgleichen(7, { nummern: new Set([7]), paare: [], jeStaffelNeu: true }, w)
  pruefe('Abhaken: wiederholte Nummern ohne Paare → Suche über die Nummern', w.erledigt[7].join() === '1e07', w.erledigt)
  ;({ w, aufrufe } = hilfe({ kuerzel: ['1e07'] }))
  await ctx.akNetflixAbhakenAbgleichen(7, { nummern: new Set([7]), paare: [{ staffel: 2, nummer: 1 }], jeStaffelNeu: false }, w)
  pruefe('Abhaken: Paare bei eindeutigen Nummern werden nicht benutzt', w.erledigt[7].join() === '1e07', w.erledigt)

  ;({ w } = hilfe({ speicherWirft: true, kuerzel: ['1e02'] }))
  await ctx.akNetflixAbhakenAbgleichen(7, { nummern: new Set([2]), paare: [], jeStaffelNeu: false }, w)
  pruefe('Abhaken: ohne Speicher gilt es für diese Sitzung', w.erledigt[7].join() === '1e02')

  /* Anschluss: jeder Name, den das Modul aus `w` liest, steht im Helfer-Objekt von `melder.js` (`erledigt` kommt je Aufruf). */
  const modul = readFileSync(resolve(__dirname, 'netflix-stand-laden.js'), 'utf8')
  const melder = readFileSync(resolve(__dirname, 'melder.js'), 'utf8')
  const von = melder.indexOf('const standLadenHelfer = {')
  const literal = melder.slice(von, melder.indexOf('\n}\n', von))
  const gebraucht = new Set([...modul.matchAll(/\bw\.(\w+)/g)].map((m) => m[1]))
  gebraucht.add('DURCHLAUF')
  gebraucht.delete('erledigt')
  const fehlt = [...gebraucht].filter((n) => !new RegExp(`^  ${n},`, 'm').test(literal))
  pruefe('melder.js reicht dem Modul jeden gelesenen Namen', von > 0 && gebraucht.size === 7 && fehlt.length === 0, [...gebraucht, fehlt])
  pruefe('melder.js reicht die aktuelle Abhakliste je Aufruf mit', /akNetflixAbhakenAbgleichen\(reihe, stand, \{ \.\.\.standLadenHelfer, erledigt \}\)/.test(melder))

  if (fehler.length) {
    console.log(`\n${fehler.length} Prüfung(en) fehlgeschlagen.`)
    process.exit(1)
  }
  console.log('\nAlle Prüfungen bestanden.')
})()
