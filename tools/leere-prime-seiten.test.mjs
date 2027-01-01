/**
 * Eine leer gemeldete Prime-Seite (`ohne-folgen=1`) führt genau dann zu einer Suche, wenn der Titel keine andere Seite hat, und nur einmal.
 * Echter Erzeuger (`extension-offene-amazon.mjs`) in einem Wegwerf-Ordner (`AK_ROOT`).
 * Aufruf: node tools/leere-prime-seiten.test.mjs
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { titelMitLeererSeite } from './leere-prime-seiten.mjs'

const seite = (asin) => `https://www.amazon.de/gp/video/detail/${asin}`
const SUCHE = 'https://www.amazon.de/s?k=Leerprobe&i=instant-video'
const ALT = seite('B0LEER0001')
const beleg = (url, rest) => `- anilistId: 900501\n  title: "Leerprobe"\n  platform: primevideo\n  url: ${url}\n${rest}  checkedAt: '2027-01-01'\n`
const sperre = (note) => `  staffelseiteGesperrt: true\n  staffel: 1\n  note: "${note}"\n`
const LEER = beleg(ALT, sperre('Amazon-Seite B0LEER0001: nur 0 von null Folgen geladen, nur-staffelseite=1, ohne-folgen=1'))
const REGION = beleg(ALT, sperre('Amazon-Seite B0LEER0001: nur 0 von 12 Folgen geladen, nur-staffelseite=1'))

/** Der Suchauftrag, den der echte Lauf für den Titel schreibt. */
function auftrag(belege, streams = []) {
  const wurzel = mkdtempSync(join(tmpdir(), 'leere-seite-'))
  const schreibe = (pfad, inhalt) => {
    mkdirSync(join(wurzel, pfad, '..'), { recursive: true })
    writeFileSync(join(wurzel, pfad), typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt))
  }
  try {
    schreibe('public/data/titles.json', [{ id: 900501, titleDe: 'Leerprobe', titleEn: 'Empty Probe', format: 'TV', episodes: 12, jpYear: 2019, streams }])
    for (const datei of ['cartoons', 'releases']) schreibe(`public/data/${datei}.json`, [])
    schreibe('data/suchadressen-offen.json', [])
    for (const datei of ['anbieter-staffeln', 'kanal-widerspruch', 'link-check', 'anisearch', 'justwatch-audio']) schreibe(`data/${datei}.json`, {})
    schreibe('data/pruefliste-regeln.json', { erweitert: true })
    schreibe('data/dub-confirmed.yaml', belege)
    mkdirSync(join(wurzel, 'extension'), { recursive: true })
    const lauf = spawnSync(process.execPath, [resolve(import.meta.dirname, 'extension-offene-amazon.mjs')], { env: { ...process.env, AK_ROOT: wurzel }, encoding: 'utf8', windowsHide: true, timeout: 120_000 })
    assert.equal(lauf.status, 0, lauf.stderr)
    return JSON.parse(readFileSync(join(wurzel, 'public/data/prime-suche.json'), 'utf8'))[SUCHE]
  } finally {
    rmSync(wurzel, { recursive: true, force: true })
  }
}

const gesucht = auftrag(LEER)
assert.equal(gesucht?.id, 900501, 'einzige Seite leer: es wird gesucht')
assert.equal(gesucht.suchbegriffEn, 'Empty Probe')
assert.match(gesucht.erneut, /führt keine Folgen/)
assert.equal(auftrag(LEER, [{ platform: 'primevideo', url: seite('B0LEER0002'), dub: true }]), undefined, 'andere Seite bekannt: keine Suche')
assert.equal(auftrag(LEER + beleg(SUCHE, '  available: false\n')), undefined, 'Suche ergebnislos gemeldet: nicht noch einmal')

/* Die übrigen Fälle ohne den ganzen Lauf. */
const LEERE = { url: ALT, staffelseiteGesperrt: true, note: 'x, nur-staffelseite=1, ohne-folgen=1' }
const offen = (belege, streams = [], fortsetzung = false) => titelMitLeererSeite([{ id: 1, streams }], new Map([[1, belege]]), () => fortsetzung).length === 1
assert.equal(offen([LEERE]), true)
assert.equal(offen([]), false, 'kein Beleg')
assert.equal(offen([LEERE], [{ platform: 'primevideo', url: ALT }]), true, 'der leere Weg selbst, noch im Bestand, ist keine andere Seite')
assert.equal(offen([LEERE], [], true), false, 'Fortsetzung: die Suche führt auf Staffel 1')
assert.equal(offen([{ ...LEERE, note: 'x, nur-staffelseite=1' }]), false, 'nur in der Region gesperrt')
assert.equal(offen([{ url: ALT, available: false, note: 'ohne-folgen=1' }]), false, 'Zeichen ohne Sperre')
assert.equal(offen([LEERE, { url: ALT.replace('/gp/video/detail/', '/dp/'), dub: false }]), true, 'älterer Beleg derselben Seite zählt nicht als andere')
assert.equal(offen([LEERE, { url: seite('B0LEER0002'), available: false }]), false, 'andere Seite schon geprüft')
assert.equal(offen([LEERE, { dub: true }]), false, 'Beleg ohne Adresse: unklar, also keine Suche')
assert.equal(offen([LEERE], [{ platform: 'primevideo', url: SUCHE }, { platform: 'netflix', url: 'https://www.netflix.com/title/1' }]), true, 'eine Suchadresse und andere Anbieter sind keine Prime-Seite')
assert.equal(auftrag(REGION), undefined, 'gesperrte Region: wie bisher keine Suche')
console.log('Leere Prime-Seiten: gesucht wird genau einmal, wenn keine andere Seite bekannt ist.')
