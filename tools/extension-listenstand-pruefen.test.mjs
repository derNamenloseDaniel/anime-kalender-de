/**
 * Test für tools/extension-listenstand-pruefen.cjs (Kette „Listenstand der Erweiterung“: Standdatei, Prüfsumme, Prüfliste, Manifest, amazon.js).
 * Das Werkzeug liest alles relativ zu seinem eigenen Ordner (`__dirname/..`). Der Test kopiert es deshalb in eine Wegwerf-Wurzel unter
 * `os.tmpdir()` (`<wurzel>/tools/…`) und baut dort ein kleines Fixture-Gerüst; die echte Erweiterung und `public/data` bleiben unberührt.
 * Fälle: Grundfall grün (Exit 0, „alles grün“, keine FEHL-Zeile); je ein Fall pro Prüfung, in dem genau diese FEHL-Zeile (und nur die
 * Folgezeilen, die zwangsläufig mitkippen) erscheint und der Exit 1 ist: Standdatei fehlt, Prüfsumme zu kurz, Prüfsumme weicht ab,
 * zwei Zuweisungen in der Prüfliste, Prüfliste kein JSON, Prüfliste `null`, Manifest lädt die Standdatei nicht / nicht mit amazon.js,
 * amazon.js liest den Stand nicht / hält ihn nicht gegen die Live-Summe / meldet den Befund nicht, Manifest ohne Host-Erlaubnis.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const werkzeug = join(dirname(fileURLToPath(import.meta.url)), 'extension-listenstand-pruefen.cjs')
const SUMME = 'abcdef0123456789'
const wurzeln = new Set()
process.on('exit', () => wurzeln.forEach((w) => rmSync(w, { recursive: true, force: true })))

const GUT = () => ({
  'extension/offene-amazon-stand.js': `globalThis.AK_OFFENE_AMAZON_STAND = "${SUMME}"\n`,
  'public/data/pruefliste-stand.json': JSON.stringify({ amazon: SUMME }),
  'extension/offene-amazon.js': 'globalThis.AK_OFFENE_AMAZON = {"titel":["a"]};\n',
  'extension/manifest.json': JSON.stringify({
    content_scripts: [{ js: ['offene-amazon-stand.js', 'amazon.js'] }],
    host_permissions: ['https://anime-kalender.de/*'],
  }),
  'extension/amazon.js': "const s = globalThis.AK_OFFENE_AMAZON_STAND; fetch('https://anime-kalender.de/data/pruefliste-stand.json'); const listeVeraltet = true\n",
})

function fahre(abweichung) {
  const wurzel = mkdtempSync(join(tmpdir(), 'listenstand-test-'))
  wurzeln.add(wurzel)
  mkdirSync(join(wurzel, 'tools'))
  copyFileSync(werkzeug, join(wurzel, 'tools', 'extension-listenstand-pruefen.cjs'))
  const dateien = { ...GUT(), ...abweichung }
  for (const [pfad, inhalt] of Object.entries(dateien)) {
    if (inhalt === null) continue
    mkdirSync(dirname(join(wurzel, pfad)), { recursive: true })
    writeFileSync(join(wurzel, pfad), inhalt)
  }
  const r = spawnSync(process.execPath, [join(wurzel, 'tools', 'extension-listenstand-pruefen.cjs')], { encoding: 'utf8', timeout: 30_000 })
  const fehl = r.stdout.split('\n').filter((z) => z.startsWith('  FEHL ')).map((z) => z.slice(7))
  return { status: r.status, fehl, aus: r.stdout }
}

const FAELLE = [
  ['Standdatei fehlt', { 'extension/offene-amazon-stand.js': null }, ['extension/offene-amazon-stand.js vorhanden', 'trägt eine Prüfsumme (—)', `stimmt mit der ausgelieferten überein (${SUMME})`]],
  ['Prüfsumme zu kurz', { 'extension/offene-amazon-stand.js': 'globalThis.AK_OFFENE_AMAZON_STAND = "abc"\n' }, ['trägt eine Prüfsumme (—)', `stimmt mit der ausgelieferten überein (${SUMME})`]],
  ['Prüfsumme weicht ab', { 'public/data/pruefliste-stand.json': JSON.stringify({ amazon: '0123456789abcdef' }) }, ['stimmt mit der ausgelieferten überein (0123456789abcdef)']],
  ['zwei Zuweisungen', { 'extension/offene-amazon.js': 'globalThis.AK_OFFENE_AMAZON = {"t":"globalThis."};\n' }, ['die Prüfliste enthält genau eine Zuweisung']],
  ['Prüfliste kein JSON', { 'extension/offene-amazon.js': 'globalThis.AK_OFFENE_AMAZON = {a:1};\n' }, ['die Prüfliste parst als JSON']],
  ['Prüfliste null', { 'extension/offene-amazon.js': 'globalThis.AK_OFFENE_AMAZON = null;\n' }, ['die Prüfliste parst als JSON']],
  ['Manifest lädt Standdatei nicht', { 'extension/manifest.json': JSON.stringify({ content_scripts: [{ js: ['amazon.js'] }], host_permissions: ['https://anime-kalender.de/*'] }) }, ['das Manifest lädt sie zusammen mit amazon.js']],
  ['Manifest lädt Standdatei in anderer Gruppe', { 'extension/manifest.json': JSON.stringify({ content_scripts: [{ js: ['offene-amazon-stand.js'] }, { js: ['amazon.js'] }], host_permissions: ['https://anime-kalender.de/*'] }) }, ['das Manifest lädt sie zusammen mit amazon.js']],
  ['amazon.js liest Stand nicht', { 'extension/amazon.js': "fetch('https://anime-kalender.de/data/pruefliste-stand.json'); const listeVeraltet = true\n" }, ['amazon.js liest den Stand']],
  ['amazon.js ohne Live-Abgleich', { 'extension/amazon.js': 'const s = globalThis.AK_OFFENE_AMAZON_STAND; const listeVeraltet = true\n' }, ['amazon.js hält sie gegen die ausgelieferte Prüfsumme']],
  ['amazon.js ohne Befund', { 'extension/amazon.js': "const s = globalThis.AK_OFFENE_AMAZON_STAND; fetch('https://anime-kalender.de/data/pruefliste-stand.json')\n" }, ['der Befund erreicht die Anzeige']],
  ['Manifest ohne Host-Erlaubnis', { 'extension/manifest.json': JSON.stringify({ content_scripts: [{ js: ['offene-amazon-stand.js', 'amazon.js'] }], host_permissions: ['https://example.org/*'] }) }, ['das Manifest erlaubt den Abruf von anime-kalender.de']],
  ['Manifest ganz ohne Host-Liste', { 'extension/manifest.json': JSON.stringify({ content_scripts: [{ js: ['offene-amazon-stand.js', 'amazon.js'] }] }) }, ['das Manifest erlaubt den Abruf von anime-kalender.de']],
]

const MANI_OK = (gruppen) => JSON.stringify({ content_scripts: gruppen, host_permissions: ['https://anime-kalender.de/*'] })
FAELLE.push(
  ['Prüfsumme ohne Anführungszeichen', { 'extension/offene-amazon-stand.js': `globalThis.AK_OFFENE_AMAZON_STAND = ${SUMME}\n` }, ['trägt eine Prüfsumme (—)', `stimmt mit der ausgelieferten überein (${SUMME})`]],
  ['Vorspann steht nicht am Anfang der Prüfliste', { 'extension/offene-amazon.js': '[1]\nglobalThis.AK_OFFENE_AMAZON = ;\n' }, ['die Prüfliste parst als JSON']],
  ['Prüfliste ist eine Zahl', { 'extension/offene-amazon.js': 'globalThis.AK_OFFENE_AMAZON = 5;\n' }, ['die Prüfliste parst als JSON']],
  ['Manifest lädt nur die Standdatei', { 'extension/manifest.json': MANI_OK([{ js: ['offene-amazon-stand.js'] }]) }, ['das Manifest lädt sie zusammen mit amazon.js']],
  ['Manifest ohne content_scripts', { 'extension/manifest.json': JSON.stringify({ host_permissions: ['https://anime-kalender.de/*'] }) }, ['das Manifest lädt sie zusammen mit amazon.js']],
)
/* Grün trotz Besonderheiten: nur diese Zeilen dürfen die Prüfung nicht kippen */
const GRUEN = [
  ['Wort globalThis ohne Punkt in der Prüfliste', { 'extension/offene-amazon.js': 'globalThis.AK_OFFENE_AMAZON = {"t":"globalThis"};\n' }],
  ['Strichpunkt fehlt am Ende der Prüfliste', { 'extension/offene-amazon.js': 'globalThis.AK_OFFENE_AMAZON = {"t":1}' }],
  ['Prüfliste mit Leerzeichen am Ende', { 'extension/offene-amazon.js': 'globalThis.AK_OFFENE_AMAZON = {"t":1};  \n\n' }],
  ['Prüfliste ist ein Array', { 'extension/offene-amazon.js': 'globalThis.AK_OFFENE_AMAZON = [1];\n' }],
  ['Manifest: zweite Gruppe trägt die Dateien, erste hat kein js', { 'extension/manifest.json': MANI_OK([{ matches: [] }, { js: ['x.js'] }, { js: ['offene-amazon-stand.js', 'amazon.js'] }]) }],
]

const gut = fahre({})
assert.equal(gut.status, 0, gut.aus)
assert.deepEqual(gut.fehl, [])
assert.ok(gut.aus.includes('alles grün'), 'Grundfall meldet „alles grün“')

for (const [name, abweichung] of GRUEN) {
  const r = fahre(abweichung)
  assert.equal(r.status, 0, `${name}: grün erwartet\n${r.aus}`)
  assert.deepEqual(r.fehl, [], name)
}

for (const [name, abweichung, erwartet] of FAELLE) {
  const r = fahre(abweichung)
  assert.equal(r.status, 1, `${name}: Exit 1 erwartet\n${r.aus}`)
  assert.deepEqual(r.fehl, erwartet, `${name}: FEHL-Zeilen\n${r.aus}`)
  assert.ok(r.aus.includes(`${erwartet.length} Fehler`), `${name}: Schlusszeile nennt ${erwartet.length} Fehler`)
}

console.log(`extension-listenstand-pruefen.test: Grundfall + ${GRUEN.length} Grünfälle + ${FAELLE.length} Fehlerfälle`)
