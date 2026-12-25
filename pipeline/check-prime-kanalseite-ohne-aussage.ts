/**
 * Zusicherung: **Die Kanal-Seite eines Titels bleibt sein Weg, gleich welcher Handbeleg der letzte ist** (25.12.2026, Monster Rancher 13201).
 * Ein Kanal-Beleg ohne Sprachaussage sperrte seine Seite für die Meldung, legte sie neben einem anderen Prime-Weg aber selbst nicht an:
 * Der Weg stand nur da, solange ein Fehlbeleg an einer fremden Seite der letzte war. Fährt den Prime-Schritt der Bauphase 9 gegen eine
 * Kulisse (`AK_ROOT`) und vergleicht alle Prime-Verweise. Läuft in `check:logic`.
 */
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Title } from '../shared/types.ts'

const kulisse = mkdtempSync(join(tmpdir(), 'prime-kanalseite-'))
process.env.AK_ROOT = kulisse
const gp = (asin: string) => `https://www.amazon.de/gp/video/detail/${asin}`
const dp = (asin: string) => `https://www.amazon.de/dp/${asin}`

interface Beleg {
  id: number
  asin?: string
  /** Gemessene Seite in der Notiz, sonst die Adresse. */
  notiz?: string
  am?: string
  /** `kanal`: ohne Sprachaussage; `quelle`: Kanal mit zweiter Quelle; `ja`/`weg`/`nein`: eigene Aussage. */
  art: 'kanal' | 'quelle' | 'ja' | 'weg' | 'nein'
}
const zeile = (b: Beleg) => ({
  anilistId: b.id,
  platform: 'primevideo',
  ...(b.asin ? { url: gp(b.asin) } : {}),
  ...(b.art === 'weg' ? { available: false } : { dub: b.art !== 'nein' }),
  ...(b.art === 'quelle' ? { zweiteQuelle: 'Artikel' } : {}),
  checkedAt: b.am ?? '2026-10-13',
  note: `Amazon-Seite ${b.notiz ?? b.asin ?? 'ohne'}: alle 4 Folgen geprüft${b.art === 'kanal' || b.art === 'quelle' ? ' — ACHTUNG: Kanal-Titel' : ''}`,
})
type Meldung = { id: number; asin: string; seite?: string | null; nr?: number }
type Wege = Record<number, string[]>

const { uebernehmePrimeUndCrVorschlaege } = await import('./bau/09-3-prime.ts')
const { loadDubChecks } = await import('./lib/dub-confirmed.ts')
const { checksUndYoutube } = await import('./bau/09-1-4-checks-youtube.ts')
const { checksNachPlattform } = await import('./bau/09-1-1-beleg-index.ts')

/** Ein Lauf der Prime-Phase; je Titel die Prime-Verweise danach, „+“ heißt Deutsch. */
function baue(vorher: Wege, belege: Beleg[], meldungen: Meldung[], rest: { entfernt?: [number, string][]; merkliste?: Beleg[] } = {}): Wege {
  const schreibe = (pfad: string, wert: unknown) => writeFileSync(join(kulisse, pfad), JSON.stringify(wert))
  schreibe('data/dub-confirmed.yaml', belege.map(zeile))
  schreibe('data/belege-entfernt.yaml', (rest.entfernt ?? []).map(([anilistId, asin]) => ({ anilistId, url: gp(asin), grund: 'x', entferntAm: '2026-12-25' })))
  schreibe('data/kanal-seiten.json', (rest.merkliste ?? []).map((b) => ({ anilistId: b.id, platform: 'primevideo', url: gp(b.asin!), checkedAt: '', note: `Amazon-Seite ${b.asin} — ACHTUNG: Kanal-Titel`, kanalOhneBeleg: true })))
  const folgen = [1, 2].map((unsere) => ({ unsere, sprachen: ['Deutsch', '日本語'] }))
  schreibe('data/prime-zugeordnet.json', Object.fromEntries(meldungen.map((m) => [`${gp(m.asin)}#${m.nr ?? 0}`, { titleId: m.id, plattform: 'primevideo', asin: 'B0EPISODE1', seite: m.seite === undefined ? m.asin : m.seite, folgen }])))
  const alleChecks = loadDubChecks()
  const titles = new Map(Object.entries(vorher).map(([id, wege]) => [Number(id), { id: Number(id), streams: wege.map((url) => ({ platform: 'primevideo', url })) } as unknown as Title]))
  uebernehmePrimeUndCrVorschlaege({
    titles,
    checks: checksUndYoutube({ alleChecks }).checks,
    alleChecks,
    lautPruefungTot: () => false,
    tmdbTitles: {},
    ytKanal: {},
    zugangJeAdresse: new Map(),
    joynZugang: new Map(),
    ytKauf: new Set(),
    geprueft: 0,
    entfernt: 0,
    ytUrteileAusTonOderKanal: 0,
    adressen: 0,
    totEntfernt: 0,
    ytEntfernt: 0,
    linkBefunde: {},
    checksJePlattform: checksNachPlattform({ alleChecks }).checksJePlattform,
    anisearch: {},
    belegFuer: () => undefined,
  })
  return Object.fromEntries([...titles].map(([id, t]) => [id, t.streams.map((s) => `${s.dub ? '+' : ''}${s.url}`)]))
}

const [KAUF, EIGEN, FREMD, ERSTE] = ['B0KAUFSEIT', 'B0STAFFEL3', 'B0STAFFEL2', 'B0STAFFEL1']
const A = 900001
const B = 900002
/** Ein Titel mit Kaufseite und einer Meldung von der eigenen Kanal-Seite. */
const einer = (belege: Beleg[], meldung: Partial<Meldung> = {}, vorher = [dp(KAUF)], rest = {}) => baue({ [B]: vorher }, belege, [{ id: B, asin: EIGEN, ...meldung }], rest)[B]

