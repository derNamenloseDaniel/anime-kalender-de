/**
 * Netflix: eine Tonspur zählt nur für die Folge, zu der sie gelesen wurde (N48, 25.12.2026).
 *
 * Seit den ruhenden Takten (17.12.2026) schwieg `leser.js` im verdeckten Tab, sobald kein Sammeldurchgang lief. Wer „N Folgen
 * prüfen" klickte und den Tab wechselte, bekam für jede weitere Folge die Tonspur der letzten sichtbar gelesenen gemeldet.
 *
 * 1. Die Regel selbst (`akNetflixSpurenZu`): fremde Folge, leerer Stand, Film mit Umleitung.
 * 2. Der ganze Handlauf durch beide Welten (`test-netflix-zwei-welten.cjs`): sichtbar, verdeckt, mit verstummtem Leser, über
 *    zwei Staffeln; jeweils jede Meldung gegen den wahren Ton der Folge.
 * 3. Die Ersparnis bleibt: verdeckt ohne Handlauf sendet der Leser nichts, und der Durchgangs-Merker bleibt unberührt.
 */
const { zweiWelten } = require('./test-netflix-zwei-welten.cjs')

const fehler = []
function pruefe(name, bedingung, gefunden) {
  if (bedingung) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}
process.on('unhandledRejection', (e) => {
  console.error('  ✗ unbehandelt:', e)
  process.exit(1)
})

const REIHE = '900100'
const DE = ['de', 'ja']
const JA = ['ja']
/** `n` Folgen einer Netflix-Staffel, Kennungen `ab + 1` bis `ab + n`. */
const folgen = (n, ab, seasonId) => Array.from({ length: n }, (_, i) => ({ nummer: i + 1, videoId: ab + i + 1, seasonId, titel: `Folge ${i + 1}` }))
/** Der Eintrag der Prüfliste: je Staffel eine offene mit `zahlen[i]` Folgen. */
const eintrag = (...zahlen) => ({ titel: 'Prüftitel', asId: 1, staffeln: zahlen.map((folgenZahl, i) => ({ nr: i + 1, id: i + 1, folgen: folgenZahl, film: false, offen: true, zustand: 'melden' })) })
/** `{ Kennung: Ton }`: die ersten `deutsch` Folgen mit Deutsch, der Rest nur Japanisch. */
const tonFuer = (liste, deutsch) => Object.fromEntries(liste.map((f, i) => [f.videoId, i < deutsch ? DE : JA]))

/** Klickt „N Folgen prüfen" und fährt bis zum Ende; `beiFolge('Klick')` läuft gleich danach, `beiFolge(kennung)`, sobald der Stand die Tonspur dieser Folge trägt. */
async function handlauf({ liste, ton, beiFolge = () => {}, zahlen = [liste.length], menue = null, umleitung }) {
  const w = await zweiWelten({ reihe: REIHE, titel: eintrag(...zahlen), ton, menue, umleitung })
  w.run(`DURCHLAUF.alleFolgen = ${JSON.stringify(liste)}; DURCHLAUF.folgen = ${JSON.stringify(liste)}; DURCHLAUF.listeFuer = '${REIHE}'`)
  w.ende = null
  w.run('durchlaufKnopfKlick({ shiftKey: false })')
  beiFolge('Klick', w)
  const gesehen = new Set()
  await w.vergehen(900_000, () => {
    const folge = w.run('stand.spuren?.length > 0') ? (/^\/watch\/(\d+)/.exec(w.ort.pathname)?.[1] ?? '') : ''
    if (folge && !gesehen.has(folge)) {
      gesehen.add(folge)
      beiFolge(folge, w)
    }
    if (w.ende === null && gesehen.size && !w.run('DURCHLAUF.laeuft || Boolean(DURCHLAUF.mehrfach)')) w.ende = w.jetzt()
    return w.ende !== null && w.jetzt() - w.ende > 5000
  })
  return w
}

/** Was gemeldet wurde, als `Folgenkennung:ja|nein`, sortiert. */
const urteile = (w) => w.posts.map((p) => `${p.folge}:${p.ton_de}`).sort()
const soll = (ton) => Object.entries(ton).map(([kennung, spuren]) => `${kennung}:${spuren.includes('de') ? 'ja' : 'nein'}`).sort()
const gleich = (a, b) => a.length > 0 && JSON.stringify(a) === JSON.stringify(b)

