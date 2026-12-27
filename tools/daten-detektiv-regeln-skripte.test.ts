/**
 * Seiten-Detektiv DD-65 (`regeln-seite-skripte.ts`): fremde Skript-Hosts gegen Liste und Datenschutztext. Der Text der echten Liste kommt aus der
 * gerenderten Komponente, der Rest ist Kulisse. Dazu der echte Aufrufer `seiten-detektiv.ts` auf einer Wegwerf-Wurzel.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { DatenschutzView } from '../web/src/components/Datenschutz.tsx'
import { EINSTUFUNG } from './daten-detektiv/einstufung.ts'
import { FREMDE_SKRIPTE } from './daten-detektiv/fremde-skripte.ts'
import { fremdeSkripte, ladeLiveSkripte, type LiveSkripte } from './daten-detektiv/regeln-seite-skripte.ts'

const LISTE = [{ host: 'a.example', nennung: 'Anbieter A' }, { host: 'b.example', nennung: 'Anbieter B' }]
const live = (hosts: string[], datenschutz: string, mehr: Partial<LiveSkripte> = {}): LiveSkripte => ({ fremde: hosts.map((host) => ({ host, seite: '/#/news' })), datenschutz, ...mehr })
const rechne = (l: LiveSkripte | undefined) => fremdeSkripte({ liveSkripte: l }, LISTE)
const keys = (l: LiveSkripte) => rechne(l).treffer.map((t) => t.schluessel)
const BEIDE = 'Wir nutzen Anbieter A und Anbieter B.'

// ---- Alles eingetragen und genannt: kein Fund, auch mit Umbruch im Namen ----
assert.deepEqual(keys(live(['a.example', 'b.example'], BEIDE)), [])
assert.deepEqual(keys(live([], 'Anbieter\n   A, Anbieter B')), [], 'Zeilenumbruch im gerenderten Text')
assert.equal(rechne(live(['a.example'], BEIDE)).geprueft, 2)

// ---- Unbekannter Host: Fund mit Seite, auch wenn der Text ihn nennt; Unterdomain zählt nicht als bekannt ----
{
  const r = rechne(live(['a.example', 'fremd.example', 'x.b.example'], `${BEIDE} fremd.example`))
  assert.deepEqual(r.treffer.map((t) => t.schluessel), ['host:fremd.example', 'host:x.b.example'])
  assert.equal(r.treffer[0]!.ort, '/#/news')
  assert.match(r.treffer[0]!.text, /^Skript von fremd\.example geladen, Host fehlt/)
  assert.equal(r.geprueft, 4)
}

// ---- Eintrag ohne Nennung: Fund, auch wenn das Skript heute nicht geladen wurde ----
{
  const r = rechne(live(['a.example'], 'Wir nutzen Anbieter A.'))
  assert.deepEqual(r.treffer.map((t) => t.schluessel), ['nennung:b.example'])
  assert.match(r.treffer[0]!.text, /nennt „Anbieter B“ nicht \(Skript von b\.example\)/)
  assert.equal(r.treffer[0]!.ort, '/#/datenschutz')
}

// ---- Gescheiterte Messung ist ein Fund, keine Messung ein Hinweis ----
{
  const r = rechne(live(['fremd.example'], '', { fehler: 'Antwort 503' }))
  assert.deepEqual(r.treffer, [{ schluessel: 'messung', text: 'Live-Seite nicht geprüft: Antwort 503' }])
  assert.equal(r.geprueft, 0)
  const ohne = rechne(undefined)
  assert.deepEqual([ohne.name, ohne.folge], ['Fremdes Skript ohne Eintrag im Datenschutztext', 'Browser lädt ein fremdes Skript, von dem der Datenschutztext nichts sagt'])
  assert.deepEqual([ohne.id, ohne.treffer.length, ohne.geprueft, ohne.hinweis], ['DD-65', 0, 0, 'nicht gemessen (ohne --skripte)'])
}

// ---- Die echte Liste gegen den echten Text; der alte Text (nur „Cloudflare“ als Hoster) fällt auf ----
{
  const text = renderToStaticMarkup(createElement(DatenschutzView)).replace(/<[^>]*>/g, ' ')
  const echt = (t: string) => fremdeSkripte({ liveSkripte: live(['static.cloudflareinsights.com'], t) }).treffer.map((x) => x.schluessel)
  assert.deepEqual(echt(text), [])
  assert.deepEqual(echt('Beim Abruf verarbeitet der Hoster Cloudflare (Cloudflare, Inc.) Server-Logdaten.'), ['nennung:static.cloudflareinsights.com'])
  assert.doesNotMatch(text, /keine\s+Analyse/)
  assert.equal(FREMDE_SKRIPTE.length, 1)
}
assert.equal(EINSTUFUNG['DD-65']?.empfehlung, 'nein')

// ---- Laden und der echte Aufrufer ----
const wurzel = mkdtempSync(join(tmpdir(), 'seiten-skripte-'))
try {
  assert.equal(ladeLiveSkripte(undefined), undefined)
  assert.deepEqual(ladeLiveSkripte(join(wurzel, 'fehlt.json')), { fremde: [], datenschutz: '', fehler: 'Ergebnisdatei fehlt' })
  mkdirSync(join(wurzel, 'public/data'), { recursive: true })
  writeFileSync(join(wurzel, 'public/data/titles.json'), '[]')
  writeFileSync(join(wurzel, 'public/data/meta.json'), '{"generatedAt":"2026-12-22T00:00:00Z"}')
  const messung = join(wurzel, 'messung.json')
  writeFileSync(messung, JSON.stringify(live(['fremd.example'], 'Cloudflare Web Analytics')))
  const aus = join(wurzel, 'aus.json')
  const lauf = spawnSync(process.execPath, ['--import', 'tsx', fileURLToPath(new URL('./seiten-detektiv.ts', import.meta.url)), '--heute', '2026-12-22', '--aus', aus, '--skripte', messung], { env: { ...process.env, AK_ROOT: wurzel }, encoding: 'utf8', timeout: 90_000 })
  assert.equal(lauf.status, 0, lauf.stderr)
  const r = JSON.parse(readFileSync(aus, 'utf8')).regeln.find((x: { id: string }) => x.id === 'DD-65')
  assert.deepEqual([r.anzahl, r.messung, r.treffer[0].schluessel], [1, false, 'host:fremd.example'])
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

console.log('ok daten-detektiv-regeln-skripte')
