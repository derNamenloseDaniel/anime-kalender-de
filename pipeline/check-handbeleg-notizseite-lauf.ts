/**
 * Prozesstest zu `check-handbeleg-notizseite-bestand.ts` (02.11.2026): das echte Skript läuft in einem Wegwerf-Ordner mit
 * kleinem Bestand. Belegt die Verdrahtung (Bestand lesen, Altfall-Ratsche, Exit-Code), nicht nur die Funktion dahinter.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

let fehler = 0
let faelle = 0
function pruefe(name: string, ok: boolean, ist?: unknown): void {
  faelle++
  if (ok) return
  fehler++
  console.error(`FEHLER: ${name}`, ist === undefined ? '' : JSON.stringify(ist))
}

const tsx = resolve('node_modules/tsx/dist/cli.mjs')
const skript = resolve('pipeline/check-handbeleg-notizseite-bestand.ts')
const weg = (asin: string) => ({ platform: 'primevideo', url: `https://www.amazon.de/gp/video/detail/${asin}` })
const block = (id: number, asin: string) =>
  `- anilistId: ${id}\n  title: "T${id}"\n  platform: primevideo\n  url: https://www.amazon.de/gp/video/detail/${asin}\n  dub: true\n`

function lauf(titel: object[], yamlText: string, altfaelle: string[] = [], meta?: object, gti: object = {}): { status: number | null; aus: string } {
  const wurzel = mkdtempSync(join(tmpdir(), 'notizseite-'))
  try {
    mkdirSync(join(wurzel, 'public/data'), { recursive: true })
    mkdirSync(join(wurzel, 'data'), { recursive: true })
    writeFileSync(join(wurzel, 'public/data/titles.json'), JSON.stringify(titel))
    if (meta) writeFileSync(join(wurzel, 'public/data/meta.json'), JSON.stringify(meta))
    writeFileSync(join(wurzel, 'data/prime-zugeordnet.json'), '{}')
    writeFileSync(join(wurzel, 'data/amazon-gti-belegt.json'), JSON.stringify(gti))
    writeFileSync(join(wurzel, 'data/dub-confirmed.yaml'), yamlText)
    const r = spawnSync(process.execPath, [tsx, skript], { cwd: wurzel, encoding: 'utf8', timeout: 60000, windowsHide: true, env: { ...process.env, AK_NOTIZSEITE_ALTFAELLE: JSON.stringify(altfaelle) } })
    return { status: r.status, aus: `${r.stdout}${r.stderr}` }
  } finally {
    rmSync(wurzel, { recursive: true, force: true })
  }
}

const altfall = lauf([{ id: 900013, streams: [weg('B09JV7CC61')] }], block(900012, 'B09JV7CC61'), ['900012@B09JV7CC61'])
pruefe('Fixture-Altfall in der Ratsche: Exit 0 und Zähler', altfall.status === 0 && /1 Treffer, davon 1 Altfälle/.test(altfall.aus), altfall)

const neu = lauf([{ id: 900011, streams: [weg('B0NEU00001')] }], block(900010, 'B0NEU00001'))
pruefe('Neuer Treffer: Exit 1 mit Schlüssel im Text', neu.status === 1 && neu.aus.includes('900010@B0NEU00001'), neu)

const gleicheGti = { 'amazon:b0neu00001': 'amzn1.dv.gti.a', 'amazon:b0neu00002': 'amzn1.dv.gti.a' }
const zweiteSeite = lauf([{ id: 900011, streams: [weg('B0NEU00001')] }, { id: 900010, streams: [weg('B0NEU00002')] }], block(900010, 'B0NEU00001'), [], undefined, gleicheGti)
pruefe('Zweite Seite derselben Ausgabe (gleiche gti): Exit 0, kein Treffer', zweiteSeite.status === 0 && /0 Treffer/.test(zweiteSeite.aus), zweiteSeite)

const sauber = lauf([{ id: 900011, streams: [weg('B0NEU00001')] }], block(900011, 'B0NEU00001'), ['900099@B0ALT00001'])
pruefe('Eigene Seite: Exit 0, kein Treffer, Altfall-Warnung', sauber.status === 0 && /0 Treffer/.test(sauber.aus) && sauber.aus.includes('⚠ WARNUNG'), sauber)

pruefe('Schlusszeile VERSTÖSSE: Altfall 0', /^VERSTÖSSE: 0$/m.test(altfall.aus), altfall)
pruefe('Schlusszeile VERSTÖSSE: ein neuer Treffer 1', /^VERSTÖSSE: 1$/m.test(neu.aus), neu)
pruefe('Schlusszeile VERSTÖSSE: sauber 0', /^VERSTÖSSE: 0$/m.test(sauber.aus), sauber)

// Quarantäne (13.12.2026): Titel 900010 ist in meta.json zurückgestellt, sein Block bleibt in den Belegen: kein zweiter roter Lauf.
const zurueck = lauf([{ id: 900011, streams: [weg('B0NEU00001')] }], block(900010, 'B0NEU00001'), [], { quarantaene: [{ titleId: 900010, releases: [] }] })
pruefe('Zurückgestellter Titel: Exit 0, Treffer zurückgestellt statt offen', zurueck.status === 0 && /0 offen/.test(zurueck.aus) && zurueck.aus.includes('zurückgestellt: 900010@B0NEU00001'), zurueck)
const andere = lauf([{ id: 900011, streams: [weg('B0NEU00001')] }], block(900010, 'B0NEU00001'), [], { quarantaene: [{ titleId: 900099, releases: [] }] })
pruefe('Anderer Titel zurückgestellt: der Treffer bleibt rot', andere.status === 1, andere)

// Staffelseite (14.12.2026, Issue 4420): zwei Blöcke messen dieselbe Seite, nur ein Titel steht im Bestand (der andere ist in Quarantäne).
const gemessenBlock = (id: number, asin: string) => `${block(id, asin)}  kanalMessung: ja\n`
const staffel = lauf([{ id: 900021, streams: [weg('B0STAFFEL1')] }], gemessenBlock(900020, 'B0STAFFEL1') + gemessenBlock(900021, 'B0STAFFEL1'))
pruefe('Staffelseite: zwei gemessene Blöcke, ein Titel im Bestand: Exit 0, kein Treffer', staffel.status === 0 && /0 Treffer/.test(staffel.aus), staffel)
const einzel = lauf([{ id: 900021, streams: [weg('B0STAFFEL1')] }], gemessenBlock(900020, 'B0STAFFEL1'))
pruefe('Staffelseite: nur ein gemessener Fremdblock bleibt rot', einzel.status === 1 && einzel.aus.includes('900020@B0STAFFEL1'), einzel)

if (fehler) process.exit(1)
console.log(`check-handbeleg-notizseite-lauf: ${faelle} Fälle grün, Skript, Ratsche und Exit-Code laufen als Prozess.`)
