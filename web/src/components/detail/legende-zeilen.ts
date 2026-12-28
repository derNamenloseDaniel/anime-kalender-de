import type { Release, StreamLink, Title } from '@shared/types.ts'
import { streamNurOmu } from '@shared/ankuendigung.ts'
import { istLautAnbieter } from '@shared/saison.ts'
import { anbieterBelegtKanal } from '@shared/kanal-anbieter.ts'
import { adresseIstOmu } from '@shared/omu-adresse.ts'
import { istVorschauFolge } from '@shared/vorschau-folge.ts'
import type { Translate } from '../../lib/i18n.tsx'
import { istToggo } from './pillen.tsx'
import { legendeFuer, statusArt, type DubStatusArt } from './pille.tsx'
import { pillenSchluessel } from './wege-sortieren.ts'
import { seitDatumVon, seitenKern } from './chips-regeln.ts'
import { anbieterDesShops } from './pille-name.ts'
import { jwGruppen } from './jw-genannt.ts'
import type { Gruppe } from './stream-pillen.ts'
import type { sortiereNachZugang } from './wege-sortieren.ts'

type Wege = ReturnType<typeof sortiereNachZugang>
type Kaufweg = Wege[number]['streamWege'][number]

/** Der Sprachzustand eines Stream-Links: Beleg am Weg, JustWatch (mit Datum), nur Untertitel (Ankündigung oder Termin mit Quelle „nur Originalton“) oder offen. */
export function streamStatus(title: Title, s: StreamLink, releases: Release[]): DubStatusArt {
  const art = statusArt(s.dub, s.dubQuelle === 'justwatch' ? s.dubStand : undefined)
  if (art === 'justwatch' && !s.dubHintOnly) return 'jwDeutsch'
  /* Abgeleitet (Joyn pauschal, Prime-Kanal ohne belegten Anbieter-Weg), nicht am Weg gemessen: zählt als Deutsch, sieht aber nicht wie ein Beleg aus. */
  if (art === 'belegt' && istLautAnbieter(s, title.streams ?? [])) return 'anbieter'
  return art === 'offen' && (streamNurOmu(title, s, releases) || adresseIstOmu(s.url)) ? 'omu' : art
}

/**
 * **Anbieter ohne deutsche Synchro stehen nicht in der Anzeige** (Daniel, 26.11.2026, Akibapass „nur Untertitel“ unter „Kauf / Leihe“):
 * Pillen und Bezugswege, die nur Untertitel tragen, fallen hier heraus; `releases` sind die Termine samt der Untertitel-Termine.
 */
export function wegeOhneNurUntertitel(sortiert: Wege, title: Title, releases: Release[]): Wege {
  return sortiert
    .map((x) => ({
      ...x,
      plattformen: x.plattformen.filter((s) => streamStatus(title, s, releases) !== 'omu'),
      streamWege: x.streamWege.filter((g) => streamWegStatus(g, title) !== 'omu'),
    }))
    .filter((x) => x.plattformen.length || x.streamWege.length || x.shops.length)
}

/** Weder belegt noch von JustWatch gemeldet: die Zeile steht unter „Weitere Anbieter“ und trägt keinen Sprachbeleg. */
const ohneBeleg = (art: DubStatusArt): boolean => art === 'offen' || art === 'omu'

/** Deutsch nur aus der Annahme über den Telekom-Katalog (`pipeline/lib/telekom-annahme.ts`), ohne Angabe des Wegs selbst. */
export const istAnnahme = (e: { dubAbgeleitet?: string }): boolean => e.dubAbgeleitet === 'telekom-annahme'

/** Der Kanal eines Prime-Bezugswegs: aus dem Namen („Amazon Prime (Crunchyroll)“) oder, wo mehrere Wege eines Hosts eine Pille teilen, aus dem Zusatz des ersten Eintrags. */
const kanalDesWegs = (g: Kaufweg): string | undefined => /^(?:Amazon Prime|Prime Video) \((.+)\)$/i.exec(g.shop)?.[1] ?? g.eintraege[0].label

