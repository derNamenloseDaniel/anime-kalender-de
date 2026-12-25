/**
 * Wächter über das gebaute `dist/` (N59, 25.12.2026): Jeder interne Link der statischen Seiten, jede Adresse der Sitemap und jede
 * angebotene Feed-Datei muss es geben. Anlass: 249 Links auf `/r/`-Seiten, die nicht mehr gebaut wurden, und ein angebotener
 * Kalender ohne Datei. Gelesen wird nur das Dateisystem, ohne Browser und Netz; externe Adressen bleiben außen vor.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, posix } from 'node:path'
import type { PlatformId } from '../../shared/types.ts'
import { feedPlattformen, plattformFeed } from './abo-feeds.ts'

export interface LinkRahmen {
  /** Adresse der Seite mit Schrägstrich am Ende (`SITE`). */
  site: string
  /** Pfad, unter dem die Dateien liegen (`PAGES_BASE`), für Verweise ab der Wurzel. */
  base: string
}

export interface LinkBefund {
  fehler: string[]
  seiten: number
  verweise: number
  sitemap: number
  feeds: number
}

const VERWEIS = /\s(?:href|src)="([^"]*)"|<meta http-equiv="refresh" content="0; url=([^"]*)"|<meta property="og:url" content="([^"]*)"/g

/** Die Verweise einer Seite, wie der Browser sie läse (`&amp;` aufgelöst). */
export function verweiseIn(html: string): string[] {
  return [...html.matchAll(VERWEIS)].map((m) => (m[1] ?? m[2] ?? m[3]!).replaceAll('&amp;', '&'))
}

/** Pfad in `dist/` und Hash eines internen Verweises auf der Seite `seite` (Pfad in `dist/`); `undefined` bei fremden Adressen. */
export function internesZiel(verweis: string, seite: string, r: LinkRahmen): { pfad: string; hash: string } | undefined {
  let rest: string
  if (verweis.startsWith(r.site)) rest = verweis.slice(r.site.length)
  else if (verweis.startsWith('//') || /^[a-z][a-z0-9+.-]*:/i.test(verweis)) return undefined
  else if (verweis.startsWith(r.base)) rest = verweis.slice(r.base.length)
  else if (verweis.startsWith('/')) rest = `..${verweis}` // neben der Basis: liegt nicht in dist/
  else rest = verweis.startsWith('#') || verweis.startsWith('?') || verweis === '' ? seite + verweis : posix.join(posix.dirname(seite), verweis)
  const raute = rest.indexOf('#')
  const hash = raute < 0 ? '' : rest.slice(raute)
  const pfad = (raute < 0 ? rest : rest.slice(0, raute)).split('?')[0]!
  return { pfad: decodeURI(pfad), hash }
}

/** Alle `.html`-Dateien unter `dist/`, als Pfade mit `/`. */
function seitenIn(dist: string, ordner = ''): string[] {
  return readdirSync(join(dist, ordner), { withFileTypes: true }).flatMap((e) => {
    const pfad = ordner ? `${ordner}/${e.name}` : e.name
    if (e.isDirectory()) return seitenIn(dist, pfad)
    return e.name.endsWith('.html') ? [pfad] : []
  })
}

/** Gibt es die Datei, die der Server zu diesem Pfad ausliefert? */
function datei(dist: string, pfad: string): boolean {
  if (pfad.startsWith('..')) return false
  const ziel = join(dist, pfad)
  if (!existsSync(ziel)) return false
  return statSync(ziel).isDirectory() ? existsSync(join(ziel, 'index.html')) : !pfad.endsWith('/')
}

/** Die Kennungen, zu denen das Panel etwas zeigt (`#/…?t=<ak>`). */
function bekannteKennungen(dist: string): Set<number> {
  const lies = (name: string): { id: number }[] => {
    const pfad = join(dist, 'data', name)
    return existsSync(pfad) ? (JSON.parse(readFileSync(pfad, 'utf8')) as { id: number }[]) : []
  }
  return new Set(['titles.json', 'ohne-synchro.json', 'cartoons.json'].flatMap(lies).map((t) => t.id))
}

