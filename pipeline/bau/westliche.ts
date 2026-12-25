import type { Title } from '../../shared/types.ts'
import { readJson } from '../lib/util.ts'
import { OUT } from './grundlagen.ts'

/** Die ausgelieferten westlichen Titel: Serien (`cartoons.json`) und Animationsfilme. */
export const liesWestliche = (): Title[] => [...readJson<Title[]>(`${OUT}/cartoons.json`, []), ...readJson<Title[]>(`${OUT}/animationsfilme.json`, [])]
