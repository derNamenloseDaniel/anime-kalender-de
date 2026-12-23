/**
 * Kalenderknopf an Disc-Varianten, die nur ein aniSearch-Artikel kennt (Daniel, 06.12.2026, Titel 12647): künftiges Datum → Knopf,
 * ohne Datum, nur Monat oder vergangen → keiner; Variante mit Bestandstermin bleibt unverändert; Kennung stabil und frei von
 * Kollisionen mit `<slug>@<Datum>`; die Kalenderdatei nennt den Artikel. Läuft den echten Disc-Bereich auf dem Mini-DOM.
 * Aufruf: `npm run check:logic`.
 */
import { readFileSync } from 'node:fs'
import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { buildIcs } from '../shared/ics.ts'
import type { DiscAusgabe, Release, Title } from '../shared/types.ts'
import { attrappeUhr, ignoriereCss, installiereMiniDom } from '../tools/mini-dom.ts'
ignoriereCss()
const { DiscBereich } = await import('../web/src/components/detail/disc-bereich.tsx')
const { aniSearchTermine } = await import('../web/src/components/detail/disc-termine.ts')
const { variantenVon } = await import('../web/src/components/detail/disc-varianten.ts')
const { discAusgabenVon } = await import('../web/src/components/detail/disc-ausgaben.ts')

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

interface Fall {
  titleId: number
  'titles.json': Title[]
  'releases.json': Release[]
  disc: Record<string, DiscAusgabe[]>
}
const faelle = (JSON.parse(readFileSync(new URL('../web/buehne/faelle.json', import.meta.url), 'utf8')) as { faelle: Record<string, Fall> }).faelle
const HEUTE = '2026-12-06'
const fall = faelle['sakamoto-days']!
const title = fall['titles.json'].find((t) => t.id === fall.titleId)!

/** Zahl der Kalenderknöpfe je Pille, wenn nur diese aniSearch-Ausgaben (ohne Bestandstermine) im Bereich stehen. */
async function knoepfeJePille(ausgaben: DiscAusgabe[], releases: Release[] = []): Promise<number[]> {
  const uhr = attrappeUhr()
  const dom = installiereMiniDom({ ...uhr, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) }, () => ({}))
  const wurzel = createRoot(dom.wurzel as unknown as Element)
  await act(async () => {
    wurzel.render(h(DiscBereich, { title, today: HEUTE, discAusgaben: ausgaben, discReleases: releases, kaufwege: [] }))
  })
  const zahlen = dom.wurzel.finde((k) => k.getAttribute('data-disc-variante') !== null).map((k) => k.finde((b) => b.tagName === 'BUTTON').length)
  await act(async () => wurzel.unmount())
  dom.entferne()
  return zahlen
}

const art = (name: string, format: 'b' | 'd', datum: string, artikel: number): DiscAusgabe => [name, format, 't', datum, artikel] as DiscAusgabe
const termine = (ausgaben: DiscAusgabe[], releases: Release[] = []) =>
  variantenVon(discAusgabenVon(ausgaben, releases, title), 'Sakamoto Days').flatMap((v) => aniSearchTermine(v, { id: title.id, name: 'Sakamoto Days' }, HEUTE))

console.log('aniSearch-Variante: Knopf nach Datum')
pruefe('künftiges Datum → ein Knopf', (await knoepfeJePille([art('Vol. 3', 'b', '2027-02-05', 900301)])).join() === '1')
pruefe('vergangenes Datum → kein Knopf', (await knoepfeJePille([art('Vol. 1', 'b', '2026-09-03', 900302)])).join() === '0')
pruefe('heute → kein Knopf', (await knoepfeJePille([art('Vol. 1', 'b', HEUTE, 900303)])).join() === '0')
pruefe('ohne Datum → kein Knopf', (await knoepfeJePille([art('Vol. 4', 'b', '', 900304)])).join() === '0')
pruefe('nur Monat bekannt → kein Knopf, kein erfundener Tag', (await knoepfeJePille([art('Vol. 5', 'b', '2027-03-00', 900305)])).join() === '0')

console.log('aniSearch-Variante: zwei Tage je Format')
{
  const t = termine([art('Vol. 3', 'b', '2027-03-13', 900310), art('Vol. 3', 'd', '2027-03-19', 900311)])
  pruefe('Blu-ray 13.03. und DVD 19.03. sind zwei Termine, der Name nennt das Format', t.length === 2 && /Blu-ray$/.test(t[0]!.name) && /DVD$/.test(t[1]!.name) && t[0]!.date === '2027-03-13' && t[1]!.date === '2027-03-19', t.map((e) => [e.date, e.name]))
  const ics = buildIcs(t, { erinnerung: true })
  pruefe('die Kalenderdatei hat beide Einträge und nennt den Artikel als Quelle', (ics.match(/BEGIN:VEVENT/g) ?? []).length === 2 && /Quelle: https:\/\/www\.anisearch\.de\/article\/9003/.test(ics.replace(/\r\n /g, '')), ics.slice(0, 400))
  pruefe('ein Knopf an der einen Pille', (await knoepfeJePille([art('Vol. 3', 'b', '2027-03-13', 900310), art('Vol. 3', 'd', '2027-03-19', 900311)])).join() === '1')
}

