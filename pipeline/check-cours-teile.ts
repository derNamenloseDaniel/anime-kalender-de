/**
 * Cours-Teile 1.1 / 1.2 (Daniel, 20.12.2026, Devils' Crest: „zwei consecutive cours“ → Teilreiter, 1.2 gestrichelt mit Begründung). Zusicherungen:
 * Teilung, Zählung (1.1 = Folge 1–12, 1.2 = 13–24, beide ≈), Lage (1.1 läuft, 1.2 kommt, kein Finale am Ende von Cour 1), Tooltip nennt
 * Quelle mit Datum, Titel ohne Tatsache bekommt nichts, und `data/curated/cours.yaml` ist belegt. Läuft in `check:logic`.
 */
import { coursBegruendung, coursGesamt, coursTeile, type CoursFakt } from '../shared/cours.ts'
import { ladeCours, coursTatsachen } from './lib/cours.ts'
import { coursAbschnitte } from '../web/src/components/detail/folgen-staffeln.ts'
import { abschnittZeile, reiterVon } from '../web/src/components/detail/staffel-reiter-liste.ts'
import { reiterTitel, teilKlassen } from '../web/src/components/detail/staffel-reiter.tsx'
import type { Release } from '../shared/types.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const beleg = { name: 'Anime News Network', datum: '10.11.2026', url: 'https://example.org/ann', was: '„two consecutive cours“ angekündigt' }
const fortlaufend: CoursFakt = { art: 'fortlaufend', teile: 2, je: 12, belege: [beleg] }
const geteilt: CoursFakt = { art: 'geteilt', teile: 2, je: 12, belege: [beleg] }

/* Teilung und Zählung. */
const teile = coursTeile(fortlaufend)
pruefe('zwei Cours: 1.1 = Folge 1–12 (läuft), 1.2 = Folge 13–24 (geplant)', JSON.stringify(teile) === JSON.stringify([{ nr: 1, label: '1.1', von: 1, bis: 12, geplant: false }, { nr: 2, label: '1.2', von: 13, bis: 24, geplant: true }]), teile)
pruefe('Gesamtzahl 24 aus zwei Cours', coursGesamt(fortlaufend) === 24)
pruefe('ohne Tatsache oder mit einem Cours: keine Teile, Gesamtzahl 0', coursTeile({ ...fortlaufend, teile: 1 }).length === 0 && coursGesamt(undefined) === 0 && coursGesamt({ ...fortlaufend, teile: 1 }) === 0)
pruefe('drei Cours: 1.3 = Folge 25–36', coursTeile({ ...fortlaufend, teile: 3 })[2]?.label === '1.3' && coursTeile({ ...fortlaufend, teile: 3 })[2]?.von === 25)

/* Abschnitte, Lage, Zeile. */
const imDe = (nr: number) => nr <= 8
const ab = coursAbschnitte(fortlaufend, [], [[1, 8]], imDe)
pruefe('Abschnitte tragen Label und Flagge', ab.length === 2 && ab[0]!.label === '1.1' && !ab[0]!.geplant && ab[1]!.label === '1.2' && ab[1]!.geplant === true, ab.map((a) => [a.label, a.geplant]))
pruefe('8 deutsche Folgen liegen in 1.1', ab[0]!.deutsch === 8 && ab[1]!.deutsch === 0)
pruefe('Kein Tooltip an 1.1, Begründung nur an 1.2', ab[0]!.hinweis === undefined && Boolean(ab[1]!.hinweis))
pruefe('ohne Tatsache keine Abschnitte', coursAbschnitte(undefined, [], [], imDe).length === 0)

