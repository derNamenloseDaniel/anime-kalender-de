/**
 * `wiedervorlage-bestand-pruefen.mjs` (streng) und `erneut-melden.mjs --pruefen` (Hinweis) als Prozess gegen eine Wegwerf-Wurzel mit dem echten `verdacht.mjs`.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

const tools = import.meta.dirname
const wurzel = mkdtempSync(join(tmpdir(), 'wiedervorlage-'))
const datei = (rel, inhalt) => {
  mkdirSync(dirname(join(wurzel, rel)), { recursive: true })
  writeFileSync(join(wurzel, rel), inhalt)
}
const zeile = (id, plattform = 'netflix') => `- { anilistId: ${id}, platform: ${plattform}, seit: '2026-10-01', grund: 'Probe' }\n`
const seite = (id) => `https://www.netflix.com/title/${id}`
const titel = (id, titleDe) => ({ id, titleDe, streams: [{ platform: 'netflix', url: seite(id) }] })
function welt({ yaml = zeile(900001), liste = '900001', ziele = [900001], meta = {} } = {}) {
  datei('data/erneut-melden.yaml', yaml)
  datei('data/dub-confirmed.yaml', '[]\n')
  datei('public/data/titles.json', JSON.stringify([titel(900001, 'Erster'), titel(900002, 'Zweiter')]))
  datei('public/data/cartoons.json', JSON.stringify([titel(-900003, 'Trickfilm')]))
  datei('public/data/meta.json', JSON.stringify(meta))
  datei('public/data/pruefstand.json', JSON.stringify({ anbieter: [{ plattform: 'netflix', ziele: ziele.map((id) => ({ url: seite(id) })) }] }))
  datei('extension/offene-netflix.js', liste)
}
const lauf = (skript, ...args) => spawnSync(process.execPath, [join(tools, skript), ...args], { cwd: tmpdir(), env: { ...process.env, AK_ROOT: wurzel }, encoding: 'utf8', timeout: 60000 })
const streng = () => lauf('wiedervorlage-bestand-pruefen.mjs')

try {
  welt()
  const gruen = streng()
  assert.equal(gruen.status, 0, `alles da: grün (${gruen.stdout}${gruen.stderr})`)
  assert.equal(gruen.stdout, 'VERSTÖSSE: 0\nWiedervorlagen: alle offenen stehen in Prüfliste und Prüfstand\n')

  welt({ liste: '', ziele: [] })
  const fehlt = streng()
  assert.equal(fehlt.status, 1, 'fehlender Listeneintrag: rot')
  assert.match(fehlt.stdout, /^✖ Erster \(900001, netflix\) .*fehlt in: extension\/offene-netflix\.js, public\/data\/pruefstand\.json$/m)

  assert.match(fehlt.stdout, /^VERSTÖSSE: 1$/m)

  /* Ohne deutschen Titel nennt die Zeile den englischen. */
  welt({ yaml: zeile(-900003), liste: '', ziele: [] })
  datei('public/data/cartoons.json', JSON.stringify([{ id: -900003, titleEn: 'Trickfilm', streams: [{ platform: 'netflix', url: seite(-900003) }] }]))
  assert.match(streng().stdout, /^✖ Trickfilm \(-900003, netflix\)/m)

  welt({ liste: '', ziele: [], meta: { quarantaene: [{ titleId: 900001, releases: [] }] } })
  assert.equal(streng().status, 0, 'zurückgestellter Titel: seine Wiedervorlage zählt nicht')
  welt({ yaml: zeile(900009), meta: { quarantaene: [{ titleId: 900009, releases: [] }] } })
  assert.equal(streng().status, 0, 'zurückgestellt und nicht im Bestand: keine unbekannte Kennung')

  welt({ yaml: zeile(-900003), liste: '-900003', ziele: [-900003] })
  assert.equal(streng().status, 0, 'Cartoon-Kennung aus cartoons.json ist bekannt')

  for (const [fall, yaml, muster] of [
    ['unlesbare YAML', '- { anilistId: 900001, platform: netflix\n', /erneut-melden\.yaml ist nicht lesbar/],
    ['keine Liste', 'anilistId: 900001\n', /ist keine Liste/],
    ['unbekannte Kennung', zeile(900009), /unbekannte Kennung 900009 \(netflix\)/],
    ['unbekannter Anbieter', zeile(900001, 'netflx'), /unbekannter Anbieter „netflx“ bei Kennung 900001/],
    ['Anbieter aus dem Prototyp', zeile(900001, 'constructor'), /unbekannter Anbieter „constructor“/],
    ['leerer Eintrag', '- null\n', /unbekannter Anbieter/],
  ]) {
    welt({ yaml })
    const s = streng()
    assert.equal(s.status, 1, `${fall}: streng rot`)
    assert.match(s.stdout, muster, fall)
  }
  welt({ yaml: '- { anilistId: 900001, platform: netflix\n' })
  assert.match(streng().stdout, /^✖ data\/erneut-melden\.yaml ist nicht lesbar: [^\n]+\nVERSTÖSSE: 1\n$/, 'die Meldung bleibt einzeilig')

  /* Ohne cartoons.json und meta.json läuft die Prüfung. */
  welt()
  rmSync(join(wurzel, 'public/data/cartoons.json'))
  rmSync(join(wurzel, 'public/data/meta.json'))
  assert.equal(streng().status, 0, `ohne Nebendateien: grün (${streng().stderr})`)

  /* Nur unter der Adresse oder nur unter der Kennung des Anbieters gelistet: beides zählt. */
  welt({ liste: seite(900001) })
  assert.equal(streng().status, 0, 'Liste führt die Adresse')
  welt({ liste: '{"80063153":{}}' })
  datei('public/data/titles.json', JSON.stringify([{ id: 900001, titleDe: 'Erster', streams: [{ platform: 'netflix', url: seite(80063153) }] }]))
  datei('public/data/pruefstand.json', JSON.stringify({ anbieter: [{ plattform: 'netflix', ziele: [{ url: seite(80063153) }] }] }))
  assert.equal(streng().status, 0, `Liste führt nur die Kennung des Anbieters (${streng().stdout})`)

  /* Titel ohne Weg: Es gilt die Seite seines Termins. */
  welt({ liste: seite(77) })
  datei('public/data/titles.json', JSON.stringify([{ id: 900001, titleDe: 'Erster' }]))
  datei('public/data/releases.json', JSON.stringify([{ titleId: 900001, platform: 'netflix', platformUrl: seite(77) }]))
  datei('public/data/pruefstand.json', JSON.stringify({ anbieter: [{ plattform: 'netflix', ziele: [{ url: seite(77) }] }] }))
  assert.equal(streng().status, 0, `Seite nur am Termin (${streng().stdout})`)

  /* Disney+ hat seine eigene Liste. */
  welt({ yaml: zeile(900001, 'disneyplus') })
  datei('extension/offene-disney.js', '')
  assert.match(streng().stdout, /fehlt in: extension\/offene-disney\.js, public\/data\/pruefstand\.json$/m)

  welt({ yaml: '# nur Kommentar\n' })
  assert.equal(streng().status, 0, 'leere Datei ist gültig')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log('wiedervorlage-bestand-pruefen: alle Fälle grün')