/** Verweise aller Seiten; gleiche Ziele werden je Lauf einmal nachgesehen. */
function pruefeSeiten(dist: string, r: LinkRahmen, befund: LinkBefund): void {
  const kennungen = bekannteKennungen(dist)
  const gesehen = new Map<string, boolean>()
  const gibtEs = (pfad: string): boolean => {
    let da = gesehen.get(pfad)
    if (da === undefined) gesehen.set(pfad, (da = datei(dist, pfad)))
    return da
  }
  for (const seite of seitenIn(dist)) {
    befund.seiten++
    for (const verweis of verweiseIn(readFileSync(join(dist, seite), 'utf8'))) {
      const ziel = internesZiel(verweis, seite, r)
      if (!ziel) continue
      befund.verweise++
      const t = /[?&]t=(-?\d+)/.exec(ziel.hash)?.[1]
      if (!gibtEs(ziel.pfad)) befund.fehler.push(`${seite}: ${verweis} gibt es nicht`)
      else if (t && !kennungen.has(Number(t))) befund.fehler.push(`${seite}: ${verweis} nennt eine unbekannte Kennung`)
    }
  }
}

/** Jede Adresse der Sitemap gehört zur Seite, liegt in `dist/` und ist keine Weiterleitung. */
function pruefeSitemap(dist: string, r: LinkRahmen, befund: LinkBefund): void {
  const pfad = join(dist, 'sitemap.xml')
  if (!existsSync(pfad)) return void befund.fehler.push('sitemap.xml fehlt')
  for (const [, loc] of readFileSync(pfad, 'utf8').matchAll(/<loc>([^<]*)<\/loc>/g)) {
    befund.sitemap++
    const ziel = loc!.startsWith(r.site) ? internesZiel(loc!, 'sitemap.xml', r) : undefined
    if (!ziel || !datei(dist, ziel.pfad || './')) befund.fehler.push(`sitemap.xml: ${loc} gibt es nicht`)
    else if (/<meta name="robots" content="noindex"/.test(readFileSync(join(dist, ziel.pfad, 'index.html'), 'utf8'))) befund.fehler.push(`sitemap.xml: ${loc} steht auf noindex`)
  }
  if (!befund.sitemap) befund.fehler.push('sitemap.xml ohne Adressen')
}

/** Die Kalender, die die Abo-Seite anbietet oder je angeboten hat, samt Sammel- und News-Feed. */
function pruefeFeeds(dist: string, befund: LinkBefund): void {
  const meta = join(dist, 'data/meta.json')
  const angeboten = existsSync(meta) ? ((JSON.parse(readFileSync(meta, 'utf8')) as { platforms?: PlatformId[] }).platforms ?? []) : []
  if (!angeboten.length) befund.fehler.push('data/meta.json nennt keine Plattformen')
  for (const name of ['all.ics', 'news.xml', ...feedPlattformen(angeboten).map(plattformFeed)]) {
    befund.feeds++
    const pfad = join(dist, 'data/feeds', name)
    if (!existsSync(pfad)) befund.fehler.push(`data/feeds/${name} fehlt`)
    else if (name.endsWith('.ics') && !/^BEGIN:VCALENDAR\r\n[\s\S]*\r\nBEGIN:V(EVENT|TIMEZONE)\r\n[\s\S]*\r\nEND:VCALENDAR\r\n$/.test(readFileSync(pfad, 'utf8'))) befund.fehler.push(`data/feeds/${name} ist kein gültiger Kalender`)
  }
}

export function toteLinks(dist: string, r: LinkRahmen): LinkBefund {
  const befund: LinkBefund = { fehler: [], seiten: 0, verweise: 0, sitemap: 0, feeds: 0 }
  pruefeSeiten(dist, r, befund)
  pruefeSitemap(dist, r, befund)
  pruefeFeeds(dist, befund)
  return befund
}
