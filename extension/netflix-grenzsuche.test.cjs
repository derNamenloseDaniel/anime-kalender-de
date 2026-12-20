/**
 * **Grenzsuche statt Volllauf** (`extension/netflix-grenzsuche.js`, Daniel 20.12.2026): Messfolge und Messzahl je Fall.
 *
 * Die Welt ist simuliert: eine Folgenliste mit Staffelkennungen und eine Grenze (deutsch bis einschließlich Platz).
 * `messen` hängt das Ergebnis an `D.randErgebnis`, wie `folgeGelesen` es tut. Gezählt wird in Plätzen der Liste;
 * Netflix' Nummern haben Lücken (Black Clover: keine 103).
 */
const { readFileSync } = require('node:fs')
const vm = require('node:vm')

const gemeldet = []
const kontext = vm.createContext({
  console: { info() {}, log() {}, warn() {} },
  randMelden: async (folgen, befund, bis, nummern, grenze) => {
    gemeldet.push({ folgen: folgen.map((f) => f.nummer), deutsch: befund.deutsch, nummern, grenze })
    return folgen.length
  },
  akRandAusfall: () => {},
})
kontext.globalThis = kontext
for (const datei of ['netflix-randvoll.js', 'netflix-grenzsuche.js']) {
  vm.runInContext(readFileSync(`${__dirname}/${datei}`, 'utf8'), kontext, { filename: datei })
}

const fehler = []
const pruefe = (name, ok, gefunden) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.log(`  ✗ ${name}${gefunden === undefined ? '' : ` — ${JSON.stringify(gefunden)}`}`)
}

/** Staffeln als Längen; Nummern laufen durch, `luecken` sind ausgelassene Netflix-Nummern. */
function liste(laengen, luecken = []) {
  const folgen = []
  let nr = 0
  laengen.forEach((len, s) => {
    for (let i = 0; i < len; i++) {
      nr++
      while (luecken.includes(nr)) nr++
      folgen.push({ nummer: nr, videoId: 1000 + folgen.length, seasonId: 10 + s })
    }
  })
  return folgen
}

/** Lauf mit Grenze `deutschBis` (Anzahl deutscher Folgen am Anfang). `kaputt`: Plätze ohne Tonspur. */
async function lauf(folgen, deutschBis, kaputt = []) {
  gemeldet.length = 0
  const n = folgen.length
  const D = { randprobe: folgen, randErgebnis: [], gesamt: 2, selbst: true }
  const platzVon = (f) => folgen.indexOf(f)
  const messung = (f) => ({ folge: f, deutsch: platzVon(f) < deutschBis, echte: [{ code: platzVon(f) < deutschBis ? 'de' : 'ja' }] })
  const reihenfolge = []
  D.randErgebnis.push(messung(folgen[n - 1]), messung(folgen[0]))
  const messen = async (f) => {
    reihenfolge.push(platzVon(f) + 1)
    if (!kaputt.includes(platzVon(f))) D.randErgebnis.push(messung(f))
  }
  const erste = D.randErgebnis[1]
  const letzte = D.randErgebnis[0]
  const ok = await kontext.akNetflixGrenzeVersuchen(D, { reihe: 1, ersteFolge: erste, letzteFolge: letzte, messen })
  return { ok, D, reihenfolge, gesamt: 2 + reihenfolge.length }
}
/** Black Clover: S1 51, S2 51 (52–102), S3 52 (104–155, keine 103), S4 16 → 170 Folgen. */
const bc = liste([51, 51, 52, 16], [103])
const bis155 = bc.findIndex((f) => f.nummer === 155) + 1
const vier = liste([20, 20, 20, 20])


