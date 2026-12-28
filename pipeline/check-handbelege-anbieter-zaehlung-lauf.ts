/**
 * Prozesstest zum Block "Netflix-Staffelzählung" in `check-handbelege.ts` (PR 2635): das echte Skript läuft gegen eine Kulisse
 * (`AK_ROOT`, Wegwerf-Ordner unter `os.tmpdir()`) mit Beyblade X wie vor der Korrektur ("Folgen 2–48" an einer Liste ab Staffel 2).
 * Ohne Umrechnungsvermerk muss es mit Exit 1 enden, mit Vermerk mit Exit 0; geprüft wird auch der Text, damit ein Absturz nicht als Rot zählt.
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const WAECHTER = resolve(dirname(fileURLToPath(import.meta.url)), 'check-handbelege.ts')
let fehler = 0
function pruefe(name: string, ok: boolean, info: unknown = ''): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name} ${JSON.stringify(info)}`)
}

const NETFLIX = 'https://www.netflix.com/title/81924739'
const titel = [{ id: 900165, slug: 'beyblade-x', format: 'TV', streams: [{ platform: 'netflix', url: NETFLIX, dub: true, dubRanges: [{ from: 2, to: 48, dub: true }] }] }]
const beleg = (note: string): string => `- anilistId: 900165
  title: "Beyblade X"
  platform: netflix
  dub: true
  dubRanges:
    - from: 2
      to: 48
      dub: true
  checkedAt: '2026-08-26'
  note: "${note}"
`

const STAFFELN_BEYBLADE = { 81924739: { staffeln: [{ seq: 2, name: '', folgen: 49, erste: 1 }], gemeldetAm: '2026-08-26' } }

function lauf(note: string, yaml = beleg(note), titles: unknown[] = titel, staffeln: unknown = STAFFELN_BEYBLADE): { status: number; text: string } {
  const wurzel = mkdtempSync(join(tmpdir(), 'check-handbelege-anbieter-'))
  try {
    for (const d of ['data/curated', 'public/data']) mkdirSync(join(wurzel, d), { recursive: true })
    writeFileSync(join(wurzel, 'data/dub-confirmed.yaml'), yaml)
    writeFileSync(join(wurzel, 'data/anbieter-staffeln.json'), JSON.stringify(staffeln))
    writeFileSync(join(wurzel, 'public/data/titles.json'), JSON.stringify(titles))
    for (const d of ['cartoons', 'ohne-synchro', 'releases']) writeFileSync(join(wurzel, `public/data/${d}.json`), '[]')
    try {
      const text = execFileSync(process.execPath, [WAECHTER], { cwd: wurzel, env: { ...process.env, AK_ROOT: wurzel }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, timeout: 120000 })
      return { status: 0, text }
    } catch (e) {
      const x = e as { status?: number; stdout?: string; stderr?: string }
      return { status: x.status ?? -1, text: `${x.stdout ?? ''}${x.stderr ?? ''}` }
    }
  } finally {
    rmSync(wurzel, { recursive: true, force: true })
  }
}

const rot = lauf('Folgen 2–48 mit deutschem Ton')
pruefe('ohne Vermerk: Exit 1 mit dem Befund der Staffelzählung', rot.status === 1 && rot.text.includes('Netflix-Staffelzählung statt unserer Zählung') && rot.text.includes('Bereich 2–48'), rot)
const gruen = lauf('Folgen 53–99 — Umrechnung: Staffel 2 beginnt bei unserer Folge 52')
pruefe('mit Vermerk: dieser Block lässt den Lauf durch', gruen.status === 0 && gruen.text.includes('1 Beleg(e) mit Umrechnungsvermerk'), gruen)

const ohneMerkmal = lauf('Folgen 52–100 — Umrechnung: Staffelsumme – Staffel 2 beginnt bei unserer Folge 52')
pruefe('Staffelsumme ohne Bestätigung: Exit 1 mit dem Befund', ohneMerkmal.status === 1 && ohneMerkmal.text.includes('über die Staffelsumme ohne Bestätigung'), ohneMerkmal)
const mitMerkmal = lauf('Folgen 52–100 — Umrechnung: Staffelsumme – Staffel 2 beginnt bei unserer Folge 52; bestätigt durch: Folgentitel (14 von 15, RTL+)')
pruefe('Staffelsumme mit Bestätigung: Lauf geht durch', mitMerkmal.status === 0 && mitMerkmal.text.includes('nennt ihr bestätigendes Merkmal'), mitMerkmal)

/* Neue Liste ohne Staffel 1 (SpongeBob, Netflix ab Staffel 8, 28.12.2026): ohne Beleg nur gemeldet, mit Beleg in Netflix-Zählung weiter rot. */
const SPAETE_LISTE = { ...STAFFELN_BEYBLADE, 70155547: { staffeln: [{ seq: 8, name: '', folgen: 26, erste: 1 }, { seq: 9, name: '', folgen: 26, erste: 1 }], gemeldetAm: '2026-12-27' } }
const spaeterTitel = { id: 900387, slug: 'spaeter', format: 'TV', streams: [{ platform: 'netflix', url: 'https://www.netflix.com/title/70155547', dub: true, dubRanges: [{ from: 1, to: 26, dub: true }] }] }
const mitVermerk = beleg('Folgen 53–99 — Umrechnung: Staffel 2 beginnt bei unserer Folge 52')
const nurGemeldet = lauf('', mitVermerk, [...titel, spaeterTitel], SPAETE_LISTE)
pruefe('neue Liste ab Staffel 8 ohne Beleg: Lauf geht durch und nennt die Adresse', nurGemeldet.status === 0 && nurGemeldet.text.includes('davon 1 neu: 70155547'), nurGemeldet)
const spaeterBeleg = mitVermerk + beleg('Folgen 2–48 mit deutschem Ton').replaceAll('900165', '900387')
const falschGezaehlt = lauf('', spaeterBeleg, [...titel, spaeterTitel], SPAETE_LISTE)
pruefe('dieselbe Liste mit Beleg in Netflix-Zählung: Exit 1', falschGezaehlt.status === 1 && falschGezaehlt.text.includes('Netflix-Staffelzählung statt unserer Zählung'), falschGezaehlt)

