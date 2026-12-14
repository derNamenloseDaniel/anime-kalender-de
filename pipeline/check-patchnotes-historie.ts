import { tageAusGit } from './lib/patchnotes-datum.ts'

/**
 * Patch-Notes-Datum bei unlesbarer git-Historie (N-373, 13.12.2026): `git fetch --unshallow` scheiterte im Runner (Exit 135), danach bekam
 * jeder Eintrag den heutigen Tag und der Bau brach an „63 Highlights“ ab. Jetzt: ein zweiter Versuch, dann Abbruch mit der Ursache.
 * Kulisse: ein git-Stub statt echtem Netz; er zählt die Aufrufe je Art.
 */
let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown): void {
  if (bedingung) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const HEUTE = '2099-12-31'
// 1750032000 = 2025-06-16 00:00 UTC, 1750118400 = 2025-06-17 00:00 UTC.
const LOG = '@1750118400\ndata/patchnotes/b.yaml\n\n@1750032000\ndata/patchnotes/a.yaml\n'

/** Stub: `fetchScheitert` = Nummern der fetch-Aufrufe (ab 1), die mit Exit 135 scheitern; `flach` = Antwort auf --is-shallow-repository. */
function stub(flach: boolean, fetchScheitert: number[]) {
  const aufrufe = { fetch: 0, log: 0 }
  const lauf = (...args: string[]): string => {
    if (args[0] === 'rev-parse') return flach ? 'true\n' : 'false\n'
    if (args[0] === 'fetch') {
      aufrufe.fetch++
      if (fetchScheitert.includes(aufrufe.fetch)) throw new Error('Command failed: git fetch --unshallow (exit 135)')
      return ''
    }
    aufrufe.log++
    return LOG
  }
  return { lauf, aufrufe }
}

function versuche(lauf: (...a: string[]) => string): { tage?: Map<string, string>; meldung: string } {
  try {
    return { tage: tageAusGit('data/patchnotes', ['a', 'b', 'neu'], HEUTE, lauf), meldung: '' }
  } catch (e) {
    return { meldung: (e as Error).message }
  }
}

const dauerhaft = stub(true, [1, 2, 3])
const a = versuche(dauerhaft.lauf)
pruefe('Historie dauerhaft unlesbar: Abbruch „git-Historie nicht lesbar“ mit Ursache, kein Ersatzdatum', a.tage === undefined && a.meldung.startsWith('git-Historie nicht lesbar:') && a.meldung.includes('exit 135'), a)
pruefe('Historie dauerhaft unlesbar: genau ein zweiter Versuch (2 fetch, kein log)', dauerhaft.aufrufe.fetch === 2 && dauerhaft.aufrufe.log === 0, dauerhaft.aufrufe)

const einmal = stub(true, [1])
const b = versuche(einmal.lauf)
pruefe('Erster fetch scheitert, zweiter gelingt: Tage aus dem Log, nie der heutige Tag', b.tage?.get('a') === '2025-06-16' && b.tage?.get('b') === '2025-06-17', b.tage && [...b.tage])
pruefe('Erster fetch scheitert, zweiter gelingt: nicht eingecheckter Eintrag bekommt den heutigen Tag', b.tage?.get('neu') === HEUTE, b.tage && [...b.tage])
pruefe('Erster fetch scheitert, zweiter gelingt: 2 fetch, 1 log', einmal.aufrufe.fetch === 2 && einmal.aufrufe.log === 1, einmal.aufrufe)

const ganz = stub(false, [1, 2])
const c = versuche(ganz.lauf)
pruefe('Voller Klon: kein fetch, Tage aus dem Log', ganz.aufrufe.fetch === 0 && c.tage?.get('a') === '2025-06-16', { meldung: c.meldung, aufrufe: ganz.aufrufe })

const logKaputt = (...args: string[]): string => {
  if (args[0] === 'log') throw new Error('Command failed: git log (exit 135)')
  return 'false\n'
}
const d = versuche(logKaputt)
pruefe('Auch ein scheiterndes git log bricht ab statt Ersatzdatum', d.tage === undefined && d.meldung.startsWith('git-Historie nicht lesbar:'), d.meldung)

pruefe('Nichts gesucht: kein git-Aufruf, leere Karte', tageAusGit('data/patchnotes', [], HEUTE, () => { throw new Error('darf nicht laufen') }).size === 0)

console.log(fehler ? `\n${fehler} Zusicherung(en) verletzt.` : '\nAlle Zusicherungen halten.')
process.exit(fehler ? 1 : 0)
