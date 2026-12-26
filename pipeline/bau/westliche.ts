import type { Title } from '../../shared/types.ts'
import { readJson } from '../lib/util.ts'

/* Nicht aus `grundlagen.ts`: Das liest beim Import Handdateien, die der Seitenbau nicht hat. */
const OUT = 'public/data'

/** Die ausgelieferten westlichen Titel: Serien (`cartoons.json`) und Animationsfilme. */
export const liesWestliche = (): Title[] => [...readJson<Title[]>(`${OUT}/cartoons.json`, []), ...readJson<Title[]>(`${OUT}/animationsfilme.json`, [])]
