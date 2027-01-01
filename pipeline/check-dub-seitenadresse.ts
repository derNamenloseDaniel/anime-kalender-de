/**
 * Der Lader merkt sich die zweite Adresse derselben Amazon-Seite (`auchUnter`), auch wenn eine jüngere Zeile die Notiz ersetzt, und der
 * Rückfall von `belegFuer` nimmt damit die Sperre des Films an (A Certain Magical Index: The Miracle of Endymion, 01.01.2027).
 * Gelesen wird eine Kulisse, nicht der Bestand.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const kulisse = mkdtempSync(join(tmpdir(), 'dub-seitenadresse-'))
process.env.AK_ROOT = kulisse
const seite = (asin: string) => `https://www.amazon.de/gp/video/detail/${asin}`
const zeile = (id: number, asin: string, felder: string, am: string, note: string) =>
  `- anilistId: ${id}\n  platform: primevideo\n  url: ${seite(asin)}\n  ${felder}\n  checkedAt: '${am}'\n  note: "${note}"\n`
let fehler = 0
const pruefe = (name: string, ok: boolean, ist?: unknown) => {
  if (!ok) fehler++
  console.log(`  ${ok ? '✓' : '✗'} ${name}${ok ? '' : ` — ${JSON.stringify(ist)}`}`)
}
try {
  mkdirSync(join(kulisse, 'data'), { recursive: true })
  writeFileSync(
    join(kulisse, 'data/dub-confirmed.yaml'),
    zeile(1, 'B0GELESEN1', 'dub: true', '2026-08-25', 'Amazon-Seite B0GELESEN1: Film geprüft, Seitenadresse: B0ZWEITE01, zugang=abo — ACHTUNG: Kanal-Titel') +
      zeile(1, 'B0GELESEN1', 'dub: false', '2026-12-13', 'Amazon-Seite B0GELESEN1: alle 1 Folge geprüft, regionsperre=laut Seite nicht mehr im Abo') +
      zeile(2, 'B0GELESEN2', 'dub: false', '2026-12-13', 'Amazon-Seite B0GELESEN2: alle 24 Folgen geprüft, regionsperre=laut Seite nicht mehr im Abo'),
  )
  const { ladeHandbelege } = await import('./lib/dub-confirmed.ts')
  const { belegFuerAus } = await import('./bau/09-1-1-beleg-index.ts')
  const alle = ladeHandbelege()
  const film = alle.find((c) => c.anilistId === 1), serie = alle.find((c) => c.anilistId === 2)
  pruefe('die zweite Adresse überlebt die jüngere Zeile', film?.auchUnter === 'B0ZWEITE01' && film.dub === false && alle.length === 2, alle)
  pruefe('ohne Seitenadresse kein Feld', serie !== undefined && !('auchUnter' in serie), serie)
  const { belegFuer } = belegFuerAus({ checksJePlattform: new Map([['1|primevideo', [film!]], ['2|primevideo', [serie!]]]), alleChecks: alle })
  pruefe('Film: die Sperre gilt auch unter der zweiten Adresse', belegFuer(1, 'primevideo', seite('B0ZWEITE01'), 1)?.dub === false)
  pruefe('Serie: die Sperre gilt nicht für eine andere Seite', belegFuer(2, 'primevideo', seite('B0ANDERE02'), 1) === undefined)
  pruefe('Serie: für ihre eigene Seite gilt sie', belegFuer(2, 'primevideo', seite('B0GELESEN2'), 1)?.dub === false)
} finally {
  rmSync(kulisse, { recursive: true, force: true })
}
console.log(fehler ? `VERSTÖSSE: ${fehler}` : 'Alle Zusicherungen halten.')
process.exit(fehler ? 1 : 0)
