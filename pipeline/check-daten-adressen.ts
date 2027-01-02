import { spawnSync } from 'node:child_process'
import { appendFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { NACH_DEM_BAU_UMGESCHRIEBEN, dateiKennungen } from '../tools/daten-kennungen.ts'
import { bewerteAnfragen } from '../tools/daten-adressen-bewerten.ts'

/** Zusicherung: `tools/daten-adressen-pruefen.mjs` besteht ein stimmiges `dist/` und scheitert (Exit 1) an jedem Bruch zwischen Inhalt, meta.json, Vorladen und Bündel. */
const wurzel = mkdtempSync(join(tmpdir(), 'adressen-'))
const daten = join(wurzel, 'daten')
mkdirSync(join(daten, 'voices'), { recursive: true })
mkdirSync(join(daten, 'cartoon-seiten'))
for (const name of ['events.json', 'events-duenn.json', 'releases.json', 'titles-core.json', 'woche-start.json', 'woche-start-naechste.json', 'news-kopf.json', 'entdecken-kopf.json', 'cartoon-seiten/0.json', 'meta.json', 'patchnotes.json']) writeFileSync(join(daten, name), JSON.stringify(name))
/* „Entdecken“ mit acht Titeln (die Bilder sind das siebte und achte), „News“ mit zwei Kinostarts für die große Kachel: Der beliebtere startet am Tag der Daten (nicht der Uhr), am Tag danach steht dort der andere. Ein Cover trägt ein `<`. */
const cover = (id: number | string) => ({ id, genres: [], coverImage: `https://image.tmdb.org/t/p/w500/${id}.jpg` })
writeFileSync(join(daten, 'entdecken-kopf.json'), JSON.stringify({ titles: [1, 2, 3, 4, 5, 6, 7, 8].map(cover), releases: [] }))
writeFileSync(join(daten, 'news-kopf.json'), JSON.stringify({ titles: [], releases: [], news: ([[9, 9, 50, '2026-11-10'], [10, '10<', 1, '2026-11-20']] as const).map(([titelId, bild, beliebt, datum]) => ({ am: '2026-11-09', titelId, titel: `T${titelId}`, beliebt, cover: cover(bild).coverImage, meldungen: [{ art: 'kino', platform: 'kino', datum }] })) }))
const bild = (id: number | string, breite: number, stufen: number[]) => ({ src: `https://image.tmdb.org/t/p/w${stufen.at(-1)}/${id}.jpg`, srcSet: stufen.map((w) => `https://image.tmdb.org/t/p/w${w}/${id}.jpg ${w}w`).join(', '), sizes: `${breite}px` })
/** Das Cover der großen News-Kachel: zuerst die leichte Fassung. */
const kachel = (id: number | string) => ({ src: `https://image.tmdb.org/t/p/w220_and_h330_face/${id}.jpg`, srcSet: `https://image.tmdb.org/t/p/w220_and_h330_face/${id}.jpg 220w, https://image.tmdb.org/t/p/w342/${id}.jpg 342w`, sizes: '(min-width: 640px) 180px, 70px' })
const BILDER = JSON.stringify({ news: [['2026-11-10', kachel(9)], ['2026-11-11', kachel('10<')]], entdecken: [['', bild(7, 92, [92])], ['', bild(8, 92, [92])]] }).replace(/</g, '\\u003c')
writeFileSync(join(daten, 'voices', '1.json'), '{}')
writeFileSync(join(daten, 'woche-start.json'), JSON.stringify({ erst: { marke: 'aaaa1111' } }))
writeFileSync(join(daten, 'woche-rest.json'), JSON.stringify({ marke: 'aaaa1111' }))
/* Die Woche danach: Skript und Bündel wechseln an ihrem Montag das Dateipaar. */
writeFileSync(join(daten, 'woche-start-naechste.json'), JSON.stringify({ von: '2026-11-16', bis: '2026-11-22', erst: { marke: 'cccc3333' } }))
writeFileSync(join(daten, 'woche-rest-naechste.json'), JSON.stringify({ marke: 'cccc3333' }))
const WECHSEL = `if (heute >= '2026-11-16') { W = {"von":"2026-11-16","bis":"2026-11-22"}; teil = ["meta","woche-start-naechste"]; }`

const echt = dateiKennungen(daten, NACH_DEM_BAU_UMGESCHRIEBEN)
const vorlade = (v: Record<string, string>) =>
  `<script>var A = {"meta":"/data/meta.json?v=${v.meta}","titles-core":"/data/titles-core.json?v=${v.core}","releases":"/data/releases.json?v=${v.releases}","events-duenn":"/data/events-duenn.json?v=${v.events}","cartoon-seiten/0":"/data/cartoon-seiten/0.json?v=${v.cartoons ?? echt['cartoon-seiten/']}","woche-start":"/data/woche-start.json?v=${echt['woche-start.json']}","woche-rest":"/data/woche-rest.json?v=${echt['woche-rest.json']}","woche-start-naechste":"/data/woche-start-naechste.json?v=${echt['woche-start-naechste.json']}","woche-rest-naechste":"/data/woche-rest-naechste.json?v=${echt['woche-rest-naechste.json']}","news-kopf":"/data/news-kopf.json?v=${echt['news-kopf.json']}","entdecken-kopf":"/data/entdecken-kopf.json?v=${echt['entdecken-kopf.json']}"}, kopfBilder = ${BILDER}, pakete = [[["","woche","monat"],["/assets/KalenderBereich-k.js","/assets/Werkzeug-w.js"]],[["news"],["/assets/index-x.js","/assets/news.css"]],[["abo"],["/assets/index-x.js"]]], nimm = voll; ${WECHSEL} if (fremd) ["/assets/DetailPanel-a.js","/assets/titel-start-laden-b.js"].forEach(paket)</script>`

interface Stand {
  dateien: Record<string, string>
  html: string
  buendel: string
  /** Ändert `dist/data` nach dem Kopieren (ein Schreiber nach dem Bau). */
  nachBau?: (distDaten: string) => void
}
const gut = (): Stand => ({
  dateien: { ...echt },
  html: vorlade({ meta: 'v1', core: echt['titles-core.json']!, releases: echt['releases.json']!, events: echt['events-duenn.json']! }),
  buendel: `${JSON.stringify({ ...echt, 'meta.json': 'v1', 'patchnotes.json': 'v1' })};t>="2026-11-16"`,
})

function lauf(stand: Stand): { status: number | null; text: string } {
  const dist = mkdtempSync(join(tmpdir(), 'adressen-dist-'))
  cpSync(daten, join(dist, 'data'), { recursive: true })
  mkdirSync(join(dist, 'assets'))
  writeFileSync(join(dist, 'data', 'meta.json'), JSON.stringify({ generatedAt: '2026-11-10T03:00:00Z', dateien: stand.dateien }))
  writeFileSync(join(dist, 'version.json'), JSON.stringify({ v: 'v1' }))
  writeFileSync(join(dist, 'index.html'), stand.html)
  writeFileSync(join(dist, 'assets', 'index-x.js'), stand.buendel)
  for (const paket of ['KalenderBereich-k.js', 'Werkzeug-w.js', 'news.css', 'DetailPanel-a.js', 'titel-start-laden-b.js']) writeFileSync(join(dist, 'assets', paket), '')
  stand.nachBau?.(join(dist, 'data'))
  const r = spawnSync(process.execPath, ['tools/daten-adressen-pruefen.mjs', '--dist', dist], { encoding: 'utf8' })
  return { status: r.status, text: r.stdout + r.stderr }
}

const fehler: string[] = []
let faelle = 0
const erwarte = (name: string, stand: Stand, status: number, teil: string) => {
  faelle++
  const r = lauf(stand)
  if (r.status !== status || !r.text.includes(teil)) fehler.push(`${name}: Exit ${r.status}, ${r.text.trim()}`)
}

erwarte('stimmiges dist', gut(), 0, `✓ Daten-Adressen: ${Object.keys(echt).length} Kennungen`)
erwarte('die Ergebniszeile zählt Links und Paketdateien', gut(), 0, '(11 vorgeladene Links, 6 Paketdateien)')

const ohneDateien = gut()
ohneDateien.dateien = {}
erwarte('meta.json ohne dateien', ohneDateien, 1, 'kein `dateien`')

const schlechterHash = gut()
schlechterHash.dateien = { ...echt, 'events.json': 'xyz' }
erwarte('Kennung kein 8-stelliger Hash', schlechterHash, 1, 'kein 8-stelliger Hash')

const patch = gut()
patch.dateien = { ...echt, 'patchnotes.json': 'eeeeeeee' }
erwarte('patchnotes.json mit Inhalts-Hash', patch, 1, 'darf keinen Inhalts-Hash tragen')

const metaHash = gut()
metaHash.dateien = { ...echt, 'meta.json': 'eeeeeeee' }
erwarte('meta.json mit Inhalts-Hash', metaHash, 1, 'darf keinen Inhalts-Hash tragen')

const veraltet = gut()
veraltet.dateien = { ...echt, 'woche-start.json': '00000000' }
erwarte('Kennung passt nicht zum Inhalt (Mitte der Liste)', veraltet, 1, `dateien["woche-start.json"] = 00000000, aus dem Inhalt von `)

const zusatz = gut()
zusatz.dateien = { ...echt, 'zusatz.json': 'eeeeeeee' }
erwarte('Kennung ohne Datei im Bestand', zusatz, 1, 'dateien["zusatz.json"] = eeeeeeee, aus dem Inhalt von')

const nachtraeglich = gut()
nachtraeglich.nachBau = (d) => appendFileSync(join(d, 'titles-core.json'), ' ')
erwarte('dist/data nach dem Bau verändert (Schreiber nach der Kennung)', nachtraeglich, 1, 'dateien["titles-core.json"]')

const ordnerNachtraeglich = gut()
ordnerNachtraeglich.nachBau = (d) => writeFileSync(join(d, 'voices', '2.json'), '{}')
erwarte('neue Datei in dist/data/voices nach dem Bau', ordnerNachtraeglich, 1, 'dateien["voices/"]')

const fehlt = gut()
delete fehlt.dateien['voices/']
erwarte('Ordnerkennung fehlt', fehlt, 1, 'dateien["voices/"] = undefined')

const falschVorgeladen = gut()
falschVorgeladen.html = vorlade({ meta: 'v1', core: echt['titles-core.json']!, releases: 'deadbeef', events: echt['events-duenn.json']! })
erwarte('Vorladen mit falscher Kennung (Mitte der Liste)', falschVorgeladen, 1, `Vorladen releases.json: ?v=deadbeef, erwartet ${echt['releases.json']}`)

const ordnerFalsch = gut()
ordnerFalsch.html = vorlade({ meta: 'v1', core: echt['titles-core.json']!, releases: echt['releases.json']!, events: echt['events-duenn.json']!, cartoons: 'v1' })
erwarte('Datei im Ordner trägt die Kennung des Ordners', ordnerFalsch, 1, `Vorladen cartoon-seiten/0.json: ?v=v1, erwartet ${echt['cartoon-seiten/']}`)

const metaFalsch = gut()
metaFalsch.html = vorlade({ meta: 'v0', core: echt['titles-core.json']!, releases: echt['releases.json']!, events: echt['events-duenn.json']! })
erwarte('meta.json im Vorladen nimmt die Code-Version', metaFalsch, 1, 'Vorladen meta.json: ?v=v0, erwartet v1')

const keinVorladen = gut()
keinVorladen.html = '<html></html>'
erwarte('kein Vorladen', keinVorladen, 1, 'lädt keine Startdaten vor')

/* Jede der elf Startdateien einzeln: eine Auswahl, die eine davon verliert, bliebe sonst unbemerkt. */
for (const [schluessel, datei] of [['meta', 'meta.json'], ['titles-core', 'titles-core.json'], ['releases', 'releases.json'], ['events-duenn', 'events-duenn.json'], ['news-kopf', 'news-kopf.json'], ['entdecken-kopf', 'entdecken-kopf.json'], ['cartoon-seiten/0', 'cartoon-seiten/0.json'], ['woche-start', 'woche-start.json'], ['woche-rest', 'woche-rest.json'], ['woche-start-naechste', 'woche-start-naechste.json'], ['woche-rest-naechste', 'woche-rest-naechste.json']] as const) {
  const unvollstaendig = gut()
  unvollstaendig.html = unvollstaendig.html.replace(new RegExp(`"${schluessel}":"[^"]*",?`), '').replace(',}', '}')
  erwarte(`Vorladen ohne ${datei}`, unvollstaendig, 1, `Vorladen: ${datei} fehlt`)
}

/* Eine geteilte Kopfdatei der News braucht ihren zweiten Teil, im Bau und im Vorlade-Skript. */
for (const [name, da, vorgeladen, teil] of [['ganz', true, true, ''], ['ohne Datei', false, true, 'news-rest.json fehlt, news-kopf.json trägt nur den Anfang'], ['ohne Vorladen', true, false, 'Vorladen: news-rest.json fehlt']] as const) {
  const geteilt = gut()
  geteilt.nachBau = (d) => {
    const kopf = JSON.parse(readFileSync(join(d, 'news-kopf.json'), 'utf8'))
    writeFileSync(join(d, 'news-kopf.json'), JSON.stringify({ ...kopf, erst: {} }))
    if (da) writeFileSync(join(d, 'news-rest.json'), '{}')
    const neu = dateiKennungen(d, NACH_DEM_BAU_UMGESCHRIEBEN)
    const seite = readFileSync(join(d, '../index.html'), 'utf8').replace(`news-kopf.json?v=${echt['news-kopf.json']}`, `news-kopf.json?v=${neu['news-kopf.json']}`)
    writeFileSync(join(d, '../index.html'), vorgeladen ? seite.replace('var A = {', `var A = {"news-rest":"/data/news-rest.json?v=${neu['news-rest.json'] ?? 'v1'}",`) : seite)
    writeFileSync(join(d, 'meta.json'), JSON.stringify({ generatedAt: '2026-11-10T03:00:00Z', dateien: neu }))
    writeFileSync(join(d, '../assets/index-x.js'), `${JSON.stringify({ ...neu, 'meta.json': 'v1', 'patchnotes.json': 'v1' })};t>="2026-11-16"`)
  }
  erwarte(`geteilte News-Kopfdatei ${name}`, geteilt, teil ? 1 : 0, teil)
}

/* Die geteilte Woche: Beide Teile tragen dieselbe Marke, und ohne Vermerk gibt es keinen Rest. */
for (const [name, start, rest, teil] of [
  ['ohne Rest', { erst: { marke: 'aaaa1111' } }, null, 'woche-rest.json (fehlt) gehört nicht zu woche-start.json (aaaa1111)'],
  ['mit fremdem Rest', { erst: { marke: 'aaaa1111' } }, { marke: 'bbbb2222' }, 'woche-rest.json (bbbb2222) gehört nicht zu woche-start.json (aaaa1111)'],
  ['ganz, aber mit altem Rest', {}, { marke: 'aaaa1111' }, 'woche-rest.json (aaaa1111) gehört nicht zu woche-start.json (ganze Woche)'],
  ['ohne Startdatei', null, { marke: 'aaaa1111' }, 'woche-start.json fehlt'],
] as const) {
  const woche = gut()
  woche.nachBau = (d) => {
    for (const [n, inhalt] of [['woche-start.json', start], ['woche-rest.json', rest]] as const) if (inhalt) writeFileSync(join(d, n), JSON.stringify(inhalt))
    else rmSync(join(d, n))
  }
  erwarte(`geteilte Woche ${name}`, woche, 1, teil)
}

/* Dieselben Regeln für das Paar der Folgewoche. */
for (const [name, datei, inhalt, teil] of [
  ['ohne Startdatei', 'woche-start-naechste.json', null, 'woche-start-naechste.json fehlt'],
  ['ohne Rest', 'woche-rest-naechste.json', null, 'woche-rest-naechste.json (fehlt) gehört nicht zu woche-start-naechste.json (cccc3333)'],
  ['mit fremdem Rest', 'woche-rest-naechste.json', { marke: 'aaaa1111' }, 'woche-rest-naechste.json (aaaa1111) gehört nicht zu woche-start-naechste.json (cccc3333)'],
] as const) {
  const danach = gut()
  danach.nachBau = (d) => (inhalt ? writeFileSync(join(d, datei), JSON.stringify(inhalt)) : rmSync(join(d, datei)))
  erwarte(`Folgewoche ${name}`, danach, 1, teil)
}
/* Skript und App wechseln am selben Montag. */
const skriptBleibt = gut()
skriptBleibt.html = skriptBleibt.html.replace("heute >= '2026-11-16'", "heute >= '2026-11-23'")
erwarte('das Skript wechselt an einem anderen Tag', skriptBleibt, 1, 'Das Skript wechselt nicht am 2026-11-16 in die nächste Woche')
const appBleibt = gut()
appBleibt.buendel = appBleibt.buendel.replace('t>="2026-11-16"', 't>="2026-11-23"')
erwarte('die App wechselt an einem anderen Tag', appBleibt, 1, 'Bündel wechselt nicht am 2026-11-16 in die nächste Woche')

const ohnePaket = gut()
ohnePaket.html = ohnePaket.html.replace('/assets/news.css', '/assets/fort.css')
erwarte('vorgeladenes Paket liegt nicht im Bau', ohnePaket, 1, 'Vorladen: Paket /assets/fort.css fehlt im Bau')

const keinPaket = gut()
keinPaket.html = keinPaket.html.replace(/pakete = .*?, nimm/, 'pakete = [], nimm')
erwarte('kein Paket einer Ansicht im Vorladen', keinPaket, 1, 'Vorladen: kein Paket einer Ansicht')

for (const [name, von, zu] of [['Paket des Kalenders fehlt', '[["","woche","monat"],["/assets/KalenderBereich-k.js","/assets/Werkzeug-w.js"]],', ''], ['Paket des Kalenders heißt anders', 'KalenderBereich-k', 'news'], ['Paket des Kalenders nicht für die Startseite', '["","woche",', '["woche",']] as const) {
  const ohneKalender = gut()
  ohneKalender.html = ohneKalender.html.replace(von, zu)
  erwarte(name, ohneKalender, 1, 'Vorladen: Paket des Kalenders fehlt')
}

const zerfallen = gut()
zerfallen.html = zerfallen.html.replace('"/assets/Werkzeug-w.js"]', '"/assets/Werkzeug-w.js","/assets/index-x.js"]')
erwarte('der Kalender zerfällt in drei Dateien', zerfallen, 1, 'Vorladen: der Kalender besteht aus 3 Dateien statt höchstens zwei')

for (const [paket, zu, teil] of [['DetailPanel-a', 'Anderes-a', 'Paket DetailPanel des Panels fehlt'], ['titel-start-laden-b', 'anderes-b', 'Paket titel-start-laden des Panels fehlt'], ['titel-start-laden-b', 'titel-start-laden-c', 'Paket /assets/titel-start-laden-c.js fehlt im Bau']] as const) {
  const ohnePanel = gut()
  ohnePanel.html = ohnePanel.html.replace(paket, zu)
  erwarte(teil, ohnePanel, 1, `Vorladen: ${teil}`)
}

for (const [name, von, zu] of [['Bild der News fehlt', '"news":[["2026-11-10",', '"news":[],"x":[["2026-11-10",'], ['falsches Bild bei Entdecken', '/8.jpg', '/6.jpg'], ['keine Bilder', BILDER, '{}']] as const) {
  const andere = gut()
  andere.html = andere.html.replace(von, () => zu)
  erwarte(name, andere, 1, 'Vorladen: Bilder der Ansichten sind nicht')
}

const ohnePatchnotes = gut()
ohnePatchnotes.buendel = JSON.stringify({ ...echt, 'meta.json': 'v1' })
erwarte('Bündel ohne Code-Version nur für patchnotes.json', ohnePatchnotes, 1, 'Bündel kennt patchnotes.json nicht mit der Code-Version v1')

const ohneVersion = gut()
ohneVersion.buendel = JSON.stringify(echt)
erwarte('Bündel ohne Code-Version für meta.json (Vorladen und loadJson wichen ab)', ohneVersion, 1, 'Bündel kennt meta.json nicht mit der Code-Version v1')

const ohneBuendel = gut()
ohneBuendel.buendel = JSON.stringify({ ...echt, 'releases.json': '99999999', 'meta.json': 'v1', 'patchnotes.json': 'v1' })
erwarte('Bündel kennt eine Kennung nicht', ohneBuendel, 1, `Bündel kennt releases.json:${echt['releases.json']} nicht`)

/* Regeln der Laufzeitprobe (`tools/daten-adressen-browser.mjs`) ohne Browser: sie bekommen die Anfragen als Liste. */
const tabelle = { 'events.json': 'aaaaaaaa', 'woche.json': 'bbbbbbbb', 'voices/': 'cccccccc' }
const a = (datei: string, v: string) => `http://ak.test/data/${datei}?v=${v}`
const guteAnfragen = [a('meta.json', 'v1'), a('events.json', 'aaaaaaaa'), a('woche.json', 'bbbbbbbb'), a('voices/7.json', 'cccccccc')]
const bewerte = (anfragen: string[], vorgeladen: string[]) => bewerteAnfragen(anfragen, vorgeladen, tabelle, 'v1').join('; ')
const erwarteBewertung = (name: string, text: string, teil: string) => {
  faelle++
  if (teil === '' ? text !== '' : !text.includes(teil)) fehler.push(`${name}: ${text || 'kein Verstoß'}`)
}
erwarteBewertung('Anfragen stimmig', bewerte(guteAnfragen, [a('events.json', 'aaaaaaaa'), a('meta.json', 'v1')]), '')
erwarteBewertung('Anfrage mit der Build-Kennung statt der Datei-Kennung', bewerte([...guteAnfragen.slice(0, 1), a('events.json', 'v1'), ...guteAnfragen.slice(2)], []), 'events.json: ?v=v1, erwartet aaaaaaaa')
erwarteBewertung('Datei im Ordner mit falscher Kennung', bewerte([...guteAnfragen.slice(0, 3), a('voices/7.json', 'aaaaaaaa')], []), 'voices/7.json: ?v=aaaaaaaa, erwartet cccccccc')
erwarteBewertung('meta.json mit alter Code-Version', bewerte([a('meta.json', 'v0'), ...guteAnfragen.slice(1)], []), 'meta.json: ?v=v0, erwartet v1')
erwarteBewertung('Datei ohne Regel', bewerte([...guteAnfragen, a('news.json', 'v1')], []), 'news.json: keine Kennung')
erwarteBewertung('Anfrage ohne ?v', bewerte([...guteAnfragen, 'http://ak.test/data/events.json'], []), 'events.json: ?v=null')
erwarteBewertung('vorgeladene Adresse nie geholt', bewerte(guteAnfragen, [a('events.json', 'aaaaaaaa'), a('woche.json', 'zzzzzzzz')]), 'vorgeladen')
erwarteBewertung('vorgeladene Adresse doppelt geholt', bewerte([...guteAnfragen, a('events.json', 'aaaaaaaa')], [a('events.json', 'aaaaaaaa')]), '2 Abrufe statt 1')
erwarteBewertung('keine Abrufe', bewerte([], [a('events.json', 'aaaaaaaa')]), 'kein Datenabruf')
erwarteBewertung('kein Vorlade-Link meldet', bewerte(guteAnfragen, []), 'kein Vorlade-Link')

if (fehler.length) {
  console.error('✖ Daten-Adressen-Wächter:', fehler.join('\n  '))
  process.exit(1)
}
console.log('  ✓ Daten-Adressen-Wächter: besteht ein stimmiges dist/, scheitert mit Exit 1 an ' + (faelle - 2) + ' Brüchen (inkl. Laufzeitregeln)')
