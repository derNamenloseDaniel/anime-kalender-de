/**
 * Bestandsprüfung zu `check-ankuendigung-eigener-titel.ts` (Auftrag 06.12.2026: eine belegte Ankündigung ist ein eigener Titel): Jeder Titel mit
 * Ankündigung (`data/ankuendigungen.yaml`) und kuratiertem Eintrag beim selben Anbieter steht im gebauten Hauptbestand (`public/data/titles.json`)
 * mit dem Ankündigungsdatum (und dem Handtrailer, wenn es einen gibt), nicht zusätzlich im Katalog (`public/data/ohne-synchro.json`), und hat einen
 * Termin am kuratierten Tag. Bei Crunchyroll und ADN setzt der Bau den Tag nach dem Anbieterkalender, dort gibt es keine Terminzeile.
 *
 * Kein Fall hängt an einem einzelnen Titel oder festen Tag (23.12.2026: vorher 220622 mit dem 25.06.2027, eine Verschiebung hätte den Bau rot gemacht):
 * Soll sind die Handdateien. Die Regel läuft zusätzlich an erfundenen Fällen; ohne passenden Titel steht eine Warnung im Lauf-Log.
 * Liest den gebauten Bestand, darum in check:bestand statt check:logic.
 * `--titles=<Datei>`, `--katalog=<Datei>` und `--releases=<Datei>` ersetzen die Dateien, nur für Prozesstests.
 * Aufruf: npx tsx pipeline/check-ankuendigung-eigener-titel-bestand.ts
 */
import { ankuendigungenLaden } from './lib/ankuendigungen.ts'
import { loadCurated } from './lib/curated.ts'
import { melde } from './lib/quarantaene.ts'
import { ladeTrailerHand } from './lib/trailer-hand.ts'
import { readJson, ROOT } from './lib/util.ts'

const argument = (name: string, standard: string): string => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? standard

type TitelAusschnitt = { id: number; trailer?: { video?: string }; ankuendigung?: { omuAb?: string } }
type ReleaseAusschnitt = { titleId: number; platform: string; schedule?: { firstEpisodeDate?: string } }
interface Bestand {
  titel: TitelAusschnitt[]
  katalog: { id: number }[]
  releases: ReleaseAusschnitt[]
}
/** Ein angekündigter Titel mit kuratiertem Eintrag; `termine` sind die kuratierten Tage, `handVideo` der Handtrailer. */
interface Fall {
  id: number
  platform: string
  omuAb: string
  termine: string[]
  handVideo?: string
}

const KALENDER_ANBIETER = new Set(['crunchyroll', 'adn'])

function verstoesseVon(f: Fall, b: Bestand): string[] {
  const t = b.titel.find((x) => x.id === f.id)
  const aus: string[] = []
  if (!t) aus.push('fehlt in titles.json')
  else {
    if (t.ankuendigung?.omuAb !== f.omuAb) aus.push(`Ankündigung trägt ${t.ankuendigung?.omuAb} statt ${f.omuAb}`)
    if (f.handVideo && t.trailer?.video !== f.handVideo) aus.push(`Trailer ${t.trailer?.video} statt Handtrailer ${f.handVideo}`)
  }
  if (b.katalog.some((x) => x.id === f.id)) aus.push('steht zusätzlich in ohne-synchro.json')
  if (!KALENDER_ANBIETER.has(f.platform)) {
    for (const tag of f.termine) {
      if (!b.releases.some((r) => r.titleId === f.id && r.platform === f.platform && r.schedule?.firstEpisodeDate === tag)) aus.push(`kein ${f.platform}-Termin am ${tag}`)
    }
  }
  return aus
}

function faelleAusHanddateien(): Fall[] {
  const eintraege = loadCurated()
  const trailer = ladeTrailerHand()
  return [...ankuendigungenLaden(ROOT)].flatMap(([id, a]) => {
    const eigene = eintraege.filter((e) => e.anilistId === id && e.platform === a.platform)
    if (!eigene.length) return []
    const termine = eigene.flatMap((e) => (e.schedule?.firstEpisodeDate ? [e.schedule.firstEpisodeDate] : []))
    return [{ id, platform: a.platform, omuAb: a.omuAb, termine, handVideo: trailer[String(id)]?.video }]
  })
}