async function bcFaelle() {

  // a) Black Clover: S1 51, S2 51 (52–102), S3 52 (104–155, keine 103), S4 16 → 170 Folgen, Deutsch bis Netflix-Nr. 155.
  const a = await lauf(bc, bis155)
  pruefe('a) Black Clover: Grenze 155 in 4 Messungen (statt 170)', a.ok && a.gesamt === 4 && bc.length === 170, { ok: a.ok, gesamt: a.gesamt, laenge: bc.length })
  pruefe('a) Reihenfolge: Ende S3 (155), dann S4F1 (156)', a.reihenfolge.map((p) => bc[p - 1].nummer).join(',') === '155,156', a.reihenfolge.map((p) => bc[p - 1].nummer))
  const sendungen = a.ok ? kontext.akNetflixGrenzeSendungen(a.D, bis155 - 1) : []
  const gemessenNr = sendungen.flatMap(([, , n]) => n).sort((x, y) => x - y)
  pruefe('a) Meldung: vier gemessen (1, 155, 156, 171)', gemessenNr.join(',') === '1,155,156,171', gemessenNr)
  const angenommen = sendungen.filter(([, , n]) => !n.length)
  pruefe('a) Meldung: dazwischen 152 deutsch, 14 ohne, 157–170 ohne, als angenommen', angenommen.length === 2 && angenommen[0][0].length === 152 && angenommen[0][1].deutsch && angenommen[1][0].length === 14 && !angenommen[1][1].deutsch, angenommen.map((s) => [s[0].length, s[1].deutsch]))
  pruefe('a) Notiz der Grenze: „Grenze gemessen: S3F52 Deutsch, S4F1 ohne“', kontext.akNetflixGrenzeNotiz(bc, bis155 - 1) === 'Grenze gemessen: S3F52 Deutsch, S4F1 ohne', kontext.akNetflixGrenzeNotiz(bc, bis155 - 1))
  pruefe('a) nach dem Melden: Knopf-Angabe mit Grenze, nichts offen', a.D.angenommen?.grenze === 'S3F52 Deutsch, S4F1 ohne' && a.D.randOffen === null, a.D.angenommen)

}

async function staffelFaelle() {
  // b) eine Staffel, 24 Folgen, Deutsch 1–12: Grenze 12, höchstens 6 Messungen.
  const b = await lauf(liste([24]), 12)
  pruefe('b) 24 Folgen, Deutsch 1–12: Grenze 12 in höchstens 6 Messungen', b.ok && b.gesamt <= 6 && b.gesamt === 4, b.gesamt)
  pruefe('b) Reihenfolge: Mitte 12, dann 13', b.reihenfolge.join(',') === '12,13', b.reihenfolge)

  // c) nur Folge 1 deutsch: Mitte nein, Folge 2 nein → Grenze 1.
  const c = await lauf(liste([24]), 1)
  pruefe('c) nur Folge 1 deutsch: 12 nein, 2 nein → Grenze 1', c.ok && c.reihenfolge.join(',') === '12,2', c.reihenfolge)
  const cMeld = kontext.akNetflixGrenzeNotiz(liste([24]), 0)
  pruefe('c) Notiz: „F1 Deutsch, F2 ohne“ (eine Staffel ohne S-Vorsatz)', cMeld === 'Grenze gemessen: F1 Deutsch, F2 ohne', cMeld)

  // d) vier Staffeln, Deutsch bis Ende S2: Ende S3 nein, Ende S2 ja, S3F1 nein.
  const d = await lauf(vier, 40)
  pruefe('d) Deutsch bis Ende S2: Ende S3, Ende S2, S3F1 → 5 Messungen', d.ok && d.reihenfolge.join(',') === '60,40,41', d.reihenfolge)

  // e) Deutsch bis Mitte S3: Halbierung in S3.
  const e = await lauf(vier, 50)
  const inS3 = e.reihenfolge.slice(3)
  pruefe('e) Deutsch bis Mitte S3: nach Ende S3, Ende S2, S3F1 halbiert die Suche nur in S3', e.ok && e.reihenfolge.slice(0, 3).join(',') === '60,40,41' && inS3.every((p) => p > 41 && p < 60), e.reihenfolge)
  pruefe('e) Ergebnis: Grenze nach Platz 50', e.ok && kontext.akNetflixGrenzeNotiz(vier, 49) === 'Grenze gemessen: S3F10 Deutsch, S3F11 ohne', kontext.akNetflixGrenzeNotiz(vier, 49))

  // Schnitt: kein Staffelende deutsch (Deutsch nur in S1), mehrere Staffeln: Ende S3, S2, dann S1 halbieren.
  const nurS1 = await lauf(vier, 7)
  pruefe('Deutsch nur in S1: Enden von hinten (60, 40, 20), dann Mitte von S1', nurS1.ok && nurS1.reihenfolge.slice(0, 3).join(',') === '60,40,20' && nurS1.reihenfolge[3] === 10, nurS1.reihenfolge)

}

async function obergrenzeFaelle() {
  // Obergrenze: nie mehr als Staffeln + log2 + Zugaben, nie alle Folgen — jede mögliche Grenze einer Liste von 170.
  let hoechst = 0
  for (let k = 1; k < 170; k++) {
    const r = await lauf(bc, k)
    if (!r.ok) hoechst = Infinity
    hoechst = Math.max(hoechst, r.gesamt)
  }
  pruefe('jede Grenze von 1 bis 169 wird gefunden, nie mehr als 16 Messungen (170 Folgen, 4 Staffeln)', hoechst <= 16, hoechst)
  const richtig = []
  for (const k of [1, 2, 50, 51, 52, 102, 103, 153, 154, 169]) {
    const r = await lauf(bc, k)
    const sende = kontext.akNetflixGrenzeSendungen(r.D, k - 1)
    const deutschGemeldet = sende.filter(([, b]) => b.deutsch).flatMap(([fs]) => fs.map((f) => bc.indexOf(f)))
    richtig.push(deutschGemeldet.length === k && deutschGemeldet.every((p) => p < k) && sende.flatMap(([fs]) => fs).length === 170)
  }
  pruefe('gemeldet wird jede Folge genau einmal, deutsch genau bis zur Grenze', richtig.every(Boolean), richtig)

}

