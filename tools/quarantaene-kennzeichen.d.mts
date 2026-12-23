import type { Release, Title } from '../shared/types.ts'
export declare function kennzeichenDesTitels(
  id: number,
  titles: Iterable<Pick<Title, 'id' | 'streams' | 'watchLinks' | 'titleDe' | 'titleEn' | 'titleRomaji'>>,
  releases: Iterable<Pick<Release, 'titleId' | 'platformUrl' | 'sources'>>,
): { adressen: Record<string, number>; namen: string[] }