let verstoesse = 0

/** Die Regel an erfundenen Titeln: zwei stimmige und je Aussage einer, der sie bricht. */
function pruefeKunstfaelle(): void {
  const faelle: Fall[] = [
    { id: 900001, platform: 'netflix', omuAb: '2030-03-01', termine: ['2030-03-01'], handVideo: 'kunstvideo' },
    { id: 900002, platform: 'crunchyroll', omuAb: '2030-04', termine: ['2030-05-01'] },
  ]
  const gut: Bestand = {
    titel: [
      { id: 900001, trailer: { video: 'kunstvideo' }, ankuendigung: { omuAb: '2030-03-01' } },
      { id: 900002, ankuendigung: { omuAb: '2030-04' } },
    ],
    katalog: [{ id: 900003 }],
    releases: [{ titleId: 900001, platform: 'netflix', schedule: { firstEpisodeDate: '2030-03-01' } }],
  }
  const erster = gut.titel[0]!
  const rest = gut.titel.slice(1)
  const soll: [string, Fall, Bestand, number][] = [
    ['stimmiger Titel', faelle[0]!, gut, 0],
    ['Crunchyroll ohne Terminzeile', faelle[1]!, gut, 0],
    ['Titel fehlt', faelle[0]!, { ...gut, titel: rest }, 1],
    ['anderes Ankündigungsdatum', faelle[0]!, { ...gut, titel: [{ ...erster, ankuendigung: { omuAb: '2030-03-02' } }, ...rest] }, 1],
    ['anderer Trailer', faelle[0]!, { ...gut, titel: [{ ...erster, trailer: { video: 'anderes' } }, ...rest] }, 1],
    ['zusätzlich im Katalog', faelle[0]!, { ...gut, katalog: [{ id: 900003 }, { id: 900001 }] }, 1],
    ['Termin an anderem Tag', faelle[0]!, { ...gut, releases: [{ titleId: 900001, platform: 'netflix', schedule: { firstEpisodeDate: '2030-03-02' } }] }, 1],
    ['Termin bei anderem Anbieter', faelle[0]!, { ...gut, releases: [{ titleId: 900001, platform: 'primevideo', schedule: { firstEpisodeDate: '2030-03-01' } }] }, 1],
  ]
  for (const [name, fall, bestand, anzahl] of soll) {
    const gefunden = verstoesseVon(fall, bestand)
    if (gefunden.length === anzahl) console.log(`  ✓ Kunstfall ${name}`)
    else {
      verstoesse++
      console.error(`  ✖ Kunstfall ${name}: ${anzahl} erwartet — gefunden: ${JSON.stringify(gefunden)}`)
    }
  }
}

pruefeKunstfaelle()
const bestand: Bestand = {
  titel: readJson<TitelAusschnitt[]>(argument('titles', 'public/data/titles.json'), []),
  katalog: readJson<{ id: number }[]>(argument('katalog', 'public/data/ohne-synchro.json'), []),
  releases: readJson<ReleaseAusschnitt[]>(argument('releases', 'public/data/releases.json'), []),
}
const faelle = faelleAusHanddateien()
if (!faelle.length) console.log('⚠ WARNUNG Angekündigte Titel (Bestand): kein Titel mit Ankündigung und kuratiertem Eintrag, nur die Kunstfälle haben geprüft')
for (const fall of faelle) {
  const gefunden = verstoesseVon(fall, bestand)
  if (!gefunden.length) continue
  verstoesse += gefunden.length
  for (const g of gefunden) console.error(`  ✖ ${fall.id}: ${g}`)
  /* Titelmarke (`tools/bestand-marken.test.mjs`): der Bau stellt den einen benannten Titel zurück, statt den ganzen Bestandsbau zu sperren. */
  melde(fall.id, 'ankuendigung-eigener-titel', 'angekündigter Titel fehlt im Hauptbestand oder steht doppelt als Katalogtitel')
}
console.log(`  ${faelle.length} angekündigte Titel mit kuratiertem Eintrag geprüft`)
console.log(`VERSTÖSSE: ${verstoesse}`)
process.exit(verstoesse ? 1 : 0)
