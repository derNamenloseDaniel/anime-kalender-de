interface SeitenTitel {
  id: number
  streams?: { platform: string; url?: string }[]
}
interface SeitenBeleg {
  url?: string
  note?: string
  staffelseiteGesperrt?: boolean
}

export function titelMitLeererSeite<T extends SeitenTitel>(titel: readonly T[], belegeJeKennung: ReadonlyMap<number, readonly SeitenBeleg[]>, istFortsetzung: (t: T) => boolean): T[]
