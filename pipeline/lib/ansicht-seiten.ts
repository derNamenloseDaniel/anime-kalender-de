/**
 * Eigene Seite je Reiter aus `shared/ansicht-seiten.ts` (07.12.2026, Daniel: „verpasst link preview ist falsch“).
 *
 * `#/verpasst` erreicht keinen Crawler; Discord zeigte die Startseite samt Release des Tages. Die Seite ist eine Kopie
 * der App mit eigener Vorschau: Text allgemein (die Favoriten liegen nur im Browser), Bild das Markenbild, nie das
 * Tagesbild. Die Seite setzt keinen Hash: Der Pfad nennt den Reiter, die App liest ihn von dort (`parseHash`, 16.12.2026;
 * vorher setzte ein Skript `#/verpasst`, und die Adresse hieß `/verpasst/#/verpasst`).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { ANSICHT_SEITEN, type AnsichtMitSeite } from '../../shared/ansicht-seiten.ts'
import { standardBildAdresse } from './og-standard.ts'
import { esc } from './titel-seite.ts'

interface AnsichtText {
  titel: string
  beschreibung: string
}

const TEXTE: Record<AnsichtMitSeite, AnsichtText> = {
  verpasst: {
    titel: 'Verpasst? – Anime-Kalender DE',
    beschreibung: 'Neue Folgen deiner Favoriten, die du noch nicht gesehen hast.',
  },
}

/** Die Angaben zwischen den `social:`-Markern für eine Ansicht. */
export function ansichtKopf(ansicht: AnsichtMitSeite, site: string, standardKennung: string): string {
  const { titel, beschreibung } = TEXTE[ansicht]
  const url = `${site}${ansicht}/`
  const bild = standardBildAdresse(site, standardKennung)
  return `    <title>${esc(titel)}</title>
    <meta name="description" content="${esc(beschreibung)}" />
    <meta name="robots" content="noindex" />
    <link rel="canonical" href="${url}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Anime-Kalender DE" />
    <meta property="og:locale" content="de_DE" />
    <meta property="og:url" content="${url}" />
    <meta property="og:title" content="${esc(titel)}" />
    <meta property="og:description" content="${esc(beschreibung)}" />
    <meta property="og:image" content="${esc(bild)}" />
    <meta property="og:image:type" content="image/jpeg" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="anime·kalender – Alle Anbieter. Auf Deutsch." />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${esc(titel)}" />
    <meta name="twitter:description" content="${esc(beschreibung)}" />
    <meta name="twitter:image" content="${esc(bild)}" />`
}

/** Schreibt `dist/<ansicht>/index.html` je Ansicht; `before`/`after` sind die gebaute `index.html` um die Marker. */
export function schreibeAnsichtSeiten(dist: string, before: string, after: string, site: string, standardKennung: string): string[] {
  return ANSICHT_SEITEN.map((ansicht) => {
    const dir = resolve(dist, ansicht)
    mkdirSync(dir, { recursive: true })
    writeFileSync(resolve(dir, 'index.html'), before + ansichtKopf(ansicht, site, standardKennung) + after, 'utf8')
    return `${ansicht}/`
  })
}

/** Mängel der Seite einer Ansicht: Vorschau unvollständig, Bild fehlt im dist oder ist das Tagesbild, die Seite setzt noch einen Hash. */
export function ansichtSeiteMaengel(dist: string, site: string, ansicht: AnsichtMitSeite): string[] {
  const datei = resolve(dist, ansicht, 'index.html')
  if (!existsSync(datei)) return [`/${ansicht}/index.html fehlt`]
  const html = readFileSync(datei, 'utf8')
  const url = `${site}${ansicht}/`
  const wert = (art: string, name: string) => new RegExp(`${art}="${name}" content="([^"]*)"`).exec(html)?.[1]
  const bild = wert('property', 'og:image') ?? ''
  const bildDatei = bild.startsWith(site) ? resolve(dist, bild.slice(site.length).split('?')[0]!) : ''
  const fehlend = [
    wert('property', 'og:url') === url ? '' : 'og:url',
    html.includes(`<link rel="canonical" href="${url}"`) ? '' : 'canonical',
    wert('property', 'og:title') ? '' : 'og:title',
    wert('property', 'og:description') ? '' : 'og:description',
    wert('name', 'twitter:card') === 'summary_large_image' ? '' : 'twitter:card',
    bildDatei && existsSync(bildDatei) ? '' : `og:image-Datei (${bild})`,
    /\/og\/tag-/.test(bild) ? 'og:image ist das Tagesbild' : '',
    wert('property', 'og:image:width') === '1200' && wert('property', 'og:image:height') === '630' ? '' : 'Bildmaße 1200×630',
  ].filter(Boolean)
  /* Der Pfad nennt den Reiter, die App liest ihn von dort (`parseHash`); ein Skript, das noch `#/<ansicht>` setzt, brächte den Reiter doppelt in die Adresse. */
  const hashSkript = /location\.hash\s*=/.test(html) ? [`/${ansicht}/ setzt einen Hash (der Pfad nennt den Reiter schon)`] : []
  return [...(fehlend.length ? [`/${ansicht}/ ohne ${fehlend.join(', ')}`] : []), ...hashSkript]
}

export function ansichtSeitenMaengel(dist: string, site: string): string[] {
  return ANSICHT_SEITEN.flatMap((ansicht) => ansichtSeiteMaengel(dist, site, ansicht))
}
