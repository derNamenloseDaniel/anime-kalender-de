/**
 * Crunchyroll-Zuordnung am gebauten Bestand (ausgelagert aus `check-crunchyroll-zuordnung.ts`, 23.12.2026).
 *
 * Läuft nur nach dem Bau: Sie liest `public/data`, und der Bestand im Repo stammt bis zum nächsten Bau noch aus den alten Regeln.
 * Die Regeln selbst prüft `check-crunchyroll-zuordnung.ts` an festen Fällen. Aufruf: npm run check:bestand-liste
 */
import { resolve } from 'node:path'
import type { StreamLink, Title } from '../shared/types.ts'
import { crStaffeln, entferneFremdeNachStaffeln, kennungAusAdresse } from './bau/cr-serie-geteilt.ts'
import { fehlerZahl, pruefe } from './lib/cr-zuordnung-pruefe.ts'
import { beurteile, type CrDubData } from './lib/crunchyroll-dub.ts'
import { melde } from './lib/quarantaene.ts'
import { readJson, ROOT } from './lib/util.ts'

console.log('Crunchyroll-Zuordnung am gebauten Bestand\n')

/**
 * Fall 9 — der Rückschritt-Schutz auf dem echten Bestand.
 *
 * Die acht Fälle oben prüfen die Logik an gebauten Beispielen. Sie merken
 * **nicht**, wenn die Auswertung auf dem wirklichen Datenbestand einbricht —
 * etwa weil ein Feld umbenannt wurde, der Abruf leer läuft oder eine
 * Bedingung zu streng gerät.
 *
 * Genau das ist der Fall, den Daniel meint: „ist das jetzt von dir korrigiert
 * worden, sodass zukünftige läufe es nicht erneut kaputt machen?" Eine
 * Zusicherung, die nur synthetische Fälle kennt, beantwortet das nicht.
 *
 * Die Untergrenze ist bewusst weit unter dem Stand vom 23.08.2026 (470
 * Urteile) angesetzt: Sie soll den **Einbruch** fangen, nicht jede Schwankung.
 * Der Bestand ändert sich täglich, und eine zu enge Grenze würde bei jedem
 * normalen Lauf rot — und dann abgeschaltet.
 */
{
  const crDub = readJson<CrDubData>(resolve(ROOT, 'data/crunchyroll-dub.json'), { scrapedAt: '', serien: [] })
  const roh = readJson<Title[] | Record<string, Title>>(resolve(ROOT, 'public/data/titles.json'), [])
  const alle = Array.isArray(roh) ? roh : Object.values(roh)
  const nachUrl = new Map<string, Title[]>()
  for (const t of alle) for (const s of t.streams ?? []) {
    if (s.platform !== 'crunchyroll') continue
    nachUrl.set(s.url, [...(nachUrl.get(s.url) ?? []), t])
  }
  let urteile = 0
  for (const s of crDub.serien) urteile += beurteile(s, nachUrl.get(s.url) ?? []).length
  const UNTERGRENZE = 300
  pruefe(
    `die Auswertung liefert auf dem echten Bestand mindestens ${UNTERGRENZE} Urteile (Stand 23.08.2026: 470)`,
    urteile >= UNTERGRENZE,
    urteile,
  )
}

/**
 * Die Warteschlange enthält nur Adressen, die auch zu Crunchyroll zeigen.
 *
 * aniSearch führt unter `provider: "crunchyroll-(de)"` teils eine
 * **Amazon-Partneradresse** — bei „Attack on Titan" steht dort
 * `https://www.amazon.de/dp/B0C9H2BQWM?tag=anisearch.de-21`. Der Build filtert
 * solche Verweise aus dem Datensatz, die Abruf-Warteschlange tat es bis zum
 * 23.08.2026 nicht: Die Adresse stand seit jeher unter den 86 „keine
 * Serienkennung hinter dieser Adresse" und wurde bei jedem Lauf vergeblich
 * aufgelöst.
 *
 * Geprüft wird der Host, nicht ein Textstück — `url.includes('crunchyroll')`
 * ließe `amazon.de/…?ref=crunchyroll` durch.
 */
{
  const crDub = readJson<CrDubData>(resolve(ROOT, 'data/crunchyroll-dub.json'), { scrapedAt: '', serien: [] })
  const fremd = crDub.serien.filter((s) => {
    try {
      const host = new URL(s.url).hostname
      return host !== 'crunchyroll.com' && !host.endsWith('.crunchyroll.com')
    } catch {
      return true
    }
  })
  pruefe(
    'keine fremde Adresse in der Warteschlange (aniSearch liefert Amazon-Partnerlinks unter provider crunchyroll-(de))',
    fremd.length === 0,
    fremd.map((s) => s.url).slice(0, 3),
  )
}

