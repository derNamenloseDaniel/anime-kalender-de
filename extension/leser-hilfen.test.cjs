/**
 * Die Lese-Helfer des Netflix-Lesers (`leser-hilfen.js`, `AK_LESER_HILFEN`) bleiben, was sie in `leser.js` waren.
 *
 * Drei Dinge werden festgehalten:
 *
 * 1. **Keine Welt nötig, keine Zuweisung nach außen:** Die Datei liest nur echte Browser-Namen (feste Liste hier, nicht
 *    aus dem Prüfling). Ein Name, der in `leser.js` bliebe, löste sich in der Hilfen-Datei still gegen `globalThis` auf und
 *    lieferte `undefined`; ESLint `no-undef` ohne eigene Globals findet ihn.
 * 2. **Die Schnittstelle:** `AK_LESER_HILFEN` trägt genau die festen Soll-Namen, und `leser.js` nimmt genau diese entgegen.
 * 3. **Das Verhalten** der verschobenen Helfer, gegen eine Sandkiste mit nachgebauten Browser-Namen, samt Ladereihenfolge
 *    im Manifest (Hilfen vor dem Leser, sonst wirft `const { … } = globalThis.AK_LESER_HILFEN`).
 */
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const { Linter } = require('eslint')

const BROWSER = ['window', 'document', 'location', 'URLSearchParams']
const SOLL = ['flach', 'folgeUndStaffel', 'folgenNummer', 'netflixSpuren', 'pfadeMitZahlen', 'reihenNummer', 'sammleFolgen']

const fehler = []
function pruefe(name, bedingung, gefunden) {
  if (bedingung) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

/** Die freien Namen eines Quelltexts (ESLint `no-undef` ohne eigene Globals). */
function freieNamen(text) {
  const meldungen = new Linter().verify(
    text,
    [{ files: ['**/*.js'], languageOptions: { ecmaVersion: 2023, sourceType: 'script', globals: {} }, rules: { 'no-undef': 'error' } }],
    'datei.js',
  )
  return new Set(meldungen.filter((m) => m.ruleId === 'no-undef').map((m) => /^'(.+)' is not defined/.exec(m.message)[1]))
}

/** Die Namen, die `leser.js` aus `AK_LESER_HILFEN` entgegennimmt. */
function aufgenommen(leserText) {
  const treffer = /const \{([^}]+)\} = globalThis\.AK_LESER_HILFEN/.exec(leserText)
  return treffer ? treffer[1].split(',').map((n) => n.trim()).sort() : []
}

const hilfenText = fs.readFileSync(path.resolve(__dirname, 'leser-hilfen.js'), 'utf8')
const leserText = fs.readFileSync(path.resolve(__dirname, 'leser.js'), 'utf8')
const manifest = JSON.parse(fs.readFileSync(path.resolve(__dirname, 'manifest.json'), 'utf8'))

/* 1. freie Namen */
const frei = [...freieNamen(hilfenText)].sort()
pruefe('leser-hilfen.js liest nur Browser-Namen (kein Name aus leser.js, keine Welt)', frei.every((n) => BROWSER.includes(n)), frei)
const mitNeuem = hilfenText.replace("const kuerzel = /", "const kuerzel = metadaten ?? /")
pruefe('Fall: neuer freier Name in der Hilfen-Datei -> rot', mitNeuem !== hilfenText && [...freieNamen(mitNeuem)].includes('metadaten'))

