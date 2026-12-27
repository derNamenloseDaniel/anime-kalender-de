/**
 * Das Vorlade-Skript im Kopf (`tools/vite-vorladen.ts`) holt `ak-umleitung.json` als erste Datei vor, wenn die Adresse einen Titel trägt oder gemerkte
 * Listen im Speicher liegen (N-645). Sonst hält diese kleine Datei das erste Rendern an und teilt sich erst nach dem Bündel die Leitung mit den großen Dateien.
 * Das Skript läuft hier in einer Kulisse (`vm`) mit festem Datum, Adresse und Speicher; geprüft wird die Reihenfolge der Vorlade-Links gegen Soll-Literale.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { vorladeSkript } from './vite-vorladen.ts'

const KENNUNGEN = { 'meta.json': 'mmmmmmmm', 'titles-core.json': 'tttttttt', 'releases.json': 'rrrrrrrr', 'events.json': 'eeeeeeee', 'ak-umleitung.json': 'uuuuuuuu', 'woche-kacheln.json': 'kkkkkkkk' }
const WOCHE = { von: '2026-12-14', bis: '2026-12-20' }
const FEST = '2026-12-16'
const skript = vorladeSkript({ base: '/', kennungen: KENNUNGEN, ersatz: 'ersatz', woche: WOCHE }).replace(/^<script>/, '').replace(/<\/script>$/, '')

const UM = '/data/ak-umleitung.json?v=uuuuuuuu'
const VOLL = ['/data/meta.json?v=mmmmmmmm', '/data/titles-core.json?v=tttttttt', '/data/releases.json?v=rrrrrrrr', '/data/events.json?v=eeeeeeee']
const META = VOLL[0]
const TEIL = ['/data/meta.json?v=mmmmmmmm', '/data/woche-kacheln.json?v=kkkkkkkk']

/** Führt das Skript mit Adresse und Speicher aus und gibt die Adressen der Vorlade-Links in ihrer Reihenfolge zurück. `speicher === null`: gesperrt. */
function lauf(pfad, hash, speicher = {}) {
  const links = []
  const kontext = {
    location: { pathname: pfad, hash },
    document: { createElement: () => ({}), head: { appendChild: (l) => links.push(l) } },
    window: {},
    localStorage: speicher === null ? { getItem: () => { throw new Error('gesperrt') } } : { getItem: (k) => (k in speicher ? speicher[k] : null) },
    URLSearchParams,
    Date: class { toLocaleDateString() { return FEST } },
  }
  vm.runInNewContext(skript, kontext)
  assert.ok(links.every((l) => l.rel === 'preload' && l.as === 'fetch' && l.crossOrigin === 'anonymous'))
  return links.map((l) => l.href)
}
const gleich = (ist, soll, name) => assert.deepEqual(ist, soll, name)

// Ohne Titel in der Adresse und ohne gemerkte Titel bleibt alles beim Alten.
gleich(lauf('/', '#/woche'), TEIL, 'Woche, leerer Speicher: nur die Wochen-Dateien')
gleich(lauf('/', '#/datenbank?sort=titel'), VOLL, 'Datenbank mit Zusatz, leerer Speicher: volle Dateien')
gleich(lauf('/', '#/woche', { theme: 'dark', installDialogSeen: '1', meineAnbieter: '["netflix"]' }), TEIL, 'andere Schlüssel lösen kein Vorladen aus')
// Eine Titel-Adresse: die Umleitung zuerst, dann die vollen Dateien (eigener Titel nimmt nie den Wochen-Pfad).
gleich(lauf('/t/21/', ''), [UM, ...VOLL], '/t/21/')
gleich(lauf('/t/21', ''), [UM, ...VOLL], '/t/21 ohne Schrägstrich')
gleich(lauf('/', '#/monat?t=5'), [UM, ...VOLL], 'Titel im Hash')
gleich(lauf('/', '#/monat?t=-12'), [UM, ...VOLL], 'Cartoon (negative Kennung) im Hash')
// Über Woche und Datenbank kommt der Titel aus seiner Seite (`pipeline/check-titel-raute.ts`); die Umleitung bleibt die erste Datei.
gleich(lauf('/', '#/datenbank?t=5'), [UM, META], 'Titel über der Datenbank')
gleich(lauf('/', '#/woche?d=2026-12-16&t=7'), [UM, ...TEIL], 'Titel nach anderem Zusatz im Hash, über der Woche')
gleich(lauf('/t/abc/', ''), TEIL, 'keine Zahl im Pfad: kein Titel')
gleich(lauf('/t/21/x', ''), TEIL, 'Pfad geht über die Titelkennung hinaus: kein Titel')
gleich(lauf('/', '#/woche?tag=7'), TEIL, 'Zusatz tag= ist kein t=')
// Gemerkte Listen: jede der vier löst es aus, auch auf der Wochen-Startseite.
for (const schluessel of ['favorites', 'hidden', 'favorites:seit', 'gesehenBis']) gleich(lauf('/', '', { [schluessel]: '[]' }), [UM, ...TEIL], `gemerkt: ${schluessel}`)
gleich(lauf('/', '#/datenbank?sort=titel', { favorites: '[21]' }), [UM, ...VOLL], 'gemerkt, volle Dateien')
gleich(lauf('/t/21/', '', { favorites: '[21]' }), [UM, ...VOLL], 'Adresse und Speicher zusammen: ein Link')
// Gesperrter Speicher: die Startdaten kommen trotzdem, nur ohne Umleitung (wie `speicherLesen` → undefined).
gleich(lauf('/', '#/woche', null), TEIL, 'Speicher gesperrt: nur die Wochen-Dateien')
gleich(lauf('/t/21/', '', null), [UM, ...VOLL], 'Speicher gesperrt, aber Titel-Adresse')

// Gleichlauf mit der App: dieselben Schlüssel und dieselbe Datei wie `ak-umleitung.ts`, dieselben Adress-Muster wie `ak-umleiten.ts`.
const app = readFileSync(new URL('../web/src/lib/ak-umleitung.ts', import.meta.url), 'utf8')
const liste = (name) => [...(new RegExp(`const ${name} = \\[([^\\]]*)\\]`).exec(app)?.[1] ?? '').matchAll(/'([^']+)'/g)].map((m) => m[1]).sort()
gleich([...liste('LISTEN'), ...liste('KARTEN')].sort(), ['favorites', 'favorites:seit', 'gesehenBis', 'hidden'], 'Schlüssel der App')
assert.ok(app.includes("loadJson<UmleitungsPaar[]>('ak-umleitung.json')"), 'die App holt die Datei mit loadJson unter diesem Namen')
const muster = readFileSync(new URL('../web/src/lib/ak-umleiten.ts', import.meta.url), 'utf8')
assert.ok(muster.includes('const TITEL_IM_HASH = /([?&]t=)(-?\\d+)(?!\\d)/') && muster.includes('const TITEL_IM_PFAD = /^(.*\\/t\\/)(\\d+)(\\/?)$/'), 'Adress-Muster der App unverändert')

console.log('  ✓ Vorladen: ak-umleitung.json kommt als erste Datei, wenn Titel-Adresse oder gemerkte Listen sie brauchen')
