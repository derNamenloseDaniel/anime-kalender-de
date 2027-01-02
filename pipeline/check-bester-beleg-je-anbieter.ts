/**
 * Zusicherung: **Eine gesperrte, nicht verfügbare oder tote Seite verdrängt beim selben Anbieter keine verfügbare** (02.01.2027).
 * Anlass Super Wings Staffel 2 und 4 (10014353, 10016008): je ein Handbeleg mit 49 bzw. 40 Folgen und am selben Tag eine zweite, gesperrte
 * Seite. `09-2` nahm je Titel und Anbieter einen Beleg, den gesperrten, und der Titel stand ohne Prime-Weg da.
 * Geprüft wird der echte Weg: Handbeleg-Datei einer Kulisse (`AK_ROOT`) → `sammleBelege` → `werteLinkpruefungAus`.
 *
 * Aufruf: npm run check:logic (steckt darin) oder `tsx pipeline/check-bester-beleg-je-anbieter.ts`
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { PlatformId, Title } from '../shared/types.ts'

const kulisse = mkdtempSync(join(tmpdir(), 'ak-bester-beleg-'))
process.env.AK_ROOT = kulisse
let fehler = 0
let faelle = 0
function pruefe(name: string, ist: string[], ...soll: string[]): void {
  faelle++
  if (JSON.stringify(ist) === JSON.stringify(soll)) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}

const AMAZON = 'https://www.amazon.de/gp/video/detail/'
const KANAL = 'zugang=abo — ACHTUNG: Kanal-Titel, Amazons Sprachangabe ist hier kein Beleg'
type Zeile = { anilistId: number; platform: PlatformId; url?: string; checkedAt: string; note: string } & Record<string, unknown>
const zeile = (id: number, seite: string | undefined, checkedAt: string, mehr: Record<string, unknown>, platform: PlatformId = 'primevideo'): Zeile => ({
  anilistId: id,
  platform,
  ...(seite ? { url: seite.startsWith('http') ? seite : AMAZON + seite } : {}),
  checkedAt,
  note: `Amazon-Seite ${seite ?? 'ohne'}`,
  ...mehr,
})
/** Ein Ja mit eigener Aussage, eine Kanal-Seite ohne Aussage, eine gesperrte Seite: Notizen wie aus der Erweiterung. */
const ja = (id: number, seite: string, am: string) => zeile(id, seite, am, { dub: true, note: `Tonspuren: Deutsch — Amazon-Seite ${seite}: alle 7 Folgen geprüft, zugang=kauf` })
const kanal = (id: number, seite: string, am: string, folgen = 40) =>
  zeile(id, seite, am, { dub: true, kanalMessung: 'ja', note: `Tonspuren: Deutsch — Amazon-Seite ${seite}: alle ${folgen} Folgen geprüft, Abos: rtlde, ${KANAL}` })
const gesperrt = (id: number, seite: string, am: string) =>
  zeile(id, seite, am, { available: false, note: `Amazon-Seite ${seite}: alle 0 Folgen geprüft, 5 in der Region gesperrt, Abos: keine Angabe, regionsperre=laut Seite nicht mehr im Abo` })

