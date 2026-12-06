/**
 * Zusicherung (Daniel, 06.12.2026, JoJo Steel Ball Run 4th–6th Stage, ak 26491): Ein Start bei einem Anbieter mit offener Fassung
 * (`data/ankuendigungen.yaml`, `synchro: offen`) steht (i) im Antwortkasten des Panels — auch bei einem Titel nur im Katalog —
 * als „Netflix ab 25.06.2027 · deutsche Fassung noch offen“ mit Quellenlink, ohne Kalendertermin und ohne Deutsch-Zeichen, und
 * wird (ii) zur News-Meldung, wenn eine frühere Staffel derselben Reihe deutschen Ton belegt hat; sonst bleibt es bei „offen = keine Meldung“ (26.11.2026).
 * Aufruf: npx tsx pipeline/check-ankuendigung-katalogtitel.ts
 */
import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import type { Release, Title } from '../shared/types.ts'
import { festeUhr } from '../tools/feste-uhr.ts'
import { berechneAntwort } from '../web/src/components/detail/antwort-berechnen.ts'
import { attrappeUhr, ignoriereCss, installiereMiniDom, type MiniKnoten } from '../tools/mini-dom.ts'
import { ankuendigungOffen } from '../shared/ankuendigung.ts'
import type { Ankuendigung } from './lib/ankuendigungen.ts'
import { baueNews } from './lib/news.ts'
import { fruehereStaffelMitDeutsch, ohneUntertitelMeldungen, omuMeldungen } from './lib/news-omu.ts'
festeUhr('2026-12-06T10:00:00Z') // Sonntag 06.12.2026: baueNews und die Fenster der News rechnen mit diesem Tag, an keinem echten
ignoriereCss()
const { AntwortKasten } = await import('../web/src/components/detail/antwort-kasten.tsx')
const { translate } = await import('../web/src/lib/i18n.tsx')
const { newsSatz, newsKurz } = await import('../web/src/lib/news-text.ts')

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

globalThis.fetch = (async () => ({ ok: false, status: 404, json: async () => ({}) })) as unknown as typeof fetch

const QUELLE = 'https://www.netflix.com/tudum/articles/x-release-date-news'
const ank = (synchro: 'angekuendigt' | 'offen', omuAb = '2027-06-25'): Ankuendigung =>
  ({ platform: 'netflix', omuAb, synchro, quellen: [QUELLE], stand: '2026-12-04' }) as Ankuendigung
const titel = (id: number, extra: Partial<Title> = {}): Title =>
  ({ id, slug: `t-${id}`, titleEn: `Titel ${id}`, format: 'ONA', jpYear: 2027, streams: [], watchLinks: [], ...extra }) as unknown as Title

/* ---------- (i) Panel: der echte Kasten ---------- */
async function kasten(t: Title, releases: Release[] = []): Promise<{ text: string; links: string[] }> {
  const dom = installiereMiniDom({ ...attrappeUhr(), matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) }, () => ({ src: '', srcset: '', sizes: '', decode: () => Promise.resolve() }))
  const antwort = berechneAntwort({ title: t, releases, today: '2026-12-06', jetzt: new Date('2026-12-06T10:00:00Z') })!
  const wurzel = createRoot(dom.wurzel as unknown as Element)
  await act(async () => {
    wurzel.render(h(AntwortKasten, { antwort, title: t, t: translate as never, today: '2026-12-06', releases }))
  })
  await act(async () => {
    await Promise.resolve()
  })
  const text = (k: MiniKnoten): string => (k.textContent ?? '').replace(/\s+/g, ' ')
  const links = dom.wurzel.finde((k) => k.tagName?.toLowerCase() === 'a').map((k) => String((k as unknown as { href?: string }).href ?? k.getAttribute?.('href') ?? ''))
  const ergebnis = { text: text(dom.wurzel), links }
  await act(async () => wurzel.unmount())
  dom.entferne()
  return ergebnis
}

