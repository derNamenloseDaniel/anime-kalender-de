import { log } from '../lib/util.ts'
import { PLATFORMS, type Release } from '../../shared/types.ts'
import { adressKern, type DubCheck } from '../lib/dub-confirmed.ts'
import { handbelegteJaWege } from '../lib/handbeleg-weg.ts'
import { aboKennungen } from '../lib/kanal-namen.ts'

type Beleg = Pick<DubCheck, 'anilistId' | 'platform' | 'url' | 'dub' | 'available' | 'kanalMessung' | 'checkedAt' | 'note'>

/** Amazons Kennung je Kanal, wie sie in der Notiz einer Meldung unter „Abos:“ steht. */
const ABO_KENNUNG: Record<string, string> = {
  Aniverse: 'aniversede',
  Crunchyroll: 'crunchyrollde',
  ADN: 'animedigitalde',
}
/** Kanäle, deren Prime-Seite den deutschen Ton auch ohne Abo nennt; ein „kein Deutsch“ ist dort ein Beleg. */
const SEITE_ZEIGT_DEUTSCH = new Set(['Aniverse'])

const sagtJa = (b: Beleg): boolean => b.kanalMessung !== 'nein' && (handbelegteJaWege([b]).size > 0 || b.kanalMessung === 'ja')

/**
 * Die jüngste Meldung „kein Deutsch“ ab dem Tag `ab` von einer Seite dieses Kanals. Keine, wenn irgendeine Prime-Seite des Titels Deutsch zeigt:
 * auf einer anderen Seite jederzeit (Yandere Dark Elf: ADN-Seite nur Japanisch, Aniverse-Seite deutsch), auf derselben Seite am selben Tag oder später.
 */
function kanalNein(belege: readonly Beleg[], r: Release, ab: string): Beleg | undefined {
  const kennung = ABO_KENNUNG[r.kanal ?? '']
  const prime = belege.filter((b) => b.anilistId === r.titleId && b.platform === 'primevideo')
  const [nein] = prime
    .filter((b) => b.kanalMessung === 'nein' && (b.checkedAt ?? '') >= ab && kennung !== undefined && aboKennungen(b.note).includes(kennung))
    .sort((a, b) => b.checkedAt!.localeCompare(a.checkedAt!))
  if (!nein) return undefined
  const ueberholt = prime.some((b) => sagtJa(b) && (adressKern(b.url) !== adressKern(nein.url) || (b.checkedAt ?? '') >= nein.checkedAt!))
  return ueberholt ? undefined : nein
}

/**
 * **Eine Kanal-Meldung „kein Deutsch“ nach dem Start wirkt auf den Kalender** (DRAMAtical Murder, 23.12.2026). Sie ist kein Urteil (`kanalMessung`, kein
 * `dub: false`): Ohne Abo fehlt auf Crunchyroll-Seiten oft der deutsche Ton. Bisher blieb der automatisch übernommene Termin deshalb unverändert deutsch.
 * Aniverse-Seiten nennen ihn auch ohne Abo (Bestand 23.12.: 290 Seiten mit Deutsch, 8 ohne, davon 1 im Widerspruch zu JustWatch); dort gilt die
 * Ankündigung als widerlegt. Bei jedem anderen Kanal sagt der Termin „Synchro offen“. Handtermine und Termine mit eigener Sprachangabe bleiben.
 */
export function werteKanalNeinNachStart(releases: Release[], belege: readonly Beleg[], heute: string): { widerlegt: string[]; offen: string[] } {
  const raus = { widerlegt: [] as string[], offen: [] as string[] }
  for (const r of releases) {
    const ab = r.schedule?.firstEpisodeDate
    if (r.platform !== 'primevideo' || !r.kanal || !r.automatisch || r.widerlegt || (r.sprache && r.sprache !== 'offen') || !ab || heute <= ab) continue
    const messung = kanalNein(belege, r, ab)
    if (!messung) continue
    if (!SEITE_ZEIGT_DEUTSCH.has(r.kanal)) {
      r.sprache = 'offen'
      raus.offen.push(r.slug)
      continue
    }
    const prime = PLATFORMS.primevideo.name
    r.widerlegt = {
      am: ab,
      grund: `${prime} führt am ${messung.checkedAt} keine deutsche Tonspur.`,
      ...(messung.url ? { quelle: messung.url } : {}),
      anbieter: `${prime} (${r.kanal})`,
      gemeldet: true,
    }
    raus.widerlegt.push(r.slug)
  }
  if (raus.widerlegt.length) log(`${raus.widerlegt.length} deutsche Termine durch eine Kanal-Meldung ohne Deutsch widerlegt: ${raus.widerlegt.join(', ')}`)
  if (raus.offen.length) log(`${raus.offen.length} Kanal-Termine nach einer Meldung ohne Deutsch „Synchro offen“: ${raus.offen.join(', ')}`)
  return raus
}