try {
  mkdirSync(join(kulisse, 'data', 'curated'), { recursive: true })
  writeFileSync(
    join(kulisse, 'data', 'link-check.json'),
    JSON.stringify({
      [`${AMAZON}B0TOTNEUER`]: { status: 404, geprueftAm: '2026-12-31' },
      [`${AMAZON}B0SPERRNEU`]: { status: 'region', geprueftAm: '2026-12-31' },
      [`${AMAZON}B0LEBENDIG`]: { status: 200, geprueftAm: '2026-12-31' },
    }),
  )
  const { sammleBelege } = await import('./bau/09-1-belege.ts')
  const { werteLinkpruefungAus } = await import('./bau/09-2-linkpruefung.ts')

  /** Baut wie `09-synchro` bis zur Linkprüfung; liefert je Titel „Adresse:Urteil“ der Wege. */
  const baue = (zeilen: Zeile[], start: Record<number, string[]> = {}): Record<number, string[]> => {
    writeFileSync(join(kulisse, 'data', 'dub-confirmed.yaml'), JSON.stringify(zeilen))
    const ids = [...new Set(zeilen.map((z) => z.anilistId))]
    const titles = new Map(ids.map((id) => [id, { id, slug: `t-${id}`, streams: (start[id] ?? []).map((s) => ({ platform: 'primevideo', url: AMAZON + s })) } as unknown as Title]))
    const belege = sammleBelege({ releases: [], titles, crBySeriesId: new Map(), tmdbMehrdeutig: new Set(), tmdbTitles: {}, tvJeTmdb: new Set(), toteAdressen: new Set(), crDub: { scrapedAt: '', serien: [] } as never })
    werteLinkpruefungAus({ ...belege, titles, vorherTitles: [] })
    return Object.fromEntries([...titles].map(([id, t]) => [id, t.streams.map((s) => `${s.url.replace(AMAZON, '')}:${String(s.dub)}`)]))
  }
  const [A, B] = [900001, 900002]
  const einer = (zeilen: Zeile[], start?: string[]): string[] => baue(zeilen, start ? { [A]: start } : {})[A]!

  console.log('\nDie echten Fälle')
  const superWings = baue([
    kanal(10014353, 'B0FR6LJJH8', '2026-11-26', 49),
    kanal(10016008, 'B0FLQQ3H7G', '2026-11-26'),
    gesperrt(10014353, 'B0H43XDZTD', '2026-11-26'),
    gesperrt(10016008, 'B0H1P5JWC9', '2026-11-26'),
  ])
  pruefe('Super Wings Staffel 2: die Seite mit 49 Folgen ist der Weg, die Sprache bleibt offen (Kanal)', superWings[10014353]!, 'B0FR6LJJH8:undefined')
  pruefe('Super Wings Staffel 4: ebenso', superWings[10016008]!, 'B0FLQQ3H7G:undefined')
  const conan = baue([{ ...kanal(302, 'B0D63ZG7MV', '2026-08-28', 7), zweiteQuelle: 'Anime2You 2023-11-29' }, gesperrt(302, 'B0B7B459P7', '2026-12-25')])
  pruefe('Future Boy Conan: vier Monate jüngere Sperre einer anderen Seite, der deutsche Weg steht', conan[302]!, 'B0D63ZG7MV:true')

  console.log('\nGesperrt, nicht verfügbar, tot')
  pruefe('gesperrte Seite zuerst in der Datei', einer([gesperrt(A, 'B0GESPERRT', '2026-11-26'), kanal(A, 'B0KANAL001', '2026-11-26')]), 'B0KANAL001:undefined')
  pruefe('gute Seite zwischen zwei gesperrten', einer([gesperrt(A, 'B0GESPERR1', '2026-10-01'), ja(A, 'B0GUT00001', '2026-09-01'), gesperrt(A, 'B0GESPERR2', '2026-12-01')]), 'B0GUT00001:true')
  pruefe('beide Seiten nicht verfügbar: kein Weg', einer([gesperrt(A, 'B0GESPERR1', '2026-11-26'), gesperrt(A, 'B0GESPERR2', '2026-11-27')]))
  pruefe('tote Seite jünger als die gute: die gute', einer([ja(A, 'B0LEBENDIG', '2026-09-01'), ja(A, 'B0TOTNEUER', '2026-12-01')]), 'B0LEBENDIG:true')
  pruefe('laut Linkprüfung gesperrte Seite jünger als die gute: die gute', einer([ja(A, 'B0SPERRNEU', '2026-12-01'), ja(A, 'B0LEBENDIG', '2026-09-01')]), 'B0LEBENDIG:true')
  pruefe('einzige Seite tot: kein Weg', einer([ja(A, 'B0TOTNEUER', '2026-12-01')]))
  pruefe('dieselbe Seite später nicht mehr verfügbar: kein Weg', einer([ja(A, 'B0GUT00001', '2026-09-01'), gesperrt(A, 'B0GUT00001', '2026-12-01')]))

  console.log('\nMehrere gute Seiten')
  const datum = [ja(A, 'B0AELTER01', '2026-09-01'), ja(A, 'B0JUENGST1', '2026-12-01'), ja(A, 'B0AELTER02', '2026-10-01')]
  pruefe('gleich gut: die jüngste', einer(datum), 'B0JUENGST1:true')
  pruefe('Kanal-Seite jünger als ein deutscher Beleg: die jüngere (die andere bringt die Meldung mit)', einer([kanal(A, 'B0KANAL001', '2026-12-26'), ja(A, 'B0DEUTSCH1', '2026-08-24')]), 'B0KANAL001:undefined')
  pruefe('deutscher Beleg jünger als die Kanal-Seite: der deutsche', einer([ja(A, 'B0DEUTSCH1', '2026-12-27'), kanal(A, 'B0KANAL001', '2026-12-26')]), 'B0DEUTSCH1:true')
  const nein = zeile(A, 'B0OHNEDEUT', '2026-12-26', { dub: false })
  pruefe('deutscher Beleg vor einem jüngeren Nein an anderer Seite', einer([ja(A, 'B0DEUTSCH1', '2026-08-24'), nein]), 'B0DEUTSCH1:true')
  pruefe('… auch am selben Tag, das Nein zuletzt in der Datei (Eureka Seven)', einer([ja(A, 'B0DEUTSCH1', '2026-12-26'), nein]), 'B0DEUTSCH1:true')
  pruefe('Kanal-Seite vor einem jüngeren Nein an anderer Seite', einer([nein, kanal(A, 'B0KANAL001', '2026-12-25')]), 'B0KANAL001:undefined')
  pruefe('… in umgekehrter Reihenfolge', einer([kanal(A, 'B0KANAL001', '2026-12-25'), nein]), 'B0KANAL001:undefined')
  pruefe('nur Seiten ohne deutschen Ton: die jüngere', einer([nein, zeile(A, 'B0OHNEDEU2', '2026-12-25', { dub: false })]), 'B0OHNEDEUT:false')
  pruefe('steht schon ein Weg, kommt keiner dazu', einer([kanal(A, 'B0KANAL001', '2026-12-26'), kanal(A, 'B0KANAL002', '2026-12-26')], ['B0KANAL002']), 'B0KANAL002:undefined')

  console.log('\nEin Nein zum ganzen Anbieter gilt weiter')
  const ohneSeite = (am: string) => zeile(A, undefined, am, { dub: false })
  pruefe('Nein ohne Adresse, jünger (7th Time Loop): kein Weg', einer([kanal(A, 'B0KANAL001', '2026-09-03'), ohneSeite('2026-09-07')]))
  pruefe('Nein ohne Adresse, selber Tag wie das Ja: kein Weg', einer([ja(A, 'B0DEUTSCH1', '2026-09-07'), ohneSeite('2026-09-07')]))
  pruefe('Nein ohne Adresse, einen Tag älter: der Weg steht', einer([ohneSeite('2026-09-06'), ja(A, 'B0DEUTSCH1', '2026-09-07')]), 'B0DEUTSCH1:true')
  pruefe('Ja ohne Adresse, jünger: sperrt die Seite nicht', einer([kanal(A, 'B0KANAL001', '2026-09-03'), zeile(A, undefined, '2026-09-07', { dub: true })]), 'B0KANAL001:undefined')
  const suche = zeile(A, 'https://www.amazon.de/s?k=Saekano&i=instant-video', '2026-09-13', { available: false })
  pruefe('„Prime führt diese Staffel nicht“ an der Suche (Saekano), ältere Kanal-Seite: kein Weg', einer([kanal(A, 'B0KANAL001', '2026-08-31'), suche]))
  pruefe('… gegen ein Ja an echter Seite zählt die Suche nicht', einer([ja(A, 'B0DEUTSCH1', '2026-08-31'), suche]), 'B0DEUTSCH1:true')
  pruefe('… und nicht gegen eine jüngere Kanal-Seite', einer([suche, kanal(A, 'B0KANAL001', '2026-09-14')]), 'B0KANAL001:undefined')

  /* Captain Tsubasa Staffel 2 (163024): der Knopf „Prime führt diesen Titel nicht“ meldet unter der Seite aus unserer Liste. */
  const fehlt = (note: string, am = '2026-11-15') => zeile(163024, 'B0CM3H8VQS', am, { available: false, note })
  const LISTE = 'Aus der Prüfliste gemeldet: nachgesehen, den Titel gibt es bei Prime Video nicht'
  const tsubasa = (...zeilen: Zeile[]) => baue([kanal(163024, 'B0GC9MPBHQ', '2026-10-16', 39), ...zeilen])[163024]!
  pruefe('Captain Tsubasa: „den Titel gibt es bei Prime Video nicht“ unter einer Seite, ältere Kanal-Seite: kein Weg', tsubasa(fehlt(LISTE)))
  pruefe('… ebenso „Suche: kein Treffer“ unter einer Seite', tsubasa(fehlt('Suche auf Prime Video: kein Treffer für diesen Titel, nur Verwandtes (Captain Tsubasa)')))
  pruefe('… eine jüngere Kanal-Seite trägt den Weg wieder (Blaze)', tsubasa(fehlt(LISTE, '2026-10-15')), 'B0GC9MPBHQ:undefined')
  pruefe('… ein Nein nur zu dieser Seite nimmt ihn nicht', tsubasa(fehlt('Titelseite auf Prime Video geöffnet und geprüft: Sie gehört nicht zu diesem Titel')), 'B0GC9MPBHQ:undefined')
  pruefe('… ein Ja an echter Seite bleibt', baue([ja(163024, 'B0DEUTSCH1', '2026-10-16'), fehlt(LISTE)])[163024]!, 'B0DEUTSCH1:true')

  console.log('\nJe Titel und Anbieter getrennt')
  const disney = 'https://www.disneyplus.com/de-de/series/x/abc'
  const getrennt = baue([ja(A, 'B0DEUTSCH1', '2026-09-01'), zeile(A, disney, '2026-12-01', { available: false }, 'disneyplus'), zeile(B, disney, '2026-09-01', { dub: true }, 'disneyplus'), gesperrt(B, 'B0GESPERRT', '2026-12-01')])
  pruefe('Nein bei Disney+ nimmt den Prime-Weg nicht', getrennt[A]!, 'B0DEUTSCH1:true')
  pruefe('zweiter Titel: nur sein Disney+-Weg', getrennt[B]!, `${disney}:true`)
  pruefe('bei beiden Anbietern belegt: beide Wege', einer([ja(A, 'B0DEUTSCH1', '2026-09-01'), zeile(A, disney, '2026-12-01', { dub: true }, 'disneyplus')]), 'B0DEUTSCH1:true', `${disney}:true`)

  console.log('\nBaustein')
  const { besterWegBeleg } = await import('./lib/bester-beleg-je-anbieter.ts')
  const gefragt: string[] = []
  const liste = [ja(A, 'B0AELTER01', '2026-09-01'), gesperrt(A, 'B0GESPERRT', '2026-12-01'), ja(A, 'B0JUENGST1', '2026-11-01')] as Parameters<typeof besterWegBeleg>[0]
  const gewaehlt = besterWegBeleg(liste, (url) => gefragt.push(url.replace(AMAZON, '')) === 0)
  pruefe('wählt den Beleg selbst, keine Kopie', [String(gewaehlt === liste[2])], 'true')
  pruefe('fragt die Linkprüfung nach jeder Seite, die infrage kommt', gefragt, 'B0AELTER01', 'B0JUENGST1')
  pruefe('ohne Belege keiner', [String(besterWegBeleg([], () => false))], 'undefined')
} finally {
  rmSync(kulisse, { recursive: true, force: true })
}
if (fehler) {
  console.error(`\n${fehler} von ${faelle} Fällen rot`)
  process.exit(1)
}
console.log(`\ncheck-bester-beleg-je-anbieter: ${faelle} Fälle ok`)