/** Der Sprachzustand eines Wegs über einen Dritten („Crunchyroll über Prime Video“): TOGGO ist rein deutsch, sonst zählen Bereiche und der Verweis mit derselben Adresse. */
export function streamWegStatus(g: Kaufweg, title: Title): DubStatusArt {
  const e = g.eintraege[0]
  /* Die Annahme trägt `dubRanges`, ist aber kein Beleg: Sie geht jedem Haken voran. */
  if (istAnnahme(e)) return 'annahme'
  /* Der Kanal-Bezugsweg erbt das Ja seines Anbieters (`bau/kanal-erbt-anbieter.ts`): mit eigenem Ja des Anbieters „Deutsch“ wie beim Verweis, sonst nur „laut Anbieter“. */
  if (e.dubAbgeleitet === 'kanal-erbt') return anbieterBelegtKanal({ platform: 'primevideo', kanal: kanalDesWegs(g) }, title.streams ?? []) ? 'belegt' : 'anbieter'
  const art = statusArt(istToggo(e.url) || e.dubRanges?.some((r) => r.dub) || (title.streams ?? []).find((x) => x.url === e.url)?.dub)
  /* Abgeleitet, nie belegt: Ein Beleg am Weg geht vor, und „schwester“ zählt nirgends als Haken. */
  if (art === 'offen' && e.dubAbgeleitet) return 'schwester'
  return art === 'offen' && adresseIstOmu(e.url) ? 'omu' : art
}

/**
 * Die Gruppe jeder Stream-Zeile: nach Zugang (kostenlos, Abo, Kauf), außer ohne Sprachbeleg — diese Zeilen stehen
 * gesammelt unter „Weitere Anbieter“, damit die Überschrift „Auf Deutsch …“ nur über belegten Zeilen steht (Daniel, 11.10.2026).
 * Ein Anbieter wird nicht aufgeteilt (Daniel, 23.12.2026, DRAMAtical Murder): Steht er schon im Abo, stehen seine offenen Abo-Wege dabei und tragen
 * „Sprache offen“ selbst; ein Kauf-Weg auf derselben Seite wie ein Abo-Weg ebenso.
 */
export function zeilenGruppen(sortiert: Wege, title: Title, releases: Release[], termine: Release[] = []): (readonly [string, Gruppe])[] {
  const zeilen = sortiert.flatMap(({ art, plattformen, streamWege }) => {
    const gruppe: Gruppe = art === 'kostenlos' ? 'frei' : art
    return [
      ...plattformen.map((s) => ({ key: pillenSchluessel(s), id: s.platform as string, url: s.url, gruppe, offen: ohneBeleg(streamStatus(title, s, releases)) })),
      ...streamWege.map((g) => ({ key: `sw-${g.shop}-${g.eintraege[0].url}`, id: anbieterDesShops(g.shop).id as string, url: g.eintraege[0].url, gruppe, offen: streamWegStatus(g, title) === 'offen' })),
    ]
  })
  const imAbo = zeilen.filter((z) => z.gruppe === 'abo' && !z.offen)
  const anbieter = new Set([...imAbo.map((z) => z.id), ...termine.filter((r) => r.platform !== 'tv').map((r) => r.platform as string)])
  const seiten = new Set(imAbo.map((z) => `${z.id}|${seitenKern(z.url)}`))
  const wege = zeilen.map((z) => [z.key, (z.gruppe === 'abo' && anbieter.has(z.id)) || (z.gruppe === 'kauf' && seiten.has(`${z.id}|${seitenKern(z.url)}`)) ? 'abo' : z.offen ? 'offen' : z.gruppe] as const)
  /* Dazu die im Kopf genannten Anbieter ohne Adresse (`jw-genannt.ts`). */
  return [...wege, ...jwGruppen(title)]
}

/** Die Statusart jeder Stream-Zeile (Pillen und Kaufwege), Grundlage der Kopf-Entscheidungen; eine Vorschaufolge belegt dort nichts (`istVorschauFolge`). */
function zeilenArten(sortiert: Wege, title: Title, releases: Release[]): DubStatusArt[] {
  return [
    ...sortiert.flatMap((x) => x.plattformen.map((s) => streamStatus(title, s, releases))),
    ...sortiert.flatMap((x) => x.streamWege.map((g) => wegOhneVorschauStatus(g, title))),
  ]
}

