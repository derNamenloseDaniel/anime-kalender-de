// Zusicherung: Die Linkprüfung ruft Amazon, Prime Video und Joyn nie ab, weder direkt noch über eine Weiterleitung; alte Befunde bleiben, der Lauf nennt die Zahl.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { abrufeErlaubt, HOECHSTENS_WEITERLEITUNGEN, istNieAbrufen } from '../pipeline/lib/nie-abrufen.ts'
import { holeNetflixTitelseite } from '../pipeline/lib/netflix-tonspur-schritt.ts'

/* --- Regel: jede Schreibweise eines gesperrten Hosts --- */
const GESPERRT = [
  'https://amazon.de/dp/B0X', 'https://www.amazon.de/gp/video/detail/B0X', 'https://smile.amazon.de/dp/B0X', 'https://m.amazon.de/x', 'https://watch.amazon.de/detail?gti=amzn1.x',
  'https://amazon.com/x', 'https://www.amazon.com/x', 'https://www.amazon.co.uk/x', 'https://amazon.fr/', 'https://www.amazon.com.au/', 'https://WWW.AMAZON.DE/dp/B0X', 'HTTPS://Amazon.De/x',
  'https://www.amazon.de:443/x', 'http://amazon.de:8080/x', 'https://www.amazon.de./x', 'https://benutzer:wort@amazon.de/x',
  'https://primevideo.com/', 'https://www.primevideo.com/detail/x', 'https://app.primevideo.com/detail?gti=x', 'https://www.amazonvideo.com/x', 'https://amzn.to/abc', 'https://amzn.eu/d/abc', 'https://amzn.asia/x', 'https://a.co/d/abc',
  'https://joyn.de/serien/x', 'https://www.joyn.de/serien/x', 'https://plus.joyn.de/x', 'https://JOYN.DE:443/', 'https://www.joyn.at/x', 'https://www.joyn.ch/x',
]
const FREI = [
  'https://amazon.de.example.org/dp/B0X', 'https://joyn.de.example.org/', 'https://primevideo.com.example.org/', 'https://amzn.to.example.org/', 'https://notamazon.de/x', 'https://meinjoyn.de/x', 'https://xprimevideo.com/', 'https://ba.co/x',
  'https://example.org/amazon.de/dp/B0X', 'https://example.org/?ziel=https://www.joyn.de/', 'https://www.netflix.com/title/1', 'https://www.disneyplus.com/x', 'https://plus.rtl.de/x', 'https://amazon.example.de/x', '', 'keine-adresse',
]
for (const u of GESPERRT) assert.equal(istNieAbrufen(u), true, `gesperrt: ${u}`)
for (const u of FREI) assert.equal(istNieAbrufen(u), false, `frei: ${u}`)

/* --- abrufeErlaubt: kein Abruf an gesperrte Hosts, Weiterleitungen Schritt für Schritt --- */
const echtesFetch = globalThis.fetch
const gefragt: string[] = []
let antworten: Record<string, [number, string?]> = {}
globalThis.fetch = (async (u: string | URL, init?: RequestInit) => {
  gefragt.push(String(u))
  assert.equal(init?.redirect, 'manual', 'fetch folgt nie selbst')
  const a = antworten[String(u)] ?? [200]
  return new Response(null, { status: a[0], headers: a[1] ? { location: a[1] } : {} })
}) as typeof fetch
for (const u of GESPERRT) assert.equal(await abrufeErlaubt(u), null, u)
assert.deepEqual(gefragt, [], 'gesperrte Adressen: keine einzige Anfrage')
const A = 'https://a.example/1'
for (const [status, ziel] of [[301, 'https://www.amazon.de/dp/B0X'], [302, '//www.joyn.de/x'], [303, 'https://app.primevideo.com/x'], [307, 'https://amzn.to/x'], [308, 'https://JOYN.de:443/x']] as [number, string][]) {
  gefragt.length = 0
  antworten = { [A]: [302, '/2'], 'https://a.example/2': [status, ziel] }
  assert.equal(await abrufeErlaubt(A), null, `Ziel ${ziel}`)
  assert.deepEqual(gefragt, [A, 'https://a.example/2'], `${status}: bis zum gesperrten Ziel, nicht weiter`)
}
gefragt.length = 0
antworten = { [A]: [301, 'https://amazon.de.example.org/x'], 'https://amazon.de.example.org/x': [302, 'y'], 'https://amazon.de.example.org/y': [404] }
assert.equal((await abrufeErlaubt(A))?.status, 404, 'fremde Hosts und relative Ziele werden verfolgt')
assert.deepEqual(gefragt, [A, 'https://amazon.de.example.org/x', 'https://amazon.de.example.org/y'])
antworten = { [A]: [304] }
assert.equal((await abrufeErlaubt(A))?.status, 304, '3xx ohne Ziel ist die Antwort')
antworten = { [A]: [200, 'https://www.amazon.de/'] }
assert.equal((await abrufeErlaubt(A))?.status, 200, 'Location ohne 3xx ist keine Weiterleitung')
for (const status of [299, 400]) {
  antworten = { [A]: [status, 'https://b.example/'] }
  assert.equal((await abrufeErlaubt(A))?.status, status)
}
gefragt.length = 0
antworten = { [A]: [302, A] }
await assert.rejects(abrufeErlaubt(A), /zu viele Weiterleitungen/)
assert.equal(HOECHSTENS_WEITERLEITUNGEN, 20)
assert.equal(gefragt.length, 21, 'erste Anfrage und 20 Weiterleitungen')