const woche: Release = {
  slug: 'devils-crest-primevideo',
  titleId: 203275,
  name: "Devils' Crest",
  platform: 'primevideo',
  platformUrl: 'https://example.org',
  releaseType: 'weekly',
  year: 2026,
  schedule: {
    firstEpisodeDate: '2026-11-06',
    observed: { 1: '2026-11-06', 2: '2026-11-06', 3: '2026-11-13' },
    episodeCount: 24,
    episodeCountAssumed: true,
    episodeCountSource: 'cours',
  },
  sources: ['https://example.org'],
} as Release
const reiter = reiterVon(ab, [woche], new Date('2026-12-20T12:00:00+01:00'))
pruefe('Reiter 1.1 läuft, 1.2 kommt', reiter[0]?.lage === 'laeuft' && reiter[1]?.lage === 'kommt', reiter.map((r) => r.lage))
pruefe('Reiter 1.2 ist geplant, 1.1 nicht', reiter[1]?.geplant === true && !reiter[0]?.geplant)
pruefe('Folge 13 (Beginn 1.2) liegt am 22.01.2027, geschätzt', reiter[1]?.grund?.date === '2027-01-22' && reiter[1]?.grund?.estimated === true, reiter[1]?.grund)
pruefe('Kopfzeile 1.2: ≈ Folge 13–≈ 24 · ≈ 12 Folgen', abschnittZeile(ab[1]!, 'kommt', imDe).includes('Folge 13–≈ 24') && abschnittZeile(ab[1]!, 'kommt', imDe).includes('≈'), abschnittZeile(ab[1]!, 'kommt', imDe))
const t = (k: string, v?: Record<string, string | number>) => `${k}:${JSON.stringify(v)}`
const tip = reiterTitel(reiter[1]!.voll ?? '', reiter[1]!, t)
pruefe('Tooltip: Ergebnis zuerst, Quelle mit Datum, ≈-Zahl', tip.includes('Geschätzt: 2 Teile, Folgen je Teil ca. 12') && tip.includes('Anime News Network, 10.11.2026') && tip.split('\n').pop()!.startsWith('Geschätzt'), tip)
pruefe('gestrichelter Reiter nur beim geplanten Teil', teilKlassen(true, false).includes('border-dashed') && teilKlassen(true, true).includes('border-dashed') && !teilKlassen(false, false).includes('border-dashed') && !teilKlassen(undefined, true).includes('border-dashed'))

/* Split-Cour: Pause, kein erfundenes Datum. */
const abGeteilt = coursAbschnitte(geteilt, [], [[1, 12]], (n) => n <= 12)
const rGeteilt = reiterVon(abGeteilt, [{ ...woche, schedule: { ...woche.schedule!, episodeCount: 12 } } as Release], new Date('2027-04-01T12:00:00+02:00'))
pruefe('geteilt: 1.2 ohne Termin ruht, ohne erfundenes Datum', rGeteilt[1]?.lage === 'ruht' && rGeteilt[1]?.grund === undefined, rGeteilt[1])
pruefe('geteilt: Begründung nennt die Pause', coursBegruendung(geteilt).includes('dazwischen Pause'))
pruefe('fortlaufend: „ohne Pause“', coursBegruendung(fortlaufend).includes('ohne Pause'))

/* Die Tatsachendatei. */
const dc = ladeCours().get(203275)
pruefe('Standarddatei: coursTatsachen() liefert dasselbe wie ladeCours()', JSON.stringify(coursTatsachen().get(203275)) === JSON.stringify(dc) && coursTatsachen() === coursTatsachen())
pruefe('cours.yaml: Devils\' Crest, zwei Cours am Stück, je ≈ 12', dc?.art === 'fortlaufend' && dc.teile === 2 && dc.je === 12, dc)
pruefe('cours.yaml: jeder Beleg hat Name, Datum und https-Adresse', [...ladeCours().values()].every((c) => c.belege.every((b) => b.name && /^\d\d\.\d\d\.\d{4}$/.test(b.datum) && b.url.startsWith('https://'))))

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('check-cours-teile: ok (Teilung 1.1/1.2, Lage, ≈-Zeile, Tooltip mit Beleg, Split-Cour ohne Datum, Tatsachendatei)')
