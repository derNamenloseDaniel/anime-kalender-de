/**
 * Jede Meldung, die offen bleibt, trägt ihren Grund in `data/meldungen-liegen.json`; „nicht verfügbar“ zu einer Adresse, die
 * nirgends steht, wird mit Grund vermerkt und abgehakt (Issue 8065). Lauf des echten Abholers `fetch-pruefungen.ts` als Prozess
 * gegen eine Wegwerf-Wurzel (`AK_ROOT`) und eine Abruf-Attrappe (`tools/meldung-unbekannt-mock.mjs`).
 */
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { bezuegeJeMeldung, GRUND_OHNE_DEUTSCH, GRUND_WEG, grundNirgends, gruendeJeMeldung, schreibeLiegen } from './lib/meldungen-liegen.ts'
// @ts-expect-error Werkzeug ohne Typen
import { ohneGrund } from '../tools/briefkasten-wache-logik.mjs'

const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..')
const tsx = createRequire(join(wurzel, 'package.json')).resolve('tsx/cli')
const mock = pathToFileURL(join(wurzel, 'tools/meldung-unbekannt-mock.mjs')).href
const fehler: string[] = []
const pruefe = (ok: boolean, text: string) => void (ok || fehler.push(text))

const seite = (kennung: string) => `https://www.amazon.de/dp/${kennung}`
const beta = { id: 900012, titleDe: 'Staffelprobe', format: 'TV', episodes: 200, streams: [{ platform: 'netflix', url: 'https://www.netflix.com/title/81000002' }] }
const titel = [beta, { id: 900011, titleDe: 'Liegeprobe Alpha', format: 'TV', episodes: 12, streams: [{ platform: 'primevideo', url: seite('B0LIEGE001') }, { platform: 'primevideo', url: seite('B0LIEGE002') }] }]

function zeile(id: number, url: string, befund: string, dazu: object = {}) {
  const weg = befund === 'weg'
  return {
    id,
    plattform: 'primevideo',
    url,
    befund,
    sprachen: weg ? '[]' : '["Deutsch"]',
    titel: 'Zzz Unbekannt',
    serientitel: null,
    folgen: 12,
    folge_nr: weg ? null : 1,
    staffel: null,
    staffeln: null,
    notiz: '',
    teil_von: null,
    teil_bis: null,
    gemeldet_am: '2026-10-01T10:00:00.000Z',
    seiten_kennung: null,
    titel_id: null,
    folge: null,
    ...dazu,
  }
}

