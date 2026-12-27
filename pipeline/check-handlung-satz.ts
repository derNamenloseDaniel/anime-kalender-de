/**
 * Zusicherungen zur Ein-Satz-Handlung (`data/curated/ein-satz-handlung/`, 26.11.2026): Lader über alle Teil-Dateien, Strukturprüfung (Länge, doppelte Kennung über Dateien),
 * Bauphase (`satz` neben `de`/`en`), Bestandsprüfung (Titel, Satz ≠ Titel, 5-Wort-Nähe). Läuft in `check:logic`; die echten Dateien gegen den Bestand hält `check-handlung-satz-bestand.ts`.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { HANDLUNG_SATZ_ORDNER, kennungAusFehler, ladeSaetze, satzBestandFehler, satzDateiFehler, SATZ_MAX, teilDateien } from './lib/handlung-satz.ts'
import { ergaenzeCartoonSaetze, ergaenzeSaetze } from './bau/handlung-satz-einbinden.ts'
import { handlungsSatz } from './lib/handlung-ausliefern.ts'
import { type SynopsisEintrag } from './bau/13-1-anreichern.ts'
import { liesMarken } from '../tools/quarantaene.mjs'

let fehler = 0
function pruefe(name: string, ok: boolean, info = ''): void {
  if (!ok) {
    fehler++
    console.error(`FEHLER: ${name} ${info}`)
  }
}

const ordner = mkdtempSync(join(tmpdir(), 'ein-satz-'))
try {
  writeFileSync(join(ordner, 'teil-01.yaml'), `- id: 1\n  satz: Ein Junge sucht seinen Vater.\n  quellen: [Wikipedia, aniSearch]\n  geprueftAm: 2026-11-26\n- id: 2\n  satz: Eine Reihe um zwei Rivalen.\n  quellen: [aniSearch]\n  geprueftAm: 2026-11-26\n  umfang: reihe\n`)
  writeFileSync(join(ordner, 'teil-02.yaml'), `- id: 1\n  satz: Doppelt vergeben.\n  quellen: [Wikipedia]\n  geprueftAm: 2026-11-26\n- id: 3\n  satz: ${'x'.repeat(SATZ_MAX + 1)}\n  quellen: [Wikipedia]\n  geprueftAm: 2026-11-26\n`)
  const dateien = ladeSaetze(ordner)
  pruefe('Lader: liest beide Teil-Dateien, sortiert', dateien.map((d) => d.datei).join() === 'teil-01.yaml,teil-02.yaml' && dateien[0]!.eintraege.length === 2)
  const f = satzDateiFehler(dateien)
  pruefe('Struktur: doppelte Kennung über zwei Dateien wird genannt', f.some((z) => z.startsWith('teil-02.yaml Titel 1') && z.includes('doppelt') && z.includes('teil-01.yaml')), f.join('; '))
  pruefe('Struktur: zu langer Satz wird gemeldet', f.some((z) => z.includes('Titel 3') && z.includes('Zeichen')), f.join('; '))
  pruefe('Struktur: sonst nichts', f.length === 2, f.join('; '))
  pruefe('Struktur: genau die Obergrenze ist erlaubt', satzDateiFehler([{ datei: 'a', eintraege: [{ id: 1, satz: 'y'.repeat(SATZ_MAX), quellen: ['Wikipedia'], geprueftAm: '2026-11-26' }] }]).length === 0)
  pruefe('Struktur: Quellen, Datum und Umfang sind Pflicht', satzDateiFehler([{ datei: 'a', eintraege: [{ id: 1, satz: 's', quellen: [], geprueftAm: 'gestern', umfang: 'staffel' as never }] }]).length === 3)
  pruefe('Lader: fehlender Ordner ist leer', ladeSaetze(join(ordner, 'gibt-es-nicht')).length === 0)

  /* Ein wörtlich gleicher Satz passt höchstens zu einem Teil (87482/87483, 26.12.2026); mit `umfang: reihe` zeigt ihn die Seite nicht. */
  const gleich = (...umfang: ('reihe' | undefined)[]) => satzDateiFehler([{ datei: 'a', eintraege: umfang.map((u, i) => ({ id: i + 11, satz: i % 2 ? 'Derselbe Satz. ' : 'Derselbe Satz.', quellen: ['x'], geprueftAm: '2026-12-26', ...(u && { umfang: u }) })) }])
  pruefe('Struktur: derselbe Satz bei drei Titeln wird beim zweiten und dritten gemeldet', gleich(undefined, undefined, undefined).map((z) => /Titel (\d+): gleicher Satz wie Titel 11/.exec(z)?.[1]).join() === '12,13', gleich(undefined, undefined, undefined).join('; '))
  pruefe('Struktur: gilt er nur für einen Titel und sonst für die Reihe, ist es in Ordnung', gleich('reihe', undefined, 'reihe').length === 0 && gleich(undefined, 'reihe').length === 0 && gleich('reihe', 'reihe').length === 0)

  /* Bau: nur die ersten Einträge ohne Fehler; Reihe wird gekennzeichnet, de/en bleiben. */
  const gut = [dateien[0]!]
  const syn: Record<number, SynopsisEintrag> = { 1: { de: 'Text', en: 'Text en' } }
  const n = ergaenzeSaetze(syn, new Set([1]), gut)
  pruefe('Bau: eingebunden wird nur ein bekannter Titel (Zähler)', n === 1)
  pruefe('Bau: satz steht neben de und en', syn[1]!.satz === 'Ein Junge sucht seinen Vater.' && syn[1]!.de === 'Text' && syn[1]!.en === 'Text en')
  pruefe('Bau: unbekannter Titel bekommt keinen Eintrag', syn[2] === undefined)
  const syn2: Record<number, SynopsisEintrag> = {}
  ergaenzeSaetze(syn2, new Set([1, 2]), gut)
  pruefe('Bau: Titel ohne Synopse bekommt einen Eintrag, Reihe ist gekennzeichnet', syn2[1]!.satz !== undefined && !syn2[1]!.satzReihe && syn2[2]!.satzReihe === true)
  pruefe('Seite: der Satz zum Titel zählt, der zur Reihe nicht, ohne Eintrag keiner', handlungsSatz(syn2[1]) === 'Ein Junge sucht seinen Vater.' && handlungsSatz(syn2[2]) === undefined && handlungsSatz(undefined) === undefined)
  let geworfen = false
  try {
    ergaenzeSaetze({}, new Set([1, 3]), dateien)
  } catch {
    geworfen = true
  }
  pruefe('Bau: eine fehlerhafte Datei bricht den Bau ab', geworfen)

  /* Cartoons (negative Kennung): erlaubt, 0 und Brüche nicht; `umfang` nur bei Anime. */
  const satz = (id: number, mehr: Record<string, unknown> = {}) => ({ id, satz: ` Satz zu ${id}. `, quellen: ['tmdb'], geprueftAm: '2026-12-26', ...mehr })
  const alsDatei = (...eintraege: ReturnType<typeof satz>[]) => [{ datei: 'cartoons-01.yaml', eintraege }]
  const struktur = (...eintraege: ReturnType<typeof satz>[]) => satzDateiFehler(alsDatei(...eintraege))
  pruefe('Struktur: eine Cartoon-Kennung ist erlaubt', struktur(satz(-900456), satz(-900001)).length === 0, struktur(satz(-900456), satz(-900001)).join('; '))
  for (const id of [0, -1.5]) pruefe(`Struktur: ${id} ist keine Kennung`, struktur(satz(id)).join().includes('keine Titel-Kennung'), struktur(satz(id)).join('; '))
  pruefe('Struktur: doppelte Cartoon-Kennung wird genannt', struktur(satz(-900456), satz(-900456)).join().includes('doppelt vergeben'))
  pruefe('Struktur: umfang reihe nur bei Anime', struktur(satz(-900456, { umfang: 'reihe' })).join().includes('nur bei Anime') && struktur(satz(900456, { umfang: 'reihe' })).length === 0 && struktur(satz(0, { umfang: 'reihe' })).length === 1)

  /* Bau: Anime und Cartoons haben je einen eigenen Weg, keiner nimmt oder bemängelt die Sätze des anderen. */
  const gemischt = alsDatei(satz(900456), satz(-900456), satz(-900999))
  const synCartoon: Record<number, SynopsisEintrag> = { [-900001]: { de: 'Text A' }, [-900456]: { de: 'Text B' } }
  pruefe('Bau: nur der bekannte Cartoon zählt', ergaenzeCartoonSaetze(synCartoon, new Set([-900001, -900456, -900457, 900456]), gemischt) === 1)
  pruefe('Bau: der Satz steht getrimmt am richtigen Cartoon, der TMDB-Text bleibt', JSON.stringify(synCartoon) === JSON.stringify({ [-900001]: { de: 'Text A' }, [-900456]: { de: 'Text B', satz: 'Satz zu -900456.' } }), JSON.stringify(synCartoon))
  const synAnime: Record<number, SynopsisEintrag> = {}
  pruefe('Bau: der Anime-Weg lässt Cartoons liegen', ergaenzeSaetze(synAnime, new Set([900456, -900456]), gemischt) === 1 && Object.keys(synAnime).join() === '900456')
  let cartoonGeworfen = false
  try {
    ergaenzeCartoonSaetze({}, new Set([-900456]), alsDatei(satz(-900456, { quellen: [] })))
  } catch {
    cartoonGeworfen = true
  }
  pruefe('Bau: eine fehlerhafte Datei bricht auch den Cartoon-Weg ab', cartoonGeworfen)
  const fremd = satzBestandFehler(alsDatei(satz(-900999)), new Map([[900999, ['Anime']]]), () => [])
  pruefe('Bestand: unbekannter Cartoon bleibt ein Fehler, seine Kennung bleibt negativ', fremd.length === 1 && fremd[0]!.endsWith('Titel nicht im Bestand') && kennungAusFehler(fremd[0]!) === -900999, fremd.join('; '))

  /* Bestand: Titel fehlt, Satz = Titel, 5 gleiche Wörter mit einem ausgelieferten Text. */
  const titel = new Map([[1, ['Titel Eins']], [2, ['Reihe', 'Eine Reihe um zwei Rivalen']], [4, ['Vier']]])
  const texte = (id: number) => (id === 4 ? [{ name: 'de', text: 'Der Held zieht aus um die Welt zu retten und findet Freunde' }] : [])
  const eintraege = [
    { id: 1, satz: 'Kein Titel, kein Text.', quellen: ['x'], geprueftAm: '2026-11-26' },
    { id: 2, satz: 'Eine Reihe um zwei Rivalen', quellen: ['x'], geprueftAm: '2026-11-26' },
    { id: 3, satz: 'Unbekannt.', quellen: ['x'], geprueftAm: '2026-11-26' },
    { id: 4, satz: 'Er zieht aus um die Welt zu retten.', quellen: ['x'], geprueftAm: '2026-11-26' },
  ]
  const b = satzBestandFehler([{ datei: 'a', eintraege }], titel, texte)
  pruefe('Bestand: Satz gleich Titel, fehlender Titel und Nähe werden gemeldet, Gutes nicht', b.length === 3 && b.some((z) => z.includes('Titel 2') && z.includes('nur der Titel')) && b.some((z) => z.includes('Titel 3') && z.includes('nicht im Bestand')) && b.some((z) => z.includes('Titel 4') && z.includes('gleich mit de')), b.join('; '))
} finally {
  rmSync(ordner, { recursive: true, force: true })
}

