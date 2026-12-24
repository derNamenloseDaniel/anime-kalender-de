/** Typen zu `prime-schwester-seiten.mjs`. */
export function schwesterSeiten(zugeordnet: Record<string, { titleId: number; seite?: string | null; asin?: string | null }>): (titleId: number, url: string) => string[]
export function seitenAdresse(id: string): string
export function mitSchwesterAdressen<T>(liste: Record<string, T>, schwestern: (titleId: number, url: string) => string[]): Record<string, T & { auch?: string[] }>
