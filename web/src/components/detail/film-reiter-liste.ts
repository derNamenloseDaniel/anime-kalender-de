import { istFilmKennung } from '@shared/film-kennung.ts'
import { nachKinostart } from '@shared/film-reihe.ts'
import { anzeigeName, ausstrahlungsZeit, istWerbeEintrag, zaehlgruppeVon } from '@shared/titles.ts'
import type { FranchiseMember, Title } from '@shared/types.ts'
import { nochNichtErschienen, ohneDeutscheSynchro } from './reihen-teil.ts'
import type { ReihenReiter } from './reihen-reiter-liste.ts'

/* Zusammenschnitte einer Serie sind kein eigener Film der Reihe. Nur am Namen erkennbar: AniList führt fast jeden Film als Beiwerk (PARENT), das Feld trennt nichts. */
const ZUSAMMENSCHNITT = /\b(?:recap|compilation|digest)\b|zusammenschnitt|zusammenfassung|総集編/i
/* Eine andere Fassung desselben Films („… - Director’s Cut“) zählt nicht noch einmal, wenn die Grundfassung in der Reihe steht. */
const FASSUNG = /(?:director['’]s cut|final cut|extended(?: edition| cut)?|remaster(?:ed)?|uncut|neufassung|special edition|memorial edition|complete edition)\)?\s*$/i

type FilmFeld = Pick<FranchiseMember, 'id' | 'name' | 'format' | 'jpYear' | 'jpStart' | 'eigenesWerk' | 'remakeVon' | 'neueZaehlung'>

/** Ohne die Trenner am Ende („Film - “, „Film (“); eine Schleife statt eines Ausdrucks, der auf langen Leerzeichenfolgen rückverfolgt. */
function ohneEndTrenner(s: string): string {
  let ende = s.length
  while (ende > 0 && ' \t-–:('.includes(s[ende - 1]!)) ende--
  return s.slice(0, ende)
}

/** Die Filme einer Reihe, die als „Film N“ zählen: Format Film, keine Werbung, keine eigene Serie, kein Zusammenschnitt, keine zweite Fassung. */
export function reihenFilme<T extends FilmFeld>(teile: T[]): T[] {
  const filme = teile.filter((m) => m.format === 'MOVIE' && !m.eigenesWerk && !istWerbeEintrag(m) && !ZUSAMMENSCHNITT.test(m.name))
  const namen = new Set(filme.map((m) => m.name.toLowerCase()))
  return filme.filter((m) => !(FASSUNG.test(m.name) && namen.has(ohneEndTrenner(m.name.replace(FASSUNG, '')).toLowerCase())))
}

/** Erscheinungsreihenfolge (Start, sonst Jahr; ohne Datum ans Ende), bei Gleichstand nach Kennung; mit westlichen Filmen nach Kinostart (`film-reihe.ts`). */
function nachErscheinen<T extends FilmFeld>(filme: T[]): T[] {
  if (filme.some((m) => istFilmKennung(m.id))) return [...filme].sort(nachKinostart)
  return [...filme].sort((a, b) => ausstrahlungsZeit(a).localeCompare(ausstrahlungsZeit(b)) || a.id - b.id)
}

/**
 * Reiter „1, 2, 3 …“ für die Filme der Reihe (Daniel 20.12.2026: schnell zwischen den Evangelion-Filmen wechseln). Gezählt wird in
 * Erscheinungsreihenfolge innerhalb der Zählgruppe des geöffneten Films (`zaehlgruppeVon`: eine Unterreihe oder Neuverfilmung zählt für
 * sich, Evangelion Rebuild = 1–4). Ein Film, der nicht zählt (Zusammenschnitt, Werbung), liegt in keiner Gruppe (`zaehlgruppeVon` gibt []); unter zwei Filmen gibt es keine Reiter.
 */
export function filmReiterVon(title: Title, teile: FranchiseMember[], titleById: Map<number, Title>, today: string): ReihenReiter[] {
  const gruppe = nachErscheinen(zaehlgruppeVon(reihenFilme(teile), title.id))
  if (gruppe.length < 2) return []
  return gruppe.map((m, i) => {
    const t = titleById.get(m.id)
    const name = t ? anzeigeName(t) : m.name
    return {
      id: m.id,
      label: String(i + 1),
      name: m.jpYear ? `${name} (${m.jpYear})` : name,
      art: 'film' as const,
      ohneSynchro: ohneDeutscheSynchro(m, today),
      nochNichtErschienen: nochNichtErschienen(m, today),
    }
  })
}
