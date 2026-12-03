/** Der Lauf von `--wache` und `--bekannt-schreiben` (`tools/daten-detektiv.ts`), mit Argumenten, Listenpfad und Ausgabe als Parameter. */
import { addDays } from '../../shared/time.ts'
import type { Regel } from './regel.ts'
import { festzuschreiben, ladeBekannt, schreibeBekannt, wacheAusgabe } from './wache.ts'

function argument(argv: string[], name: string): string | undefined {
  const i = argv.indexOf(name)
  return i >= 0 ? argv[i + 1] : undefined
}

/** `--wache`: eine JSON-Zeile mit den neuen Schlüsseln der weichen Regeln (für `tools/wache-woechentlich.mjs`); `--bekannt-schreiben [--neue-aufnehmen --grund … [--ablauf …]]` schreibt die Bekannt-Liste. */
export function wacheLauf(regeln: Regel[], heute: string, argv: string[], pfad: string, ausgabe: (zeile: string) => void): void {
  const bekannt = ladeBekannt(pfad)
  if (argv.includes('--bekannt-schreiben')) {
    const grund = argument(argv, '--grund')
    if (argv.includes('--neue-aufnehmen') && !grund) throw new Error('--neue-aufnehmen braucht --grund "…"')
    const neue = argv.includes('--neue-aufnehmen') ? { grund: grund!, heute, ablauf: argument(argv, '--ablauf') ?? addDays(heute, 90) } : null
    const neu = festzuschreiben(regeln, bekannt, neue)
    schreibeBekannt(neu, pfad)
    ausgabe(`Bekannt: ${Object.values(neu).reduce((n, l) => n + Object.keys(l).length, 0)} Schlüssel in ${Object.keys(neu).length} Regeln geschrieben`)
    return
  }
  ausgabe(JSON.stringify(wacheAusgabe(regeln, bekannt, heute)))
}
