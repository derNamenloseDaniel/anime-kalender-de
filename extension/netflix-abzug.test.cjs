/**
 * Der Netflix-Abzug (`netflix-abzug.js`): Form gegen den Vertrag `shared/netflix-abzug.ts`, Ton je Folge, Menü und Versand.
 * Ganze Läufe mit dem Abzug stehen in `netflix-staffel-sicher.test.cjs` und `netflix-durchgang-bilanz.test.cjs`.
 *
 *   node --require ./extension/test-kontext.cjs extension/netflix-abzug.test.cjs
 */
const { readFileSync } = require('node:fs')
const { resolve } = require('node:path')
const vm = require('node:vm')

const REIHE = '80164216'
const fehler = []
const pruefe = (name, bedingung, gefunden) => {
  if (bedingung) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.log(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)?.slice(0, 400)}`}`)
}

/* Miraculous, Bericht vom 29.12.2026: So lud Netflix die Staffeln, und so stehen sie im Menü. */
const GELADEN = [26, 12, 13, 13, 13, 13, 13, 27]
const MENUE = [26, 12, 13, 13, 13, 27, 13, 13].map((folgen, i) => ({ text: `Teil ${i + 1} (${folgen} Folgen)`, nr: i + 1, folgen }))
const folgen = GELADEN.flatMap((zahl, g) =>
  Array.from({ length: zahl }, (_, i) => ({ nummer: i + 1, videoId: 1000 * (g + 1) + i, seasonId: 500 + g, titel: `T${g}-${i}`, felder: { 'contextualSynopsis.text': `Text ${i}`, runtime: 1300 } })),
)

/** Eine Seite mit `alle` Folgen; `antwort`: was der Worker auf einen Abzug sagt. */
function welt({ alle = folgen, menue = MENUE, knopf = false, token = 't', antwort = async () => ({ ok: true, json: async () => ({ ok: true, abzug: REIHE }) }), warte = setTimeout } = {}) {
  const gesendet = []
  const k = {
    console,
    setTimeout: warte,
    DURCHLAUF: { alleFolgen: alle, folgen: alle, gemeldet: new Set(), staffelGesehen: new Map([['500', 1], ['507', 6]]), staffelUnklar: { gruppen: new Set(['501', '502']) } },
    WORKER: 'https://worker.test/pruefung',
    letztesMenue: menue,
    stand: { reihe: REIHE, serientitel: 'Miraculous' },
    offeneTitel: { [REIHE]: { asTitel: 10011124 } },
    frischGemeldetNetflix: new Set(),
    gesendeteTitel: new Set(),
    gemeinteReihe: () => REIHE,
    akNetflixMenue: (m) => m ?? [],
    document: { querySelector: () => (knopf ? {} : null) },
    akKontext: { version: () => '9.9.9', lesen: async () => ({ token }) },
    folgenJeStaffel: (liste) => {
      const je = new Map()
      for (const f of liste) je.set(String(f.seasonId ?? ''), [...(je.get(String(f.seasonId ?? '')) ?? []), f])
      return je
    },
    fetch: async (url, opt) => {
      const rumpf = JSON.parse(opt.body)
      gesendet.push({ url, token: opt.headers['X-Lauf-Token'], ...rumpf })
      return antwort(rumpf)
    },
  }
  k.globalThis = k
  vm.createContext(k)
  vm.runInContext(readFileSync(resolve(__dirname, 'netflix-abzug.js'), 'utf8'), k, { filename: 'netflix-abzug.js' })
  return Object.assign(k, { gesendet })
}
const DE = [{ code: 'de', name: 'Deutsch' }]
const gruppe = (g) => folgen.filter((f) => f.seasonId === 500 + g)