async function rueckfallFaelle() {
  // f) Messung schlägt fehl: Rückfall (false) mit Protokollzeile.
  const protokoll = []
  kontext.akProtokoll = (art, daten) => protokoll.push({ art, ...daten })
  const f = await lauf(bc, bis155, [bis155 - 1])
  pruefe('f) Messung ohne Tonspur: Rückfall auf den alten Weg, nichts gemeldet', f.ok === false && gemeldet.length === 0, { ok: f.ok, gemeldet: gemeldet.length })
  pruefe('f) Protokollzeile „grenzsuche-rueckfall“ mit Grund', protokoll.some((p) => p.art === 'grenzsuche-rueckfall' && /nicht gemessen/.test(p.grund)), protokoll)
  const erfolg = await lauf(bc, bis155)
  pruefe('Erfolg schreibt „grenzsuche“ mit Messzahl ins Protokoll', protokoll.some((p) => p.art === 'grenzsuche' && p.messungen === 4 && p.folgen === 170 && p.grenze === bis155), erfolg.ok)

  // Nur die Richtung „erste deutsch, letzte nicht“ gehört der Suche.
  const umgekehrt = await kontext.akNetflixGrenzeVersuchen({ randprobe: bc, randErgebnis: [] }, { reihe: 1, ersteFolge: { deutsch: false }, letzteFolge: { deutsch: true }, messen: async () => {} })
  pruefe('erste nicht deutsch: nicht Sache der Suche (alter Weg)', umgekehrt === false)

  // Abbruch durch Daniel: nichts melden, kein Rückfall.
  const abgebrochen = { randprobe: bc, randErgebnis: [], gesamt: 2, abbruch: false }
  abgebrochen.randErgebnis.push({ folge: bc[169], deutsch: false, echte: [] }, { folge: bc[0], deutsch: true, echte: [] })
  gemeldet.length = 0
  const ab = await kontext.akNetflixGrenzeVersuchen(abgebrochen, { reihe: 1, ersteFolge: abgebrochen.randErgebnis[1], letzteFolge: abgebrochen.randErgebnis[0], messen: async () => { abgebrochen.abbruch = true } })
  pruefe('Abbruch mitten in der Suche: erledigt (true), nichts gemeldet', ab === true && gemeldet.length === 0, { ab, gemeldet: gemeldet.length })

  // Widersprüchliche Messungen (deutsch hinter nicht-deutsch): Rückfall.
  const w = kontext.akNetflixGrenzeSchritt(vier, new Map([[0, true], [79, false], [30, false], [40, true]]))
  pruefe('Widerspruch (Platz 41 deutsch hinter Platz 31 ohne): kein Schritt, Widerspruch gemeldet', w.messen === undefined && Boolean(w.widerspruch), w)
}

/** Knopf-Texte beider Zweige (die Leiste liegt in einem Sandkasten-Objekt, darum Quelltext): Grenze und bisherige Annahme, Leerzeichen nach „geprüft:“. */
function knopfFaelle() {
  const quelle = readFileSync(`${__dirname}/netflix-leiste-zeigen.js`, 'utf8')
  pruefe('Knopf mit Grenze: „✓ Grenze gemessen: … · n geprüft, m angenommen“', quelle.includes('`✓ Grenze gemessen: ${ang.grenze} · ${ang.gemessen.length} geprüft, ${ang.rest.length} angenommen`'))
  pruefe('Knopf der bisherigen Annahme unverändert: „geprüft: deutsch · …“ mit Leerzeichen', quelle.includes("geprüft: ${ang.deutsch ? 'deutsch' : 'ohne Deutsch'} · `"))
}

function ergebnis() {

  console.log('')
  if (fehler.length) {
    console.error(`${fehler.length} Zusicherung(en) gerissen.`)
    process.exit(1)
  }
  console.log('Alle Zusicherungen zur Grenzsuche halten.')
}

async function haupt() {
  console.log("Netflix: Grenzsuche statt Volllauf\n")
  await bcFaelle()
  await staffelFaelle()
  await obergrenzeFaelle()
  await rueckfallFaelle()
  knopfFaelle()
  ergebnis()
}

haupt()
