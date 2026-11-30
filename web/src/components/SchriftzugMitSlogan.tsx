import { SLOGAN } from '@shared/marke.ts'

/** Schriftzug der Kopfleiste mit dem Slogan darunter; bei 768 bis 819 px entfällt der Slogan, sonst läuft die Leiste über. */
export function SchriftzugMitSlogan() {
  return (
    <span className="flex shrink-0 flex-col gap-0.5 whitespace-nowrap">
      <span className="font-display text-[14px] font-bold leading-none tracking-[-0.01em] min-[360px]:text-base sm:text-xl md:text-lg lg:text-xl">
        anime<span className="text-ak-akzent">·</span>kalender
      </span>
      <span className="text-[11px] font-normal leading-none text-ak-leise md:max-[819px]:hidden">{SLOGAN}</span>
    </span>
  )
}
