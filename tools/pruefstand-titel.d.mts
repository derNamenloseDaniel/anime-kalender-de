export function unterscheideGleicheTitel<T extends { url: string; titel: string | null }>(
  ziele: T[],
  kennung: (url: string) => string | undefined,
): T[]
