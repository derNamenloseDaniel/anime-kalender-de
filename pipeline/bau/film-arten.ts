import type { FilmAngebot } from '../lib/jw-filmkatalog.ts'
import { tonAnbieterNamen } from '../lib/cartoons.ts'
import type { Title } from '../../shared/types.ts'
import { PHYSISCHE_SHOPS } from './11-2-2-wege-ohne-weg.ts'

/** JustWatch-Angebotsart als Buchstabe (`Title.dubHinweis.arten`); Kino ist kein Bezugsweg. */
const ART: Record<string, string> = { FLATRATE: 'a', FREE: 'f', ADS: 'f', FAST: 'f', BUY: 'k', RENT: 'l' }

/** Die Anbieter mit deutscher Tonspur laut JustWatch und je Anbieter seine Angebotsarten. Disc-Händler und die von Hand verneinten zählen nicht. */
export function hinweisMitArten(jw: FilmAngebot[], verneint: (a: FilmAngebot) => boolean): Title['dubHinweis'] {
  const passend = jw.filter((a) => a.de && !PHYSISCHE_SHOPS.test(a.anbieter) && !verneint(a))
  const alle = jw.map((a) => a.anbieter)
  const anbieter = tonAnbieterNamen([...new Set(passend.map((a) => a.anbieter))], alle)
  if (!anbieter.length) return undefined
  const arten = anbieter.map((name) => {
    const da = new Set(passend.filter((a) => tonAnbieterNamen([a.anbieter], alle)[0] === name).map((a) => ART[a.art]))
    return [...'afkl'].filter((x) => da.has(x)).join('')
  })
  return { quelle: 'justwatch', anbieter, arten }
}
