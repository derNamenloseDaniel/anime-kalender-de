/**
 * Beleg statt Titel (27.12.2026, Demon Slayer 101922 und 166240 verschwanden, weil 142329 ihre Prime-Seite bekam): die ganze Kette
 * in einem Wegwerf-Ordner. Prüfung rot → `tools/quarantaene.mjs sammeln` → Lader und Bau-Phase mit dieser Liste → Prüfung grün mit
 * Meldung. Die unterlegenen Belege wirken nirgends, die Titel bleiben.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import type { DataMeta } from '../shared/meta-typ.ts'

const wurzel = mkdtempSync(join(tmpdir(), 'beleg-sperre-'))
process.on('exit', () => rmSync(wurzel, { recursive: true, force: true }))
const pfad = (...teile: string[]): string => join(wurzel, ...teile)
mkdirSync(pfad('data', 'curated'), { recursive: true })
mkdirSync(pfad('public', 'data'), { recursive: true })

const SEITE = 'B0STREIT01'
const adresse = (asin: string): string => `https://www.amazon.de/gp/video/detail/${asin}`
const block = (id: number, asin: string, mehr = '', plattform = 'primevideo'): string =>
  `- anilistId: ${id}\n  title: "T${id}"\n  platform: ${plattform}\n  url: ${adresse(asin)}\n  dub: true\n  checkedAt: '2026-12-24'\n${mehr}`
// Zwei Unterlegene (31 mit eigener Seite, 33 nur mit der strittigen, dort nur über die Notiz), zwei Besitzer-Blöcke des Siegers 32.
writeFileSync(
  pfad('data', 'dub-confirmed.yaml'),
  block(900031, SEITE) +
    block(900031, 'B0EIGEN001') +
    block(900032, SEITE) +
    block(900033, 'B0EIGEN003', `  note: "Amazon-Seite ${SEITE} gemessen"\n`) +
    block(900031, SEITE, '', 'netflix'),
)
writeFileSync(pfad('data', 'prime-zugeordnet.json'), '{}')
const weg = (asin: string) => ({ platform: 'primevideo', url: adresse(asin) })
const bestand = [
  { id: 900031, streams: [weg('B0EIGEN001')] },
  { id: 900032, streams: [weg(SEITE)] },
  { id: 900033, streams: [] },
]
writeFileSync(pfad('public', 'data', 'titles.json'), JSON.stringify(bestand))

const tsx = resolve('node_modules/tsx/dist/cli.mjs')
const pruefung = resolve('pipeline/check-handbeleg-notizseite-bestand.ts')
const gate = resolve('tools/quarantaene.mjs')
function lauf(argumente: string[]): { status: number | null; aus: string } {
  const r = spawnSync(process.execPath, argumente, { cwd: wurzel, encoding: 'utf8', timeout: 60000, windowsHide: true, env: { ...process.env, AK_NOTIZSEITE_ALTFAELLE: '[]' } })
  return { status: r.status, aus: `${r.stdout}${r.stderr}` }
}

const rot = lauf([tsx, pruefung])
assert.equal(rot.status, 1, rot.aus)
writeFileSync(pfad('pruefung.txt'), rot.aus)
const gesammelt = lauf([gate, 'sammeln', pfad('pruefung.txt'), pfad('liste.json')])
assert.equal(gesammelt.status, 0, gesammelt.aus)
const liste = JSON.parse(readFileSync(pfad('liste.json'), 'utf8')) as { titleId: number; beleg?: string }[]
assert.deepEqual(liste.map((e) => `${e.titleId}@${e.beleg}`), [`900031@${SEITE}`, `900033@${SEITE}`])

// Der Neubau: Lader und Bau-Phase mit dieser Liste.
process.env.AK_ROOT = wurzel
process.env.BAU_QUARANTAENE = pfad('liste.json')
const { ladeHandbelege, loadDubChecks, roheHandbelege } = await import('../pipeline/lib/dub-confirmed.ts')
const { stelleZurueck, vermerkeQuarantaene } = await import('../pipeline/bau/11-9-quarantaene.ts')
const kurz = (c: { anilistId: number; platform: string; url?: string }): string => `${c.anilistId} ${c.platform} ${c.url?.split('/').pop()}`
const erwartet = ['900031 netflix B0STREIT01', '900031 primevideo B0EIGEN001', '900032 primevideo B0STREIT01']
assert.deepEqual(ladeHandbelege().map(kurz).sort(), erwartet, 'nur die unterlegenen Prime-Belege fehlen')
assert.deepEqual(loadDubChecks().map(kurz).sort(), erwartet)
assert.equal(roheHandbelege().length, 3, 'auch als Prüfung (Prüftag) zählen sie nicht')

const titles = new Map(bestand.map((t) => [t.id, t]))
const zurueck = stelleZurueck({ titles: titles as never, releases: [], events: [] })
assert.deepEqual([...titles.keys()], [900031, 900032, 900033], 'kein Titel fällt')
assert.deepEqual(zurueck, [])
const meta = {} as DataMeta
vermerkeQuarantaene(meta, zurueck)
assert.equal(meta.quarantaene, undefined)
assert.deepEqual(meta.belegeZurueckgestellt?.map((e) => `${e.titleId}@${e.beleg}`), [`900031@${SEITE}`, `900033@${SEITE}`])
const ohne = {} as DataMeta
vermerkeQuarantaene(ohne, [], [])
assert.deepEqual(ohne, {}, 'ohne Sperre entsteht kein Feld')
writeFileSync(pfad('public', 'data', 'meta.json'), JSON.stringify(meta))

const gruen = lauf([tsx, pruefung])
assert.equal(gruen.status, 0, gruen.aus)
assert.match(gruen.aus, /VERSTÖSSE: 0/)
writeFileSync(pfad('gruen.txt'), gruen.aus)
assert.equal(lauf([resolve('tools/bestand-warnung-melden.mjs'), pfad('gruen.txt'), pfad('posteingang.jsonl')]).status, 0)
const post = readFileSync(pfad('posteingang.jsonl'), 'utf8').trim().split('\n')
assert.equal(post.length, 1, gruen.aus)
assert.ok(post[0]!.includes(`900031@${SEITE}`) && post[0]!.includes(`900033@${SEITE}`), post[0])
const text = lauf([gate, 'text', pfad('public', 'data', 'meta.json')])
assert.equal(text.status, 0, text.aus)
assert.ok(text.aus.includes(`2 Handbeleg(e) nicht verwendet: 900031 an ${SEITE}`), text.aus)

// Die Bausteine einzeln: Titel-Einträge sind keine Beleg-Sperren und umgekehrt; ohne Sperren bleibt das Sieb, wie es ist.
const { ladeBauListe, ladeBelegSperren } = await import('../pipeline/lib/beleg-sperre.ts')
const { ladeQuarantaene } = await import('../pipeline/lib/quarantaene.ts')
const { oderAusgesetzt } = await import('../pipeline/lib/beleg-sperre.ts')
const titelEintrag = { titleId: 900034, pruefung: 'p', grund: 'g' }
const belegEintrag = { titleId: 900031, beleg: SEITE, pruefung: 'p', grund: 'g' }
writeFileSync(pfad('gemischt.json'), JSON.stringify([titelEintrag, belegEintrag]))
assert.deepEqual(ladeBauListe(pfad('gemischt.json')), [titelEintrag, belegEintrag], 'die Liste selbst sortiert nichts aus')
assert.deepEqual(ladeBauListe(undefined), [], 'ohne BAU_QUARANTAENE stellt der Bau nichts zurück')
assert.deepEqual(ladeQuarantaene(pfad('gemischt.json')), [titelEintrag])
assert.deepEqual(ladeBelegSperren(pfad('gemischt.json')), [belegEintrag])
assert.deepEqual(ladeBelegSperren(''), [])
const nie = (): boolean => false
assert.equal(oderAusgesetzt(nie, []), nie)
const sieb = oderAusgesetzt<{ anilistId: number; platform: string; url: string; weg?: boolean }>((b) => b.weg === true, [belegEintrag])
const zeile = { anilistId: 900031, platform: 'primevideo', url: adresse(SEITE) }
assert.equal(sieb(zeile), true)
assert.equal(sieb({ ...zeile, anilistId: 900032 }), false, 'der Sieger derselben Seite bleibt')
assert.equal(sieb({ ...zeile, url: adresse('B0EIGEN001') }), false)
assert.equal(sieb({ ...zeile, platform: 'netflix' }), false)
assert.equal(sieb({ ...zeile, anilistId: 900032, weg: true }), true, 'das Sieb davor gilt weiter')

// Nur das Gemeldete ist ausgesetzt: Fehlt ein Eintrag in meta.json, bleibt genau dieser Treffer rot.
writeFileSync(pfad('public', 'data', 'meta.json'), JSON.stringify({ belegeZurueckgestellt: meta.belegeZurueckgestellt!.slice(0, 1) }))
const halb = lauf([tsx, pruefung])
assert.equal(halb.status, 1, halb.aus)
assert.ok(halb.aus.includes(`Neue Treffer (Beleg entfernen oder Besitz klären): 900033@${SEITE}`), halb.aus)

console.log('beleg-sperre.test: ok, beide Titel bleiben, nur die unterlegenen Belege fehlen und sind gemeldet.')
