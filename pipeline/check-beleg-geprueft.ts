/**
 * Prüft den Stand je Beleg ohne Fundstelle (`pipeline/lib/beleg-geprueft.ts`) und dass `schreibeOhneFundstelle` ihn zählt und nennt.
 * Aufruf: npx tsx pipeline/check-beleg-geprueft.ts   (Exit 1 bei Verstoß)
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import type { BelegGedaechtnis, Lesung } from './lib/beleg-lesung.ts'
import type { Gruppe } from './lib/beleg-suche.ts'

const wurzel = mkdtempSync(join(tmpdir(), 'ak-beleg-geprueft-'))
process.env.AK_ROOT = wurzel
const { ladeHandPruefungen, pruefeHandEintraege, standNachschlag, standSumme, standZusatz } = await import('./lib/beleg-geprueft.ts')
const { schreibeOhneFundstelle } = await import('./lib/beleg-ohne-fundstelle.ts')

let fehler = 0
const gleich = (name: string, ist: unknown, soll: unknown): void => {
  const ok = JSON.stringify(ist) === JSON.stringify(soll)
  console.log(ok ? '✓' : '✗', name, ok ? '' : JSON.stringify(ist))
  if (!ok) fehler++
}
const wirft = (f: () => unknown): boolean => {
  try {
    f()
    return false
  } catch {
    return true
  }
}

const MARKE: [number, number, number, number] = [0, 0.1, 1, 0.1]
const u = (z: string): string => `https://www.example.org/${z}`
const lesung = (extra: Partial<Lesung> = {}): Lesung => ({ am: '2026-12-01', hash: 'h', qs: 'ok', bild: 'k.webp', bildfassung: 3, ...extra })
const eintrag = (extra: Partial<Lesung> = {}) => ({ zuletzt: '2026-12-01', lesungen: [lesung(extra)] })
const g = (id: number, ...tage: string[]): Gruppe => ({ id, suchen: [`Titel ${id}`], tage })
const T1 = '2027-01-05'
const T2 = '2027-02-06'

const gedaechtnis: BelegGedaechtnis = {
  [u('offen')]: eintrag(),
  [u('marke')]: eintrag({ markierung: MARKE }),
  [u('sammel')]: eintrag({ markierungen: { 2: MARKE, 3: MARKE }, ohneMarke: { 4: 'ausserhalb', 5: 'nicht-gefunden' } }),
  [u('alt')]: eintrag({ markierung: MARKE, bildfassung: 2 }),
  [u('wand')]: { zuletzt: '2026-12-01', lesungen: [lesung({ markierung: MARKE, qs: 'wand' })] },
}
const gruppen = new Map<string, Gruppe[]>([
  [u('offen'), [g(1, T1), g(2, T1), g(3, T1), g(4, T1), g(5, T1), g(6, T1), g(7, T1), g(8)]],
  [u('marke'), [g(1, T1)]],
  [u('sammel'), [g(3, T1), g(4, T1), g(5, T1), g(2, T2)]],
  [u('alt'), [g(6, T1)]],
  [u('wand'), [g(7, T1)]],
])
const stand = standNachschlag(gedaechtnis, gruppen, [{ url: u('offen'), titel: [1], stand: 'unsicher', am: '2026-12-24', grund: 'nennt den Tag nicht' }])
const art = (id: number): string => stand(u('offen'), id).art

gleich('von Hand geht vor einer anderen Fundstelle', stand(u('offen'), 1), { art: 'unsicher', am: '2026-12-24', grund: 'nennt den Tag nicht' })
gleich('Handeintrag gilt nur für seine Adresse', stand(u('marke'), 1).art, 'anderswo')
gleich('anderer Tag deckt nicht', art(2), 'ungeprueft')
gleich('Marke je Titel im Sammelartikel deckt', art(3), 'anderswo')
gleich('nur außerhalb des Ausschnitts deckt', art(4), 'anderswo')
gleich('nicht gefunden deckt nicht', art(5), 'ungeprueft')
gleich('alte Bildfassung deckt nicht', art(6), 'ungeprueft')
gleich('Wand-Lesung deckt nicht', art(7), 'ungeprueft')
gleich('ohne Tag deckt nichts', art(8), 'ungeprueft')

gleich('Zusatz je Art', [standZusatz({ art: 'ungeprueft' }), standZusatz({ art: 'anderswo' }), standZusatz({ art: 'belegt', am: '2026-12-24', grund: 'x' })], ['', ' [anderswo markiert]', ' [belegt 2026-12-24: x]'])
gleich(
  'Summe zählt je Art',
  standSumme([{ art: 'anderswo' }, { art: 'belegt' }, { art: 'belegt' }, { art: 'unsicher' }, { art: 'unsicher' }, { art: 'unsicher' }, { art: 'ungeprueft' }, { art: 'ungeprueft' }, { art: 'ungeprueft' }, { art: 'ungeprueft' }]),
  'Stand je Titel (10): 1 durch eine andere Adresse mit demselben Tag markiert, 2 von Hand belegt, 3 unsicher, 4 ungeprüft.',
)

const gut = { url: u('a'), titel: [1], stand: 'belegt', am: '2026-12-24', grund: 'x' }
gleich('Einträge: leer ist leer', [pruefeHandEintraege(undefined), pruefeHandEintraege(null)], [[], []])
gleich('Einträge: vollständig geht durch', pruefeHandEintraege([gut, { ...gut, stand: 'unsicher' }]).length, 2)
gleich('Einträge: keine Liste wirft', wirft(() => pruefeHandEintraege({})), true)
for (const [name, kaputt] of Object.entries({ url: { url: 1 }, titel: { titel: 1 }, 'leere Titel': { titel: [] }, stand: { stand: 'vielleicht' }, am: { am: undefined }, grund: { grund: undefined } }))
  gleich(`Einträge: kaputtes Feld ${name} wirft`, wirft(() => pruefeHandEintraege([gut, { ...gut, ...kaputt }])), true)

gleich('ohne Datei: keine Handprüfungen', ladeHandPruefungen(), [])
mkdirSync(join(wurzel, 'data'))
writeFileSync(join(wurzel, 'data/belege-geprueft.yaml'), `- url: ${u('offen')}\n  titel: [2]\n  stand: belegt\n  am: 2026-12-24\n  grund: gelesen\n`)
schreibeOhneFundstelle(gedaechtnis, new Map([[u('offen'), [g(1, T1), g(2, T1), g(9, T1)]], [u('marke'), [g(1, T1)]]]))
const liste = readFileSync(join(wurzel, 'daniel-zum-abarbeiten/listen/22-belege-ohne-fundstelle.md'), 'utf8')
gleich('Liste: Stand hinter jedem Titel', liste.split('\n').find((z) => z.startsWith('- ')), `- ${u('offen')} (gelesen 2026-12-01) — Titel 1 (1) [anderswo markiert], Titel 2 (2) [belegt 2026-12-24: gelesen], Titel 9 (9)`)
gleich('Liste: Summe steht im Kopfabsatz', liste.split('\n\n')[1]?.split('\n')[1], 'Stand je Titel (3): 1 durch eine andere Adresse mit demselben Tag markiert, 1 von Hand belegt, 0 unsicher, 1 ungeprüft.')

rmSync(wurzel, { recursive: true, force: true })
process.exit(fehler ? 1 : 0)