/* Reihenfolge der Teil-Dateien: unsortierte Namen kommen sortiert heraus, Fremdes fällt weg. */
pruefe('Lader: Teil-Dateien in fester Reihenfolge', teilDateien(['teil-02.yaml', 'x.txt', 'teil-01.yaml']).join() === 'teil-01.yaml,teil-02.yaml')

/* Verdrahtung: die Bauphase ruft die Einbindung für alle ausgelieferten und verschobenen Titel auf. */
pruefe('Verdrahtung: 13-schreiben.ts bindet die Sätze für slim und verschoben ein', /ergaenzeSaetze\(synopses, new Set\(\[\.\.\.slim, \.\.\.verschoben\]\.map\(\(t\) => t\.id\)\)\)/.test(readFileSync(new URL('./bau/13-schreiben.ts', import.meta.url), 'utf8')))

/* Ausgang des Bestandswächters: Befund → Exit 1 mit Schlusszeile, sauber → Exit 0 (Kulisse über AK_ROOT). */
const LOKAL = { CI: '', GITHUB_EVENT_NAME: '' }
const PR = { CI: 'true', GITHUB_EVENT_NAME: 'pull_request' }
const DATENLAUF = { CI: 'true', GITHUB_EVENT_NAME: 'workflow_dispatch' }
function bestandLauf(satz: string, id = 1, umgebung: Record<string, string> = LOKAL): { status: number | null; aus: string } {
  const kulisse = mkdtempSync(join(tmpdir(), 'satz-bestand-'))
  try {
    for (const d of ['public/data/synopses', HANDLUNG_SATZ_ORDNER]) mkdirSync(join(kulisse, d), { recursive: true })
    writeFileSync(join(kulisse, 'public/data/titles.json'), JSON.stringify([{ id: 1, titleDe: 'Titel Eins' }]))
    writeFileSync(join(kulisse, 'public/data/ohne-synchro.json'), '[]')
    writeFileSync(join(kulisse, 'public/data/synopses/1.json'), '{"1":{"de":"Eine Katze zieht jeden Abend durch die engen Gassen der Altstadt."}}')
    writeFileSync(join(kulisse, 'public/data/cartoons.json'), JSON.stringify([{ id: -900001, titleEn: 'A' }, { id: -900456, titleDe: 'Titel Zwei' }, { id: -900457, titleEn: 'B' }]))
    /* 900456 % 32 = 8 */
    writeFileSync(join(kulisse, 'public/data/synopses/c8.json'), '{"-900456":{"de":"Ein Hund und seine Freunde retten jeden Tag die kleine Stadt am Meer."}}')
    /* Drei westliche Filme, der gemeinte in der Mitte; 100900002 % 32 = 2 */
    writeFileSync(join(kulisse, 'public/data/animationsfilme.json'), JSON.stringify([{ id: -100900001, titleEn: 'C' }, { id: -100900002, titleDe: 'Film Zwei' }, { id: -100900003, titleEn: 'D' }]))
    writeFileSync(join(kulisse, 'public/data/synopses/c2.json'), '{"-100900002":{"de":"Ein Junge reist heimlich in das Reich der Toten um seinen Ahnen zu finden."}}')
    writeFileSync(join(kulisse, HANDLUNG_SATZ_ORDNER, 'filme-01.yaml'), `- id: ${id}\n  satz: ${satz}\n  quellen: [aniSearch]\n  geprueftAm: 2026-11-26\n`)
    const r = spawnSync(process.execPath, ['--import', 'tsx', fileURLToPath(new URL('./check-handlung-satz-bestand.ts', import.meta.url))], { env: { ...process.env, ...umgebung, AK_ROOT: kulisse }, encoding: 'utf8', timeout: 60000 })
    return { status: r.status, aus: `${r.stdout}${r.stderr}` }
  } finally {
    rmSync(kulisse, { recursive: true, force: true })
  }
}
const sauber = bestandLauf('Ein Junge sucht seinen Vater.')
pruefe('Bestandswächter: ohne Befund Exit 0 und Schlusszeile 0', sauber.status === 0 && /^VERSTÖSSE: 0$/m.test(sauber.aus), `${sauber.status} ${sauber.aus.slice(-200)}`)
const befund = bestandLauf('Titel Eins')
pruefe('Bestandswächter: bei Befund Exit 1 und Schlusszeile 1', befund.status === 1 && /^VERSTÖSSE: 1$/m.test(befund.aus), `${befund.status} ${befund.aus.slice(-200)}`)

