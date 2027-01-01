/**
 * „Nur diese Staffelseite ist gesperrt“ im echten Abholer (`fetch-pruefungen.ts` als Prozess, Wegwerf-Wurzel `AK_ROOT`, Abruf-Attrappe).
 * Anlass 27.12.2026, Naruto Shippuden: Ein „weg“ an einer Serie mit einer Kennung schrieb `available: false`, das den ganzen Weg verneint.
 * Mit dem Zeichen `nur-staffelseite=1` entsteht `staffelseiteGesperrt: true` an den Titeln, denen die Seite gehört (Handbeleg, Weg,
 * Zuordnung), ohne `dub` und `available`. Ohne das Zeichen bleibt alles, wie es war.
 */
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import yaml from 'js-yaml'
import { titelMitLeererSeite } from '../tools/leere-prime-seiten.mjs'

const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..')
const tsx = createRequire(join(wurzel, 'package.json')).resolve('tsx/cli')
const mock = pathToFileURL(join(wurzel, 'tools/meldung-unbekannt-mock.mjs')).href

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)?.slice(0, 600)}`}`)
}

const detail = (kennung: string) => `https://www.amazon.de/gp/video/detail/${kennung}`
const titel = (id: number, titleDe: string, url: string) => ({ id, titleDe, format: 'TV', episodes: 500, streams: [{ platform: 'primevideo', url }] })
const GTI = 'https://watch.amazon.de/detail?gti=amzn1.dv.gti.11111111-2222-3333-4444-555555555555'
/** Eine lange Serie mit einer Kennung und einer Staffelseite als Weg, daneben ein zweiter Titel. */
const BESTAND = [titel(900301, 'Sperrprobe', detail('B0SPERRE01')), titel(900302, 'Nachbarprobe', 'https://www.amazon.de/dp/B0SPERRE05'), titel(900303, 'Gtiprobe', GTI)]
const ZUGEORDNET = { [`${detail('B0SPERRE01')}#1`]: { titleId: 900302, seite: 'B0SPERRE03', plattform: 'primevideo', folgen: [] } }
const HANDBELEG = `- anilistId: 900301\n  title: "Sperrprobe"\n  platform: primevideo\n  url: ${detail('B0SPERRE02')}\n  dub: true\n  checkedAt: '2026-10-16'\n  note: "Tonspuren: Deutsch — Amazon-Seite B0SPERRE02: alle 20 Folgen geprüft"\n`

const NUR = ', nur-staffelseite=1'
/** Eine Sperrmeldung, wie die Erweiterung sie zu einer Seite außerhalb der Prüfliste schickt. */
const meldung = (nr: number, seite: string, o: Record<string, unknown> = {}, marke = NUR) => ({
  id: 960000 + nr,
  plattform: 'primevideo',
  url: `https://www.amazon.de/dp/${seite}`,
  sprachen: '[]',
  befund: 'weg',
  titel: 'Sperrprobe',
  folgen: 0,
  folge_nr: null,
  staffel: 5,
  staffeln: null,
  serientitel: null,
  notiz: `Amazon-Seite ${seite}: nur 0 von 20 Folgen geladen — Rest ungeprüft, Abos: keine Angabe — Staffel nicht im Bestand, Titel von der Seite gelesen, unbekannt=1${marke}, regionsperre=laut Seite nicht mehr im Abo`,
  teil_von: null,
  teil_bis: null,
  gemeldet_am: '2026-12-27T10:00:00.000Z',
  seiten_kennung: seite,
  titel_id: null,
  folge: null,
  ...o,
})

type Beleg = { anilistId: number; url?: string; note?: string; dub?: boolean; available?: boolean; staffelseiteGesperrt?: boolean; staffel?: number; checkedAt?: string }

