/**
 * Die Zeilen der Anbieter ohne gespeicherte Adresse (`jw-genannt.ts`): Name und Angebotsart, ohne Link, ohne „Link folgt“ und ohne
 * Sprach-Schild (JustWatch belegt keinen Ton).
 */
import type { Title } from '@shared/types.ts'
import { AnbieterIcon } from '../../lib/anbieter-icon.tsx'
import type { Translate } from '../../lib/i18n.tsx'
import { genannteOhneWeg, jwSchluessel } from './jw-genannt.ts'
import { farbeZuAnbieter } from './pillen.tsx'
import { Pille } from './pille.tsx'

export function jwPillen(title: Title, t: Translate) {
  return genannteOhneWeg(title).map(({ name, arten }) => (
    <Pille
      key={jwSchluessel(name)}
      name={name}
      farbe={farbeZuAnbieter(name)}
      icon={<AnbieterIcon was={name} />}
      ziel={undefined}
      ohneLink
      unten={[...arten].map((x) => t(`detail.art.${x as 'a' | 'f' | 'k' | 'l'}`)).join(' · ') || undefined}
    />
  ))
}
