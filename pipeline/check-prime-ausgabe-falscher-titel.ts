/**
 * Prime-Seite, die nach Folgenzahl und Ausgabe (gti) einem anderen Titel gehört (01.01.2027, Demon Slayer und JoJo): die Anlassfälle mit
 * festen Werten, dazu die Seiten, die zu Recht an mehreren Titeln stehen. Ohne Netz und ohne Bestand.
 *
 *   npx tsx pipeline/check-prime-ausgabe-falscher-titel.ts
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { findeFalscheAusgabe, UNGEKLAERT, type Zugeordnet } from './lib/prime-ausgabe-falscher-titel.ts'
import { findeFalscheStaffel, type SeitenBeleg, type SeitenTitel } from './lib/prime-seite-andere-staffel.ts'

const P = 'https://www.amazon.de/gp/video/detail/'
const gti = (n: number): string => `amzn1.dv.gti.0000000${n}-0000-4000-8000-000000000000`
const titel = (id: number, franchiseId: number, episodes: number | undefined, ...seiten: string[]): SeitenTitel => ({
  id,
  franchiseId,
  episodes,
  streams: seiten.map((s) => ({ platform: 'primevideo', url: P + s })),
})
const beleg = (anilistId: number, seite: string, folgen: number, g?: number, rest: Partial<SeitenBeleg> = {}): SeitenBeleg => ({
  anilistId,
  url: P + seite,
  checkedAt: '2026-10-16',
  dub: true,
  note: `Amazon-Seite ${seite}: alle ${folgen} Folgen geprüft${g ? `, zugang=abo, gti=${gti(g)}` : ''}`,
  ...rest,
})
let faelle = 0
const fall = (name: string, t: SeitenTitel[], b: SeitenBeleg[], soll: string[], z: Zugeordnet = {}, belegt: Record<string, string> = {}): void => {
  faelle++
  assert.deepEqual(findeFalscheAusgabe(t, b, z, belegt).map((f) => `${f.id} ${f.seite} ${f.folgen}/${f.titelFolgen} eher ${f.gehoertEher}`), soll, name)
}

/* Demon Slayer: Die Reihe hat zwei Titel mit 11 Folgen, erst die gti nennt den richtigen. Keine der Seiten steht als Weg am falschen Titel. */
const slayer = [titel(900101, 900101, 26), titel(900102, 900101, 11), titel(900103, 900101, 11, 'B0SCHMIED1'), titel(900104, 900101, 8, 'B0HASHIRA8')]
const schmied = beleg(900103, 'B0SCHMIED1', 11, 1)
fall('gleiche gti, 11 Folgen an einem Titel mit 8', slayer, [schmied, beleg(900104, 'B0SCHMIED2', 11, 1)], ['900104 B0SCHMIED2 11/8 eher 900103'])
fall('andere gti: zwei Titel mit 11 Folgen, also kein Urteil', slayer, [schmied, beleg(900104, 'B0SCHMIED2', 11, 2)], [])
fall('ohne gti: nur ein Titel der Reihe hat 26 Folgen', slayer, [beleg(900104, 'B0SLAYER26', 26)], ['900104 B0SLAYER26 26/8 eher 900101'])
fall('ein belegtes Nein an der falschen Seite zählt ebenso', slayer, [schmied, beleg(900104, 'B0SCHMIED2', 11, 1, { dub: false })], ['900104 B0SCHMIED2 11/8 eher 900103'])
fall('ohne Sprachurteil trägt der Beleg nichts Falsches', slayer, [schmied, beleg(900104, 'B0SCHMIED2', 11, 1, { dub: undefined })], [])
fall('„nicht das Werk“ ist schon entschieden', slayer, [schmied, beleg(900104, 'B0SCHMIED2', 11, 1), beleg(900104, 'B0SCHMIED2', 11, 1, { dub: undefined, available: false })], [])
fall('die gti der zweiten Seite steht nur in amazon-gti-belegt.json', slayer, [beleg(900103, 'B0SCHMIED1', 11), beleg(900104, 'B0SCHMIED2', 11, 1)], ['900104 B0SCHMIED2 11/8 eher 900103'], {}, { 'amazon:b0schmied1': gti(1) })
fall('die gti beider Seiten steht nur in amazon-gti-belegt.json', slayer, [beleg(900103, 'B0SCHMIED1', 11), beleg(900104, 'B0SCHMIED2', 11)], ['900104 B0SCHMIED2 11/8 eher 900103'], {}, { 'amazon:b0schmied1': gti(1), 'amazon:b0schmied2': gti(1) })
fall('ohne Seite in der Notiz zählt die Adresse', slayer, [beleg(900104, 'B0SLAYER26', 26, undefined, { note: 'Tonspuren: alle 26 Folgen geprüft' })], ['900104 B0SLAYER26 26/8 eher 900101'])
fall('zwei Folgen mehr sind OVAs', [titel(900103, 900101, 10), titel(900104, 900101, 8)], [beleg(900103, 'B0SCHMIED1', 10, 1), beleg(900104, 'B0SCHMIED2', 10, 1)], [])
fall('ein Titel ohne Folgenzahl ist nicht messbar', [titel(900103, 900101, 11), titel(900104, 900101, undefined)], [schmied, beleg(900104, 'B0SCHMIED2', 11, 1)], [])
fall('ein Besitzer ohne Folgenzahl erklärt nichts', [titel(900102, 900101, 11), titel(900103, 900101, undefined), titel(900104, 900101, 8), titel(900105, 900101, 11)], [schmied, beleg(900104, 'B0SCHMIED2', 11, 1)], [])

