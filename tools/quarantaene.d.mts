// Typen für die Helfer, die auch `pipeline/lib/quarantaene.ts` nutzt.
export interface QuarantaeneEintrag {
  titleId: number
  pruefung: string
  grund: string
  /** Adressen des Titels mit der Zahl der anderen Titel, die sie teilen (`tools/quarantaene-kennzeichen.mjs`). */
  adressen?: Record<string, number>
  namen?: string[]
  /** Die aniSearch-Seite des Titels und alle Titel, die sie tragen. */
  seite?: { id: number; titel: number[] }
  /** Gesetzt: Nicht der Titel fällt aus, nur sein Handbeleg an dieser Seite. */
  beleg?: string
}
export declare const BELEG_OBERGRENZE: number
export declare const MARKE: string
export declare const WAHL: string
export declare const OBERGRENZE: number
export declare function markenZeile(titleId: number, pruefung: string, grund: string, kennzeichen?: { adressen?: Record<string, number>; namen?: string[]; seite?: { id: number; titel: number[] }; beleg?: string }): string
export declare function liesMarken(text: string, vorsatz?: string): QuarantaeneEintrag[]
export declare function entscheide(alt: QuarantaeneEintrag[], marken: QuarantaeneEintrag[], optionen?: { cartoons?: boolean }): { liste: QuarantaeneEintrag[]; sperre?: undefined } | { sperre: string; liste?: undefined }
export declare function warnText(liste: QuarantaeneEintrag[]): string
export declare const schuldigenPfad: (env: Record<string, string | undefined>) => string
export declare function schuldigeTitel(marken: QuarantaeneEintrag[], zurueckgestellt: QuarantaeneEintrag[]): QuarantaeneEintrag[]
export declare function main(args: string[], env?: Record<string, string | undefined>): number
