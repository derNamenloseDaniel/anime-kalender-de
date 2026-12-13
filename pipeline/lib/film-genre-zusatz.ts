import type { Title } from '../../shared/types.ts'
import { norm } from './titel-name-trifft.ts'

/**
 * „Drama-Film »X«" mit X als MOVIE ohne Film-Wort im Namen: „Film" ist hier ein Genre-Zusatz, die Meldung gilt dem Titel selbst.
 * Nur diese Form: „-Film" steht unmittelbar vor »Name«, und der Name ist der der Basis. „Neuer Film zu »X«" oder „Kinostart des neuen
 * X-Films" können einen Folgefilm meinen und bleiben verworfen; trägt der Name das Wort („Clannad: Der Film"), ebenso.
 */
export function filmGenreZusatz(basis: Title, text: string): boolean {
  const namen = [basis.titleDe, basis.titleEn, basis.titleRomaji].filter((n): n is string => !!n)
  if (basis.format !== 'MOVIE' || namen.some((n) => /\b(film|movie)\b/i.test(n))) return false
  const direkt = /-film\s+»([^«]+)«/i.exec(text)
  return !!direkt && namen.some((n) => norm(n) === norm(direkt[1]))
}