/* Halbierte Zählweise (Titipo): der Aufruf von `findeHalbierteZaehlung` in `check-handbelege.ts` ist die einzige Verdrahtung des Wächters. */
const kurz = (kennung: string, id: number) => ({ id, slug: `kurz-${id}`, format: 'TV_SHORT', episodes: 26, streams: [{ platform: 'netflix', url: `https://www.netflix.com/title/${kennung}`, dub: true, dubRanges: [{ from: 1, to: 13, dub: true }] }] })
const kurzBeleg = (id: number, kennung: string, bis: number, note: string): string => `- anilistId: ${id}
  title: "Kurzserie ${id}"
  platform: netflix
  url: https://www.netflix.com/title/${kennung}
  dub: true
  dubRanges:
    - from: 1
      to: ${bis}
      dub: true
  checkedAt: '2026-08-22'
  note: "${note}"
`
const halbListen = (kennung: string, folgen: number) => ({ [kennung]: { staffeln: [{ seq: 1, name: '', folgen, erste: 1 }, { seq: 2, name: '', folgen, erste: 1 }], gemeldetAm: '2026-08-22' } })
const zwei = (kennung: string, a: number) => [kurz(kennung, a), kurz(kennung, a + 1)]
const halbRot = lauf('', kurzBeleg(900401, '81099976', 13, 'Folgen 1–13 mit deutschem Ton'), zwei('81099976', 900401), halbListen('81099976', 13))
pruefe('Kurzserie, Netflix-Zählung ohne Vermerk (Titipo): Exit 1 mit dem Befund der halbierten Zählung', halbRot.status === 1 && halbRot.text.includes('Netflix-Zählung gegen unsere doppelt so hohe Folgenzahl') && halbRot.text.includes('Bereich 1–13'), halbRot)
const halbRot2 = lauf('', kurzBeleg(900501, '80000004', 13, 'Folgen 1–13 mit deutschem Ton'), zwei('80000004', 900501), halbListen('80000004', 13))
pruefe('zweite Kurzserie ohne Vermerk: ebenfalls Exit 1', halbRot2.status === 1 && halbRot2.text.includes('Bereich 1–13'), halbRot2)
const halbGruen = lauf('', kurzBeleg(900401, '81099976', 26, 'Folgen 1–26 — Umrechnung: Netflix zählt 13 Folgen'), zwei('81099976', 900401), halbListen('81099976', 13))
pruefe('mit Umrechnungsvermerk: Lauf geht durch', halbGruen.status === 0 && halbGruen.text.includes('Kein Netflix-Bereich einer Kurzserie'), halbGruen)
const halbEinheitlich = lauf('', kurzBeleg(900401, '81099976', 13, 'Folgen 1–13 mit deutschem Ton'), zwei('81099976', 900401), halbListen('81099976', 26))
pruefe('Netflix zählt wie wir (Liste 26 + 26): Lauf geht durch', halbEinheitlich.status === 0 && halbEinheitlich.text.includes('Kein Netflix-Bereich einer Kurzserie'), halbEinheitlich)

if (fehler) {
  console.error(`FEHL check-handbelege-anbieter-zaehlung-lauf: ${fehler}`)
  process.exit(1)
}
console.log('check-handbelege-anbieter-zaehlung-lauf: check-handbelege bricht ohne Umrechnungsvermerk ab und läuft mit Vermerk durch.')
