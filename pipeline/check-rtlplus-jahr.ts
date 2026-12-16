/**
 * Jahresabgleich des RTL+-Katalogs (`pipeline/lib/rtlplus-gattung.ts`, `pipeline/fetch-rtlplus-katalog.mjs`).
 * Anlass: Wickie (Zeichentrick 1974) bekam die Seite der CGI-Serie 2013 (gleicher Slug-Name, beide 78 Folgen).
 * Gleichnamige Serien: das Seitenjahr muss ins Fenster des Titels fallen; Widerspruch und fehlende Angabe ordnen nicht zu
 * und werden gezählt. Die Seiten-Fixtures folgen der Form aus check-rtlplus-gattung.ts (meta description plus JSON-LD);
 * die Jahresfelder sind nach schema.org angesetzt, nicht an einem gespeicherten Abruf belegt (Host war gesperrt).
 * Aufruf: `npm run check:logic`.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { jahrFensterVon, jahrUrteil, type KatalogEintrag, rtlJahr, uebernimmKandidaten } from './lib/rtlplus-gattung.ts'
import { addDays } from '../shared/time.ts'

const seite = (zusatz: string) =>
  `<html><head><meta data-rh="true" name="description" content="Wickie und die starken Männer als Stream auf RTL+."/>${zusatz}</head></html>`
const serie = (feld: string, wert: string) => seite(`<script type="application/ld+json">{"@type":"TVSeries","name":"Wickie","${feld}":"${wert}"}</script>`)

// rtlJahr: JSON-LD-Felder (Serie und Film), Seitentext, Fehlerfälle.
assert.equal(rtlJahr(serie('datePublished', '2013-09-01')), 2013)
assert.equal(rtlJahr(serie('startDate', '1974')), 1974)
assert.equal(rtlJahr(serie('copyrightYear', '1975')), 1975)
assert.equal(rtlJahr(seite('<script type="application/ld+json">{"@type":"Movie","dateCreated":"2009-07-01"}</script>')), 2009)
assert.equal(rtlJahr(seite('<script type="application/ld+json">[{"@type":"WebPage"},{"@type":"TVSeries","datePublished":"1974-01-01"}]</script>')), 1974)
assert.equal(rtlJahr(seite('<script type="application/ld+json">{"@type":"WebPage","datePublished":"2020-01-01"}</script>')), undefined, 'nur Serien- und Filmblöcke zählen')
assert.equal(rtlJahr(seite('') + '<p>Erstausstrahlung: 2013</p>'), 2013, 'Seitentext')
assert.equal(rtlJahr(seite('<script type="application/ld+json">{kaputt</script>')), undefined)
assert.equal(rtlJahr(serie('datePublished', 'bald')), undefined, 'kein Jahr im Wert')
assert.equal(rtlJahr(seite('')), undefined)

// jahrUrteil: Grenzen des Fensters.
const f = { von: 1973, bis: 1975 }
assert.equal(jahrUrteil(1973, f), 'passt')
assert.equal(jahrUrteil(1975, f), 'passt')
assert.equal(jahrUrteil(1972, f), 'widerspruch')
assert.equal(jahrUrteil(1976, f), 'widerspruch')
assert.equal(jahrUrteil(2013, f), 'widerspruch')
assert.equal(jahrUrteil(undefined, f), 'ohne-angabe')

// jahrFensterVon: Wickie (1974, Erstausgabe 1974), Naruto (2002, deutsche Erstausgabe 2006), ohne deutsche Angabe, ohne Erstjahr.
assert.deepEqual(jahrFensterVon({ jpYear: 1974, deErstausgabe: { von: '1974-01-31' } }), { von: 1973, bis: 1975 })
assert.deepEqual(jahrFensterVon({ jpYear: 2002, deErstausgabe: { von: '2006-09-18' } }), { von: 2001, bis: 2007 })
assert.deepEqual(jahrFensterVon({ jpYear: 2002, deErstausgabe: null }), { von: 2001, bis: 2003 })
assert.deepEqual(jahrFensterVon({ jpYear: 2002, deErstausgabe: { von: null } }), { von: 2001, bis: 2003 })
assert.equal(jahrFensterVon({ jpYear: null }), undefined)
assert.equal(jahrFensterVon({}), undefined)

// Aufnahme: gleichnamige Titel mit passendem und abweichendem Jahr, eindeutiger Name ohne Fenster, Altbestand.
const seiten: Record<string, string> = {
  'u/alt1975': serie('datePublished', '1975-03-01'),
  'u/cgi2013': serie('datePublished', '2013-09-01'),
  'u/ohnejahr': seite(''),
  'u/altohnejahr': seite(''),
  'u/passtalt': serie('datePublished', '1974-05-01'),
  'u/eindeutig': seite(''),
}
const abrufe: string[] = []
const holen = async (url: string) => {
  abrufe.push(url)
  return seiten[url]!
}
const kein = async () => {}
const k = (url: string, fenster?: { von: number; bis: number }) => ({ url, slug: url, titel: url, fenster })
const w = { von: 1973, bis: 1975 }
const meldungen: string[] = []
const vor: Record<string, KatalogEintrag> = {
  '5': { url: 'u/cgi2013', gattung: 'video' }, // Altlast wie Wickie: falsche Serie, nie mit Jahr geprüft
  '6': { url: 'u/altohnejahr', gattung: 'video' }, // Altlast, Seite nennt kein Jahr
  '8': { url: 'u/passtalt', gattung: 'video', gefundenAm: '2026-01-05' }, // Altlast ohne Jahr, Seite passt jetzt
  '7': { url: 'u/alt1975', gattung: 'video', jahr: 1975 }, // schon mit Jahr geprüft
}
const lauf = await uebernimmKandidaten(
  vor,
  new Map([
    ['1', [k('u/alt1975', w)]],
    ['2', [k('u/cgi2013', w)]],
    ['3', [k('u/ohnejahr', w)]],
    ['4', [k('u/eindeutig')]],
    ['5', [k('u/cgi2013', w)]],
    ['6', [k('u/altohnejahr', w)]],
    ['8', [k('u/passtalt', w)]],
    ['7', [k('u/alt1975', w)]],
  ]),
  holen,
  kein,
  (z) => meldungen.push(z),
  '2026-12-16',
  {},
)
assert.deepEqual(lauf.neu, ['1', '4'], 'passendes Jahr und eindeutiger Name werden zugeordnet')
assert.equal(lauf.bestand['1']?.jahr, 1975, 'das geprüfte Jahr wird gestempelt')
assert.equal(lauf.bestand['4']?.jahr, undefined, 'ohne Fenster kein Jahresurteil, kein Stempel')
assert.equal(lauf.bestand['2'], undefined, 'abweichendes Jahr: nicht zugeordnet')
assert.equal(lauf.bestand['3'], undefined, 'fehlende Angabe: neu nicht zugeordnet')
assert.equal(lauf.bestand['5'], undefined, 'Altlast mit widersprechendem Jahr fällt weg')
assert.equal(lauf.bestand['6']?.url, 'u/altohnejahr', 'Altlast ohne Jahresangabe bleibt (kein Beleg dagegen)')
assert.equal(lauf.bestand['7']?.url, 'u/alt1975')
assert.deepEqual(lauf.jahrWiderspruch, ['2 u/cgi2013 Jahr 2013', '5 u/cgi2013 Jahr 2013'])
assert.deepEqual(lauf.jahrOhneAngabe, ['3 u/ohnejahr', '6 u/altohnejahr'])
assert.deepEqual(lauf.verworfen, [], 'ein Jahreswiderspruch ist kein Hörbuch und kommt nicht in die Hörbuch-Liste')
assert.deepEqual(lauf.hoerbuecher, {})
// Auflage 2: Altlast ohne Jahr, deren Seite jetzt passt, bekommt das Jahr, behält gefundenAm und zählt nicht als neu.
assert.equal(lauf.bestand['8']?.jahr, 1974)
assert.equal(lauf.bestand['8']?.gefundenAm, '2026-01-05', 'gefundenAm eines bestätigten Altbestands bleibt')
assert.ok(!lauf.neu.includes('8'), 'bestätigter Altbestand ist nicht neu')
assert.equal(lauf.bestand['1']?.gefundenAm, '2026-12-16', 'ein neuer Treffer bekommt den heutigen Tag')
// Prüfstempel: beide Seiten ohne Jahresangabe sind mit dem heutigen Tag gestempelt.
assert.deepEqual(lauf.ohneJahr, { 'u/ohnejahr': '2026-12-16', 'u/altohnejahr': '2026-12-16' })
assert.equal(lauf.jahrUebersprungen, 0)
assert.equal(abrufe.filter((u) => u === 'u/alt1975').length, 1, 'geprüfter Altbestand (Eintrag 7) wird nicht erneut gelesen')
assert.ok(meldungen.some((z) => z.includes('Jahr widerspricht (2)') && z.includes('2013') && z.includes('1973-1975')))
assert.ok(meldungen.some((z) => z.includes('Jahr fehlt auf der Seite (3)')))

// Zweiter Lauf am Folgetag (Auflage 1): Seiten ohne Jahresangabe tragen den Stempel und werden nicht erneut abgerufen.
const abrufe2: string[] = []
const folge = (tag: string) =>
  uebernimmKandidaten(
    lauf.bestand,
    new Map([
      ['3', [k('u/ohnejahr', w)]],
      ['6', [k('u/altohnejahr', w)]],
    ]),
    async (url) => (abrufe2.push(url), seiten[url]!),
    kein,
    () => {},
    tag,
    {},
    lauf.ohneJahr,
  )
const zweiter = await folge('2026-12-17')
assert.deepEqual(abrufe2, [], 'zweiter Lauf: kein Abruf der Seiten ohne Jahresangabe')
assert.equal(zweiter.jahrUebersprungen, 2)
assert.deepEqual(zweiter.jahrOhneAngabe, [])
assert.equal(zweiter.bestand['6']?.url, 'u/altohnejahr', 'Altlast bleibt stehen')
assert.deepEqual(zweiter.ohneJahr, lauf.ohneJahr, 'Stempel bleiben unverändert (Tag des Lesens)')
// Wiedervorlage: nach 89 Tagen noch gestempelt, nach 90 Tagen wird neu gelesen.
assert.equal((await folge('2027-03-15')).jahrUebersprungen, 2)
assert.deepEqual(abrufe2, [])
const dritter = await folge('2027-03-16')
assert.deepEqual(abrufe2, ['u/ohnejahr', 'u/altohnejahr'], 'nach 90 Tagen wird neu gelesen')
assert.equal(dritter.ohneJahr['u/ohnejahr'], '2027-03-16', 'der Stempel wird mit dem neuen Tag erneuert')
// Ein Stempel gilt nur ohne Jahr: nennt die Seite später ein passendes Jahr, fällt er weg.
seiten['u/ohnejahr'] = serie('datePublished', '1974-01-01')
const vierter = await folge('2027-06-20')
assert.equal(vierter.bestand['3']?.jahr, 1974)
assert.equal(vierter.ohneJahr['u/ohnejahr'], undefined, 'Stempel entfällt, sobald die Seite ein Jahr nennt')
seiten['u/ohnejahr'] = seite('')

// Ein zweites Glied desselben Titels: erster Treffer widerspricht, zweiter passt → der zweite wird gewählt.
const zwei = await uebernimmKandidaten({}, new Map([['1', [k('u/cgi2013', w), k('u/alt1975', w)]]]), holen, kein, () => {}, '2026-12-16', {})
assert.equal(zwei.bestand['1']?.url, 'u/alt1975')
assert.deepEqual(zwei.jahrWiderspruch, ['1 u/cgi2013 Jahr 2013'])

// Gesamtlauf des Skripts gegen eine Kulisse: Wickie-Fall (Titel 1974, Seite 2013) wird nicht zugeordnet und gezählt.
const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..')
const tsx = createRequire(join(wurzel, 'package.json')).resolve('tsx/cli')
const kulisse = mkdtempSync(join(tmpdir(), 'rtlplus-jahr-'))
const schreibe = (pfad: string, inhalt: string): void => {
  mkdirSync(dirname(join(kulisse, pfad)), { recursive: true })
  writeFileSync(join(kulisse, pfad), inhalt)
}
const titel = (id: number, name: string, jpYear?: number) => ({ id, titleDe: name, titleEn: name, jpYear, deErstausgabe: null })
schreibe(
  'public/data/titles.json',
  JSON.stringify([titel(900101, 'Passend Kulisse', 1974), titel(900102, 'Fremdjahr Kulisse', 1974), titel(900103, 'Eindeutig Kulisse'), titel(900104, 'Stumm Kulisse', 1974), titel(900105, 'Gelesen Kulisse', 1974)]),
)
const JETZT = '2026-06-15T10:00:00Z'
const HEUTE = '2026-06-15'
const gestern = addDays(HEUTE, -1)
schreibe('data/rtlplus-katalog.json', JSON.stringify({ _ohneJahr: { 'https://plus.rtl.de/gelesenkulisse-p_5': gestern } }))
const sitemap = ['passendkulisse-p_1', 'fremdjahrkulisse-p_2', 'eindeutigkulisse-p_3', 'stummkulisse-p_4', 'gelesenkulisse-p_5']
const html: Record<string, string> = {
  'passendkulisse-p_1': serie('datePublished', '1975-01-01'),
  'fremdjahrkulisse-p_2': serie('datePublished', '2013-01-01'),
  'eindeutigkulisse-p_3': seite(''),
  'stummkulisse-p_4': seite(''),
  'gelesenkulisse-p_5': seite(''),
}
const karten: Record<string, string> = {
  'https://plus.rtl.de/programs.sitemap.xml': '<sitemapindex><sitemap><loc>https://plus.rtl.de/karte1.xml</loc></sitemap></sitemapindex>',
  'https://plus.rtl.de/karte1.xml': `<urlset>${sitemap.map((s) => `<url><loc>https://plus.rtl.de/${s}</loc></url>`).join('')}</urlset>`,
  ...Object.fromEntries(Object.entries(html).map(([slug, h]) => [`https://plus.rtl.de/${slug}`, h])),
}
schreibe(
  'attrappe.mjs',
  `import { festeUhr } from ${JSON.stringify(pathToFileURL(join(wurzel, 'tools/feste-uhr.ts')).href)}
festeUhr(${JSON.stringify(JETZT)})
const karten = ${JSON.stringify(karten)}
globalThis.fetch = async (url) => {
  const text = karten[String(url)]
  return text === undefined ? { ok: false, status: 503, text: async () => '' } : { ok: true, status: 200, text: async () => text }
}
`,
)
const r = spawnSync(
  process.execPath,
  [tsx, '--import', pathToFileURL(join(kulisse, 'attrappe.mjs')).href, join(wurzel, 'pipeline/fetch-rtlplus-katalog.mjs'), '--pause', '0'],
  { env: { ...process.env, AK_ROOT: kulisse }, encoding: 'utf8', timeout: 60000, windowsHide: true },
)
const ausgabe = `${r.stdout}${r.stderr}`
assert.equal(r.status, 0, `Lauf ist durchgelaufen: ${ausgabe}`)
const ergebnis = JSON.parse(readFileSync(join(kulisse, 'data/rtlplus-katalog.json'), 'utf8')) as Record<string, any>
rmSync(kulisse, { recursive: true, force: true })
assert.deepEqual(Object.keys(ergebnis).filter((s) => !s.startsWith('_')).sort(), ['900101', '900103'], ausgabe)
assert.equal(ergebnis['900101']?.jahr, 1975)
assert.match(ausgabe, /Jahr: 1 Treffer mit widersprechendem Seitenjahr nicht zugeordnet, 1 ohne Jahresangabe/)
assert.deepEqual(
  ergebnis._ohneJahr,
  { 'https://plus.rtl.de/gelesenkulisse-p_5': gestern, 'https://plus.rtl.de/stummkulisse-p_4': HEUTE },
  'Skript schreibt neue Prüfstempel und behält den alten',
)
assert.match(ausgabe, /1 Adressen ohne Jahr aus früheren Läufen nicht erneut gelesen/, 'Skript liest den Prüfstempel')
assert.match(ausgabe, /Jahr offen: 900102 https:\/\/plus\.rtl\.de\/fremdjahrkulisse-p_2 Jahr 2013/)

console.log('rtlplus-jahr: Seitenjahr aus JSON-LD und Text, Fenster-Grenzen, Aufnahme (passend, abweichend, ohne Angabe, Altlast), Gesamtlauf mit Kulisse')
