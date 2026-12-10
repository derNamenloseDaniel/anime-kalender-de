/** Test zu `tools/amazon-diagnose.js` (Konsolenskript): Aufruf `node tools/amazon-diagnose.test.mjs`. Läuft in `node:vm` mit festen Attrappen für Seite, Adresse, Uhr und Takt; kein Netz, kein Browser. */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'

const QUELLE = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'amazon-diagnose.js'), 'utf8')
const TOKEN_A = 'ABCDEFGHIJKLMNOPQRST1'
const TOKEN_B = 'UVWXYZABCDEFGHIJKLMN2'

/** Startet das Skript in einer frischen Welt; liefert Steuergriffe (Uhr, Seite, Takt) und die Protokolle. */
function starte({ mitKopie }) {
  const w = { uhr: 1000, takt: null, takte: [], logs: [], kopiert: [], seite: null }
  w.setze = (seite) => { w.seite = seite }
  const sandbox = {
    Date: { now: () => w.uhr },
    console: { log: (...a) => w.logs.push(a.map(String).join(' ')) },
    setInterval: (fn, ms) => { w.takt = fn; w.ms = ms },
    location: new Proxy({}, { get: (_, k) => w.seite[k] }),
    document: {
      get title() { return w.seite.titel },
      get documentElement() { return { innerHTML: w.seite.html } },
      querySelectorAll: (auswahl) => {
        w.auswahl = auswahl
        return w.seite.knoepfe.map((textContent) => ({ textContent }))
      },
    },
  }
  if (mitKopie) sandbox.copy = (text) => w.kopiert.push(text)
  vm.createContext(sandbox)
  vm.runInContext(QUELLE, sandbox, { filename: 'amazon-diagnose.js' })
  w.tick = (uhr) => { w.uhr = uhr; w.takt() }
  w.diagnose = () => sandbox.akDiagnose()
  return w
}

const ZUSTAND_A = {
  pathname: '/dp/B0AAAAAAAA',
  search: '?ref_=atv_dp_s2',
  titel: 'Amazon.de: Cowboy Bebop ansehen | Prime Video',
  knoepfe: [' Abspielen ', ' Staffel auswählen ', ' Staffel 3 ', 'Season 4'],
  html:
    `<html>"titleID":"","x":1,"titleID":"B0QQQQQQQQ","seasonNumber":3,<span>12 Folgen</span>"episodeCount":11,5 Staffeln,` +
    `"audioTracks":["de"],"episodeNumber":1,"audioTracks":["de","ja"],"episodeNumber":2,` +
    `"episodePages":[{"token":"${TOKEN_A}"},{"token":"${TOKEN_B}"}]</html>`,
}
const ZUSTAND_C = {
  pathname: '/gp/video/detail/B0BBBBBBBB',
  search: '',
  titel: `Amazon.de: ${'A'.repeat(50)} ansehen | Prime`,
  knoepfe: ['Abspielen'],
  html: '<html></html>',
}
let faelle = 0
const ok = (name) => {
  faelle += 1
  console.log(`  ✓ ${name}`)
}

