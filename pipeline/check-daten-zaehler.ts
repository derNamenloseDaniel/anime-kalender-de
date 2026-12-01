/**
 * Zusicherung für die Daten-Zähler (`lib/daten-zaehler.ts`): Treffer und Nicht-Treffer je Zähler aus festen Fixtures, die Ratsche (`zaehlerZeilen`)
 * und der Bestandswächter als eigener Prozess gegen einen Wegwerf-Ordner (`AK_ROOT`).
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { istSuchAdresse, zaehlerZeilen, zaehleTitel, type GrenzenStand, type TitelKurz } from './lib/daten-zaehler.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const NF = 'https://www.netflix.com/title/81398721'
const NF2 = 'https://www.netflix.com/title/70136120'
const PRIME = 'https://watch.amazon.de/detail?gti=amzn1.dv.gti.26e4fe65-ab18-48ea-8cab-cec0372c2a74'
const SUCHE_AMZ = 'https://www.amazon.de/s?k=Chrono%20Crusade&i=instant-video'
const SUCHE_JOYN = 'https://www.joyn.de/suche?search=Eyeshield'
const ADN_STAFFEL = 'https://animationdigitalnetwork.com/de/video/190-gunslinger-girl?s=1'

console.log('\nSuchadresse erkannt:')
pruefe('Amazon-Suche', istSuchAdresse(SUCHE_AMZ))
pruefe('Joyn-Suche', istSuchAdresse(SUCHE_JOYN))
pruefe('YouTube-Suche', istSuchAdresse('https://www.youtube.com/results?search_query=Digimon'))
pruefe('Pfad /results allein', istSuchAdresse('https://video.example/results'))
pruefe('Pfad /search allein', istSuchAdresse('https://video.example/search'))
pruefe('Pfad /suche allein', istSuchAdresse('https://video.example/suche'))
pruefe('Parameter search_query allein', istSuchAdresse('https://video.example/x?search_query=a'))
pruefe('Parameter search allein', istSuchAdresse('https://video.example/x?search=a'))
pruefe('Parameter q allein', istSuchAdresse('https://video.example/x?q=a'))
pruefe('Parameter query allein', istSuchAdresse('https://video.example/x?query=a'))
pruefe('Suchwort im Titelpfad (/searchlight-serie) ist keine Suche', !istSuchAdresse('https://video.example/serie/searchlight'))
pruefe('Netflix-Titelseite ist keine Suche', !istSuchAdresse(NF))
pruefe('Amazon-Detailseite ist keine Suche', !istSuchAdresse(PRIME))
pruefe('ADN-Seite mit Staffel-Parameter ?s=1 ist keine Suche', !istSuchAdresse(ADN_STAFFEL))

console.log('\nGleiche Adresse bei mehreren Pillen:')
const doppelt: TitelKurz[] = [
  { id: 1, streams: [{ url: NF }, { url: NF }] },
  { id: 2, streams: [{ url: PRIME }, { url: NF2 }, { url: PRIME }] },
]
const sauber: TitelKurz[] = [
  { id: 3, streams: [{ url: NF }, { url: NF2 }] },
  { id: 4, streams: [{ url: NF }] },
  { id: 5 },
]
const teile: TitelKurz[] = [
  { id: 6, streams: [{ url: NF, teilBereich: { von: 1, bis: 10 } }, { url: NF, teilBereich: { von: 11, bis: 18 } }] },
  { id: 7, streams: [{ url: NF, teilBereich: { von: 1, bis: 10 } }, { url: NF, teilBereich: { von: 1, bis: 10 } }] },
  { id: 8, streams: [{ url: NF, teilBereich: { von: 1, bis: 10 } }, { url: NF, teilBereich: { von: 5, bis: 10 } }] },
  { id: 9, streams: [{}, {}] },
  { id: 15, streams: [{ url: NF, teilBereich: { von: 1, bis: 10 } }, { url: NF, teilBereich: { von: 1, bis: 20 } }] },
]
pruefe('zwei Titel mit doppelter Adresse (auch nicht benachbart) werden gezählt', zaehleTitel(doppelt).gleicheAdresse.join() === '1,2', zaehleTitel(doppelt).gleicheAdresse)
pruefe('verschiedene Adressen, ein Weg, keine Wege: kein Treffer', zaehleTitel(sauber).gleicheAdresse.length === 0)
pruefe('Teile derselben Seite mit verschiedenem Bereich (nur bis, nur von, beide) und Wege ohne Adresse zählen nicht, gleicher Bereich zählt', zaehleTitel(teile).gleicheAdresse.join() === '7', zaehleTitel(teile).gleicheAdresse)
pruefe('dieselbe Adresse in zwei Titeln ist kein Fall dieses Zählers', zaehleTitel([sauber[0]!, sauber[1]!]).gleicheAdresse.length === 0)

console.log('\nSuchadresse statt Titelseite:')
const suchTitel: TitelKurz[] = [
  { id: 10, streams: [{ url: SUCHE_JOYN }, { url: NF }] },
  { id: 11, streams: [{ url: NF }], watchLinks: [{ url: SUCHE_AMZ, kind: 'stream' }] },
]
const keineSuche: TitelKurz[] = [
  { id: 12, streams: [{ url: NF }, { url: ADN_STAFFEL }] },
  { id: 13, streams: [{ url: PRIME }], watchLinks: [{ url: SUCHE_AMZ, kind: 'buy' }] },
  { id: 14, streams: [{}], watchLinks: [{ kind: 'stream' }] },
]
pruefe('Suche an einer Pille und an einem Stream-Weg: beide Titel', zaehleTitel(suchTitel).suchAdresse.join() === '10,11', zaehleTitel(suchTitel).suchAdresse)
pruefe('Titelseiten und eine Disc-Suche (kind buy) zählen nicht', zaehleTitel(keineSuche).suchAdresse.length === 0, zaehleTitel(keineSuche).suchAdresse)

console.log('\nDeutsch nur angenommen:')
const angenommen: TitelKurz[] = [
  { id: 20, streams: [{ url: NF, dub: true }, { url: 'https://www.joyn.de/serien/x', dub: true, dubAbgeleitet: 'joyn-pauschal' }] },
  { id: 21, streams: [{ url: PRIME, dub: true, dubAbgeleitet: 'kanal-erbt' }] },
]
const belegt: TitelKurz[] = [
  { id: 22, streams: [{ url: NF, dub: true }] },
  { id: 23, streams: [{ url: NF2, dub: false, dubAbgeleitet: 'joyn-pauschal' }] },
  { id: 24, streams: [{ url: PRIME }] },
  { id: 25, streams: [{ url: PRIME, dubAbgeleitet: 'kanal-erbt' }] },
]
pruefe('dub true mit dubAbgeleitet: beide Titel, auch neben einem belegten Weg', zaehleTitel(angenommen).deutschAngenommen.join() === '20,21', zaehleTitel(angenommen).deutschAngenommen)
pruefe('belegtes Ja, Nein mit Marke, Marke ohne Ja und Weg ohne Angabe zählen nicht', zaehleTitel(belegt).deutschAngenommen.length === 0, zaehleTitel(belegt).deutschAngenommen)

console.log('\nRatsche:')
const grenzen = (g: number, s: number, d: number): GrenzenStand => ({ stand: '2026-12-01', hoechstens: { gleicheAdresse: g, suchAdresse: s, deutschAngenommen: d } })
const fund = { gleicheAdresse: [1, 2], suchAdresse: [10], deutschAngenommen: [20, 21] }
pruefe('an der Grenze: keine Zeile', zaehlerZeilen(fund, grenzen(2, 1, 2)).length === 0)
const ueber = zaehlerZeilen(fund, grenzen(1, 1, 2))
pruefe('eins über der Grenze: eine Zeile mit allen Kennungen', ueber.length === 1 && ueber[0]!.includes('gleicheAdresse: 2 Titel, mehr als die Grenze 1') && ueber[0]!.endsWith('Kennungen: 1, 2'), ueber)
const ueberSuche = zaehlerZeilen(fund, grenzen(2, 0, 2))
pruefe('Grenze 0 mit einem Treffer ist darüber', ueberSuche.length === 1 && ueberSuche[0]!.includes('suchAdresse: 1 Titel, mehr als die Grenze 0'), ueberSuche)
const unter = zaehlerZeilen(fund, grenzen(2, 1, 5))
pruefe('Bestand unter der Grenze: Hinweis auf die neue Grenze', unter.length === 1 && unter[0]!.includes('deutschAngenommen: 2 Titel liegen unter der Grenze 5') && unter[0]!.endsWith('auf 2 senken'), unter)
pruefe('zwei Zähler über der Grenze: zwei Zeilen', zaehlerZeilen(fund, grenzen(0, 0, 2)).length === 2)

console.log('\nBestandswächter als Prozess:')
const skript = fileURLToPath(new URL('./check-daten-zaehler-bestand.ts', import.meta.url))
function lauf(titles: unknown, cartoons: unknown, grenze: unknown): { code: number | null; ausgabe: string } {
  const w = mkdtempSync(join(tmpdir(), 'daten-zaehler-'))
  try {
    mkdirSync(join(w, 'tools'))
    mkdirSync(join(w, 'public', 'data'), { recursive: true })
    if (titles !== undefined) writeFileSync(join(w, 'public', 'data', 'titles.json'), JSON.stringify(titles))
    if (cartoons !== undefined) writeFileSync(join(w, 'public', 'data', 'cartoons.json'), JSON.stringify(cartoons))
    if (grenze !== undefined) writeFileSync(join(w, 'tools', 'daten-zaehler-grenzen.json'), JSON.stringify(grenze))
    const r = spawnSync(process.execPath, ['--import', 'tsx', skript], { env: { ...process.env, AK_ROOT: w }, encoding: 'utf8', timeout: 60_000, windowsHide: true })
    return { code: r.status, ausgabe: `${r.stdout}${r.stderr}` }
  } finally {
    rmSync(w, { recursive: true, force: true })
  }
}
const alle = lauf([...doppelt, ...sauber], [...suchTitel, ...angenommen], grenzen(2, 2, 2))
pruefe('Fälle an der Grenze (aus titles.json und cartoons.json): Exit 0, Zählzeile, keine Warnung', alle.code === 0 && alle.ausgabe.includes('gleicheAdresse 2/2, suchAdresse 2/2, deutschAngenommen 2/2') && !alle.ausgabe.includes('WARNUNG') && alle.ausgabe.includes('VERSTÖSSE: 0'), alle)
const neu = lauf([...doppelt, ...sauber], [...suchTitel, ...angenommen], grenzen(1, 2, 2))
pruefe('Wächter: Zähler über der Grenze warnt mit Kennungen und bleibt bei Exit 0', neu.code === 0 && neu.ausgabe.includes('WARNUNG Daten-Zähler gleicheAdresse: 2 Titel, mehr als die Grenze 1') && neu.ausgabe.includes('Kennungen: 1, 2'), neu)
const leer = lauf([], [], grenzen(2, 2, 2))
pruefe('Wächter: keine Titel gelesen warnt, statt grün zu zählen', leer.code === 0 && leer.ausgabe.includes('WARNUNG Daten-Zähler: keine Titel') && !leer.ausgabe.includes('0/2'), leer)
const ohneDatei = lauf(undefined, undefined, grenzen(2, 2, 2))
pruefe('Wächter: fehlende Dateien warnen ebenso', ohneDatei.code === 0 && ohneDatei.ausgabe.includes('WARNUNG Daten-Zähler: keine Titel'), ohneDatei)
const ohneGrenze = lauf(doppelt, sauber, undefined)
pruefe('Wächter: fehlende Grenzdatei warnt', ohneGrenze.code === 0 && ohneGrenze.ausgabe.includes('daten-zaehler-grenzen.json fehlt'), ohneGrenze)
const nurCartoons = lauf([], suchTitel, grenzen(0, 1, 0))
pruefe('Wächter: auch cartoons.json allein wird gezählt', nurCartoons.ausgabe.includes('suchAdresse 2/1') && nurCartoons.ausgabe.includes('mehr als die Grenze 1'), nurCartoons)

if (verletzt) {
  console.error(`\n${verletzt} Prüfung(en) verletzt`)
  process.exit(1)
}
console.log('\nDaten-Zähler: alles ok')