/** 1. Die Regel an festen Ständen. */
async function regel() {
  const w = await zweiWelten({ reihe: REIHE, titel: eintrag(2), ton: {} })
  const spurenZu = (stand, folge) => JSON.stringify(w.run(`globalThis.akNetflixSpurenZu?.(${JSON.stringify(stand)}, ${JSON.stringify(folge)})`))
  const de = [{ code: 'de', name: 'Deutsch' }]
  pruefe('Regel: Tonspur derselben Folge zählt', spurenZu({ spuren: de, spurenFuer: '900102' }, { videoId: 900102 }) === JSON.stringify(de))
  pruefe('Regel: Tonspur der vorigen Folge zählt nicht', spurenZu({ spuren: de, spurenFuer: '900101' }, { videoId: 900102 }) === 'null')
  pruefe('Regel: Tonspur ohne Folgenkennung zählt nicht', spurenZu({ spuren: de, spurenFuer: null }, { videoId: 900102 }) === 'null')
  pruefe('Regel: leere Liste ist keine Tonspur, auch bei der richtigen Folge', spurenZu({ spuren: [], spurenFuer: '900102' }, { videoId: 900102 }) === 'null')
  pruefe('Regel: ohne Stand keine Tonspur', spurenZu({ spuren: null, spurenFuer: '900102' }, { videoId: 900102 }) === 'null')
  pruefe('Regel: ein Film zählt auch nach Netflix’ Umleitung auf eine andere Kennung', spurenZu({ spuren: de, spurenFuer: '900199' }, { videoId: 900100, film: true }) === JSON.stringify(de))
  pruefe('Regel: ein Film ohne Tonspur bleibt ohne', spurenZu({ spuren: null, spurenFuer: '900100' }, { videoId: 900100, film: true }) === 'null')
}

/** 2a. Sechs Folgen, 1 bis 3 deutsch: jede Lage muss jede Folge richtig melden. */
async function sechsFolgen() {
  const liste = folgen(6, 900100, '1')
  const ton = tonFuer(liste, 3)
  const sichtbar = await handlauf({ liste, ton })
  pruefe('sichtbar: alle sechs Folgen mit ihrem eigenen Ton gemeldet', gleich(urteile(sichtbar), soll(ton)), urteile(sichtbar))
  /* Die letzte Folge läuft zuerst (900106), dann die erste (900101), dann die Grenzsuche. */
  for (const [wann, name] of [['Klick', 'dem Klick'], ['900106', 'letzte Folge (nicht deutsch)'], ['900101', 'erste Folge (deutsch)'], ['900103', 'Grenzsuche']]) {
    const w = await handlauf({ liste, ton, beiFolge: (f, welt) => f === wann && welt.verdecken(true) })
    pruefe(`verdeckt ab ${name}: jede Folge mit ihrem eigenen Ton gemeldet`, gleich(urteile(w), soll(ton)), urteile(w))
    pruefe(`verdeckt ab ${name}: nicht länger als sichtbar`, w.ende - sichtbar.ende < 2000, w.ende - sichtbar.ende)
  }
  return { liste, ton }
}

/** 2b. Der Leser verstummt ganz (Player hängt, Seite ohne Skript): die alten Spuren zählen nicht, nichts Falsches geht raus. */
async function leserVerstummt({ liste, ton }) {
  for (const [wann, name] of [['900106', 'nach der letzten Folge'], ['900101', 'nach der ersten Folge']]) {
    const w = await handlauf({ liste, ton, beiFolge: (f, welt) => f === wann && (welt.leserStumm = true) })
    const falsch = urteile(w).filter((u) => !soll(ton).includes(u))
    pruefe(`Leser verstummt ${name}: keine Folge mit fremdem Ton gemeldet`, falsch.length === 0, falsch)
    pruefe(`Leser verstummt ${name}: die übrigen gelten als „ohne Tonspur“`, w.run('DURCHLAUF.ohneSpur') > 0, w.run('DURCHLAUF.ohneSpur'))
  }
}

/** 2b, zweiter Fall. Netflix öffnet statt Folge 3 (deutsch) die Folge 6 (nicht deutsch): deren Ton gehört nicht zu Folge 3. */
async function andereFolge({ liste, ton }) {
  const w = await handlauf({ liste, ton, umleitung: { '/watch/900103': '/watch/900106' } })
  const falsch = urteile(w).filter((u) => !soll(ton).includes(u))
  pruefe('Netflix öffnet eine andere Folge: ihr Ton wird nicht für die gewollte gemeldet', falsch.length === 0, falsch)
  pruefe('Netflix öffnet eine andere Folge: die gewollte gilt als „ohne Tonspur“', w.run('DURCHLAUF.ohneSpur') === 1, w.run('DURCHLAUF.ohneSpur'))
}