try {
  mkdirSync(join(kulisse, 'data', 'curated'), { recursive: true })

  /* Monster Rancher: A = erste Serie (Seiten 1 und 2), B = zweite (Seite 3); an B hängt dazu die Seite 2. */
  const vorher = { [A]: [gp(FREMD)], [B]: [dp(KAUF)] }
  const richtig: Beleg[] = [{ id: A, asin: FREMD, art: 'quelle' }, { id: B, asin: EIGEN, art: 'kanal' }]
  const meldungen: Meldung[] = [
    { id: A, asin: FREMD },
    { id: B, asin: FREMD, seite: EIGEN, nr: 1 },
    { id: B, asin: EIGEN },
    { id: B, asin: EIGEN, seite: ERSTE, nr: 2 },
  ]
  const soll = [dp(KAUF), gp(EIGEN)]
  const gestrichen = baue(vorher, richtig, meldungen, { entfernt: [[B, FREMD]] })
  assert.deepEqual(gestrichen[B], soll, 'die falsche Seite gestrichen: die eigene Kanal-Seite bleibt ein Weg, ohne Deutsch aus der Meldung von Staffel 1')
  assert.deepEqual(gestrichen[A], [gp(FREMD)], 'der Weg des anderen Titels bleibt stehen')
  assert.ok(baue(vorher, [...richtig, { id: B, asin: FREMD, art: 'kanal' }], meldungen)[B]!.some((w) => w.endsWith(EIGEN)), 'mit dem Fehlbeleg als letztem stand der Weg schon vorher da')

  assert.deepEqual(einer([{ id: B, asin: EIGEN, art: 'kanal' }]), soll, 'einziger Beleg ist die Kanal-Seite')
  assert.deepEqual(einer([], {}, undefined, { merkliste: [{ id: B, asin: EIGEN, art: 'kanal' }] }), soll, 'Beleg zurückgestellt, Seite nur in der Merkliste')

  /* Der Riegel bleibt für alles andere. */
  const nurKauf = [dp(KAUF)]
  assert.deepEqual(einer([{ id: B, asin: EIGEN, art: 'kanal' }], { seite: ERSTE }), nurKauf, 'Meldung von einer anderen Seite unter der Kanal-Adresse')
  assert.deepEqual(einer([{ id: B, asin: EIGEN, art: 'kanal' }], { seite: null }), nurKauf, 'Meldung ohne gelesene Seite')
  assert.deepEqual(einer([{ id: B, asin: EIGEN, notiz: ERSTE, art: 'kanal' }]), nurKauf, 'Beleg an der Adresse, gemessen auf einer anderen Seite')
  assert.deepEqual(einer([{ id: B, asin: EIGEN, art: 'kanal' }, { id: B, art: 'nein', am: '2026-10-14' }]), nurKauf, 'jüngerer Beleg ohne Adresse gilt dem Anbieter')
  assert.deepEqual(einer([{ id: B, asin: EIGEN, art: 'ja' }]), nurKauf, 'Beleg mit eigener Aussage')
  assert.deepEqual(einer([], { seite: ERSTE }, undefined, { merkliste: [{ id: B, asin: EIGEN, art: 'kanal' }] }), nurKauf, 'Merkliste, Meldung von einer anderen Seite')
  assert.deepEqual(einer([{ id: B, asin: ERSTE, art: 'ja' }]), [dp(KAUF), `+${gp(EIGEN)}`], 'der Beleg einer anderen Seite sperrt diese nicht')
  assert.deepEqual(einer([{ id: B, asin: EIGEN, art: 'kanal' }], {}, [dp(EIGEN)]), [dp(EIGEN)], 'die Seite steht schon da, in der anderen Adressform')
  assert.deepEqual(einer([{ id: B, asin: EIGEN, art: 'kanal' }], {}, [dp(KAUF), dp(ERSTE)]), [dp(KAUF), dp(ERSTE)], 'nie ein dritter Prime-Weg')

  /* Die Aussage am Beleg direkt: Ein Nein an derselben Seite sperrt den Weg schon später, hier zählt die Antwort selbst. */
  const { kanalSeiteOhneAussage } = await import('./lib/kanal-wissen.ts')
  const kanal = { anilistId: B, platform: 'primevideo' as const, url: gp(EIGEN), checkedAt: '2026-10-13', note: `Amazon-Seite ${EIGEN} — ACHTUNG: Kanal-Titel`, kanalOhneBeleg: true }
  assert.equal(kanalSeiteOhneAussage([kanal], B, dp(EIGEN)), true)
  assert.equal(kanalSeiteOhneAussage([{ ...kanal, dub: false }], B, dp(EIGEN)), false, 'mit Nein')
  assert.equal(kanalSeiteOhneAussage([{ ...kanal, available: false }], B, dp(EIGEN)), false, 'nicht verfügbar')
  assert.equal(kanalSeiteOhneAussage([{ ...kanal, kanalOhneBeleg: undefined }], B, dp(EIGEN)), false, 'kein Kanal')
  assert.equal(kanalSeiteOhneAussage([kanal], A, dp(EIGEN)), false, 'anderer Titel')
  assert.equal(kanalSeiteOhneAussage([kanal], B, dp(KAUF)), false, 'andere Seite')
  assert.equal(kanalSeiteOhneAussage([{ ...kanal, url: gp(KAUF) }], B, dp(EIGEN)), false, 'Seite nur in der Notiz')
} finally {
  rmSync(kulisse, { recursive: true, force: true })
}
console.log('check-prime-kanalseite-ohne-aussage ✓')
