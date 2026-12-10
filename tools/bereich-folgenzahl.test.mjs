/**
 * Test zu pipeline/lib/bereich-folgenzahl.ts und pipeline/check-bereich-folgenzahl-bestand.ts (N-46): Ein Synchro-Bereich über der Folgenzahl
 * ist rot, außer die Folgen darüber stehen im Handbeleg als `sonderfolgen`; Bereich = Folgenzahl und Titel ohne `episodes` sind nicht rot.
 * Erster Teil: reine Funktion mit festen Werten. Zweiter Teil: das CLI als Prozess an einer Kulisse (`AK_ROOT` im Temp-Ordner, kein echter Bestand).
 * Aufruf: node tools/bereich-folgenzahl.test.mjs
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { bereicheUeberFolgenzahl, sonderfolgenDesWegs } from '../pipeline/lib/bereich-folgenzahl.ts'
import { hoechsteEchteFolge } from '../pipeline/lib/dub-confirmed.ts'

const weg = (platform, url, bis, extra = []) => ({ platform, url, dubRanges: [{ from: 1, to: bis, dub: true }, ...extra] })
const titel = (id, episodes, streams) => ({ id, episodes, streams })
const ids = (r) => r.treffer.map((t) => `${t.titleId}|${t.platform}|${t.bis}`)

// ---- reine Funktion ----
{
  const belege = [
    { anilistId: 2, platform: 'primevideo', url: 'U2', sonderfolgen: [12] },
    { anilistId: 3, platform: 'primevideo', url: 'U3', sonderfolgen: [14] },
    { anilistId: 4, platform: 'primevideo', url: 'ANDERE', sonderfolgen: [12] },
    { anilistId: 5, platform: 'netflix', sonderfolgen: [12] },
    { anilistId: 99, platform: 'primevideo', url: 'U11', sonderfolgen: [12] },
  ]
  const r = bereicheUeberFolgenzahl(
    [
      titel(1, 11, [weg('primevideo', 'U1', 12)]), // über, keine Sonderfolge -> rot
      titel(6, 24, [weg('crunchyroll', 'U6', 26)]), // über -> rot (zweites rotes Glied)
      titel(2, 11, [weg('primevideo', 'U2', 12)]), // Sonderfolge 12 belegt -> grün
      titel(7, 12, [weg('primevideo', 'U7', 12), weg('netflix', 'N7', 12)]), // genau Folgenzahl -> grün (zwei Wege)
      titel(3, 11, [weg('primevideo', 'U3', 12)]), // Sonderfolge 14 deckt 12 nicht -> rot
      titel(4, 11, [weg('primevideo', 'U4', 12)]), // Sonderfolge an anderer Adresse -> rot
      titel(5, 11, [weg('primevideo', 'U5', 12)]), // Sonderfolge auf anderer Plattform -> rot
      titel(11, 11, [weg('primevideo', 'U11', 12)]), // Beleg eines anderen Titels an derselben Adresse -> rot
      titel(8, undefined, [weg('primevideo', 'U8', 99)]), // laufend, ohne episodes -> nicht gemeldet
      titel(9, undefined, [weg('netflix', 'N9', 30), weg('primevideo', 'U9', 5)]), // zwei Wege ohne episodes
      titel(10, 12, [{ platform: 'primevideo', url: 'U10' }]), // Weg ohne Bereich -> weder geprüft noch gemeldet
    ],
    belege,
  )
  assert.deepEqual(ids(r), ['1|primevideo|12', '6|crunchyroll|26', '3|primevideo|12', '4|primevideo|12', '5|primevideo|12', '11|primevideo|12'])
  assert.equal(r.geprueft, 9, 'geprüft: Wege mit Bereich bei bekannter Folgenzahl (1, 6, 2, 7a, 7b, 3, 4, 5, 11)')
  assert.equal(r.ohneFolgenzahl, 3, 'Wege mit Bereich an Titeln ohne Folgenzahl: 8, 9a, 9b')
  assert.equal(r.treffer[0].folgen, 11)
  assert.equal(r.treffer[0].url, 'U1')
  // Sonderfolge 12 und Bereich bis 13: die 13 zählt weiter
  const r2 = bereicheUeberFolgenzahl([titel(2, 11, [weg('primevideo', 'U2', 13)]), titel(20, 11, [weg('primevideo', 'U20', 12)])], [
    { anilistId: 2, platform: 'primevideo', url: 'U2', sonderfolgen: [12] },
    { anilistId: 20, platform: 'primevideo', sonderfolgen: [12] },
  ])
  assert.deepEqual(ids(r2), ['2|primevideo|13'], 'Folge 13 ist keine Sonderfolge; Beleg ohne Adresse gilt für die Plattform')
  assert.deepEqual(sonderfolgenDesWegs(belege, 2, { platform: 'primevideo', url: 'U2' }), [12])
  assert.deepEqual(sonderfolgenDesWegs(belege, 2, { platform: 'primevideo', url: 'X' }), [], 'fremde Adresse')
}

// hoechsteEchteFolge (Zählung ohne Sonderfolgen am oberen Ende)
assert.equal(hoechsteEchteFolge({ from: 1, to: 12 }, [12]), 11)
assert.equal(hoechsteEchteFolge({ from: 1, to: 12 }, [11, 12]), 10)
assert.equal(hoechsteEchteFolge({ from: 12, to: 12 }, [12]), 0, 'Spanne nur aus Sonderfolgen')
assert.equal(hoechsteEchteFolge({ to: 5 }, []), 5)
assert.equal(hoechsteEchteFolge({ from: 1, to: 12 }, [5]), 12, 'Sonderfolge in der Mitte verdeckt nichts')

// ---- Prozess: das CLI an einer Kulisse ----
const repo = join(dirname(fileURLToPath(import.meta.url)), '..')
const wurzel = mkdtempSync(join(tmpdir(), 'bereich-folgenzahl-'))
function lauf(titles, yamlText) {
  mkdirSync(join(wurzel, 'public/data'), { recursive: true })
  mkdirSync(join(wurzel, 'data'), { recursive: true })
  writeFileSync(join(wurzel, 'public/data/titles.json'), JSON.stringify(titles))
  writeFileSync(join(wurzel, 'data/dub-confirmed.yaml'), yamlText)
  const r = spawnSync(process.execPath, [join(repo, 'node_modules/tsx/dist/cli.mjs'), join(repo, 'pipeline/check-bereich-folgenzahl-bestand.ts')], {
    env: { ...process.env, AK_ROOT: wurzel },
    cwd: wurzel,
    encoding: 'utf8',
    timeout: 120_000,
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  return { status: r.status, ausgabe: `${r.stdout}${r.stderr}` }
}
const BELEG = ['- anilistId: 900002', '  platform: primevideo', '  url: U2', '  sonderfolgen: [12]', '- anilistId: 900009', '  platform: netflix', '  sonderfolgen: [3]'].join('\n')
try {
  const rot = lauf([titel(900001, 11, [weg('primevideo', 'U1', 12)]), titel(900006, 24, [weg('netflix', 'U6', 25)]), titel(900002, 11, [weg('primevideo', 'U2', 12)])], BELEG)
  assert.equal(rot.status, 1, rot.ausgabe)
  assert.match(rot.ausgabe, /^VERSTÖSSE: 2$/m)
  assert.match(rot.ausgabe, /900001 primevideo U1: Bereich bis Folge 12 bei 11 Folgen/)
  assert.match(rot.ausgabe, /900006 netflix U6: Bereich bis Folge 25 bei 24 Folgen/)
  assert.doesNotMatch(rot.ausgabe, /900002 primevideo/, 'belegte Sonderfolge ist keine Meldung')
  assert.match(rot.ausgabe, /bereich-ueber-folgenzahl/, 'Titelmarke für den Bestandsbau')

  const gruen = lauf([titel(900002, 11, [weg('primevideo', 'U2', 12)]), titel(900007, 12, [weg('primevideo', 'U7', 12)]), titel(900008, undefined, [weg('primevideo', 'U8', 40), weg('netflix', 'N8', 9)])], BELEG)
  assert.equal(gruen.status, 0, gruen.ausgabe)
  assert.match(gruen.ausgabe, /^VERSTÖSSE: 0$/m)
  assert.match(gruen.ausgabe, /2 Wege mit Bereich geprüft, 2 Wege an Titeln ohne Folgenzahl nicht gemeldet/)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log('bereich-folgenzahl.test: ok')