console.log('Variante mit Bestandstermin: unverändert')
{
  const releases = fall['releases.json'].filter((r) => r.releaseType === 'disc')
  const alle = Object.values(fall.disc).flat()
  const varianten = variantenVon(discAusgabenVon(alle, releases, title), 'Sakamoto Days')
  pruefe('aniSearchTermine liefert für Varianten mit Bestandstermin nichts (der Bestand bleibt maßgeblich)', varianten.filter((v) => v.release).every((v) => aniSearchTermine(v, { id: title.id, name: 'x' }, '2000-01-01').length === 0))
}

console.log('Verschobener Tag: die Zeile nennt den Tag aus dem Kalender')
{
  /* Quellen als [Tag, Stand]; der Termin steht am 25.02., die aniSearch-Artikel noch an den Tagen davor. */
  type Stand = [string, 'aktuell' | 'ueberholt']
  const quelle = ([sagt, stand]: Stand) => {
    const url = 'https://example.org'
    return { url, sagt, stand }
  }
  const termin = (quellen?: Stand[]) =>
    ({
      slug: 't-7',
      titleId: title.id,
      name: 'Sakamoto Days – Vol. 7',
      platform: 'disc',
      releaseType: 'disc',
      schedule: { firstEpisodeDate: '2027-02-25' },
      sources: [],
      quellen: quellen?.map(quelle),
    }) as unknown as Release
  const tage = (quellen?: Stand[]) => {
    const artikel = [art('Vol. 7', 'b', '2027-01-28', 900320), art('Vol. 7', 'd', '2027-03-04', 900321)]
    const v = variantenVon(discAusgabenVon(artikel, [termin(quellen)], title), 'Sakamoto Days')
    return v.map((x) => `${x.datumJe.b} ${x.datumJe.d}`).join()
  }
  const verschoben = tage([['2027-02-25', 'aktuell'], ['2027-01-28', 'ueberholt']])
  pruefe('überholter Tag wird zum Kalendertag, ein anderer Tag daneben bleibt', verschoben === '2027-02-25 2027-03-04', verschoben)
  const beide = tage([['2027-01-28', 'ueberholt'], ['2027-03-04', 'ueberholt']])
  pruefe('zwei überholte Tage (Kette): beide Formate', beide === '2027-02-25 2027-02-25', beide)
  const uneinig = tage([['2027-01-28', 'aktuell']])
  pruefe('abweichender Tag ohne „überholt“ bleibt', uneinig === '2027-01-28 2027-03-04', uneinig)
  pruefe('Termin ohne Quellenliste: nichts geändert', tage() === '2027-01-28 2027-03-04', tage())
  const ohneTermin = variantenVon(discAusgabenVon([art('Vol. 8', 'b', '2027-01-28', 900322)], [], title), 'Sakamoto Days')
  pruefe('Zeile ohne Termin behält den Artikeltag', ohneTermin[0]!.datumJe.b === '2027-01-28', ohneTermin[0]!.datumJe)
}

console.log('Kennung')
{
  const a = termine([art('Vol. 3', 'b', '2027-02-05', 900301)])
  const b = termine([art('Vol. 3', 'b', '2027-02-05', 900301)])
  pruefe('stabil: gleiche Eingabe, gleiche Kennung', a[0]!.id === b[0]!.id && a[0]!.id === 'anisearch-artikel-900301@2027-02-05', a[0]!.id)
  const bestand = new Set(Object.values(faelle).flatMap((f) => f['releases.json'].map((r) => `${r.slug}@${r.schedule?.firstEpisodeDate}`)))
  pruefe('kollidiert mit keiner Kennung des Bestands', !bestand.has(a[0]!.id))
  const zwei = termine([art('Vol. 3', 'b', '2027-02-05', 900301), art('Vol. 4', 'b', '2027-02-05', 900399)])
  pruefe('zwei Artikel am selben Tag haben zwei Kennungen', new Set(zwei.map((e) => e.id)).size === 2, zwei.map((e) => e.id))
}

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('check-disc-anisearch-kalender: alle Zusicherungen erfüllt')