fall('eine unbekannte Folgenzahl ergänzt nichts', [titel(900103, 900101, 10), titel(900104, 900101, 7), titel(900105, 900101, undefined)], [beleg(900103, 'B0SCHMIED1', 11, 1), beleg(900104, 'B0SCHMIED2', 11, 1)], [])

/* JoJo: 48 Folgen sind 24 + 24, die zwei Titel mit 39 tragen die Seite zu Unrecht. */
const jojo = [titel(900110, 900110, 26), titel(900111, 900110, 24, 'B0STARDUST'), titel(900112, 900110, 24, 'B0STARDUST'), titel(900113, 900110, 39), titel(900114, 900110, 39)]
const stardust = [beleg(900111, 'B0STARDUST', 48, 3), beleg(900112, 'B0STARDUST', 48, 3)]
fall('zwei Titel zusammen erklären die Seite', jojo, [...stardust, beleg(900113, 'B0STARDUS2', 48, 3), beleg(900114, 'B0STARDUS2', 48, 3)], ['900113 B0STARDUS2 48/39 eher 900111', '900114 B0STARDUS2 48/39 eher 900111'])

/* Nur in prime-zugeordnet.json: Es zählt die gelesene Seite, nicht die Adresse des Einstiegs. */
const schatten = [titel(900120, 900120, 20, 'B0SCHATT01'), titel(900121, 900120, 12, 'B0SCHATT02')]
const schattenBelege = [beleg(900120, 'B0SCHATT01', 20), beleg(900121, 'B0SCHATT02', 12)]
const meldung = (plattform: string): Zugeordnet => ({ [`${P}B0SCHATT02#1`]: { titleId: 900121, plattform, seite: 'B0SCHATT01' }, [`${P}B0SCHATT02`]: { titleId: 900121, plattform, seite: null } })
fall('Meldung an der Seite der anderen Staffel', schatten, schattenBelege, ['900121 B0SCHATT01 20/12 eher 900120'], meldung('primevideo'))
fall('Meldung eines anderen Anbieters', schatten, schattenBelege, [], meldung('netflix'))

/* Auch über Reihen hinweg, und auch wenn die Seite weniger Folgen hat; ohne gti ist „weniger“ nie ein Grund. */
fall('fremde Reihe, gleiche gti', [titel(900130, 900130, 12), titel(900131, 900131, 18)], [beleg(900130, 'B0FREMD018', 18, 4), beleg(900131, 'B0BOOGIE18', 18, 4)], ['900130 B0FREMD018 18/12 eher 900131'])
const magie = [titel(900140, 900140, 26, 'B0MAGIE013'), titel(900141, 900140, 13, 'B0VISITOR1')]
fall('weniger Folgen, gleiche gti', magie, [beleg(900140, 'B0MAGIE013', 13, 5), beleg(900141, 'B0VISITOR1', 13, 5)], ['900140 B0MAGIE013 13/26 eher 900141'])
fall('weniger Folgen ohne gti: Amazon teilt Staffeln', magie, [beleg(900140, 'B0MAGIE013', 13)], [])