async function form({ abzugMangel, abzugVollstaendig, mischeAbzug }) {
  const w = welt()
  pruefe('nach dem Sammeln: angekommen', (await w.akNetflixAbzugGesammelt(REIHE)) === true)
  const alle = () => w.gesendet.map((s) => s.abzug)
  const gemischt = () => alle().reduce((alt, neu) => mischeAbzug(alt, neu, '2026-12-29T12:00:00Z'), undefined)
  pruefe('jede Sendung erfüllt den Vertrag', alle().length > 0 && alle().every((a) => abzugMangel(a) === null), alle().map(abzugMangel))
  pruefe('Adresse, Plattform und Kennwort stimmen', w.gesendet.every((s) => s.plattform === 'netflix' && s.url === `https://www.netflix.com/title/${REIHE}` && s.token === 't'))
  pruefe('alle 130 Folgen in acht Staffeln', gemischt().staffeln.length === 8 && gemischt().staffeln.flatMap((s) => s.folgen).length === 130)
  pruefe('das Menü in seiner Reihenfolge, mit Position und Folgenzahl', gemischt().menueLaenge === 8 && gemischt().menue.map((e) => `${e.pos}:${e.folgen}`).join() === '1:26,2:12,3:13,4:13,5:13,6:27,7:13,8:13', gemischt().menue)
  const name = (k) => gemischt().staffeln.find((s) => s.seasonId === k).ueberschrift
  pruefe('Überschrift nur, wo die Staffel beim Klick zu sehen war', name('500') === MENUE[0].text && name('507') === MENUE[5].text && [1, 2, 3, 4, 5, 6].every((g) => name(String(500 + g)) === null), gemischt().staffeln.map((s) => s.ueberschrift))
  const f = gemischt().staffeln[0].folgen[0]
  pruefe('je Folge Titel, Nummer, Beschreibung und die übrigen Felder', f.titel === 'T0-0' && f.nr === 1 && f.text === 'Text 0' && f.felder.runtime === 1300 && !('contextualSynopsis.text' in f.felder), f)
  pruefe('ohne Ton gilt der Abzug nicht als vollständig', f.ton === null && f.sprachen === null && !abzugVollstaendig(gemischt()))
  for (const g of GELADEN.keys()) w.akNetflixTonMerken(w.DURCHLAUF, REIHE, gruppe(g), DE, 'gemessen')
  await w.akNetflixAbzugNachLauf(REIHE)
  pruefe('mit Ton zu jeder Folge ist er vollständig', abzugVollstaendig(gemischt()) && gemischt().staffeln[0].folgen[0].sprachen.join() === 'de|Deutsch')
  pruefe('nach dem Lauf geht nichts ein zweites Mal hinaus', (await w.akNetflixAbzugNachLauf(REIHE)) === false)
  pruefe('Serientitel, unsere Kennung und Version gehen mit, unsere Staffel nie', gemischt().serientitel === 'Miraculous' && gemischt().titelId === 10011124 && gemischt().version === '9.9.9' && gemischt().staffel === null)
  w.stand.reihe = '1'
  pruefe('Serientitel einer anderen Reihe: keiner', (await w.akNetflixAbzugGesammelt(REIHE)) && alle().at(-1).serientitel === null)
}

async function tonUndMenue() {
  const w = welt()
  const D = w.DURCHLAUF
  w.akNetflixTonMerken(D, REIHE, [folgen[0]], DE, 'gemessen')
  w.akNetflixTonMerken(D, REIHE, folgen.slice(0, 2), [{ code: 'ja', name: 'Japanisch' }], 'angenommen')
  pruefe('eine Annahme überschreibt keine Messung', D.abzug.ton.get('1000').sprachen.join() === 'de|Deutsch' && D.abzug.ton.get('1001').ton === 'angenommen')
  w.akNetflixTonMerken(D, '900000', [folgen[3]], DE, 'gemessen')
  pruefe('eine andere Reihe beginnt von vorn', D.abzug.reihe === '900000' && D.abzug.ton.size === 1)
  const laenge = async (o) => {
    const x = welt(o)
    await x.akNetflixAbzugGesammelt(REIHE)
    return x.gesendet[0]?.abzug.menueLaenge
  }
  pruefe('kein Menü, eine Staffel: Länge 0', (await laenge({ alle: gruppe(1), menue: [] })) === 0)
  pruefe('Menü nicht gelesen, aber Auswahlknopf oder mehrere Staffeln da: nie 0', (await laenge({ alle: gruppe(1), menue: [], knopf: true })) === 1 && (await laenge({ menue: [] })) === 8)
  const film = welt({ alle: [{ nummer: 1, videoId: 5, seasonId: '', film: true, titel: 'Film' }] })
  pruefe('ein Film ist kein Abzug', (await film.akNetflixAbzugGesammelt(REIHE)) === false && film.gesendet.length === 0)
}