/** Sprachzustand eines Wegs nach seinem ersten Eintrag, der keine Vorschaufolge ist (Gruppen je Host: Vorschau und ganzer Weg können sich eine teilen); nur Vorschau: offen. `streamWegStatus` liest nur `eintraege[0]`; die übrigen Felder aus `...g` ändern das Ergebnis nicht. */
function wegOhneVorschauStatus(g: Kaufweg, title: Title): DubStatusArt {
  const ganz = g.eintraege.find((e) => !istVorschauFolge(e))
  return ganz ? streamWegStatus({ ...g, eintraege: [ganz] }, title) : 'offen'
}

/** Gibt es Stream-Zeilen, und trägt keine einen Sprachbeleg? Dann steht kein „Auf Deutsch …“ über ihnen. */
export function alleOhneSprachbeleg(sortiert: Wege, title: Title, releases: Release[]): boolean {
  const arten = zeilenArten(sortiert, title, releases)
  return arten.length > 0 && arten.every(ohneBeleg)
}

/** Deutsch steht nur laut Anbieter da (Joyn, Prime-Kanal): keine Zeile ist belegt, mindestens eine „laut Anbieter“. */
export function nurAnbieterDeutsch(sortiert: Wege, title: Title, releases: Release[]): boolean {
  const arten = zeilenArten(sortiert, title, releases)
  return arten.includes('anbieter') && !arten.some((a) => a === 'belegt' || a === 'jwDeutsch')
}

/** Was der Kopf über die Sprache sagt, wenn keine Zeile sie belegt: nur laut Anbieter, offen — oder nichts davon. */
export function ohneSprachbelegFuer(sortiert: Wege, title: Title, releases: Release[]): boolean | 'anbieter' {
  if (nurAnbieterDeutsch(sortiert, title, releases)) return 'anbieter'
  return alleOhneSprachbeleg(sortiert, title, releases)
}

/** Die Legende unter den Stream-Zeilen: erklärt „laut JustWatch“ und „≈“, wo sie vorkommen. */
export function legendeDerZeilen({ sortiert, title, releases, folgenAngabeFuer, t }: {
  sortiert: Wege
  title: Title
  releases: Release[]
  folgenAngabeFuer: (s: StreamLink) => string
  t: Translate
}): string | undefined {
  const links = sortiert.flatMap((x) => x.plattformen)
  const arten = [...links.map((s) => streamStatus(title, s, releases)), ...sortiert.flatMap((x) => x.streamWege.map((g) => streamWegStatus(g, title)))]
  return legendeFuer(arten, links.some((s) => folgenAngabeFuer(s).startsWith('≈')), t, ohneFolgenUndStart({ sortiert, links, title, releases, folgenAngabeFuer }))
}

/**
 * Trägt eine Stream-Pille weder Folgen noch Start? Dann sagt die Legende einmal, dass keine Quelle sie nennt (Daniel, 19.12.2026,
 * Black Clover Staffel 2: „kein datum und folgenanzahl an der pille“). Filme und einfolgige Werke haben keine Folgenzahl; die Pille
 * eines Bezugswegs („Weitere Anbieter“) trägt nie ein Datum (`streamWegPillen`), eine Folgenzahl nur mit Beleg.
 */
function ohneFolgenUndStart({ sortiert, links, title, releases, folgenAngabeFuer }: { sortiert: Wege; links: StreamLink[]; title: Title; releases: Release[]; folgenAngabeFuer: (s: StreamLink) => string }): boolean {
  if (title.format === 'MOVIE' || title.episodes === 1) return false
  return (
    links.some((s) => !folgenAngabeFuer(s) && !seitDatumVon(s.platform, releases, s.kanal)) ||
    sortiert.some((x) => x.streamWege.some((g) => streamWegStatus(g, title) !== 'belegt'))
  )
}