function lauf(zeilen: unknown[], bisher?: object) {
  const tmp = mkdtempSync(join(tmpdir(), 'meldungen-liegen-'))
  try {
    for (const ordner of ['data/curated', 'public/data', 'extension', 'daniel-zum-abarbeiten/listen']) mkdirSync(join(tmp, ordner), { recursive: true })
    writeFileSync(join(tmp, 'public/data/titles.json'), JSON.stringify(titel))
    writeFileSync(join(tmp, 'public/data/franchises.json'), '{}')
    writeFileSync(join(tmp, 'public/data/cartoons.json'), '[]')
    writeFileSync(join(tmp, 'public/data/ohne-synchro-namen.json'), '[]')
    writeFileSync(join(tmp, 'data/dub-confirmed.yaml'), '# leer\n')
    if (bisher) writeFileSync(join(tmp, 'data/meldungen-liegen.json'), JSON.stringify(bisher))
    writeFileSync(join(tmp, 'meldungen.json'), JSON.stringify(zeilen))
    const r = spawnSync(process.execPath, [tsx, '--import', mock, join(wurzel, 'pipeline/fetch-pruefungen.ts')], {
      cwd: wurzel,
      encoding: 'utf8',
      windowsHide: true,
      timeout: 120_000,
      env: { ...process.env, LAUF_TOKEN: 'test', AK_ROOT: tmp, AK_MELDUNGEN: join(tmp, 'meldungen.json') },
    })
    if (r.status !== 0) fehler.push(`Lauf endete mit ${r.status}: ${`${r.stdout}${r.stderr}`.slice(-400)}`)
    const json = (p: string) => (existsSync(join(tmp, p)) ? JSON.parse(readFileSync(join(tmp, p), 'utf8')) : null)
    const liste = join(tmp, 'daniel-zum-abarbeiten/listen/11-meldungen-ohne-zuordnung.md')
    return {
      liegen: json('data/meldungen-liegen.json') as { liegt: Record<string, number[]>; bezug?: Record<string, number[]>; verworfen: { id: number; grund: string }[] },
      abhaken: (json('data/cache/quittung-offen/pruefungen-abhaken.json') ?? []) as number[],
      liste: existsSync(liste) ? readFileSync(liste, 'utf8') : '',
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

const suche = 'https://www.amazon.de/s?k=Zzz&i=instant-video'
const zeilen = [
  zeile(1, seite('B0WEGWEG01'), 'weg'),
  zeile(2, seite('B0WEGDUB02'), 'weg'),
  zeile(3, seite('B0WEGDUB02'), 'dub'),
  zeile(4, seite('B0NURDUB03'), 'dub'),
  zeile(5, seite('B0KASTEN05'), 'weg', { notiz: 'Seite — unbekannt=1, zugang=abo' }),
  zeile(6, suche, 'weg'),
  zeile(7, seite('B0LIEGE001'), 'dub', { titel: 'Liegeprobe Alpha' }),
  zeile(8, 'https://www.netflix.com/title/81000001', 'weg', { plattform: 'netflix', notiz: 'Vom Durchgang als nicht bei Netflix gemeldet — Umleitung auf Startseite' }),
  /* „weg“, der Name ähnelt einem Titel (Präfix): ein Vorschlag, also unsicher — bleibt liegen. */
  zeile(9, seite('B0VORSCHL9'), 'weg', { titel: 'Liegeprobe' }),
  zeile(10, seite('B0LIEGE002'), 'weg', { titel: 'Liegeprobe Alpha', sprachen: '["Deutsch"]' }),
  /* ADN führt die Serie nur mit Untertiteln, wir kennen weder Titel noch Adresse (B King, 01.01.2027). */
  zeile(11, 'https://animationdigitalnetwork.com/de/video/9999-zzz', 'kein_dub', { plattform: 'adn', sprachen: '["Japanisch"]' }),
  /* Dieselbe Aussage bei Amazon: Dort verfehlt der Namensvergleich eigene Titel, sie bleibt liegen. */
  zeile(13, seite('B0OHNEDE13'), 'kein_dub', { sprachen: '["日本語"]' }),
  /* Netflix beginnt erst bei Staffel 8: Die Aufteilung geht nicht auf, der Grund nennt Staffel, Folgenzahl und Titel. */
  ...[1, 2].map((n) => zeile(13 + n, 'https://www.netflix.com/title/81000002', 'dub', { plattform: 'netflix', titel: 'Staffelprobe', staffel: 8, folge_nr: n, folge: `Folge ${n}`, staffeln: '[{"seq":8,"folgen":10,"erste":1},{"seq":9,"folgen":10,"erste":1}]' })),
  /* Dieselbe Aussage, aber der Name ähnelt einem Titel von uns: bleibt liegen. */
  zeile(12, 'https://animationdigitalnetwork.com/de/video/9998-liegeprobe', 'kein_dub', { plattform: 'adn', titel: 'Liegeprobe', sprachen: '["Japanisch"]' }),
]
const erg = lauf(zeilen, { liegt: {}, verworfen: [{ id: 999, grund: 'früher' }] })
const liegt = Object.entries(erg.liegen?.liegt ?? {})
const grundVon = (id: number) => liegt.find(([, ids]) => ids.includes(id))?.[0]

pruefe(erg.abhaken.includes(1), 'weg zu unbekannter Adresse wird abgehakt')
pruefe(erg.liegen?.verworfen.some((v) => v.id === 1 && v.grund.includes('nirgends')) === true, 'mit Grund vermerkt')
pruefe(erg.liegen?.verworfen.some((v) => v.id === 999) === true, 'frühere Vermerke bleiben')
pruefe(!erg.liste.includes(seite('B0WEGWEG01')), 'verworfen steht nicht in der Arbeitsliste')
pruefe(erg.abhaken.includes(11) && erg.liegen?.verworfen.some((v) => v.id === 11 && v.grund === GRUND_OHNE_DEUTSCH) === true, 'kein Deutsch zu unbekannter Seite: mit Grund abgehakt')
pruefe(!erg.liste.includes('9999-zzz'), 'steht nicht in der Arbeitsliste')
pruefe(grundVon(4) === 'Kein Titel passt zu „Zzz Unbekannt“: Titel suchen, sonst anlegen', `Grund ohne Treffer: ${grundVon(4)}`)
pruefe(grundVon(12) === 'Nur ein ähnlicher Name zu „Liegeprobe“: Folgen vergleichen', `Grund bei ähnlichem Namen: ${grundVon(12)}`)
pruefe(grundVon(14) === 'Staffel 8 (10 Folgen) von „Staffelprobe“: diese Staffel führen wir nicht' && grundVon(15) === grundVon(14), `Grund bei nicht aufgehenden Staffeln: ${grundVon(14)}`)
for (const id of [2, 3, 4, 5, 6, 9, 10, 12, 13, 14, 15]) {
  pruefe(!erg.abhaken.includes(id), `Meldung ${id} bleibt offen`)
  pruefe(Boolean(grundVon(id)), `Meldung ${id} hat einen Grund`)
}
pruefe(erg.abhaken.includes(7) && !grundVon(7), 'zugeordnete Meldung wird abgehakt und hat keinen Grund')
pruefe(!erg.abhaken.includes(8) && grundVon(8)?.includes('Fehltakt') === true, `Fehltakt-Meldung bleibt liegen, mit Grund: ${grundVon(8)}`)
pruefe(erg.liegen?.verworfen.length === 3, `nur Meldung 1 und 11 kommen neu dazu: ${erg.liegen?.verworfen.length}`)
pruefe(grundVon(4) !== grundVon(8), 'je Gruppe der eigene Grund')
pruefe(Object.entries(erg.liegen?.bezug ?? {}).some(([k, ids]) => /^primevideo \d/.test(k) && ids.includes(9)), `der Lauf nennt Anbieter und Titel: ${JSON.stringify(erg.liegen?.bezug)}`)
/* Tag 2 der Wache: nichts, was dieser Lauf offen ließ, ist ohne Grund. */
const offen = (zeilen as { id: number; url: string; gemeldet_am: string }[]).filter((z) => !erg.abhaken.includes(z.id))
pruefe(ohneGrund(offen, erg.liegen, new Set(), Date.parse('2026-12-24T12:00:00Z')).length === 0, 'die Wache findet nach dem Lauf nichts ohne Grund')

/* Die Zuordnung der Gründe für sich: eine Gruppe ohne Eintrag erbt nicht den der nächsten, Abgehaktes bekommt keinen. */
const m = (id: number) => ({ id, url: `u${id}`, plattform: 'primevideo', befund: 'dub' })
const eintrag = (zuTun: string) => ({ url: 'u', name: 'n', plattform: 'primevideo', befund: 'dub', vorschlag: [], zuTun })
const nur = gruendeJeMeldung([{ gruppe: [m(1)], ab: 0 }, { gruppe: [m(2), m(3)], ab: 0 }, { gruppe: [m(4)], ab: 1 }], [eintrag('zwei'), eintrag('vier')], new Set([3]))
pruefe(JSON.stringify([...nur]) === JSON.stringify([[2, 'zwei'], [4, 'vier']]), `Gründe je Gruppe: ${JSON.stringify([...nur])}`)

/* Der Grund nennt, was der Namensvergleich ergab: mehrere Treffer, und ohne Namen die Adresse. */
const ohneHandlung = gruendeJeMeldung([{ gruppe: [m(1)], ab: 0 }, { gruppe: [m(2)], ab: 1 }], [
  { url: 'u1', name: 'n', plattform: 'adn', befund: 'dub', vorschlag: [1, 2] },
  { url: 'u2', name: '', plattform: 'adn', befund: 'dub', vorschlag: [] },
], new Set())
pruefe(ohneHandlung.get(1) === 'Mehrere Titel passen zu „n“: Folgen vergleichen', `mehrere Treffer: ${ohneHandlung.get(1)}`)
pruefe(ohneHandlung.get(2) === 'Kein Titel passt zu der Seite u2: Titel suchen, sonst anlegen', `ohne Namen: ${ohneHandlung.get(2)}`)

/* Bezug: Anbieter und Titel der Gruppe, sortiert und einfach; ohne Grund oder ohne Titel keiner. */
const mitTitel = (...vorschlag: number[]) => ({ ...eintrag('t'), vorschlag })
const bezuege = bezuegeJeMeldung([{ gruppe: [m(1), m(2)], ab: 0 }, { gruppe: [m(3)], ab: 2 }, { gruppe: [m(4)], ab: 3 }], [mitTitel(20, 3), mitTitel(3), mitTitel(), mitTitel(7)], new Map([[1, 'g'], [3, 'g'], [4, 'g']]))
pruefe(JSON.stringify([...bezuege]) === JSON.stringify([[1, 'primevideo 3,20'], [4, 'primevideo 7']]), `Bezug je Gruppe: ${JSON.stringify([...bezuege])}`)

const weg = (url: string, befund = 'weg') => ({ ...m(1), url, befund, plattform: 'adn' })
const seiteX = 'https://x/dp/1'
for (const [befund, grund] of [['weg', GRUND_WEG], ['kein_dub', GRUND_OHNE_DEUTSCH]] as const) {
  pruefe(grundNirgends([weg(seiteX, befund)], false, []) === grund, `${befund}: verworfen mit eigenem Grund`)
  pruefe(grundNirgends([weg(seiteX, befund)], true, []) === null, `${befund}: unbekannt=1 bleibt`)
  pruefe(grundNirgends([weg('https://x/s?k=1', befund)], false, []) === null, `${befund}: Suche bleibt`)
  pruefe(grundNirgends([weg(seiteX, befund), weg(seiteX, 'dub')], false, []) === null, `${befund}: gemischte Gruppe bleibt`)
  pruefe(grundNirgends([weg(seiteX, befund)], false, [7]) === null, `${befund}: mit Namensvorschlag bleibt liegen`)
}
pruefe(grundNirgends([weg(seiteX), weg(seiteX, 'kein_dub')], false, []) === GRUND_OHNE_DEUTSCH, 'weg und kein Deutsch zusammen: verworfen')
pruefe(grundNirgends([{ ...weg(seiteX, 'kein_dub'), plattform: 'primevideo' }], false, []) === null, 'kein Deutsch bei Amazon: bleibt liegen')

/* Zweimal geschrieben: derselbe Vermerk steht einmal, der Grund gebündelt und nach Nummer sortiert. */
const ordner = mkdtempSync(join(tmpdir(), 'liegen-datei-'))
const datei = join(ordner, 'liegen.json')
const vermerk = { id: 5, url: 'u', plattform: 'primevideo', grund: 'g', am: '2026-12-24' }
schreibeLiegen(new Map([[2, 'x'], [1, 'x']]), [vermerk], datei)
schreibeLiegen(new Map(), [vermerk], datei)
schreibeLiegen(new Map([[2, 'x'], [1, 'x']]), [], datei)
pruefe(readFileSync(datei, 'utf8') === JSON.stringify({ liegt: { x: [1, 2] }, verworfen: [vermerk] }, null, 1) + '\n', `Datei: ${readFileSync(datei, 'utf8')}`)
schreibeLiegen(new Map([[2, 'x'], [1, 'x']]), [], datei, new Map([[2, 'adn 5'], [1, 'adn 5']]))
pruefe(readFileSync(datei, 'utf8') === JSON.stringify({ liegt: { x: [1, 2] }, bezug: { 'adn 5': [1, 2] }, verworfen: [vermerk] }, null, 1) + '\n', `Datei mit Bezug: ${readFileSync(datei, 'utf8')}`)
/* Nach der Nummer, nicht nach der Schreibweise: 9 steht vor 10. */
schreibeLiegen(new Map([[10, 'x'], [9, 'x']]), [], datei)
pruefe(readFileSync(datei, 'utf8').replace(/\s/g, '').includes('"x":[9,10]'), `nach Nummer sortiert: ${readFileSync(datei, 'utf8')}`)
rmSync(ordner, { recursive: true, force: true })

if (fehler.length) {
  console.error(`check-meldungen-liegen: ${fehler.join('; ')}`)
  process.exit(1)
}
console.log('check-meldungen-liegen: Grund je offene Meldung, „weg“ ohne Bestand mit Grund abgehakt, Rest bleibt.')