console.log('\nPanel (Antwortkasten):')
{
  const katalog = titel(220622, { franchiseId: 14719, ohneSynchro: true, ankuendigung: ank('offen') } as Partial<Title>)
  const offen = await kasten(katalog)
  pruefe('Katalogtitel mit offener Fassung: „Netflix ab 25.06.2027 · deutsche Fassung noch offen“', offen.text.includes('Netflix ab 25.06.2027 · deutsche Fassung noch offen'), offen.text)
  pruefe('… mit Quellenlink auf die Quelle und Stand', offen.links.includes(QUELLE) && offen.text.includes('Laut Netflix, Stand 04.12.2026'), offen)
  pruefe('… ohne Deutsch-Zeichen und ohne „Synchro angekündigt“', !offen.text.includes('🇩🇪') && !offen.text.includes('Synchro angekündigt'), offen.text)
  const monat = await kasten(titel(220623, { ohneSynchro: true, ankuendigung: ank('offen', '2027-01') } as Partial<Title>))
  pruefe('Nur der Monat bekannt: „Netflix ab Januar 2027 · …“', monat.text.includes('Netflix ab Januar 2027 · deutsche Fassung noch offen'), monat.text)
  const angekuendigt = await kasten(titel(220624, { ohneSynchro: true, ankuendigung: ank('angekuendigt') } as Partial<Title>))
  pruefe('Gegenfall: angekündigte Synchro zeigt nicht „noch offen“ und keinen Offen-Link', !angekuendigt.text.includes('deutsche Fassung noch offen') && !angekuendigt.links.includes(QUELLE), angekuendigt)
  const mitVerlag = await kasten({ ...katalog, id: 220627, synchroAnkuendigung: { anbieter: 'KSM', zeitraum: '2027', quelle: 'https://www.anime2you.de/x', stand: '2026-08-02' } } as unknown as Title)
  pruefe('Gegenfall: Synchro ohne Tag vom Verlag trägt die Zeile, nicht „noch offen“, und kein zweiter Quellenlink', mitVerlag.text.includes('KSM · 2027') && !mitVerlag.text.includes('deutsche Fassung noch offen') && !mitVerlag.links.includes(QUELLE), mitVerlag)
  const ohneAdresse = await kasten({ ...katalog, id: 220628, ankuendigung: { ...ank('offen'), quellen: [] } } as Title)
  pruefe('Ohne Quelladresse: Zeile bleibt, es gibt keinen Link', ohneAdresse.text.includes('Netflix ab 25.06.2027 · deutsche Fassung noch offen') && ohneAdresse.links.length === 0 && !ohneAdresse.text.includes('Laut Netflix'), ohneAdresse)
  const ohne = await kasten(titel(220625, { ohneSynchro: true } as Partial<Title>))
  pruefe('Gegenfall: ohne Ankündigung keine Zeile, kein Link', !ohne.text.includes('noch offen') && ohne.links.length === 0, ohne)
  const westlich = await kasten({ ...katalog, id: 220626, westlich: true } as Title)
  pruefe('Gegenfall: westliche Animation zeigt die Zeile nicht', !westlich.text.includes('deutsche Fassung noch offen'), westlich.text)
}
console.log('\nPanel (Auswahl der Zeile):')
{
  const t = { ankuendigung: ank('offen') }
  pruefe('ankuendigungOffen: nur bei Antwort „ohne“', ankuendigungOffen(t, 'ohne') !== undefined && ankuendigungOffen(t, 'laeuft') === undefined && ankuendigungOffen(t, undefined) === undefined)
  pruefe('ankuendigungOffen: hat der Verlag eine Synchro ohne Tag angekündigt, trägt der Kasten diese Zeile', ankuendigungOffen({ ...t, synchroAnkuendigung: { anbieter: 'KSM', zeitraum: '2027', zitat: 'x', quelle: 'https://x', stand: '2026-08-02' } as never }, 'ohne') === undefined)
  pruefe('ankuendigungOffen: nur bei offener Fassung, nie bei westlich', ankuendigungOffen({ ankuendigung: ank('angekuendigt') }, 'ohne') === undefined && ankuendigungOffen({ ...t, westlich: true }, 'ohne') === undefined)
}

