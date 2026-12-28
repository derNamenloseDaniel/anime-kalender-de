/**
 * Automatische Disc-Termine (aus Anime2You-Meldungen, Phase 08) bekommen ihren Kaufweg wie Handeinträge (Produktseite der EAN >
 * ASIN des Handlinks > keiner; nie eine Suche, 17.12.2026).
 * Läuft den echten Bauschritt `ergaenzeDiscUndZugang` gegen einen Wegwerf-Ordner (`AK_ROOT`); Ausgaben und Artikel sind Kulisse.
 * Ohne den Aufruf in `11-1` bleibt eine Auto-Disc mit bekannter ASIN ohne Kaufweg (19 von 195 am 01.11.2026) — dann wird dieser Test rot.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { amazonLinkArt } from '../shared/plattform-suche.ts'

const wurzel = mkdtempSync(join(tmpdir(), 'disc-kaufweg-auto-'))
process.env.AK_ROOT = wurzel

let verletzt = 0
let gesamt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  gesamt++
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const TAG = '2027-01-28'
const EAN = '4020628530846'
const dp = 'https://www.amazon.de/dp/B0HGB36K4K'
const PRODUKT = 'https://www.amazon.de/dp/B0AUTODSC1'
const ausgabe = { datum: TAG, url: 'https://www.anisearch.de/article/777,x', format: 'Blu-ray', kurz: 'Box 1', edition: 'Box 1 Blu-ray' }
// Titel 900501 hat am Tag eine eindeutige Ausgabe mit EAN, 900502 keine Ausgabeliste.
const ausgaben = { '900501': [ausgabe] }
const artikel = { '777': { ean: EAN, medium: 'Blu-ray', publisher: 'Crunchyroll', umfang: 'Cour / Box' } }

const rel = (slug: string, titleId: number, extra: object = {}) => ({
  slug,
  titleId,
  name: slug,
  platform: 'disc',
  releaseType: 'disc',
  automatisch: true,
  schedule: { firstEpisodeDate: TAG },
  year: 2027,
  sources: [],
  ...extra,
})

try {
  mkdirSync(join(wurzel, 'data'))
  writeFileSync(join(wurzel, 'data', 'disc-ausgaben.json'), JSON.stringify(ausgaben))
  writeFileSync(join(wurzel, 'data', 'anisearch-artikel.json'), JSON.stringify(artikel))
  writeFileSync(join(wurzel, 'data', 'disc-asin.json'), JSON.stringify({ zuordnung: { [EAN]: 'B0AUTODSC1' } }))
  const { ergaenzeDiscUndZugang } = await import('./bau/11-1-disc-und-zugang.ts')
  const releases = [
    rel('auto-mit-ean', 900501, { herkunft: 'Box 1 laut Meldung' }),
    rel('auto-ohne-ausgabe', 900502),
    rel('auto-hand', 900501, { buyUrl: dp }),
    rel('auto-hand-ohne-ean', 900502, { buyUrl: dp }),
    rel('auto-suche', 900502, { buyUrl: 'https://www.amazon.de/s?k=auto-suche%20Anime%20Blu-ray' }),
    rel('auto-weekly', 900501, { releaseType: 'weekly', platform: 'netflix' }),
    rel('auto-ohne-datum', 900501, { schedule: undefined }),
    rel('auto-suche-ohne-datum', 900501, { schedule: undefined, buyUrl: 'https://www.amazon.de/s?k=x' }),
  ]
  ergaenzeDiscUndZugang({ titles: new Map(), anisearch: {}, releases: releases as never, zugangJeAdresse: new Map() })
  const von = (slug: string) => releases.find((r) => r.slug === slug) as { buyUrl?: string; edition?: string; platformUrl?: string }

  console.log('\nBau (ergaenzeDiscUndZugang):')
  pruefe('Auto-Disc mit eindeutiger EAN und ASIN: Produktseite', von('auto-mit-ean').buyUrl === PRODUKT, von('auto-mit-ean').buyUrl)
  pruefe('Auto-Disc ohne Ausgabe: kein Kauflink statt einer Suche', von('auto-ohne-ausgabe').buyUrl === undefined, von('auto-ohne-ausgabe').buyUrl)
  pruefe('Amazon-Handlink mit eindeutiger EAN: Produktseite der EAN', von('auto-hand').buyUrl === PRODUKT, von('auto-hand').buyUrl)
  pruefe('Amazon-Suche aus der Meldung fällt weg', von('auto-suche').buyUrl === undefined, von('auto-suche').buyUrl)
  pruefe('Handlink ohne EAN bleibt', von('auto-hand-ohne-ean').buyUrl === dp, von('auto-hand-ohne-ean').buyUrl)
  pruefe('Kein Disc-Termin: nichts erfunden', von('auto-weekly').buyUrl === undefined, von('auto-weekly').buyUrl)
  pruefe('Disc ohne Datum: nichts erfunden', von('auto-ohne-datum').buyUrl === undefined, von('auto-ohne-datum').buyUrl)
  pruefe('Disc ohne Datum mit Amazon-Suche: Suche fällt weg', von('auto-suche-ohne-datum').buyUrl === undefined, von('auto-suche-ohne-datum').buyUrl)
  // Reihenfolge: Die Verknüpfung mit der aniSearch-Ausgabe (11-1) überspringt Termine mit buyUrl — sie muss davor laufen.
  pruefe('Reihenfolge: Edition aus der Ausgabe bleibt', von('auto-mit-ean').edition === 'Box 1 · Blu-ray', von('auto-mit-ean').edition)
  pruefe('Reihenfolge: aniSearch-Seite der Ausgabe bleibt als platformUrl', von('auto-mit-ean').platformUrl === ausgabe.url, von('auto-mit-ean').platformUrl)
  pruefe('Ohne Ausgabe keine Edition', von('auto-ohne-ausgabe').edition === undefined, von('auto-ohne-ausgabe').edition)
  const ohne = releases.filter((r) => r.releaseType === 'disc' && r.schedule && !(r as { buyUrl?: string }).buyUrl)
  pruefe('ohne Kaufweg bleiben genau die Auto-Discs ohne ASIN (ohne Ausgabe, Suche)', ohne.map((r) => r.slug).join() === 'auto-ohne-ausgabe,auto-suche', ohne.map((r) => r.slug))
  pruefe('kein Kauflink ist eine Amazon-Suche', releases.every((r) => !/^(name|ean)$/.test(amazonLinkArt((r as { buyUrl?: string }).buyUrl) ?? '')), releases.map((r) => (r as { buyUrl?: string }).buyUrl))

  /* N184: Ein neuer Artikel zum selben Tag verdrängt die ausgelieferte Lesung und wird selbst zurückgehalten (AoT „The Last Attack“, 05.03.2027). */
  console.log('\nVerdrängte Lesung (claudeDiscDoppelteEntfernen → discsAbschliessen):')
  const { claudeDiscDoppelteEntfernen, discsAbschliessen } = await import('./bau/claude-termine.ts')
  const paar = (nr: number) => [rel(`auto-a2y-90060${nr}-disc-${TAG}`, 900600 + nr), rel(`auto-90060${nr}-disc`, 900600 + nr)]
  // 5: wie 1, dazu ein Handeintrag am selben Tag (N185, data/curated): er allein bleibt.
  const hand = rel('hand-900605-bluray', 900605, { automatisch: undefined, buyUrl: PRODUKT })
  const liste = [...[1, 2, 3, 4, 5].flatMap(paar), hand]
  const entfallen = claudeDiscDoppelteEntfernen(liste as never)
  // 1 und 2 waren bekannt ausgeliefert, 3 und 4 sind neu.
  const bekannt = Object.fromEntries([1, 2, 5].map((nr) => [`auto-a2y-90060${nr}-disc-${TAG}`, 'bekannt']))
  const lies = ((pfad: string, vorgabe: unknown) => (pfad === 'tools/disc-ohne-produktseite-offen.json' ? bekannt : vorgabe)) as never
  const gemeldet = discsAbschliessen(liste as never, new Map(), lies, undefined, entfallen)
  const slugs = liste.map((r) => r.slug).sort()
  pruefe('bekannte Lesungen kommen zurück, neue bleiben zurückgehalten', slugs.join() === [...[1, 2].map((nr) => `auto-a2y-90060${nr}-disc-${TAG}`), 'hand-900605-bluray'].join(), slugs)
  pruefe('mit Handeintrag erscheint der Tag genau einmal', liste.filter((r) => r.titleId === 900605).map((r) => r.slug).join() === 'hand-900605-bluray', liste.filter((r) => r.titleId === 900605).map((r) => r.slug))
  pruefe('gemeldet werden nur die beiden neuen', gemeldet.map((g) => g.titel).sort().join() === 'auto-900603-disc,auto-900604-disc', gemeldet.map((g) => g.titel))
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

console.log(`\nDisc-Kaufweg-Auto: ${verletzt ? `${verletzt} verletzt` : `${gesamt} Prüfungen bestanden`}`)
if (verletzt) process.exit(1)