/* Die Seite deckt mehrere Titel: kein Fund, auch wenn Staffel 1 zufällig genau so viele Folgen hat. */
const braut = [titel(900150, 900150, 24), titel(900151, 900150, 12, 'B0BRAUT024'), titel(900152, 900150, 12, 'B0BRAUT025')]
const brautBelege = [beleg(900151, 'B0BRAUT024', 24, 6), beleg(900152, 'B0BRAUT025', 24, 6)]
fall('zwei halbe Staffeln', braut, brautBelege, [])
assert.deepEqual(findeFalscheStaffel(braut, brautBelege), [], 'zwei halbe Staffeln auch in der Prüfung der gezeigten Wege')
assert.deepEqual(findeFalscheStaffel([braut[0]!, titel(900151, 900150, 11, 'B0BRAUT024'), braut[2]!], brautBelege).map((f) => f.gehoertEher), [900150, 900150], 'Gegenfall: 11 + 12 ergibt nicht 24')
fall('Sammelseite aus drei Titeln', [titel(900160, 900160, 13), titel(900161, 900160, 11, 'B0SAMMEL24'), titel(900162, 900160, 12, 'B0SAMMEL24'), titel(900163, 900160, 1, 'B0SAMMEL24')], [beleg(900161, 'B0SAMMEL24', 24)], [])
fall('ein Träger außerhalb des Bestands zählt für die Sammelseite nichts', [titel(900160, 900160, 24), titel(900161, 900160, 11, 'B0SAMMEL24'), titel(900162, 900160, 12, 'B0SAMMEL24')], [beleg(900161, 'B0SAMMEL24', 24), beleg(900199, 'B0SAMMEL24', 24)], ['900161 B0SAMMEL24 24/11 eher 900160', '900162 B0SAMMEL24 24/12 eher 900160'])
/* Die Liste der ungeklärten Paare soll nur kürzer werden; ein neues Paar braucht einen Grund und eine Zeile hier. */
assert.deepEqual(Object.keys(UNGEKLAERT), ['20458 B0CN3Q9DH8', '136829 B0CJRYSM4P', '136829 B0CJS1WJHC'])

/* Der echte Aufrufer als Prozess: Die Bestandswache liest Meldungen, gti-Liste und Sperrliste, warnt und nennt die ungeklärten Paare getrennt. */
const waechter = fileURLToPath(new URL('./check-zuordnung-fremd-bestand.ts', import.meta.url))
const wurzel = mkdtempSync(join(tmpdir(), 'ak-prime-ausgabe-'))
const schreibe = (datei: string, inhalt: unknown): void => writeFileSync(join(wurzel, datei), JSON.stringify(inhalt))
const lauf = (gesperrt: unknown[]): string => {
  schreibe(join('data', 'belege-entfernt.yaml'), gesperrt)
  const env = { ...process.env, AK_ROOT: wurzel, BAU_QUARANTAENE: join(wurzel, 'marken.jsonl') }
  return spawnSync(process.execPath, ['--import', import.meta.resolve('tsx'), waechter], { cwd: wurzel, env, encoding: 'utf8', timeout: 60_000 }).stdout
}
try {
  mkdirSync(join(wurzel, 'public', 'data'), { recursive: true })
  mkdirSync(join(wurzel, 'data'))
  const ungeklaert = [titel(136829, 120209, 1, 'B0CJRYSM4P'), titel(120209, 120209, 12, 'B0CJRYSM4P')]
  /* Geteilte Seite, die nur als Teil von Staffel 1 aufgeht (22 + 26 = 48): das findet allein die Prüfung der gezeigten Wege. */
  const rancher = [titel(900171, 900171, 48, 'B0RANCH022'), titel(900172, 900171, 25, 'B0RANCH022', 'B0RANCH025')]
  const rancherBelege = [beleg(900171, 'B0RANCH022', 22), beleg(900171, 'B0RANCH026', 26), beleg(900172, 'B0RANCH025', 25)]
  schreibe(join('public', 'data', 'titles.json'), [...schatten, ...slayer, ...ungeklaert, ...rancher])
  schreibe(join('data', 'dub-confirmed.yaml'), [...schattenBelege, beleg(900103, 'B0SCHMIED1', 11), beleg(900104, 'B0SCHMIED2', 11, 1), beleg(120209, 'B0CJRYSM4P', 12), ...rancherBelege])
  schreibe(join('data', 'prime-zugeordnet.json'), meldung('primevideo'))
  schreibe(join('data', 'amazon-gti-belegt.json'), { 'amazon:b0schmied1': gti(1) })
  schreibe(join('data', 'zuordnung-fremd-bekannt.json'), [])
  const offen = lauf([])
  assert.match(offen, /⚠ WARNUNG Prime-Seiten: 3 Titel .*900121 B0SCHATT01 \(20 Folgen, Titel 12, eher 900120\).*: 900121, 900104, 900172\n/)
  assert.match(offen, /900104 B0SCHMIED2 \(11 Folgen, Titel 8, eher 900103\)/)
  assert.match(offen, /Prime-Seiten ungeklärt, bleiben stehen: 136829 B0CJRYSM4P\n/)
  assert.ok(!/WARNUNG.*136829/.test(offen), 'ein ungeklärtes Paar warnt nicht')
  const gesperrt = lauf([{ anilistId: 900121, url: `${P}B0SCHATT01`, grund: 'x', entferntAm: '2027-01-01' }])
  assert.match(gesperrt, /⚠ WARNUNG Prime-Seiten: 2 Titel .*: 900104, 900172\n/)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log(`check-prime-ausgabe-falscher-titel ✓ (${faelle} Fälle, 2 Läufe der Bestandswache)`)