/* --- Netflix-Titelseite (zweiter Abruf des Laufs): dieselbe Sperre --- */
gefragt.length = 0
antworten = { 'https://www.netflix.com/de/title/7': [302, 'https://www.amazon.de/x'] }
assert.deepEqual(await holeNetflixTitelseite('https://www.netflix.com/title/7'), { status: 0, text: '' })
assert.deepEqual(gefragt, ['https://www.netflix.com/de/title/7'])
globalThis.fetch = echtesFetch

/* --- Echter Lauf mit Attrappe: Datensatz und Bestand voller gesperrter Adressen --- */
const wurzel = resolve(import.meta.dirname, '..')
const tmp = mkdtempSync(join(process.argv[2] ?? tmpdir(), 'link-nie-abrufen-'))
try {
  mkdirSync(join(tmp, 'public/data'), { recursive: true })
  mkdirSync(join(tmp, 'data'), { recursive: true })
  const UMLEITUNG = 'https://www.disneyplus.com/umleitung'
  const UMWEG_JW = 'https://click.justwatch.com/a?r=amazon'
  const INNEN = 'https://www.netflix.com/title/1'
  const titel = [{
    id: 900001,
    streams: [
      ...GESPERRT.slice(0, 6).map((url) => ({ platform: 'netflix', url })),
      { platform: 'primevideo', url: UMWEG_JW },
      { platform: 'joyn', url: 'https://example.org/joyn-umweg' },
      { platform: 'primevideo', url: '' },
      { platform: 'wow', url: 'https://www.wowtv.de/x', seite: 'https://www.amazon.de/gp/video/detail/B0SEITE' },
      { platform: 'disneyplus', url: UMLEITUNG },
      { platform: 'netflix', url: INNEN },
    ],
    watchLinks: [{ url: 'https://www.amazon.de/dp/B0KAUF', kind: 'buy' }, { url: 'https://www.joyn.de/kauf', kind: 'stream' }, { url: 'https://example.org/kauf', kind: 'buy' }],
  }]
  writeFileSync(join(tmp, 'public/data/titles.json'), JSON.stringify(titel))
  writeFileSync(join(tmp, 'data/anisearch.json'), JSON.stringify({ '900001': { streams: [{ url: 'https://www.amazon.de/dp/B0ANISEARCH' }] } }))
  const alt = {
    'https://www.amazon.de/dp/B0TOT': { status: 404, geprueftAm: '2000-01-01' },
    'https://www.joyn.de/serien/alt': { status: 200, geprueftAm: '2000-01-01' },
    'https://www.amazon.co.uk/x': { status: 'unklar', geprueftAm: '2000-01-01' },
    'https://watch.amazon.de/detail?gti=x': { status: 'region', geprueftAm: '2000-01-01' },
  }
  writeFileSync(join(tmp, 'data/link-check.json'), JSON.stringify(alt))
  const anfragen = join(tmp, 'anfragen.txt')
  writeFileSync(anfragen, '')
  const stub = join(tmp, 'fetch-stub.mjs')
  writeFileSync(stub, `import { appendFileSync } from 'node:fs'
globalThis.fetch = async (u) => {
  appendFileSync(${JSON.stringify(anfragen)}, String(u) + '\\n')
  if (String(u) === ${JSON.stringify(UMLEITUNG)}) return new Response(null, { status: 302, headers: { location: 'https://www.amazon.de/dp/B0ZIEL' } })
  return new Response('', { status: 200 })
}
`)
  const r = spawnSync(
    process.execPath,
    ['--import', pathToFileURL(join(wurzel, 'node_modules/tsx/dist/esm/index.mjs')).href, '--import', pathToFileURL(stub).href, join(wurzel, 'pipeline/check-links.ts'), '--abrufen', '--pause', '1'],
    { cwd: tmp, env: { ...process.env, AK_ROOT: tmp }, windowsHide: true, encoding: 'utf8', timeout: 60_000 },
  )
  const ausgabe = `${r.stdout}${r.stderr}`
  assert.equal(r.status, 0, ausgabe)
  const abrufe = readFileSync(anfragen, 'utf8').split('\n').filter(Boolean)
  assert.deepEqual(abrufe.sort(), [UMLEITUNG, INNEN].sort(), `abgerufen werden nur die zwei freien Adressen: ${abrufe.join(' ')}`)
  const bestand = JSON.parse(readFileSync(join(tmp, 'data/link-check.json'), 'utf8')) as Record<string, unknown>
  for (const [u, b] of Object.entries(alt)) assert.deepEqual(bestand[u], b, `alter Befund unverändert: ${u}`)
  assert.equal(bestand[UMLEITUNG], undefined, 'Weiterleitung zu Amazon: kein Befund, die Adresse gilt nicht als geprüft')
  assert.deepEqual(Object.keys(bestand).sort(), [...Object.keys(alt), INNEN].sort(), 'keine neue Adresse außer der geprüften')
  /* 6 Streams mit gesperrtem Host, JustWatch-Umweg (primevideo), Joyn-Umweg, Amazon-Seite eines WOW-Wegs, 2 watchLinks, 4 Altbefunde. */
  assert.ok(ausgabe.includes('15 Adressen von Amazon, Prime Video und Joyn ausgelassen'), ausgabe)
  assert.ok(ausgabe.includes('1 Adressen leiten zu Amazon, Prime Video oder Joyn weiter: nicht gefolgt, kein Befund.'), ausgabe)
  assert.ok(ausgabe.includes('Verweise: 1 geprüft'), ausgabe)
  const gesundheit = JSON.parse(readFileSync(join(tmp, 'data/source-health.json'), 'utf8')) as Record<string, { lastCount: number }>
  assert.equal(gesundheit['link-check'].lastCount, 1)
} finally {
  rmSync(tmp, { recursive: true, force: true })
}
console.log('link-nie-abrufen: ok (Host-Regel, Weiterleitungen, Lauf ohne einen Abruf an Amazon, Prime Video oder Joyn, Altbefunde unverändert)')