const nah = bestandLauf('Der Kater zieht jeden Abend durch die engen Gassen.')
pruefe('Bestandswächter: Anime-Satz zu nah am Text der Synopsen-Gruppe ist ein Verstoß', nah.status === 1 && nah.aus.includes('gleich mit de') && nah.aus.includes('"titleId":1,'), `${nah.status} ${nah.aus.slice(-300)}`)

/* Cartoons: der TMDB-Text in `synopses/c<n>.json` ist die Quelle, gegen die der Satz geprüft wird; die Marke trägt die negative Kennung. */
const cartoonSauber = bestandLauf('Ein Rudel beschützt den Hafen.', -900456)
pruefe('Bestandswächter: Cartoon mit eigenem Satz ist bekannt, ohne Befund', cartoonSauber.status === 0 && !cartoonSauber.aus.includes('WARNUNG'), `${cartoonSauber.status} ${cartoonSauber.aus.slice(-300)}`)
const NAH = 'Zwei Katzen und seine Freunde retten jeden Tag den Hafen.'
const cartoonNah = bestandLauf(NAH, -900456)
pruefe('Bestandswächter: Cartoon-Satz zu nah am TMDB-Text ist ein Verstoß mit seiner Kennung', cartoonNah.status === 1 && /^VERSTÖSSE: 1$/m.test(cartoonNah.aus) && cartoonNah.aus.includes('"titleId":-900456'), `${cartoonNah.status} ${cartoonNah.aus.slice(-300)}`)
const cartoonPr = bestandLauf(NAH, -900456, PR)
pruefe('Bestandswächter im PR: derselbe Cartoon-Satz ist ein Fehler', cartoonPr.status === 1 && /^VERSTÖSSE: 1$/m.test(cartoonPr.aus), `${cartoonPr.status} ${cartoonPr.aus.slice(-300)}`)
const cartoonDatenlauf = bestandLauf(NAH, -900456, DATENLAUF)
pruefe('Bestandswächter im Datenlauf: nur Warnung mit Kennung für den Posteingang, Exit 0', cartoonDatenlauf.status === 0 && /^VERSTÖSSE: 0$/m.test(cartoonDatenlauf.aus) && /^⚠ WARNUNG \[vorher rot\] Ein-Satz-Handlung: 1 Cartoons .*: -900456$/m.test(cartoonDatenlauf.aus), `${cartoonDatenlauf.status} ${cartoonDatenlauf.aus.slice(-400)}`)
pruefe('Bestandswächter im Datenlauf: keine Quarantäne-Marke für den Cartoon', liesMarken(cartoonDatenlauf.aus).length === 0 && liesMarken(cartoonPr.aus).length === 1, cartoonDatenlauf.aus.slice(-400))
const animeDatenlauf = bestandLauf('Der Kater zieht jeden Abend durch die engen Gassen.', 1, DATENLAUF)
pruefe('Bestandswächter im Datenlauf: ein Anime-Satz bleibt ein Verstoß mit Marke (der Bau stellt ihn zurück)', animeDatenlauf.status === 1 && liesMarken(animeDatenlauf.aus).length === 1, `${animeDatenlauf.status} ${animeDatenlauf.aus.slice(-300)}`)
const cartoonTitel = bestandLauf('Titel Zwei', -900456)
pruefe('Bestandswächter: Cartoon-Satz gleich Titel ist ein Verstoß', cartoonTitel.status === 1 && cartoonTitel.aus.includes('nur der Titel'), `${cartoonTitel.status} ${cartoonTitel.aus.slice(-300)}`)
const cartoonFremd = bestandLauf('Ein Satz ohne Titel.', -900999)
pruefe('Bestandswächter: unbekannter Cartoon wird mit seiner Kennung gewarnt', cartoonFremd.status === 0 && /WARNUNG .*: -900999$/m.test(cartoonFremd.aus), `${cartoonFremd.status} ${cartoonFremd.aus.slice(-300)}`)