/** 2c. „Alle Folgen anzeigen": zwei Staffeln nacheinander, verdeckt in der ersten; dazwischen darf der Leser nicht einschlafen. */
async function zweiStaffeln() {
  const eins = folgen(3, 900200, '1')
  const zwei = folgen(4, 900300, '2')
  const ton = { ...tonFuer(eins, 3), ...tonFuer(zwei, 0) }
  const titel = (liste, s) => liste.map((f) => Object.assign(f, { titel: `Teil ${s}, ${f.titel}` }).titel)
  const [t1, t2] = [titel(eins, 1), titel(zwei, 2)]
  const eintraege = ['Staffel 1 (3 Folgen)', 'Staffel 2 (4 Folgen)', 'Alle Folgen anzeigen']
  const menue = { kopf: 'Alle Folgen anzeigen', eintraege, sichtbar: { [eintraege[0]]: t1, [eintraege[1]]: t2, [eintraege[2]]: [...t1, ...t2] } }
  const w = await handlauf({ liste: [...eins, ...zwei], ton, zahlen: [3, 4], menue, beiFolge: (f, welt) => f === '900203' && welt.verdecken(true) })
  pruefe('zwei Staffeln, verdeckt in der ersten: beide richtig gemeldet', gleich(urteile(w), soll(ton)), urteile(w))
}

/** 2d. Ein Film: ein alter Stand zählt nicht, die eigene Tonspur schon. */
async function film() {
  const einFilm = [{ nummer: 1, videoId: Number(REIHE), titel: 'Prüftitel', staffel: null, film: true }]
  const lauf = async (leserStumm) => {
    const titel = { titel: 'Prüftitel', asId: 1, staffeln: [{ nr: 1, id: 1, folgen: 1, film: true, offen: true, zustand: 'melden' }] }
    const w = await zweiWelten({ reihe: REIHE, titel, ton: { [REIHE]: JA } })
    w.leserStumm = leserStumm
    await w.vergehen(500)
    w.run(`DURCHLAUF.folgen = ${JSON.stringify(einFilm)}; stand = { ...stand, spurenFuer: '900999', spuren: [{ code: 'de', name: 'Deutsch' }] }`)
    w.run('durchlaufKnopfKlick({ shiftKey: false })')
    await w.vergehen(40_000)
    return w
  }
  const normal = await lauf(false)
  pruefe('Film: gemeldet wird sein eigener Ton', JSON.stringify(urteile(normal)) === JSON.stringify([`${REIHE}:nein`]), urteile(normal))
  const stumm = await lauf(true)
  pruefe('Film: ein Stand von vor dem Öffnen zählt nicht', stumm.posts.length === 0, urteile(stumm))
}

/** 3. Die Ersparnis: verdeckt sendet der Leser nur während des Handlaufs. */
async function ersparnis({ liste, ton }) {
  const jeMinute = async (w) => {
    const vorher = w.gesendet.length
    await w.vergehen(60_000)
    return w.gesendet.length - vorher
  }
  const w = await handlauf({ liste, ton, beiFolge: (f, welt) => f === '900106' && welt.verdecken(true) })
  const danach = await jeMinute(w)
  w.verdecken(false)
  await w.vergehen(250)
  const sichtbar = await jeMinute(w)
  w.verdecken(true)
  const verdeckt = await jeMinute(w)
  console.log(`    Nachrichten des Lesers: sichtbar ${sichtbar}/min, verdeckt ohne Lauf ${verdeckt}/min, verdeckt nach dem Handlauf ${danach}/min`)
  pruefe('sichtbar 240/min, verdeckt ohne Lauf 0/min', sichtbar === 240 && verdeckt === 0, [sichtbar, verdeckt])
  pruefe('nach dem Handlauf ruht der Leser verdeckt wieder', danach === 0, danach)
  pruefe('der Handlauf setzt den Durchgangs-Merker nicht (sonst stumm und Selbststart nach dem Neuladen)', !w.merker.has('ak-netflix-lauf'), [...w.merker.keys()])
  pruefe('nach dem Handlauf trägt <html> keine Marke mehr', w.dokument.documentElement.dataset.akHandlauf === undefined, w.dokument.documentElement.dataset)
}

async function alles() {
  console.log('Netflix: Tonspur und Folge, sichtbar und verdeckt\n')
  await regel()
  const fall = await sechsFolgen()
  await leserVerstummt(fall)
  await andereFolge(fall)
  await zweiStaffeln()
  await film()
  await ersparnis(fall)
  if (fehler.length) {
    console.error(`\n${fehler.length} Zusicherung(en) gerissen.`)
    process.exit(1)
  }
  console.log('\nAlle Zusicherungen zu Tonspur und Folge halten.')
}
void alles()