/**
 * Was als tot erkannt ist, steht nicht mehr im ausgelieferten Datensatz.
 *
 * 127 Crunchyroll-Adressen tragen „Leider sind die Videos dieser Serie nicht
 * mehr verfügbar" oder eine 404. Dass der Build sie entfernt, stand bis zum
 * 23.08.2026 nur in `status.md` als Vermutung — **gemessen ergab es 0 von
 * 127**, also stimmt es. Diese Zusicherung hält es fest: Ein Umbau, der die
 * Filterung verliert, schickt sonst Besucher auf Fehlerseiten, und niemand
 * merkt es, weil der Datensatz genauso vollständig aussieht.
 */
{
  const crDub = readJson<CrDubData>(resolve(ROOT, 'data/crunchyroll-dub.json'), { scrapedAt: '', serien: [] })
  const roh = readJson<Title[] | Record<string, Title>>(resolve(ROOT, 'public/data/titles.json'), [])
  const alle = Array.isArray(roh) ? roh : Object.values(roh)
  const ausgeliefert = new Set<string>()
  for (const t of alle) for (const s of t.streams ?? []) {
    if (s.platform === 'crunchyroll') ausgeliefert.add(s.url)
  }
  /*
    Ein US-Befund zählt nicht, wo der deutsche Katalog die Serie mit deutscher Tonspur
    führt — dieselbe Ausnahme wie `usNeinWiderlegt()` im Bau (17.09.2026).
  */
  const deutschImKatalog = new Set(
    (readJson<{ eintraege?: { id?: string; audio?: string[] }[] }>(resolve(ROOT, 'data/cr-katalog-de.json'), {})
      .eintraege ?? [])
      .filter((e) => (e.audio ?? []).includes('de-DE'))
      .map((e) => e.id ?? ''),
  )
  const deutschGeprueft = new Set(crDub.serien.filter((s) => s.katalog === 'de' && s.seriesId).map((s) => s.seriesId))
  const tot = crDub.serien.filter(
    (s) =>
      /nicht mehr verf|404/.test(s.fehler ?? '') &&
      !(s.katalog !== 'de' && s.seriesId && deutschImKatalog.has(s.seriesId) && !deutschGeprueft.has(s.seriesId)),
  )
  const uebrig = tot.filter((s) => ausgeliefert.has(s.url))
  pruefe(
    `keine der ${tot.length} toten Crunchyroll-Adressen steht noch im Datensatz`,
    uebrig.length === 0,
    uebrig.map((s) => s.url).slice(0, 3),
  )
}

/* Gegenprobe auf dem gebauten Bestand (07.10.2026, Black Butler): Kein Titel hängt an einer Crunchyroll-Serie, deren Staffeln alle anderen Titeln gehören. */
{
  const roh = readJson<Title[] | { titles?: Title[] }>(resolve(ROOT, 'public/data/titles.json'), [])
  const liste = Array.isArray(roh) ? roh : (roh.titles ?? [])
  const titel = new Map(liste.map((t) => [t.id, { ...t, streams: [...t.streams] }]))
  const weg = entferneFremdeNachStaffeln(titel, kennungAusAdresse(), crStaffeln())
  /* Ein Anbieter aus TMDB (`herkunft: 'tmdb'`, vom Cartoon-Zwilling übernommen, ohne Sprachangabe), aus einem sicheren Termin (`'termin'`) oder ein Prime-Kaufweg aus JustWatch (`'justwatch'`, Angebot mit deutschem Ton, Zuordnung über die TMDB-Kennung) ist belegt, nicht erraten. */
  const erraten = (t: Title) => (t.streams ?? []).filter((s) => s.herkunft !== 'tmdb' && s.herkunft !== 'termin' && s.herkunft !== 'handbeleg' && s.herkunft !== 'justwatch').length
  const mitWeg = (herkunft?: StreamLink['herkunft']) => ({ streams: [{ platform: 'primevideo', url: 'https://x/p', herkunft }] }) as unknown as Title
  pruefe('Fixture: ein JustWatch-Kaufweg zählt nicht als erraten', erraten(mitWeg('justwatch')) === 0)
  pruefe('Fixture-Kontrolle: derselbe Weg ohne Herkunft zählt als erraten', erraten(mitWeg(undefined)) === 1)
  const nurAnisearch = liste.filter((t) => t.id >= 10_000_000 && erraten(t))
  const fremd = [...titel.values()].filter((t, i) => t.streams.length !== liste[i]!.streams.length)
  for (const t of nurAnisearch) melde(t.id, 'cr-zuordnung', 'Weg ohne Herkunft an einem Titel, den nur aniSearch führt')
  for (const t of fremd) melde(t.id, 'cr-zuordnung', 'Crunchyroll-Weg an der Serie eines anderen Titels')
  const namen = (titelListe: Title[]) => titelListe.map((t) => t.titleEn ?? t.id).slice(0, 8)
  pruefe('Titel nur bei aniSearch tragen keinen erratenen Weg', !nurAnisearch.length, namen(nurAnisearch))
  pruefe('im Bestand hängt kein Titel an einer Crunchyroll-Serie, die ihm nicht gehört', liste.length > 0 && weg === 0, namen(fremd))
}

const fehler = fehlerZahl()
console.log(fehler ? `\n${fehler} Zusicherung(en) verletzt.` : '\nAlle Zusicherungen halten.')
console.log(`VERSTÖSSE: ${fehler}`)
process.exit(fehler ? 1 : 0)