/* 2. Schnittstelle */
function laden(zusatz) {
  const kontext = vm.createContext({ ...zusatz })
  kontext.globalThis = kontext
  vm.runInContext(hilfenText, kontext, { filename: 'leser-hilfen.js' })
  return kontext.AK_LESER_HILFEN
}
const leer = { window: {}, document: { querySelector: () => null, querySelectorAll: () => [] }, location: { pathname: '/', search: '' }, URLSearchParams }
pruefe('AK_LESER_HILFEN trägt genau die sieben Soll-Namen', Object.keys(laden(leer)).sort().join() === SOLL.join(), Object.keys(laden(leer)))
pruefe('leser.js nimmt genau diese sieben entgegen', aufgenommen(leserText).join() === SOLL.join(), aufgenommen(leserText))
pruefe('Fall: ein Name weniger in leser.js -> rot', aufgenommen(leserText.replace('flach, ', '')).join() !== SOLL.join())
pruefe('leser.js trägt die verschobenen Helfer nicht mehr selbst', !/function (flach|sammleFolgen|staffelAus|netflixSpuren|reihenNummer|pfadeMitZahlen)\(/.test(leserText))

/* 3. Verhalten */
{
  const h = laden(leer)
  const f = h.flach({ a: 1, b: 'x', c: true, d: null, url: 'https://x.de/y', lang: 'z'.repeat(401), liste: [1], tief: { n: 2, tiefer: { m: 3, ganz: { x: 4 } } } })
  pruefe('flach: Zahlen, Wahrheitswerte, kurze Texte; keine Adressen, Listen, zu lange Texte', JSON.stringify(f) === JSON.stringify({ a: 1, b: 'x', c: true, 'tief.n': 2, 'tief.tiefer.m': 3 }), f)
  const viele = {}
  for (let i = 0; i < 100; i++) viele['k' + i] = i
  pruefe('flach: ein Text von genau 400 Zeichen bleibt, ab 401 fällt er weg', 'z'.repeat(400) === h.flach({ t: 'z'.repeat(400) }).t && !('t' in h.flach({ t: 'z'.repeat(401) })))
  pruefe('flach: null, Einzelwerte und zu tiefe Ebenen liefern nur das, was schon gesammelt war', JSON.stringify([h.flach(null), h.flach('x'), h.flach(5), h.flach({ a: 1 }, 3)]) === '[{},{},{},{}]' && JSON.stringify(h.flach({ a: 1 }, 2)) === '{"a":1}')
  pruefe('flach: höchstens 80 Felder', Object.keys(h.flach(viele)).length === 80)
  pruefe('pfadeMitZahlen: Feldpfade mit [] für Listen', h.pfadeMitZahlen({ a: { b: 1, c: [{ d: 2 }] } }).join() === 'a.b,a.c[].d', h.pfadeMitZahlen({ a: { b: 1, c: [{ d: 2 }] } }))
}
{
  const h = laden(leer)
  const folge = (videoId, nummer, extra = {}) => ({ __typename: 'Episode', videoId, number: nummer, title: `F${nummer}`, ...extra })
  const antwort = [
    { __typename: 'Season', videoId: 100, episodes: { edges: [{ node: folge(1, 1) }, { node: folge(2, 2, { isPlayable: false }) }, { node: folge(0, 3) }, { node: folge(4, 0) }, { node: { ...folge(5, 5), __typename: 'Movie' } }, { node: folge(6, 6, { isAvailable: false }) }, { node: folge(7, 7) }] } },
    { __typename: 'Season', videoId: 200, episodes: { edges: [{ node: folge(11, 1) }] } },
  ]
  const raus = h.sammleFolgen(antwort, [], 0)
  pruefe('sammleFolgen: nur echte, abspielbare Folgen mit Nummer und Kennung über null', raus.map((x) => x.videoId).join() === '1,7,11', raus.map((x) => x.videoId))
  pruefe('sammleFolgen: Staffel steht am umgebenden Season-Knoten, Nummer aus der Reihenfolge der Kennungen', raus.map((x) => `${x.seasonId}:${x.staffel}`).join() === '100:1,100:1,200:2', raus.map((x) => `${x.seasonId}:${x.staffel}`))
  pruefe('sammleFolgen: Pfad und Titel reisen mit', raus[0].titel === 'F1' && raus[0].pfad === '[0].episodes.edges[0].node', raus[0])
  const ohneSeason = h.sammleFolgen([{ __typename: 'Show', episodes: [folge(21, 1)] }], [], 0)
  pruefe('sammleFolgen: ohne Season-Knoten bleibt die Staffel leer (nicht geraten)', ohneSeason.length === 1 && ohneSeason[0].staffel === null && ohneSeason[0].seasonId === null, ohneSeason)
  const nochmal = h.sammleFolgen([{ __typename: 'Season', videoId: 100, episodes: [folge(1, 1)] }], [], 0)
  pruefe('sammleFolgen: die Staffelnummer einer Kennung bleibt über Aufrufe gleich', nochmal[0].staffel === 1, nochmal[0])
  const tief = (n) => (n === 0 ? folge(31, 1) : { kind: tief(n - 1) })
  pruefe('sammleFolgen: bis zur zehnten Ebene wird gesucht, tiefer nicht', h.sammleFolgen(tief(10), [], 0).length === 1 && h.sammleFolgen(tief(11), [], 0).length === 0)
  pruefe('sammleFolgen: Null und Einzelwerte liefern die Sammelliste unverändert zurück', [null, undefined, 'x', 5].every((x) => { const r = []; return h.sammleFolgen(x, r, 0) === r && r.length === 0 }))
}
{
  /* Der ganze Eintrag einer Folge, Feld für Feld: Nummer, Kennung, Titel, kleine Felder, Staffel, Pfad, Namen des Elternknotens. */
  const h = laden(leer)
  const antwort = [{ __typename: 'Season', videoId: 7, episodes: [{ node: { __typename: 'Episode', videoId: 70, number: 3, title: 'Drei', runtime: 1400, bild: 'https://x.de/a.jpg', liste: [1] } }] }]
  const [eintrag] = h.sammleFolgen(antwort, [], 0)
  const soll = { nummer: 3, videoId: 70, titel: 'Drei', felder: { __typename: 'Episode', videoId: 70, number: 3, title: 'Drei', runtime: 1400 }, seasonId: '7', staffel: 1, pfad: '[0].episodes[0].node', elternFelder: 'node' }
  pruefe('sammleFolgen: der Eintrag trägt Nummer, Kennung, Titel, kleine Felder, Staffel, Pfad und Elternfelder', JSON.stringify(eintrag) === JSON.stringify(soll), eintrag)
  const aus = (knoten) => h.sammleFolgen(knoten, [], 0)[0]
  const folgeKnoten = { __typename: 'Episode', id: 9, seq: 4 }
  pruefe('sammleFolgen: auch in Listen kennt die Folge ihren Elternknoten', aus({ liste: [folgeKnoten] }).elternFelder === 'liste' && aus({ liste: [folgeKnoten] }).pfad === '.liste[0]', aus({ liste: [folgeKnoten] }))
  const inListen = (n) => (n === 0 ? folgeKnoten : [inListen(n - 1)])
  pruefe('sammleFolgen: auch jede Listenebene zählt zur Suchtiefe', h.sammleFolgen(inListen(10), [], 0).length === 1 && h.sammleFolgen(inListen(11), [], 0).length === 0)
  const staffelKennung = (id) => h.sammleFolgen({ __typename: 'Season', videoId: id, kind: folgeKnoten }, [], 0)[0]
  pruefe('sammleFolgen: ein Season-Knoten mit Kennung 0 gibt keine Staffel, mit Kennung 1 schon', staffelKennung(0).seasonId === null && staffelKennung(1).seasonId === '1', [staffelKennung(0).seasonId, staffelKennung(1).seasonId])
  pruefe('sammleFolgen: „seq“ und „episodeNumber“ gelten als Nummer, „id“ als Kennung', aus({ __typename: 'Episode', id: 9, seq: 4 })?.nummer === 4 && aus({ __typename: 'Episode', videoId: 9, episodeNumber: 6 })?.nummer === 6 && aus({ __typename: 'Episode', id: 9, seq: 4 })?.videoId === 9)
  pruefe('sammleFolgen: ohne Eltern bleiben die Elternfelder leer, ohne Titel auch der Titel', aus({ __typename: 'Episode', id: 9, seq: 4 }).elternFelder === null && aus({ __typename: 'Episode', id: 9, seq: 4 }).titel === null)
  const viele = {}
  for (let i = 0; i < 30; i++) viele['feld' + String(i).padStart(2, '0')] = i
  viele.kind = { __typename: 'Episode', id: 9, seq: 4 }
  pruefe('sammleFolgen: höchstens 24 Namen der Elternfelder', aus(viele).elternFelder.split(',').length === 24)
}
{
  const h = laden(leer)
  const kennungen = (p) => h.pfadeMitZahlen(p)
  pruefe('pfadeMitZahlen: derselbe Pfad steht nur einmal', kennungen({ a: [{ b: 1 }, { b: 2 }] }).join() === 'a[].b')
  const tiefe = (n) => (n === 0 ? { wert: 1 } : { k: tiefe(n - 1) })
  pruefe('pfadeMitZahlen: bis zur achten Ebene, tiefer nicht', kennungen(tiefe(8)).length === 1 && kennungen(tiefe(9)).length === 0)
  const breit = {}
  for (let i = 0; i < 100; i++) breit['k' + i] = { w: i }
  pruefe('pfadeMitZahlen: nach 81 Pfaden wird nicht mehr in neue Äste gestiegen', kennungen(breit).length === 81, kennungen(breit).length)
  pruefe('pfadeMitZahlen: Einzelwerte und null liefern nichts', kennungen(null).length === 0 && kennungen(5).length === 0)
}
{
  const h = laden({ ...leer, location: { pathname: '/title/81', search: '' } })
  pruefe('reihenNummer: aus der Titelseiten-Adresse', h.reihenNummer() === '81')
  const seite = { pathname: '/title/81', search: '' }
  const h2 = laden({ ...leer, location: seite })
  h2.reihenNummer()
  seite.pathname = '/watch/9'
  pruefe('reihenNummer: im Abspieler gilt die zuletzt gesehene Titelseite', h2.reihenNummer() === '81')
  const h3 = laden({ ...leer, location: { pathname: '/watch/9', search: '?jbv=55' } })
  pruefe('reihenNummer: ?jbv= nennt die Reihe', h3.reihenNummer() === '55')
  const h4 = laden({ ...leer, location: { pathname: '/watch/9', search: '' }, document: { ...leer.document, querySelectorAll: () => [{ getAttribute: () => '/title/77' }] } })
  pruefe('reihenNummer: sonst ein Verweis im Seiteninhalt', h4.reihenNummer() === '77')
  {
    /* Aus dem Inhalt gelesen wird nur an Verweisen auf /title/, die Reihe bleibt danach für die Sitzung gemerkt. */
    const verweis = (wert) => ({ getAttribute: (name) => (name === 'href' ? wert : 'falsch') })
    let links = [verweis(null), verweis('/browse'), verweis('/title/5?x=1'), verweis('/title/6')]
    let selektor = null
    const seite = { pathname: '/watch/9', search: '' }
    const h5 = laden({ ...leer, location: seite, document: { ...leer.document, querySelectorAll: (s) => { selektor = s; return links } } })
    pruefe('reihenNummer: der erste Verweis auf /title/ im Inhalt gilt, Verweise ohne Adresse stören nicht', h5.reihenNummer() === '5' && selektor === 'a[href*="/title/"]', selektor)
    links = []
    pruefe('reihenNummer: die aus dem Inhalt gelesene Reihe bleibt gemerkt', h5.reihenNummer() === '5')
  }
  pruefe('reihenNummer: ohne jede Quelle nichts', laden({ ...leer, location: { pathname: '/watch/9', search: '' } }).reihenNummer() === null)
  pruefe('folgenNummer: die Nummer aus /watch/', laden({ ...leer, location: { pathname: '/watch/123', search: '' } }).folgenNummer() === '123' && laden(leer).folgenNummer() === null)
}
{
  const zeile = (innerText) => laden({ ...leer, document: { ...leer.document, querySelector: () => (innerText === null ? null : { innerText }) } }).folgeUndStaffel()
  const a = zeile('The Cleaning LadyFlg. 1Folge 1')
  pruefe('folgeUndStaffel: das Kürzel „Flg.“ hat Vorrang vor dem Wort im Episodentitel', a.folge_nr === 1 && a.staffel === null, a)
  const b = zeile('Serie St. 2: Flg. 5 Titel')
  pruefe('folgeUndStaffel: Staffel und Folge aus der Titelzeile', b.folge_nr === 5 && b.staffel === 2 && b.zeile === 'Serie St. 2: Flg. 5 Titel', b)
  const c = zeile('Serie Folge 7')
  pruefe('folgeUndStaffel: ohne Kürzel zählt das ausgeschriebene Wort', c.folge_nr === 7 && c.staffel === null, c)
  pruefe('folgeUndStaffel: die Titelzeile wird auf 120 Zeichen gekürzt und Leerraum zusammengezogen', zeile('x \n  y'.padEnd(200, 'z')).zeile.length === 120 && zeile('a \n\n  b').zeile === 'a b')
  {
    /* Die Titelzeile kommt aus dem ersten Knoten, der da ist: erst data-uia, dann .video-title, dann die Klasse. */
    const alle = ['[data-uia*="video-title"]', '.video-title', '.ltr-1472ymd']
    const nach = (da) => laden({ ...leer, document: { ...leer.document, querySelector: (s) => (da.includes(s) ? { innerText: `Flg. ${alle.indexOf(s) + 1}` } : null) } }).folgeUndStaffel().folge_nr
    pruefe('folgeUndStaffel: Reihenfolge der Knoten data-uia, .video-title, .ltr-1472ymd', nach(alle) === 1 && nach(alle.slice(1)) === 2 && nach(alle.slice(2)) === 3 && nach([]) === undefined)
  }
  pruefe('folgeUndStaffel: ohne Titelzeile alles leer', JSON.stringify(zeile(null)) === JSON.stringify({ folge: null, staffel: null, zeile: null }), zeile(null))
}
{
  const api = (ids, spuren) => ({ netflix: { appContext: { state: { playerApp: { getAPI: () => ({ videoPlayer: { getAllPlayerSessionIds: () => ids, getVideoPlayerBySessionId: () => ({ getAudioTrackList: () => spuren }) } }) } } } } })
  const spuren = [{ bcp47: 'de', displayName: 'Deutsch' }, { language: 'ja', displayName: 'Japanisch' }]
  const lauf = (pfad, ids, liste) => laden({ ...leer, window: api(ids, liste), location: { pathname: pfad, search: '' } }).netflixSpuren()
  pruefe('netflixSpuren: Code und Name je Tonspur', JSON.stringify(lauf('/watch/1', ['s1'], spuren)) === JSON.stringify([{ code: 'de', name: 'Deutsch' }, { code: 'ja', name: 'Japanisch' }]), lauf('/watch/1', ['s1'], spuren))
  {
    /* Gelesen wird die erste Sitzung, die keine Vorschau ist. */
    let frage = null
    const fenster = api(['motion-billboard-1', 's1', 's2'], spuren)
    const rein = fenster.netflix.appContext.state.playerApp.getAPI()
    rein.videoPlayer.getVideoPlayerBySessionId = (id) => { frage = id; return { getAudioTrackList: () => spuren } }
    fenster.netflix.appContext.state.playerApp.getAPI = () => rein
    laden({ ...leer, window: fenster, location: { pathname: '/watch/1', search: '' } }).netflixSpuren()
    pruefe('netflixSpuren: gelesen wird die erste Sitzung ohne Vorschau', frage === 's1', frage)
  }
  pruefe('netflixSpuren: Vorschau-Sitzungen zählen nicht', lauf('/watch/1', ['motion-billboard-1', 'trailer-2'], spuren) === null)
  pruefe('netflixSpuren: außerhalb des Abspielers nichts', lauf('/title/1', ['s1'], spuren) === null)
  pruefe('netflixSpuren: ohne Tonspuren nichts', lauf('/watch/1', ['s1'], []) === null)
}

/* Ladereihenfolge: im Manifest vor leser.js (gleiche Gruppe, Seitenwelt). */
const gruppe = manifest.content_scripts.find((g) => g.js.includes('leser.js'))
const vorLeser = (js) => js.indexOf('leser-hilfen.js') !== -1 && js.indexOf('leser-hilfen.js') < js.indexOf('leser.js')
pruefe('Hilfen: im Manifest vor leser.js, Seitenwelt', Boolean(gruppe) && vorLeser(gruppe.js) && gruppe.world === 'MAIN')
const vertauscht = gruppe.js.filter((d) => d !== 'leser-hilfen.js')
vertauscht.push('leser-hilfen.js')
pruefe('Hilfen-Fall: nach leser.js geladen -> rot', !vorLeser(vertauscht))
{
  let wirft = false
  try { vm.runInNewContext('const { flach } = globalThis.AK_LESER_HILFEN', { globalThis: {} }) } catch { wirft = true }
  pruefe('Hilfen-Fall: Aufnahme in leser.js ohne vorher geladene Hilfen-Datei wirft', wirft)
}

console.log(`\nLeser-Hilfen: ${fehler.length ? fehler.length + ' Fehler' : 'ok'}`)
if (fehler.length) process.exit(1)
