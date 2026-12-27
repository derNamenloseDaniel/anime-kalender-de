/**
 * Fährt `main()` aus `fetch-tv-programm.ts` über mehrere Tage gegen eine Kulisse (`AK_ROOT`, Abruf-Attrappe, feste Uhr) und prüft
 * die Senderwache am echten Aufrufer (27.12.2026). Anlass: tv.de sperrt seit dem 06.11.2026, für ProSieben MAXX kommt seither kein
 * Programm; die Wache schrieb das nur ins Laufprotokoll und nannte zugleich RTL und Super RTL, die bloß keinen Anime zeigten.
 *
 * Zugesichert: gesperrter Sender steht im Protokoll und einmal im Posteingang; ein Sender mit Programm, aber ohne Anime, bleibt
 * still; die Meldung kommt nicht stündlich, sondern erst nach 28 Tagen wieder; nach 120 Tagen ist der Sender nicht vergessen;
 * fällt die Sperre, endet die Warnung. Der Lauf bleibt dabei grün (kein Exit-Code).
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { festeUhr } from '../tools/feste-uhr.ts'

const wurzel = mkdtempSync(join(tmpdir(), 'ak-tv-sender-ausfall-'))
const ordner = join(wurzel, 'da' + 'ta')
mkdirSync(ordner, { recursive: true })
process.env.AK_ROOT = wurzel
const { main } = await import('./fetch-tv-programm.ts')

let fehler = 0
let faelle = 0
function gleich(name: string, ist: unknown, soll: unknown): void {
  faelle++
  if (JSON.stringify(ist) === JSON.stringify(soll)) return
  fehler++
  console.error(`FEHLER: ${name}\n  ist:  ${JSON.stringify(ist)}\n  soll: ${JSON.stringify(soll)}`)
}

const programmDatei = join(ordner, 'tv-' + 'programm.json')
const posteingang = join(ordner, 'meldungen-an-' + 'claude.jsonl')

/** RTL+-Seite mit je einer Sendung ohne Anime auf RTL und Super RTL. */
const rtlSeite = ['rtl', 'super_rtl']
  .map((code) => {
    const kennung = Buffer.from(`rtlde_${code}+123+2026-12-27`).toString('base64')
    return `{"start":{"date":"2026-12-27T10:00:00+01:00"},"end":{"date":"2026-12-27T10:20:00+01:00"},"title":"Kein Anime","extraTitle":null,"x":1,"value_modal":{"id":"${kennung}"`
  })
  .join('')
/** tv.de-Tagesseite mit Programm, aber ohne Anime. */
const tvdeSeite =
  '<section class="tw:flex tw:flex-row"><span class="tw:uppercase">20:15</span><a href="/sendung/r/s,1/"><header><h3>Fußball</h3></header><span>Sport</span></a></section>'

const sendung = (sender: string, tag: string) => ({ titleId: 900041, titel: 'Kulisse', sender, start: `${tag}T21:15:00+01:00`, ende: `${tag}T21:40:00+01:00`, gesehenAm: tag })

/** Ein Lauf am Tag `tag`; `tvde` sagt, was tv.de je Sender-Seite antwortet. Liefert Warnzeilen, neue Meldungen und Exit-Code. */
async function lauf(tag: string, tvde: (url: string) => Response): Promise<{ warnt: string[]; meldungen: string[]; exit: unknown }> {
  const vorher = existsSync(posteingang) ? readFileSync(posteingang, 'utf8').split('\n').filter(Boolean).length : 0
  const alt = { log: console.log, warn: console.warn, setTimeout: globalThis.setTimeout }
  const uhrZurueck = festeUhr(`${tag}T12:00:00+01:00`)
  const ausgabe: string[] = []
  console.log = (...teile: unknown[]) => void ausgabe.push(teile.join(' '))
  console.warn = () => {}
  // Die Pausen zwischen den Abrufen (1,5 s je Seite) fallen in der Kulisse weg.
  globalThis.setTimeout = ((f: () => void) => (queueMicrotask(f), 0)) as unknown as typeof setTimeout
  process.exitCode = 0
  try {
    const abruf = (async (url: string) => (String(url).includes('tv.de/sender/') ? tvde(String(url)) : new Response(rtlSeite, { status: 200 }))) as typeof fetch
    await main(abruf, async () => {})
  } finally {
    Object.assign(console, { log: alt.log, warn: alt.warn })
    globalThis.setTimeout = alt.setTimeout
    uhrZurueck()
  }
  const exit = process.exitCode
  process.exitCode = 0
  const zeilen = existsSync(posteingang) ? readFileSync(posteingang, 'utf8').split('\n').filter(Boolean).slice(vorher) : []
  return {
    warnt: ausgabe.flatMap((z) => /⚠ WARNUNG TV-Sender ([^:]+):/.exec(z)?.[1] ?? []),
    meldungen: zeilen.map((z) => (JSON.parse(z) as { quelle: string; schwere: string; text: string }).text),
    exit,
  }
}
const gesperrt = () => new Response('', { status: 403 })

