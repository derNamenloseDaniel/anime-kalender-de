/** Der Lauf von `--wache` und `--bekannt-schreiben` (`tools/daten-detektiv.ts`), mit Argumenten, Listenpfad und Ausgabe als Parameter. */
import { addDays } from '../../shared/time.ts'
import type { Datenstand } from './datenstand.ts'
import type { Regel } from './regel.ts'
import { WEICHE_REGELN, festzuschreiben, ladeBekannt, schreibeBekannt, wacheAusgabe, type Offen } from './wache.ts'

function argument(argv: string[], name: string): string | undefined {
  const i = argv.indexOf(name)
  return i >= 0 ? argv[i + 1] : undefined
}

/** Die Liste hinter `--regel` bzw. `--schluessel` (Komma getrennt); fehlt der Wert oder ist sie leer, ist das ein Fehler, fehlt der Schalter, gibt es keinen Filter. */
function filterListe(argv: string[], name: string): string[] | undefined {
  if (!argv.includes(name)) return undefined
  const liste = (argument(argv, name) ?? '').split(',').map((x) => x.trim()).filter(Boolean)
  if (!liste.length) throw new Error(`${name} braucht eine Liste "a,b"`)
  return liste
}

/** Prüft die Filternamen gegen die weichen Regeln und ihre Funde; Unbekanntes ist ein Fehler mit Namen, nie ein stilles Nichts. */
function pruefeFilter(regeln: Regel[], gewaehlt: { regeln?: string[]; schluessel?: string[] }): void {
  const weich = regeln.filter((r) => WEICHE_REGELN.includes(r.id))
  const unbekanntR = (gewaehlt.regeln ?? []).filter((id) => !weich.some((r) => r.id === id))
  if (unbekanntR.length) throw new Error(`--regel: unbekannte Regel ${unbekanntR.join(', ')} (weiche Regeln: ${weich.map((r) => r.id).join(', ')})`)
  const alle = new Set(weich.flatMap((r) => r.treffer.map((t) => t.schluessel)))
  const unbekanntS = (gewaehlt.schluessel ?? []).filter((k) => !alle.has(k))
  if (unbekanntS.length) throw new Error(`--schluessel: unbekannter Schlüssel ${unbekanntS.join(', ')} (kein Fund einer weichen Regel)`)
}

/** `--wache`: eine JSON-Zeile mit den neuen Schlüsseln der weichen Regeln (für `tools/wache-woechentlich.mjs`); `--bekannt-schreiben [--neue-aufnehmen --grund … [--ablauf …] [--regel DD-02,DD-10] [--schluessel a,b]]` schreibt die Bekannt-Liste; `--regel`/`--schluessel` nehmen nur diese neuen Funde auf, die übrigen Einträge bleiben. */
export function wacheLauf(regeln: Regel[], heute: string, argv: string[], pfad: string, ausgabe: (zeile: string) => void, datenstand?: Datenstand, offen?: Offen): void {
  const bekannt = ladeBekannt(pfad)
  if (argv.includes('--bekannt-schreiben')) {
    const grund = argument(argv, '--grund')
    if (argv.includes('--neue-aufnehmen') && !grund) throw new Error('--neue-aufnehmen braucht --grund "…"')
    const filter = { regeln: filterListe(argv, '--regel'), schluessel: filterListe(argv, '--schluessel') }
    if ((filter.regeln || filter.schluessel) && !argv.includes('--neue-aufnehmen')) throw new Error('--regel/--schluessel brauchen --neue-aufnehmen')
    pruefeFilter(regeln, filter)
    const neue = argv.includes('--neue-aufnehmen') ? { grund: grund!, heute, ablauf: argument(argv, '--ablauf') ?? addDays(heute, 90), ...filter } : null
    const neu = festzuschreiben(regeln, bekannt, neue)
    schreibeBekannt(neu, pfad)
    ausgabe(`Bekannt: ${Object.values(neu).reduce((n, l) => n + Object.keys(l).length, 0)} Schlüssel in ${Object.keys(neu).length} Regeln geschrieben`)
    return
  }
  ausgabe(JSON.stringify({ ...wacheAusgabe(regeln, bekannt, heute, offen), ...(datenstand ? { datenstand } : {}) }))
}