async function versand() {
  const w = welt()
  const g = (zahlen) => new Map(zahlen.map((n, i) => [`k${i}`, Array.from({ length: n })]))
  const teile = (zahlen) => w.akNetflixAbzugTeile(zahlen.map((_, i) => `k${i}`), g(zahlen), 150).map((t) => t.length).join()
  pruefe('höchstens 150 Folgen je Sendung, eine längere Staffel allein', teile([100, 50, 1]) === '2,1' && teile([200, 10]) === '1,1' && teile([10, 200]) === '1,1', [teile([100, 50, 1]), teile([200, 10])])

  const statt = await w.akNetflixAbzugStatt(REIHE, gruppe(1))
  pruefe('unklare Staffel: Folgen gelten als gemeldet, sie steht nicht mehr unter „nicht erkannt“', statt === 12 && w.DURCHLAUF.gemeldet.size === 12 && [...w.DURCHLAUF.staffelUnklar.gruppen].join() === '502' && w.gesendeteTitel.has(REIHE), statt)
  pruefe('… der Titel wartet auf die Zuordnung, nur in dieser Reihe', /^schon gemessen/.test(w.akNetflixNurGesammelt(w.DURCHLAUF, REIHE)) && w.akNetflixNurGesammelt(w.DURCHLAUF, '900000') === null)

  const nein = async (name, o) => {
    const x = welt(o)
    const zahl = await x.akNetflixAbzugStatt(REIHE, gruppe(1))
    pruefe(`${name}: nichts gilt als gemeldet, der Aufruf wirft nicht`, zahl === 0 && x.DURCHLAUF.gemeldet.size === 0 && x.DURCHLAUF.staffelUnklar.gruppen.has('501') && x.akNetflixNurGesammelt(x.DURCHLAUF, REIHE) === null, zahl)
    return x
  }
  await nein('Worker nicht erreichbar', { antwort: async () => { throw new Error('offline') } })
  await nein('Worker lehnt ab', { antwort: async () => ({ ok: false, json: async () => ({}) }) })
  await nein('älterer Worker ohne Abzug', { antwort: async () => ({ ok: true, json: async () => ({ ergebnisse: [] }) }) })
  const limit = welt()
  limit.AK_TAGESLIMIT = { aktiv: () => true }
  pruefe('am Tageslimit geht kein Abzug hinaus', (await limit.akNetflixAbzugGesammelt(REIHE)) === false && limit.gesendet.length === 0)
  const ohne = await nein('kein Kennwort', { token: null })
  pruefe('… und nichts geht hinaus', ohne.gesendet.length === 0)
  await nein('keine Antwort: nach der Frist geht es weiter', { antwort: () => new Promise(() => {}), warte: (f) => setTimeout(f, 20) })
}

async function alles() {
  /* Hängt ein Aufruf, endet Node still mit 0; so ist es ein Fehler. */
  process.exitCode = 1
  console.log('Netflix-Abzug\n')
  const vertrag = await import('../shared/netflix-abzug.ts')
  await form(vertrag)
  await tonUndMenue()
  await versand()
  console.log(fehler.length ? `\n✗ ${fehler.length} Fehler` : '\n✓ alles in Ordnung')
  process.exit(fehler.length ? 1 : 0)
}
void alles()