writeFileSync(
  programmDatei,
  JSON.stringify({
    tvdeGeholtAm: '2026-12-26',
    sendungen: { 'tvde_prosieben-maxx+1': sendung('ProSieben MAXX', '2026-11-13'), 'rtlde_rtl+1': sendung('RTL', '2026-11-14'), 'rtlde_super_rtl+1': sendung('Super RTL', '2026-12-19') },
  }),
)

const offen = ['Disney Channel', 'KiKA', 'Nickelodeon', 'ProSieben FUN', 'ProSieben MAXX']
const ersterTag = await lauf('2026-12-27', gesperrt)
gleich('gesperrt: genau die tv.de-Sender warnen, RTL und Super RTL (Programm ohne Anime) nicht', ersterTag.warnt, offen)
gleich('gesperrt: eine Meldung im Posteingang', ersterTag.meldungen.length, 1)
gleich('gesperrt: sie nennt MAXX mit letztem Lesetag', ersterTag.meldungen[0]?.includes('ProSieben MAXX (zuletzt gelesen 2026-11-13)'), true)
gleich('gesperrt: sie nennt RTL nicht', ersterTag.meldungen[0]?.includes('RTL'), false)
gleich('gesperrt: der Lauf bleibt grün', ersterTag.exit, 0)

const naechsterLauf = await lauf('2026-12-27', gesperrt)
gleich('nächster Stundenlauf: Protokoll ja, Posteingang nein', [naechsterLauf.warnt, naechsterLauf.meldungen.length], [offen, 0])
gleich('Tag 27: keine Wiederholung', (await lauf('2027-01-23', gesperrt)).meldungen.length, 0)
gleich('Tag 28: Erinnerung', (await lauf('2027-01-24', gesperrt)).meldungen.length, 1)

/* 13.11. + 120 Tage = 13.03.: Die letzte MAXX-Sendung ist aus dem Bestand gefallen, der Ausfall bleibt sichtbar. */
const spaet = await lauf('2027-04-01', gesperrt)
const datei = JSON.parse(readFileSync(programmDatei, 'utf8')) as { sendungen: Record<string, { sender: string }> }
gleich('nach 120 Tagen: Sendung entfernt', Object.values(datei.sendungen).some((s) => s.sender === 'ProSieben MAXX'), false)
gleich('nach 120 Tagen: MAXX warnt weiter', spaet.warnt.includes('ProSieben MAXX'), true)

/* Die Sperre fällt; nur KiKA liefert eine leere Seite. Kein Anime im Programm ist kein Ausfall. */
const zurueck = await lauf('2027-04-02', (url) => new Response(url.includes('/kika/') ? '<main></main>' : tvdeSeite, { status: 200 }))
gleich('Sperre vorbei, Programm ohne Anime: nur KiKA (leere Seite) warnt', zurueck.warnt, ['KiKA'])
gleich('Sperre vorbei: keine neue Meldung', zurueck.meldungen, [])
gleich('zwei Tage später wieder gesperrt: noch still', (await lauf('2027-04-04', gesperrt)).warnt, ['KiKA'])
const wieder = await lauf('2027-04-05', gesperrt)
gleich('drei Tage später: neuer Ausfall wird sofort gemeldet', [wieder.warnt, wieder.meldungen.length], [['KiKA', 'Disney Channel', 'Nickelodeon', 'ProSieben FUN', 'ProSieben MAXX'], 1])

rmSync(wurzel, { recursive: true, force: true })
if (fehler) {
  console.error(`${fehler} von ${faelle} Zusicherungen verletzt.`)
  process.exit(1)
}
console.log(`check-tv-sender-ausfall: ${faelle} Zusicherungen erfüllt`)
