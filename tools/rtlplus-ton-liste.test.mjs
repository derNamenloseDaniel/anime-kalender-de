/** Die RTL+-Prüfliste: nur, was die Seite als unbestätigt zeigt; RTL+ und der Prime-Kanal getrennt. Kulisse, kein Live-Datenstand. */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { rtlplusTonListe, rtlplusTonText, ZIEL } from './rtlplus-ton-liste.mjs'

const weg = (platform, mehr = {}) => ({ platform, url: `https://x.test/${platform}`, zugang: 'abo', ...mehr })
const titel = (id, titleDe, streams) => ({ id, titleDe, streams })
const titles = [
  titel(900001, 'Zebra', [weg('rtlplus', { dub: true, dubBeleg: 'artikel@2026-12-15' })]),
  titel(900002, 'Ameise|n', [weg('rtlplus', { gemeldet: 'Anime2You', url: '' })]),
  titel(900003, 'Festlegung', [weg('rtlplus', { dub: true, dubBeleg: 'hand@2026-08-23' })]),
  titel(900004, 'Ohne Angabe', [weg('rtlplus')]),
  titel(900005, 'Kanal', [weg('primevideo', { kanal: 'RTL+', gemeldet: 'Anime2You' }), weg('primevideo', { gemeldet: 'Anime2You' })]),
  titel(900006, 'Kanal belegt', [weg('primevideo', { kanal: 'RTL+', dub: true, dubBeleg: 'meldung' }), weg('netflix', { gemeldet: 'Anime2You' })]),
]
const releases = [
  { titleId: 900005, platform: 'primevideo', schedule: { firstEpisodeDate: '2026-10-01' }, sources: ['https://falsch.test'] },
  { titleId: 900005, platform: 'primevideo', kanal: 'RTL+', schedule: { firstEpisodeDate: '2026-12-15' }, sources: ['https://artikel.test/kanal'] },
  { titleId: 900002, platform: 'netflix', schedule: { firstEpisodeDate: '2026-01-01' }, sources: ['https://falsch.test'] },
  { titleId: 900002, platform: 'rtlplus', platformUrl: 'https://plus.rtl.de/ameisen', schedule: { firstEpisodeDate: '2026-12-16' }, sources: ['https://artikel.test/a'] },
]

const liste = rtlplusTonListe(titles, releases)
assert.deepEqual(liste.wege.map((z) => z.id), [900002, 900001], 'nur unbestätigte RTL+-Wege, nach Titel sortiert')
assert.deepEqual(liste.kanal.map((z) => z.id), [900005], 'Prime-Kanal RTL+ getrennt; ohne Kanal und belegt nicht')
assert.equal(liste.uebrige, 1, 'nur der deutsche Weg ohne Kennzeichnung')
assert.deepEqual(liste.wege[0], { id: 900002, titel: 'Ameise|n', start: '2026-12-16', link: 'https://plus.rtl.de/ameisen', quelle: 'https://artikel.test/a' })
assert.deepEqual([liste.kanal[0].start, liste.kanal[0].quelle], ['2026-12-15', 'https://artikel.test/kanal'], 'beim Kanal zählt der Kanal-Termin')

const text = rtlplusTonText(liste)
assert.match(text, /\| Ameise\/n \| 900002 \| 16\.12\.2026 \| \[öffnen\]\(https:\/\/plus\.rtl\.de\/ameisen\) \| \[Artikel\]\(https:\/\/artikel\.test\/a\) \| \|/)
assert.match(text, /\| Zebra \| 900001 \| – \| \[öffnen\]\(https:\/\/x\.test\/rtlplus\) \| – \| \|/)
assert.match(text, /## RTL\+ \(2\)/)
assert.match(text, /## Prime-Video-Kanal RTL\+ \(1\)/)
assert.match(text, /1 weitere RTL\+-Wege/)
assert.match(rtlplusTonText({ wege: [], kanal: [], uebrige: 0 }), /Nichts offen\./)
assert.match(rtlplusTonText({ wege: [{ id: 1, titel: 'T', start: '', link: '', quelle: '' }], kanal: [], uebrige: 0 }), /Titelseite fehlt/)

/* Der Aufruf liest die gebauten Dateien und schreibt die Liste. */
const wurzel = mkdtempSync(join(tmpdir(), 'rtlplus-ton-'))
try {
  mkdirSync(join(wurzel, 'public/data'), { recursive: true })
  mkdirSync(join(wurzel, ZIEL, '..'), { recursive: true })
  writeFileSync(join(wurzel, 'public/data/titles.json'), JSON.stringify(titles))
  writeFileSync(join(wurzel, 'public/data/releases.json'), JSON.stringify(releases))
  execFileSync(process.execPath, [fileURLToPath(new URL('./rtlplus-ton-liste.mjs', import.meta.url))], { env: { ...process.env, AK_ROOT: wurzel }, windowsHide: true, timeout: 30_000 })
  assert.equal(readFileSync(join(wurzel, ZIEL), 'utf8'), text)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
const paket = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
assert.match(paket.scripts['data:extension-liste'], /node tools\/rtlplus-ton-liste\.mjs/, 'läuft mit den übrigen Listen')
assert.ok(readFileSync(new URL('./quellen-liste.sh', import.meta.url), 'utf8').split('\n').includes(`  ${ZIEL}`), 'der Datenlauf committet die Liste')

console.log('ok rtlplus-ton-liste')
