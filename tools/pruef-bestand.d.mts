// Typen für den Teil, den `pipeline/check-episodentitel.ts` und `pipeline/check-pruef-filme.ts` nutzen.
export declare function regeln(wurzel?: string): {
  erweitert: boolean
  vertrauen: Record<string, unknown>
  ausblenden: string[]
  stichprobe: Set<string>
  offenGestartet: Set<string>
}
export declare function offenGestartet(events: readonly import('../shared/types.ts').ReleaseEvent[], heute?: string): Set<string>
type AngabeRegeln = { erweitert: boolean; vertrauen: Record<string, unknown>; ausblenden: string[] }
export declare function eintragsInfo(t: object, plattform: string, weg?: object, r?: AngabeRegeln): Record<string, unknown>
export declare function ausgeblendet(t: object, plattform: string, weg?: object, r?: AngabeRegeln): boolean
export declare function rangVon(t: object, heute?: string, vorn?: boolean): [number, number, number]