function lauf(meldungen: unknown[], extra: string[] = []) {
  const tmp = mkdtempSync(join(tmpdir(), 'fetch-pruefungen-staffelseite-'))
  try {
    for (const ordner of ['data/curated', 'public/data', 'extension', 'daniel-zum-abarbeiten/listen']) mkdirSync(join(tmp, ordner), { recursive: true })
    writeFileSync(join(tmp, 'public/data/titles.json'), JSON.stringify(BESTAND))
    writeFileSync(join(tmp, 'public/data/franchises.json'), '{}')
    for (const datei of ['cartoons', 'ohne-synchro', 'ohne-synchro-namen']) writeFileSync(join(tmp, `public/data/${datei}.json`), '[]')
    writeFileSync(join(tmp, 'data/prime-zugeordnet.json'), JSON.stringify(ZUGEORDNET))
    writeFileSync(join(tmp, 'data/dub-confirmed.yaml'), HANDBELEG)
    writeFileSync(join(tmp, 'meldungen.json'), JSON.stringify(meldungen))
    const r = spawnSync(process.execPath, [tsx, '--import', mock, join(wurzel, 'pipeline/fetch-pruefungen.ts'), ...extra], {
      cwd: wurzel,
      encoding: 'utf8',
      windowsHide: true,
      timeout: 120_000,
      env: { ...process.env, LAUF_TOKEN: 'test', AK_ROOT: tmp, AK_MELDUNGEN: join(tmp, 'meldungen.json') },
    })
    const ausgabe = `${r.stdout}\n${r.stderr}`
    pruefe(`Lauf endet mit Exit 0 und Schlusszeile (${meldungen.length} Meldungen)`, r.status === 0 && ausgabe.includes('Prüfungen abgeholt'), ausgabe.slice(-400))
    const text = readFileSync(join(tmp, 'data/dub-confirmed.yaml'), 'utf8')
    const liegen = join(tmp, 'data/meldungen-liegen.json')
    const verworfen = existsSync(liegen) ? (JSON.parse(readFileSync(liegen, 'utf8')) as { verworfen: { id: number; grund: string }[] }).verworfen : []
    return { ausgabe, belege: (yaml.load(text) as Beleg[]).slice(1), verworfen }
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

console.log('\nJe Quelle des Besitzes ein Fall')
const a = lauf([meldung(1, 'B0SPERRE01'), meldung(2, 'B0SPERRE02'), meldung(3, 'B0SPERRE03'), meldung(4, 'B0SPERRE05', { staffel: null }), meldung(5, 'B0SPERRE09')])
const an = (seite: string) => a.belege.filter((b) => b.url === detail(seite))
for (const [seite, id, quelle] of [['B0SPERRE02', 900301, 'Handbeleg'], ['B0SPERRE03', 900302, 'Zuordnung der Rohfolgen'], ['B0SPERRE05', 900302, 'Weg in der Schreibweise /dp/']] as const) {
  pruefe(`${seite}: Sperre an ${id} (${quelle})`, an(seite).length === 1 && an(seite)[0]!.anilistId === id && an(seite)[0]!.staffelseiteGesperrt === true, an(seite))
}
pruefe('B0SPERRE01 gehört zwei Titeln (Weg und Zuordnung): beide bekommen die Sperre', an('B0SPERRE01').map((b) => b.anilistId).sort().join() === '900301,900302', an('B0SPERRE01'))
pruefe('keine Zeile trägt `available` oder `dub`', a.belege.length === 5 && a.belege.every((b) => b.available === undefined && b.dub === undefined), a.belege)
pruefe('Staffelnummer und Tag der Meldung stehen dabei, ohne Nummer fehlt das Feld', an('B0SPERRE02')[0]?.staffel === 5 && String(an('B0SPERRE02')[0]?.checkedAt) === '2026-12-27' && an('B0SPERRE05')[0]?.staffel === undefined, an('B0SPERRE02'))
pruefe('Seite ohne Titel: verworfen mit Grund, kein Beleg über den Namen geraten', a.verworfen.length === 1 && a.verworfen[0]!.id === 960005 && a.verworfen[0]!.grund.includes('gehört zu keinem Titel') && !an('B0SPERRE09').length, a.verworfen)
pruefe('der Lauf zählt: 5 gemeldet, 5 Belege, 1 verworfen', a.ausgabe.includes('5 gesperrte Staffelseite(n) gemeldet: 5 Beleg(e), 1 ohne Titel verworfen'), a.ausgabe.slice(-400))
pruefe('Schlusszeile zählt die Belege mit, alle fünf Meldungen werden abgehakt', a.ausgabe.includes('5 Einträge geschrieben') && a.ausgabe.includes('5 Meldungen werden nach dem Commit abgehakt'), a.ausgabe.slice(-400))

console.log('\nAuftrag mit gti: geöffnet wird eine andere Kennung, die Seite führt keine Folgen')
/* Wortlaut der Notiz wie `extension/prime-meldung-koerper.js` sie für eine belegt leere Seite der Prüfliste baut. */
const LEER = { url: GTI, titel_id: 900303, titel: 'Gtiprobe', staffel: 1, notiz: 'Amazon-Seite B0SPERRE08: nur 0 von null Folgen geladen — Rest ungeprüft, Abos: keine Angabe, nur-staffelseite=1, ohne-folgen=1, zugang=abo' }
const gti = lauf([meldung(6, 'B0SPERRE08', LEER)])
pruefe('die Sperre steht an der Adresse des Auftrags, mit dem ganzen Vermerk', gti.belege.length === 1 && gti.belege[0]!.anilistId === 900303 && gti.belege[0]!.url === GTI && gti.belege[0]!.staffelseiteGesperrt === true && gti.belege[0]!.note === LEER.notiz, gti.belege)
const gesucht = (belege: Beleg[], url = GTI) => titelMitLeererSeite([titel(900303, 'Gtiprobe', url)], new Map([[900303, belege]]), () => false).length
pruefe('aus genau diesem Beleg wird ein Suchauftrag, auch solange der Weg noch im Bestand steht', gesucht(gti.belege) === 1 && gesucht(gti.belege, detail('B0SPERRE07')) === 0)
pruefe('zwei gti-Adressen sind zwei Seiten', gesucht(gti.belege, GTI.replace('1111', '9999')) === 0)
const fremd = lauf([meldung(7, 'B0SPERRE08', { ...LEER, titel_id: null }), meldung(8, 'B0SPERRE08', { ...LEER, titel_id: 900301 })])
pruefe('ohne Titel des Auftrags oder mit einem, dem die Adresse nicht gehört: verworfen', fremd.belege.length === 0 && fremd.verworfen.length === 2, fremd.belege)
const roh = lauf([meldung(10, 'B0SPERRE08', { ...LEER, url: `${GTI}&x: y # dub: true` }), meldung(11, 'B0SPERRE08', { ...LEER, url: `${detail('B0SPERRE02')}?a: b`, titel_id: 900301 })])
pruefe('Sonderzeichen in der gemeldeten Adresse: geschrieben wird unsere (Weg oder Handbeleg)', roh.belege.map((b) => b.url).join(' ') === `${GTI} ${detail('B0SPERRE02')}`, roh.belege)
const eigene = lauf([meldung(9, 'B0SPERRE05', { url: 'https://www.amazon.de/dp/B0SPERRE05', titel_id: 900302 })])
pruefe('Auftrag und Seite sind dieselbe Adresse: kein zweiter Beleg', eigene.belege.filter((b) => b.anilistId === 900302).length === 1, eigene.belege)

console.log('\nGegenfälle')
const ohne = lauf([meldung(1, 'B0SPERRE01', {}, '')])
pruefe('dasselbe „weg“ ohne das Zeichen verneint weiter den Weg (`available: false`)', ohne.belege.length === 1 && ohne.belege[0]!.available === false && ohne.belege[0]!.staffelseiteGesperrt === undefined, ohne.belege)
const deutsch = lauf([meldung(1, 'B0SPERRE01', { sprachen: '["Deutsch"]' })])
pruefe('das Zeichen mit deutscher Tonspur widerspricht sich: kein Beleg, die Meldung bleibt liegen', deutsch.belege.length === 0 && deutsch.ausgabe.includes('Meldung bleibt liegen'), deutsch.belege)
const dub = lauf([meldung(1, 'B0SPERRE01', { befund: 'dub', sprachen: '["Deutsch"]', folgen: 20 })])
pruefe('das Zeichen an einem „deutsch“ gilt nicht: üblicher Beleg', dub.belege.length === 1 && dub.belege[0]!.dub === true && dub.belege[0]!.staffelseiteGesperrt === undefined, dub.belege)
const trocken = lauf([meldung(1, 'B0SPERRE02')], ['--trocken'])
pruefe('Trockenlauf: zeigt die Zeile und schreibt nichts', trocken.belege.length === 0 && trocken.ausgabe.includes('staffelseiteGesperrt: true'), trocken.belege)

console.log(verletzt ? `\n${verletzt} Zusicherung(en) verletzt.` : '\ncheck-fetch-pruefungen-staffelseite: Sperre je Seite an ihren Titeln, sonst alles wie bisher.')
process.exit(verletzt ? 1 : 0)