/* ---------- (ii) News ---------- */
console.log('\nNews-Meldung:')
{
  const alt = (extra: Partial<Title> = {}): Title =>
    titel(190327, { franchiseId: 14719, jpStart: '2026-01-01', streams: [{ platform: 'netflix', url: 'https://x', dub: true }], ...extra } as Partial<Title>)
  const neu = (extra: Partial<Title> = {}): Title => titel(220622, { franchiseId: 14719, jpStart: '2027-06-25', ...extra } as Partial<Title>)
  const leer = new Map<number, Ankuendigung>()
  const HEUTE = '2026-12-06'
  const mit = (alle: Title[], omuAb = '2027-06-25') => omuMeldungen(alle, [], new Map([[220622, ank('offen', omuAb)]]), HEUTE)
  pruefe('Grenze: Start vor 60 Tagen gibt noch die Meldung, vor 61 Tagen nicht mehr', mit([alt(), neu()], '2026-10-07').length === 1 && mit([alt(), neu()], '2026-10-06').length === 0)
  const m = mit([alt(), neu()])
  pruefe('Offen + frühere Staffel mit deutschem Ton: genau eine Meldung, Kennzeichen „synchro-offen-reihe“, am Tag der Quelle', m.length === 1 && m[0]!.omu === 'synchro-offen-reihe' && m[0]!.fallback === '2026-12-04' && m[0]!.datum === '2027-06-25' && m[0]!.quelle === QUELLE && m[0]!.belege?.length === 1, m)
  pruefe('… ihr Schlüssel unterscheidet sich vom Schlüssel „Synchro angekündigt“ am selben Tag', m[0]!.schluessel.endsWith(':reihe'), m[0]?.schluessel)
  pruefe('Gegenfall: offen ohne belegte Reihe (kein Mitglied) gibt keine Meldung', mit([neu()]).length === 0)
  pruefe('Gegenfall: Reihe ohne deutschen Ton gibt keine Meldung', mit([alt({ streams: [{ platform: 'netflix', url: 'https://x' }] } as Partial<Title>), neu()]).length === 0)
  pruefe('Gegenfall: nur abgeleiteter Ton (Joyn pauschal) zählt nicht', mit([alt({ streams: [{ platform: 'joyn', url: 'https://x', dub: true, dubAbgeleitet: 'joyn-pauschal' }] } as Partial<Title>), neu()]).length === 0)
  pruefe('Gegenfall: belegte Staffel einer anderen Reihe zählt nicht', mit([alt({ franchiseId: 1 } as Partial<Title>), neu()]).length === 0)
  pruefe('Gegenfall: belegte Staffel, die später beginnt, zählt nicht', mit([alt({ jpStart: '2028-01-01' } as Partial<Title>), neu()]).length === 0)
  pruefe('Gegenfall: ohne Reihenkennung gibt keine Meldung', mit([alt({ franchiseId: undefined } as Partial<Title>), neu({ franchiseId: undefined } as Partial<Title>)]).length === 0)
  pruefe('Grenze: nur das Jahr bekannt, früheres Jahr zählt, gleiches Jahr nicht', fruehereStaffelMitDeutsch(neu({ jpStart: undefined, jpYear: 2027 } as Partial<Title>), [alt({ jpStart: undefined, jpYear: 2026 } as Partial<Title>)]) && !fruehereStaffelMitDeutsch(neu({ jpStart: undefined, jpYear: 2026 } as Partial<Title>), [alt({ jpStart: undefined, jpYear: 2026 } as Partial<Title>)]))
  pruefe('Grenze: Starttag nur an einer Staffel — dann zählt das Jahr (früheres Jahr früher, gleiches Jahr nicht)', fruehereStaffelMitDeutsch(neu(), [alt({ jpStart: undefined, jpYear: 2026 } as Partial<Title>)]) && !fruehereStaffelMitDeutsch(neu(), [alt({ jpStart: undefined, jpYear: 2027 } as Partial<Title>)]))
  pruefe('Grenze: gleicher Starttag ist nicht früher, ein Tag davor schon', !fruehereStaffelMitDeutsch(neu(), [alt({ jpStart: '2027-06-25' } as Partial<Title>)]) && fruehereStaffelMitDeutsch(neu(), [alt({ jpStart: '2027-06-24' } as Partial<Title>)]))
  pruefe('Grenze: Jahr aus dem Starttag, wo `jpYear` fehlt (früheres Jahr früher, gleiches nicht)', fruehereStaffelMitDeutsch(neu({ jpStart: undefined, jpYear: 2027 } as Partial<Title>), [alt({ jpStart: '2026-05-01', jpYear: undefined } as Partial<Title>)]) && !fruehereStaffelMitDeutsch(neu({ jpStart: undefined, jpYear: 2027 } as Partial<Title>), [alt({ jpStart: '2027-05-01', jpYear: undefined } as Partial<Title>)]) && !fruehereStaffelMitDeutsch(neu({ jpStart: undefined, jpYear: 2027 } as Partial<Title>), [alt({ jpStart: '2028-05-01', jpYear: undefined } as Partial<Title>)]))
  pruefe('Grenze: ohne jedes Datum nie früher', !fruehereStaffelMitDeutsch(neu(), [alt({ jpStart: undefined, jpYear: undefined } as Partial<Title>)]))
  pruefe('Grenze: dieselbe Kennung zählt nicht als frühere Staffel', !fruehereStaffelMitDeutsch(alt(), [alt()]))
  pruefe('Regel 26.11.2026 bleibt: „angekündigt“ gibt weiter genau eine Meldung, mit altem Kennzeichen', omuMeldungen([neu()], [], new Map([[220622, ank('angekuendigt')]])).map((x) => x.omu).join() === 'synchro-angekuendigt')
  pruefe('Titel ohne Ankündigung: nichts', omuMeldungen([alt(), neu()], [], leer).length === 0)

  /* Durch den echten Aufrufer und das Filter vor der Auslieferung. */
  const laufend: Ankuendigung = { ...ank('offen', '2027-03-16'), stand: '2026-12-04' } // Start in 100 Tagen, Stand vor 2 Tagen, gemessen an der festen Uhr
  const news = baueNews([alt()], [], [], [], { zuerst: {} }, [], [neu({ ankuendigung: laufend })])
  const sichtbar = ohneUntertitelMeldungen(news).flatMap((e) => e.meldungen).filter((x) => x.omu === 'synchro-offen-reihe')
  pruefe('baueNews + Auslieferung: die Meldung erreicht news.json', sichtbar.length === 1, sichtbar.length)
  const langher: Ankuendigung = { ...ank('offen', '2026-09-01'), stand: '2026-12-04' } // Start vor 96 Tagen
  const alt96 = baueNews([alt()], [], [], [], { zuerst: {} }, [], [neu({ ankuendigung: langher })])
  pruefe('baueNews reicht den Tag hinein: ein Start vor 96 Tagen gibt keine Meldung', ohneUntertitelMeldungen(alt96).flatMap((e) => e.meldungen).filter((x) => x.omu === 'synchro-offen-reihe').length === 0)
  const ohneReihe = baueNews([], [], [], [], { zuerst: {} }, [], [neu({ ankuendigung: laufend })])
  pruefe('baueNews: ohne belegte Reihe keine Meldung', ohneUntertitelMeldungen(ohneReihe).flatMap((e) => e.meldungen).filter((x) => x.omu !== undefined).length === 0)

  const meldung = m[0]!
  pruefe('Satz nennt Start, Anbieter und „deutsche Fassung noch nicht angekündigt“', newsSatz(meldung) === 'Start am 25.06.2027 bei Netflix, deutsche Fassung noch nicht angekündigt', newsSatz(meldung))
  const { newsSatz: mailSatz } = await import('../worker/src/mail-abschnitte.ts')
  pruefe('Mail: derselbe Satz mit Start, Anbieter und „deutsche Fassung noch nicht angekündigt“', mailSatz(meldung) === 'Start am 25.06.2027 bei Netflix, deutsche Fassung noch nicht angekündigt', mailSatz(meldung))
  pruefe('Mail: „Synchro angekündigt“ bleibt unverändert', mailSatz({ ...meldung, omu: 'synchro-angekuendigt' }) === 'Deutsche Synchro angekündigt bei Netflix', mailSatz({ ...meldung, omu: 'synchro-angekuendigt' }))
  const neuerBeleg = { ...meldung, belege: [{ url: QUELLE, name: 'netflix.com', veroeffentlichtAm: '2026-12-05' }] }
  pruefe('Satz: ein Beleg, der nicht älter ist als der Tag des Eintrags, bekommt kein „laut …“', !newsSatz(neuerBeleg, '2026-12-04').includes('laut'), newsSatz(neuerBeleg, '2026-12-04'))
  const alterBeleg = { ...meldung, belege: [{ url: QUELLE, name: 'netflix.com', veroeffentlichtAm: '2026-12-01' }] }
  pruefe('Satz mit älterem Quelldatum nennt es („— laut netflix.com vom …“)', newsSatz(alterBeleg, '2026-12-04').endsWith('deutsche Fassung noch nicht angekündigt — laut netflix.com vom 01.12.2026'), newsSatz(alterBeleg, '2026-12-04'))
  pruefe('Kurzform ist genau „ab 25.06.2027 · Netflix · deutsche Fassung offen“', newsKurz(meldung) === 'ab 25.06.2027 · Netflix · deutsche Fassung offen', newsKurz(meldung))
  pruefe('Kurzform nennt Start und „deutsche Fassung offen“, ohne „Synchro angekündigt“', newsKurz(meldung).includes('deutsche Fassung offen') && !newsKurz(meldung).includes('Synchro angekündigt'), newsKurz(meldung))
}

console.log(verletzt === 0 ? '\nAnkündigung bei Katalogtiteln: alle Zusicherungen halten.' : `\nAnkündigung bei Katalogtiteln: ${verletzt} Zusicherung(en) verletzt.`)
process.exit(verletzt === 0 ? 0 : 1)
