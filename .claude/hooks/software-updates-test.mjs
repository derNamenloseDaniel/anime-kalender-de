// Test für software-updates.mjs: Aufruf: node .claude/hooks/software-updates-test.mjs
// Ohne Netz und ohne Prozessaufruf: fetch und q.lokal() sind ersetzt, der Zustand liegt in einem Wegwerf-Home.
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const home = mkdtempSync(join(tmpdir(), 'software-updates-'))
process.env.HOME = home
process.env.USERPROFILE = home
const stateDir = join(home, '.claude', 'hooks', 'state')
const stateDatei = join(stateDir, 'software-updates.json')
const ZUKUNFT = 32503680000000

let fetchAufrufe = 0
globalThis.fetch = async (url) => {
  fetchAufrufe++
  if (String(url).includes('registry.npmjs.org')) return { ok: true, json: async () => ({ version: '9.9.9' }) }
  return { ok: true, json: async () => ({ tag_name: String(url).includes('cli/cli') ? 'v9.9.9' : 'v2.56.1' }) }
}

const { meldung, QUELLEN } = await import('./software-updates.mjs')
let lokalAufrufe = 0
let lokaleVersion = '2.56.0'
for (const q of QUELLEN) q.lokal = () => { lokalAufrufe++; return q.name === 'Git' ? lokaleVersion : '9.9.9' }

const setze = (st) => {
  mkdirSync(stateDir, { recursive: true })
  writeFileSync(stateDatei, JSON.stringify(st))
  fetchAufrufe = 0
  lokalAufrufe = 0
}

try {
  setze({ zeit: ZUKUNFT, faellig: ['Git 2.56.0 → 2.56.1'], lokal: { Git: '2.56.0', gh: '9.9.9' } })
  assert.match(await meldung(), /Git 2\.56\.0 → 2\.56\.1/, 'fällig, lokal gleich: Meldung bleibt')
  assert.equal(fetchAufrufe, 0, 'fällig, lokal gleich: kein Neuprüfen')

  lokaleVersion = '2.56.1'
  const neu = await meldung()
  assert.equal(neu, '', 'fällig, lokal neu: Meldung weg')
  assert.equal(fetchAufrufe, QUELLEN.length, 'fällig, lokal neu: neu geprüft')
  assert.equal(JSON.parse(readFileSync(stateDatei, 'utf8')).lokal.Git, '2.56.1', 'neue lokale Version gespeichert')

  setze({ zeit: ZUKUNFT, faellig: [], lokal: { Git: '2.56.0' } })
  assert.equal(await meldung(), '')
  assert.equal(lokalAufrufe, 0, 'leeres faellig: kein lokal()-Aufruf')
  assert.equal(fetchAufrufe, 0)

  setze({ zeit: ZUKUNFT, faellig: ['Git 2.56.1 → 2.57.0'] })
  await meldung()
  assert.equal(fetchAufrufe, QUELLEN.length, 'alter Zustand ohne lokal: einmal neu prüfen')
  assert.ok(JSON.parse(readFileSync(stateDatei, 'utf8')).lokal, 'danach mit lokal gespeichert')

  setze({ zeit: ZUKUNFT, faellig: ['gh 9.9.8 → 9.9.9'], lokal: { Git: '1.0.0', gh: '9.9.9' } })
  await meldung()
  assert.equal(fetchAufrufe, 0, 'nur fällige Werkzeuge zählen (Git abweichend, aber nicht fällig)')

  assert.ok(QUELLEN.some((q) => q.name === 'Claude'), 'Claude-CLI ist eine Quelle')
  setze({ zeit: ZUKUNFT, faellig: ['Claude 9.9.9 → 9.9.10'], lokal: { Git: '2.56.1', gh: '9.9.9', Claude: '9.9.9' } })
  const claude = await meldung()
  assert.match(claude, /Claude 9\.9\.9 → 9\.9\.10/, 'Claude fällig: Meldung nennt die Versionen')
  assert.match(claude, /npm install -g @anthropic-ai\/claude-code@latest/, 'Claude fällig: npm-Weg')
  assert.doesNotMatch(claude, /schtasks/, 'Claude allein fällig: kein schtasks-Weg')

  setze({ zeit: ZUKUNFT, faellig: ['Git 2.56.1 → 2.57.0'], lokal: { Git: '2.56.1', gh: '9.9.9', Claude: '9.9.9' } })
  const git = await meldung()
  assert.match(git, /schtasks \/\/run \/\/tn Claude-Updates/, 'Git fällig: schtasks-Weg')
  assert.doesNotMatch(git, /npm install/, 'Git allein fällig: kein npm-Weg')

  // Fehlerpfad: Netz weg, Antwort nicht ok, Programm fehlt. Keine Ausnahme, Zustand geschrieben, am selben Tag kein zweiter Abruf.
  const echtesFetch = globalThis.fetch
  globalThis.fetch = async () => { fetchAufrufe++; throw new Error('offline') }
  setze({ zeit: 0, faellig: [] })
  assert.equal(await meldung(), '', 'fetch wirft: keine Meldung, keine Ausnahme')
  assert.ok(JSON.parse(readFileSync(stateDatei, 'utf8')).zeit > 0, 'fetch wirft: Zustand trotzdem geschrieben')
  const nachFehler = fetchAufrufe
  await meldung()
  assert.equal(fetchAufrufe, nachFehler, 'fetch wirft: am selben Tag kein zweiter Abruf')

  globalThis.fetch = async () => { fetchAufrufe++; return { ok: false } }
  setze({ zeit: 0, faellig: [] })
  assert.equal(await meldung(), '', 'Antwort nicht ok: keine Meldung')
  assert.ok(JSON.parse(readFileSync(stateDatei, 'utf8')).zeit > 0, 'Antwort nicht ok: Zustand geschrieben')

  globalThis.fetch = async (url) => {
    if (String(url).includes('registry.npmjs.org')) { fetchAufrufe++; throw new Error('offline') }
    return echtesFetch(url)
  }
  lokaleVersion = '2.56.0'
  setze({ zeit: 0, faellig: [] })
  assert.match(await meldung(), /Git 2\.56\.0 → 2\.56\.1/, 'Claude-Abruf wirft: Git wird trotzdem gemeldet')

  globalThis.fetch = echtesFetch
  const claudeQ = QUELLEN.find((q) => q.name === 'Claude')
  const gitQ = QUELLEN.find((q) => q.name === 'Git')
  const claudeLokalErsatz = claudeQ.lokal
  const gitLokalErsatz = gitQ.lokal
  claudeQ.lokal = () => null
  gitQ.lokal = () => { throw new Error('ENOENT') }
  setze({ zeit: 0, faellig: [] })
  assert.equal(await meldung(), '', 'Paket fehlt, Programm fehlt: keine Meldung, keine Ausnahme')
  const ohneProgramm = JSON.parse(readFileSync(stateDatei, 'utf8'))
  assert.equal(ohneProgramm.lokal.Git, null, 'Programm fehlt: lokal als null gespeichert')
  assert.equal(ohneProgramm.lokal.Claude, null, 'Paket fehlt: lokal als null gespeichert')
  claudeQ.lokal = claudeLokalErsatz
  gitQ.lokal = gitLokalErsatz
  console.log('software-updates-test: ok (gleich, neu, leer, alter Zustand, nur fällige, Weg je Quelle, Fehlerpfad)')
} finally {
  rmSync(home, { recursive: true, force: true })
}
