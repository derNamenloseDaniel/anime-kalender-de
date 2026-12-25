/**
 * Joyn-Verweise für Cartoons aus JustWatch (04.11.2026). Bei Anime ergänzt `09-1-belege.ts` sie; die Cartoon-Dateien kannten Joyn nur,
 * wo TMDB den Dienst nennt (35 Cartoons mit JustWatch-Joyn-Angebot hatten keinen Weg). Die Adresse steht bei JustWatch, Joyn selbst
 * wird nie abgerufen (TDM-Vorbehalt). Tonspur und Zugang urteilt das nicht: ein Weg, kein `dub`.
 */
import { plattformVon } from '../lib/cartoons.ts'
import type { Title } from '../../shared/types.ts'
import type { JwDateiAngebot } from '../lib/jw-eintrag.ts'

type JwJoyn = Record<string, { angebote?: Partial<Pick<JwDateiAngebot, 'anbieter' | 'art' | 'url'>>[] }>

const kostenlos = (a: { art?: string }): boolean => a.art === 'ADS' || a.art === 'FREE'

/** Gibt die Zahl der ergänzten Wege zurück. Ein Handbeleg "dort nicht abrufbar" nimmt den Weg danach wieder heraus (`wendeCartoonBelegeAn`). */
export function ergaenzeCartoonJoyn(titel: Title[], jw: JwJoyn): number {
  let neu = 0
  for (const t of titel) {
    const angebote = (jw[String(t.id)]?.angebote ?? []).filter((x) => x.url && plattformVon(x.anbieter ?? '') === 'joyn')
    const a = angebote[0]
    if (!a?.url) continue
    const da = t.streams.find((s) => s.platform === 'joyn')
    if (da) {
      /* Nennt schon TMDB den Dienst, gilt „kostenlos“ nur, wenn JustWatch dort kein Abo-Angebot führt. */
      if (angebote.every(kostenlos) && angebote.some((x) => x.url === da.url)) da.zugang = 'kostenlos'
      continue
    }
    t.streams.push({ platform: 'joyn', url: a.url, ...(kostenlos(a) ? { zugang: 'kostenlos' as const } : {}) })
    neu++
  }
  return neu
}
