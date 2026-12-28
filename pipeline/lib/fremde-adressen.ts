import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { ladeYaml } from './lauf-speicher.ts'
import { schluesselAdresse } from './zuordnung.ts'
import { gtiDerAdresse } from './amazon-gti.ts'
import type { GtiBelegt } from './prime-gleiche-gti.ts'
import { leseZugeordnet } from './prime-meldung-riegel.ts'
import { leseFilme } from './pruef-filme.ts'

type MitStreams = { id: number; streams?: { url?: string; seite?: string }[] }

/**
 * Schlüssel ohne Sprach-/Ländersegment: Dieselbe Disney+-Seite kommt als `…/browse/…` und als `…/de-de/browse/…` an.
 * Die YouTube-Liste behält ihr `list=`, sonst fielen alle Playlists auf einen Schlüssel.
 */
export const ohneSprache = (url: string) =>
  schluesselAdresse(url).replace(/^(disneyplus\.com|netflix\.com|crunchyroll\.com)\/(?:[a-z]{2}(?:-[a-z0-9]{2,3})?\/)+/, '$1/') +
  (url.match(/youtube\.com\/playlist\?(?:.*&)?(list=[\w-]+)/)?.[1] ?? '')

/** Die Stream-Adressen (Schlüssel ohne Sprache) der Cartoons, westlichen Filme und Titel ohne Synchro, je mit den Einträgen `Datei:Kennung`, die sie führen. */
export function streamAdressen(wurzel: string): Map<string, string[]> {
  const adressen = new Map<string, string[]>()
  const lies = (name: string): [string, MitStreams[]] => [name, JSON.parse(readFileSync(resolve(wurzel, 'public/data', name), 'utf8')) as MitStreams[]]
  for (const [datei, titel] of [lies('cartoons.json'), lies('ohne-synchro.json'), ['animationsfilme.json', leseFilme(wurzel)] as const])
    for (const t of titel)
      for (const s of t.streams ?? [])
        for (const url of [s.url, s.seite]) {
          if (!url) continue
          const schluessel = ohneSprache(url)
          adressen.set(schluessel, [...(adressen.get(schluessel) ?? []), `${datei}:${t.id}`])
        }
  return adressen
}

/** Die Tabelle Seite → gti; ohne Datei zählt nur die Adresse selbst. */
function belegteGti(wurzel: string): GtiBelegt {
  const pfad = resolve(wurzel, 'data/amazon-gti-belegt.json')
  return existsSync(pfad) ? (JSON.parse(readFileSync(pfad, 'utf8')) as GtiBelegt) : {}
}

/**
 * **Adressen, die ein Eintrag außerhalb von `titles.json` führt** (18.10.2026): Streams der Cartoons, der westlichen Filme (27.12.2026) und der Titel ohne
 * Synchro, Prime-Zuordnungen und Handbelege fremder Kennungen. Eine Meldung dort gehört diesem Eintrag und darf über ihren
 * Namen keinem Anime zufallen (`titelDerMeldung`): Die Meldungen zum Cartoon „Heidi“ (2015, -62475) bei Disney+ und Prime
 * landeten so beim Anime „Heidi“ (1974, 2225). Belegt ein Handbeleg die Adresse auch für einen eigenen Titel (Sammelseite
 * „Freezing“ mit Staffel und OVAs), bleibt sie offen; eine Prime-Zuordnung zählt dafür nicht: der Zuordner wählt den
 * Titel über den gemeldeten Namen und die Folgenzahl, nicht über die Adresse (Heidi-Seite bei Disney+ → 2225; gemessen
 * 29.10.2026: vier Netflix-Cartoonseiten an Hero Mask, Swordgai ×2, Pokémon, eine Serienseite an einem Film). Ein falscher Handbeleg stützt die Sperre so gegen sich selbst:
 * `check-handbeleg-fremde-adresse-bestand.ts` meldet jeden Beleg an einer fremden Adresse (Ausnahmen: `SAMMELSEITEN`).
 * Eine Prime-Seite ist auch fremd, wenn ihre belegte gti nur an fremden Streams hängt (28.12.2026): Die Meldung zu einem Film kommt unter der
 * Seite an, auf die Amazon weiterleitet, und ein Film namens „Opal“ oder „Märchen“ fiele sonst einem gleichnamigen Anime zu.
 */
export function fremdeAdressen(wurzel: string, bestand: Set<number>): (url: string) => boolean {
  const fremd = new Set<string>()
  const belegtEigen = new Set<string>()
  const dazu = (url: string | undefined) => {
    if (url) fremd.add(ohneSprache(url))
  }
  const belegt = belegteGti(wurzel)
  const fremdeGti = new Set<string>()
  for (const schluessel of streamAdressen(wurzel).keys()) {
    fremd.add(schluessel)
    const gti = gtiDerAdresse(schluessel, belegt)
    if (gti) fremdeGti.add(gti)
  }
  // Meldungen liest leseZugeordnet aus ROOT; der Aufrufer übergibt ROOT (Probe: check-urteil-fremde-adresse über AK_ROOT).
  for (const [url, z] of Object.entries(leseZugeordnet<{ titleId: number }>()))
    if (z.titleId && !bestand.has(z.titleId)) dazu(url)
  const belege = ladeYaml(readFileSync(resolve(wurzel, 'data/dub-confirmed.yaml'), 'utf8')) as { anilistId?: number; url?: string }[]
  for (const b of belege ?? []) {
    if (b.anilistId && bestand.has(b.anilistId)) {
      belegtEigen.add(ohneSprache(b.url ?? ''))
      const gti = gtiDerAdresse(b.url ?? '', belegt)
      if (gti) fremdeGti.delete(gti)
    } else if (b.anilistId) dazu(b.url)
  }
  const fremdUeberGti = (url: string): boolean => {
    const gti = gtiDerAdresse(url, belegt)
    return gti !== undefined && fremdeGti.has(gti)
  }
  return (url) => (fremd.has(ohneSprache(url)) || fremdUeberGti(url)) && !belegtEigen.has(ohneSprache(url))
}
