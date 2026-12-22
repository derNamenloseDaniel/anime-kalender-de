/**
 * Disc-Verschiebungen bei abweichenden Staffelnamen (13.10.2026): Anime2You nennt „Sailor Moon – Staffel 3",
 * aniSearch und unser Bestand „Sailor Moon S". Phase 08 griff nicht, die Termine von Staffel 3 bis 5 blieben
 * auf dem Stand vor der Verschiebung (Artikel 1045437, 01.09.2026). Die Fälle unten sind der Bestand vor der
 * Handkorrektur (`fix/shop-termine`) und die Tabellenzeilen dieses Artikels.
 */
import type { Release, Title } from '../shared/types.ts'
import { verschiebungenAnwenden } from './lib/disc-verschiebungen.ts'
import { reihenIndex, staffelKette, teilKette } from './lib/disc-verschiebungen-staffel.ts'

let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown): void {
  if (bedingung) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const titel = (id: number, titleDe: string, jpYear: number, extra: Partial<Title> = {}): Title =>
  ({ id, titleDe, titleEn: titleDe, jpYear, format: 'TV', episodes: 40, franchiseId: 530, ...extra }) as unknown as Title
const reihe = (titeln: Title[]) => new Map(titeln.map((t) => [t.id, t]))
const disc = (name: string, titleId: number, datum: string) =>
  ({ slug: `${name}-${datum}`, titleId, name, platform: 'disc', releaseType: 'disc', schedule: { firstEpisodeDate: datum }, sources: ['https://www.anisearch.de/a'] }) as unknown as Release
const tag = (rs: Release[], i: number) => rs[i]!.schedule.firstEpisodeDate

const artikel = [
  {
    articleUrl: 'https://www.anime2you.de/news/1045437/',
    publishedAt: '2026-09-01',
    verschiebungen: [
      { titel: 'Sailor Moon – Staffel 2 (Limited Edition im Steelbook)', alt: '2026-10-02', neu: '2026-11-06' },
      { titel: 'Sailor Moon – Staffel 3 (Limited Edition im Steelbook)', alt: '2026-11-06', neu: '2026-12-18' },
      { titel: 'Sailor Moon – Staffel 4 (Limited Edition im Steelbook)', alt: '2026-12-04', neu: '2027-01-15' },
      { titel: 'Sailor Moon – Staffel 5 (Limited Edition im Steelbook)', alt: '2027-01-15', neu: '2027-02-19' },
    ],
  },
]

{
  const sailorMoon = reihe([
    titel(530, 'Sailor Moon: Das Mädchen mit den Zauberkräften', 1992),
    titel(740, 'Sailor Moon R', 1993),
    titel(532, 'Sailor Moon S', 1994),
    titel(1239, 'Sailor Moon Super S', 1995),
    titel(996, 'Sailor Moon Sailor Stars', 1996),
    titel(531, 'Sailor Moon R Movie: Gefährliche Blumen', 1993, { format: 'MOVIE', episodes: 1 }),
  ])
  /* Bestand vor der Handkorrektur: Staffel 3 doppelt (der zweite Eintrag trug die Adresse von Super S). */
  const rs = [
    disc('Sailor Moon S', 532, '2026-11-06'),
    disc('Sailor Moon S', 532, '2026-12-04'),
    disc('Sailor Moon Super S', 1239, '2026-12-04'),
    disc('Sailor Moon Sailor Stars', 996, '2027-01-15'),
    disc('Sailor Moon R', 740, '2026-11-06'),
  ]
  const geaendert = verschiebungenAnwenden(rs, artikel, '2026-10-13', sailorMoon)
  pruefe('Staffel 3 („Sailor Moon S") folgt der Zeile „Staffel 3": 06.11. → 18.12.', tag(rs, 0) === '2026-12-18', tag(rs, 0))
  pruefe('Staffel 4 („Super S") folgt der Zeile „Staffel 4": 04.12. → 15.01.', tag(rs, 2) === '2027-01-15', tag(rs, 2))
  pruefe('Staffel 5 („Sailor Stars") folgt der Zeile „Staffel 5": 15.01. → 19.02.', tag(rs, 3) === '2027-02-19', tag(rs, 3))
  pruefe(
    'Gegenprobe: Staffel 3 am 04.12. ist der alte Tag von Staffel 4, nicht von Staffel 3 — bleibt stehen',
    tag(rs, 1) === '2026-12-04',
    tag(rs, 1),
  )
  pruefe('Staffel 2 steht schon auf dem neuen Tag der Zeile — keine Änderung', tag(rs, 4) === '2026-11-06' && geaendert.length === 3, geaendert)
  pruefe(
    'Beleg: der Artikel der Zeile ist aktuell, die aniSearch-Adresse überholt',
    rs[0]!.quellen?.find((q) => q.url.includes('1045437'))?.stand === 'aktuell' &&
      rs[0]!.quellen?.find((q) => q.url.includes('anisearch'))?.stand === 'ueberholt',
    rs[0]!.quellen,
  )

  /* Dieselbe Reihe, andere Staffel: Der Film (Format MOVIE) und ein fremder Titel mit gleichem Anfang zählen nicht. */
  const fremd = [disc('Sailor Moon R Movie', 531, '2026-11-06'), disc('Sailor Moon Crystal', 14751, '2026-11-06')]
  verschiebungenAnwenden(fremd, artikel, '2026-10-13', reihe([...sailorMoon.values(), titel(14751, 'Sailor Moon Crystal', 2014, { franchiseId: 14751 })]))
  pruefe('Ein Film der Reihe hat keine Staffelnummer — bleibt stehen', tag(fremd, 0) === '2026-11-06', tag(fremd, 0))
  pruefe('Ein Titel einer anderen Reihe bleibt stehen', tag(fremd, 1) === '2026-11-06', tag(fremd, 1))

  const anderer = [disc('Sailor Venus Staffel 3', 532, '2026-11-06')]
  verschiebungenAnwenden(anderer, artikel, '2026-10-13', sailorMoon)
  pruefe('Ein anderer Reihenname (Sailor Venus) trifft die Zeile von Sailor Moon nicht', tag(anderer, 0) === '2026-11-06', tag(anderer, 0))
}

{
  /* Mehrdeutig: Staffel 2 hat zwei Teile als eigene Einträge — „Staffel 2" meint keinen von beiden eindeutig. */
  const geteilt = reihe([
    titel(1, 'Beispiel', 2020, { franchiseId: 1 }),
    titel(2, 'Beispiel Staffel 2', 2021, { franchiseId: 1 }),
    titel(3, 'Beispiel Staffel 2 - Teil 2', 2021, { franchiseId: 1 }),
    titel(4, 'Beispiel Staffel 3', 2023, { franchiseId: 1 }),
  ])
  const a = [{ articleUrl: 'https://a2y/9', publishedAt: '2026-09-01', verschiebungen: [{ titel: 'Beispiel – Staffel 2', alt: '2026-10-02', neu: '2026-11-06' }] }]
  const rs = [disc('Beispiel (Neu)', 2, '2026-10-02'), disc('Beispiel (Neu)', 3, '2026-10-02')]
  verschiebungenAnwenden(rs, a, '2026-10-13', geteilt)
  pruefe('Staffel mit Teilen: weder Teil 1 noch Teil 2 wird verschoben', tag(rs, 0) === '2026-10-02' && tag(rs, 1) === '2026-10-02', [tag(rs, 0), tag(rs, 1)])

  /* Positionszählung und Panelzählung weichen ab (Staffel 2 hat zwei Einträge): auch die dritte Staffel ist dann nicht sicher. */
  const a3 = [
    {
      articleUrl: 'https://a2y/9',
      publishedAt: '2026-09-01',
      verschiebungen: [
        { titel: 'Beispiel – Staffel 3', alt: '2026-10-02', neu: '2026-11-06' },
        { titel: 'Beispiel – Staffel 4', alt: '2026-10-02', neu: '2026-11-13' },
      ],
    },
  ]
  const r3 = [disc('Beispiel (Neu)', 4, '2026-10-02')]
  verschiebungenAnwenden(r3, a3, '2026-10-13', geteilt)
  pruefe('Weichen die Zählweisen ab, bleibt auch die spätere Staffel stehen', tag(r3, 0) === '2026-10-02', tag(r3, 0))

  /* Eine einzige Staffel hat keine Nummer, die etwas unterscheidet. */
  const einzel = reihe([titel(5, 'Einzelwerk', 2020, { franchiseId: 5 })])
  const a1 = [{ articleUrl: 'https://a2y/9', publishedAt: '2026-09-01', verschiebungen: [{ titel: 'Einzelwerk – Staffel 1', alt: '2026-10-02', neu: '2026-11-06' }] }]
  const r1 = [disc('Einzelwerk Komplettbox', 5, '2026-10-02')]
  verschiebungenAnwenden(r1, a1, '2026-10-13', einzel)
  pruefe('Reihe mit nur einer Staffel: keine Zuordnung über die Nummer', tag(r1, 0) === '2026-10-02', tag(r1, 0))
}

/* Durchgezählte Bände (22.12.2026): Anime2You nennt „Sakamoto Days – Vol. 3", unser Eintrag heißt nach seinem Teil „Sakamoto Days: Teil 2 – Vol. 3" (Artikel 1068595 und 1087082). */
{
  const zeile = (titelZeile: string, alt: string, neu: string) => ({ titel: titelZeile, alt, neu })
  const zwei = [
    { articleUrl: 'https://a2y/1', publishedAt: '2026-11-06', verschiebungen: [zeile('Sakamoto Days – Vol. 3 (Limited Edition)', '2027-01-15', '2027-01-29'), zeile('Sakamoto Days – Vol. 4 (Limited Edition)', '2027-02-19', '2027-03-05')] },
    { articleUrl: 'https://a2y/2', publishedAt: '2026-12-19', verschiebungen: [zeile('Sakamoto Days – Vol. 3 (Limited Edition)', '2027-01-29', '2027-02-12'), zeile('Sakamoto Days – Vol. 4 (Limited Edition)', '2027-03-05', '2027-03-12'), zeile('Beispiel – Box 2', '2027-01-29', '2027-02-12')] },
  ]
  const nach = (rs: Release[]): (string | undefined)[] => {
    verschiebungenAnwenden(rs, zwei, '2026-12-22', new Map())
    return rs.map((r) => r.schedule.firstEpisodeDate)
  }
  const baende = [disc('Sakamoto Days – Vol. 1', 1, '2026-12-18'), disc('Sakamoto Days: Teil 2 – Vol. 3', 2, '2027-01-29'), disc('Sakamoto Days: Teil 2 – Vol. 4', 2, '2027-03-05')]
  const tage = nach(baende)
  pruefe('Teil 2, Vol. 3 und Vol. 4 folgen der Zeile ohne Teil: 12.02. und 12.03.', tage.join() === '2026-12-18,2027-02-12,2027-03-12', tage)
  pruefe('… mit dem jüngsten Artikel als aktuellem Beleg', baende[1]!.quellen?.find((q) => q.url === 'https://a2y/2')?.stand === 'aktuell', baende[1]!.quellen)
  const weitere = nach([disc('Beispiel Part 2 – Box 2', 3, '2027-01-29'), disc('Beispiel Cour 2 – Box 2', 4, '2027-01-29')])
  pruefe('„Part" und „Cour" und eine Box zählen ebenso', weitere.join() === '2027-02-12,2027-02-12', weitere)
  const vergeben = nach([disc('Sakamoto Days – Vol. 3', 1, '2026-10-02'), disc('Sakamoto Days: Teil 2 – Vol. 3', 2, '2027-01-29')])
  pruefe('Führen wir den Band unter dem Namen der Zeile, gehört sie ihm; der gleiche Band eines Teils bleibt', vergeben.join() === '2026-10-02,2027-01-29', vergeben)
  const tvGleich = nach([{ ...disc('Sakamoto Days – Vol. 3', 1, '2026-10-02'), releaseType: 'weekly' } as Release, disc('Sakamoto Days: Teil 2 – Vol. 3', 2, '2027-01-29')])
  pruefe('… nur eine Disc kann den Namen belegen', tvGleich[1] === '2027-02-12', tvGleich)
  const fremderTag = nach([disc('Sakamoto Days: Teil 2 – Vol. 3', 2, '2027-01-22')])
  pruefe('Ein Tag außerhalb der Kette bleibt', fremderTag.join() === '2027-01-22', fremderTag)
  const andere = nach([disc('Sakamoto Days: Teil 2 – Vol. 5', 2, '2027-01-29'), disc('Sakamoto Days: Staffel 2 – Vol. 3', 2, '2027-01-29'), disc('Sakamoto Days Extra: Teil 2 – Vol. 3', 2, '2027-01-29')])
  pruefe('Anderer Band, andere Staffel (zählt neu ab Vol. 1), andere Reihe: bleiben', andere.join() === '2027-01-29,2027-01-29,2027-01-29', andere)
}

/* `teilKette` direkt: Schlüssel rein, Kette raus, ohne den Umweg über Tage und Releases. */
{
  const ketten = new Map([['sakamoto days vol. 2', ['zwei']], ['sakamoto days vol. 3', ['drei', 'drei neu']], ['beispiel box 12', ['zwölf']]])
  const kette = (schluessel: string, vergeben: string[] = []) => teilKette(schluessel, ketten, new Set(vergeben))?.join()
  pruefe('teilKette: „teil 2 vol. 3" bekommt die ganze Kette von „vol. 3", nicht die von „vol. 2"', kette('sakamoto days teil 2 vol. 3') === 'drei,drei neu', kette('sakamoto days teil 2 vol. 3'))
  pruefe('teilKette: zweistellige Teile und Boxen', kette('beispiel part 10 box 12') === 'zwölf', kette('beispiel part 10 box 12'))
  pruefe('teilKette: Name der Zeile vergeben: keine Kette; ein anderer vergebener Name stört nicht', kette('sakamoto days teil 2 vol. 3', ['sakamoto days vol. 3']) === undefined && kette('sakamoto days teil 2 vol. 3', ['sakamoto days vol. 2']) === 'drei,drei neu')
  pruefe('teilKette: ohne Teil, ohne Band oder mit Zusatz dahinter: keine Kette', ['sakamoto days vol. 3', 'sakamoto days teil 2', 'sakamoto days teil 2 vol. 3 steelbook'].every((s) => kette(s) === undefined))
}

/* Passen zwei Reihennamen („sailor moon", „sailor moon s"), gilt der längste — in beiden Reihenfolgen. */
{
  const reihen = reihenIndex([
    titel(530, 'Sailor Moon: Das Mädchen mit den Zauberkräften', 1992),
    titel(740, 'Sailor Moon R', 1993),
    titel(532, 'Sailor Moon S', 1994),
  ])
  const t = reihen.get(530)!.find((x) => x.id === 532)
  const kurz = ['sailor moon staffel 3', ['kurz']] as const
  const lang = ['sailor moon s staffel 3', ['lang']] as const
  for (const [art, eintraege] of [['kurz zuerst', [kurz, lang]], ['lang zuerst', [lang, kurz]]] as const) {
    const kette = staffelKette('sailor moon s komplettbox', t, new Map<string, string[]>(eintraege.map(([k, v]) => [k, [...v]])), reihen)
    pruefe(`Längster Reihenname gewinnt (${art})`, kette?.[0] === 'lang', kette)
  }
}

if (fehler) {
  console.error(`\n${fehler} Prüfung(en) fehlgeschlagen`)
  process.exit(1)
}
console.log('\nDisc-Verschiebungen über Staffelnummer und Teil: alle Prüfungen bestanden')