const filmSauber = bestandLauf('Ein Kind sucht seine Familie bei den Verstorbenen.', -100900002)
pruefe('Bestandswächter: Film mit eigenem Satz ist bekannt, ohne Befund', filmSauber.status === 0 && !filmSauber.aus.includes('WARNUNG'), `${filmSauber.status} ${filmSauber.aus.slice(-300)}`)
const filmNah = bestandLauf('Er reist heimlich in das Reich der Toten.', -100900002)
pruefe('Bestandswächter: Film-Satz zu nah am TMDB-Text ist ein Verstoß mit seiner Kennung', filmNah.status === 1 && filmNah.aus.includes('gleich mit de') && filmNah.aus.includes('"titleId":-100900002'), `${filmNah.status} ${filmNah.aus.slice(-300)}`)

/* Die echten Dateien: Struktur muss stimmen (Bestand: `check-handlung-satz-bestand.ts`). */
const echt = satzDateiFehler(ladeSaetze())
pruefe('Dateien: data/curated/ein-satz-handlung ist gültig', echt.length === 0, echt.join('; '))

console.log(fehler ? `\nEin-Satz-Handlung: ${fehler} Zusicherung(en) verletzt.` : 'Ein-Satz-Handlung: alle Zusicherungen halten.')
process.exit(fehler ? 1 : 0)