{
  const w = starte({ mitKopie: true })
  assert.equal(w.ms, 250)
  assert.equal(w.logs.length, 1)
  assert.match(w.logs[0], /^%cakDiagnose läuft\. Staffel wechseln, dann akDiagnose\(\) eingeben\./)
  ok('Takt 250 ms, Startmeldung')

  w.setze(ZUSTAND_A)
  const leer = starte({ mitKopie: true })
  leer.setze(ZUSTAND_A)
  const text0 = leer.diagnose()
  assert.equal(text0.split('\n')[0], 'Titel: ?')
  assert.equal(text0.split('\n').length, 5)
  ok('ohne Takt: Titel „?“, nur Kopf und Trennzeile')

  w.tick(1250)
  w.tick(1500) // gleicher Zustand: keine neue Zeile
  w.setze(ZUSTAND_C)
  w.tick(1750)
  assert.equal(w.auswahl, 'button,[role="button"]')
  const text = w.diagnose()
  const KOPF = 'ms | dropdown | adrAsin | adrStaffel | qtAsin | qtStaffel | folgenText | episodeCount | gelesen | abschnitte'
  assert.equal(
    text,
    [
      `Titel: ${'A'.repeat(40)}`,
      'Adresse: /gp/video/detail/B0BBBBBBBB',
      '',
      KOPF,
      '--- | --- | --- | --- | --- | --- | --- | --- | --- | ---',
      '250 | Staffel 3 | B0AAAAAAAA | 2 | B0QQQQQQQQ | 3 | 12 | 11 | 2 | 2',
      '750 | — | B0BBBBBBBB | — | — | — | — | — | 0 | 0',
    ].join('\n'),
  )
  ok('Tabelle: zwei Zeilen (gleicher Takt zählt nicht doppelt), Werte aus Adresse und Quelltext, Strich für Fehlendes, Titel gekürzt')
  assert.deepEqual(w.kopiert, [text])
  assert.equal(w.logs.at(-1), '%c↑ liegt in der Zwischenablage color:#4ade80')
  assert.equal(w.logs.at(-2), text)
  ok('Text geht in die Zwischenablage und in die Konsole')
}
{
  const w = starte({ mitKopie: false })
  w.setze({ ...ZUSTAND_A, search: '', pathname: '/dp/B0AAAAAAAA/' })
  w.tick(1250)
  const text = w.diagnose()
  assert.equal(w.logs.at(-1), '(Zwischenablage ging nicht — Text oben markieren und kopieren)')
  assert.equal(w.logs.at(-2), text)
  assert.match(text.split('\n').at(-1), /^250 \| Staffel 3 \| B0AAAAAAAA \| — \| /)
  ok('ohne copy(): Rückfallmeldung, Adresse mit Schrägstrich am Ende, Staffel aus der Adresse fehlt')
}
{
  // Asin-Form der Adresse: nur Großbuchstaben/Ziffern, genau zehn; Staffel nur aus ref_=…_s<N>.
  const w = starte({ mitKopie: true })
  const lies = (pathname, search) => {
    w.setze({ ...ZUSTAND_C, pathname, search })
    w.uhr = 1250
    w.takt()
    return w.diagnose().split('\n').at(-1).split(' | ')
  }
  assert.equal(lies('/dp/B0AAAAAAAA/ref=x', '')[2], 'B0AAAAAAAA')
  assert.equal(lies('/dp/B0AAAAAAAA?x=1', '')[2], 'B0AAAAAAAA')
  assert.equal(lies('/dp/B0AAAAAAAAB', '')[2], '—')
  assert.equal(lies('/dp/b0aaaaaaaa', '')[2], '—')
  assert.equal(lies('/gp/video/detail/B0CCCCCCCC', '?foo=1&ref_=atv_dp_season_s4')[3], '4')
  assert.equal(lies('/gp/video/detail/B0CCCCCCCC', '?ref_=atv_dp_season_s0')[3], '—')
  ok('Adress-Muster: zehnstellige Asin, Staffel aus ref_=…_s<N>, null wird Strich')
}
{
  // Quelltext-Muster einzeln: Zeile = [ms, dropdown, adrAsin, adrStaffel, qtAsin, qtStaffel, folgenText, episodeCount, gelesen, abschnitte].
  const w = starte({ mitKopie: true })
  const quelltext = (html) => {
    w.setze({ ...ZUSTAND_C, html })
    w.tick(w.uhr + 250)
    const zeilen = w.diagnose().split('\n')
    return zeilen[zeilen.length - 1].split(' | ')
  }
  const T = (n) => ' '.repeat(n)
  const asin = (html) => quelltext(html)[4]
  assert.equal(asin(`"titleID":"B0AAAAAAAA"`), 'B0AAAAAAAA')
  assert.equal(asin(`"titleID":"B0AAAAAAAA","titleID":"B0BBBBBBBB"`), 'B0AAAAAAAA', 'die erste gültige Fundstelle gewinnt')
  assert.equal(asin(`"titleID":"kurz","titleID":"B0BBBBBBBB"`), 'B0BBBBBBBB', 'eine ungültige Fundstelle wird übersprungen')
  assert.equal(asin(`"titleID":"b0bbbbbbbb"`), '—', 'Kleinbuchstaben zählen nicht')
  assert.equal(asin(`titleID\\":\\"B0ESCAPED1\\"`), 'B0ESCAPED1', 'maskierte Anführungszeichen')
  assert.equal(asin(`titleID"${T(60)}:"B0AAAAAAAA`), 'B0AAAAAAAA', 'genau 80 Zeichen ab titleID: gefunden')
  assert.equal(asin(`titleID"${T(61)}:"B0AAAAAAAA`), '—', '81 Zeichen ab titleID: nicht mehr im Fenster')
  assert.equal(asin(`titleID" : "B0AAAAAAAA`), 'B0AAAAAAAA', 'Leerraum um den Doppelpunkt')
  assert.equal(asin(`"titleID":"B0AAAAAAAAB"`), 'B0AAAAAAAA', 'die ersten zehn Zeichen genügen')
  ok('Asin aus dem Quelltext: Fenster 80, erste gültige, maskiert')

  const staffel = (html) => quelltext(html)[5]
  assert.equal(staffel(`"seasonNumber":7`), '7')
  assert.equal(staffel(`"seasonNumber\\":8`), '8')
  assert.equal(staffel(`"seasonNumber" : 9`), '9')
  assert.equal(staffel(`"seasonNumber":0`), '—', 'Staffel 0 zählt als fehlend')
  assert.equal(staffel(`seasonNumber:7`), '—')
  const folgen = (html) => quelltext(html)[6]
  assert.equal(folgen(`<b>12 Folgen</b>`), '12')
  assert.equal(folgen(`<b> 7 Folgen </b>`), '7')
  assert.equal(folgen(`<b>Alle 30 Folgen</b>`), '—', 'Text vor der Zahl: kein Treffer')
  assert.equal(folgen(`30 Folgen`), '—', 'ohne spitze Klammern: kein Treffer')
  assert.equal(folgen(`<b>0 Folgen</b>`), '—')
  const anzahl = (html) => quelltext(html)[7]
  assert.equal(anzahl(`"episodeCount":24`), '24')
  assert.equal(anzahl(`"episodeCount" : 25`), '25')
  assert.equal(anzahl(`"episodeCount":0`), '—')
  ok('Staffel, Folgen im Text und episodeCount')

  const gelesen = (html) => quelltext(html)[8]
  const spur = (luecke) => `"audioTracks":["de"]${'x'.repeat(luecke)}"episodeNumber":1`
  assert.equal(gelesen(spur(0)), '1')
  assert.equal(gelesen(spur(400)), '1', '400 Zeichen Abstand: gefunden')
  assert.equal(gelesen(spur(401)), '0', '401 Zeichen Abstand: nicht mehr')
  assert.equal(gelesen(`"audioTracks" : [ "de" ] , "episodeNumber" : 3`), '1')
  assert.equal(gelesen(`"audioTracks":["de"],"episodeNumber":1,"audioTracks":["de"],"episodeNumber":2,"audioTracks":["de"],"episodeNumber":3`), '3')
  assert.equal(gelesen(`"audioTracks":["de"],"audioTracks":["de"],"episodeNumber":2`), '1', 'zwei Tonspuren vor einer Folge: eine Folge')
  assert.equal(gelesen(`"audioTracks":["de"],"episodeNumber":x`), '0', 'Folgennummer ohne Ziffer')
  const abschnitte = (html) => quelltext(html)[9]
  assert.equal(abschnitte(`episodePages "token":"${TOKEN_A}"`), '1')
  assert.equal(abschnitte(`episodePages "token":"${TOKEN_A}","token":"${TOKEN_B}"`), '2')
  assert.equal(abschnitte(`"token":"${TOKEN_A}"`), '0', 'ohne episodePages keine Abschnitte')
  assert.equal(abschnitte(`episodePages "token":"${TOKEN_A.slice(0, 19)}"`), '0', '19 Zeichen sind zu kurz')
  assert.equal(abschnitte(`episodePages "token":"${TOKEN_A.slice(0, 20)}"`), '1', '20 Zeichen genügen')
  assert.equal(abschnitte(`episodePages \\"token\\":\\"${TOKEN_A}\\"`), '1', 'maskierte Anführungszeichen')
  assert.equal(abschnitte(`episodePages "token":"AB+/=_.-CDEFGHIJKLMNOP"`), '1', 'Sonderzeichen der Zeichenklasse')
  assert.equal(abschnitte('episodePages'), '0')
  ok('gelesene Folgen (Fenster 400) und Abschnitts-Zeichen (≥ 20)')

  // Dropdown: nur „Staffel N“/„Season N“ als ganzer Text, Groß-/Kleinschreibung egal, erster Treffer.
  const dropdown = (knoepfe) => {
    w.setze({ ...ZUSTAND_C, knoepfe })
    w.tick(w.uhr + 250)
    const zeilen = w.diagnose().split('\n')
    return zeilen[zeilen.length - 1].split(' | ')[1]
  }
  assert.equal(dropdown(['staffel 12']), 'staffel 12')
  assert.equal(dropdown(['SEASON 2']), 'SEASON 2')
  assert.equal(dropdown(['Staffel3']), 'Staffel3')
  assert.equal(dropdown(['Staffel 3 von 5']), '—')
  assert.equal(dropdown(['Alle Staffel 3']), '—')
  assert.equal(dropdown(['Staffel 2', 'Staffel 3']), 'Staffel 2')
  assert.equal(dropdown([null, undefined, 'Season 1']), 'Season 1', 'Knöpfe ohne Text stören nicht')
  assert.equal(dropdown([]), '—')
  assert.equal(dropdown(['Staffel']), '—', 'ohne Zahl kein Treffer')
  ok('Dropdown-Erkennung')

  // Titelzeile ohne Kürzung: Präfix „Amazon.de:“ und Suffix „ansehen …“ entfallen; Adresszeile trägt den Suchteil.
  w.setze({ ...ZUSTAND_C, titel: 'Amazon.de: Kurzer Titel ansehen | Prime Video', pathname: '/dp/B0AAAAAAAA', search: '?ref_=x' })
  w.tick(w.uhr + 250)
  const kopf = w.diagnose().split('\n')
  assert.equal(kopf[0], 'Titel: Kurzer Titel')
  assert.equal(kopf[1], 'Adresse: /dp/B0AAAAAAAA?ref_=x')
  w.setze({ ...ZUSTAND_C, titel: '', html: undefined })
  w.tick(w.uhr + 250)
  assert.equal(w.diagnose().split('\n')[0], 'Titel: ')
  assert.deepEqual(w.diagnose().split('\n').at(-1).split(' | ').slice(4), ['—', '—', '—', '—', '0', '0'], 'ohne Quelltext (innerHTML fehlt): alles leer')
  ok('Titel- und Adresszeile, fehlender Quelltext')
  const adr = (pathname, search) => {
    w.setze({ ...ZUSTAND_C, pathname, search })
    w.tick(w.uhr + 250)
    return w.diagnose().split('\n').at(-1).split(' | ')[3]
  }
  assert.equal(adr('/x', '?ref_=atv_dp_s12'), '12', 'mehrstellige Staffel')
  assert.equal(adr('/x', '?ref_=abc7'), '—', 'ohne _s vor der Zahl keine Staffel')
  assert.equal(staffel('seasonNumber":5'), '—', 'ohne Anführungszeichen vor dem Namen')
  assert.equal(folgen('<b>12 Folgen und mehr</b>'), '—', 'nach „Folgen“ muss gleich die Klammer kommen')
  ok('Staffel aus der Adresse, Muster-Ränder')
}
console.log(`amazon-diagnose.test: ${faelle} Gruppen ok`)
