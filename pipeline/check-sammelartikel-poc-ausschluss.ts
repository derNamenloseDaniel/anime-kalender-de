/**
 * Zusicherung für den PoC-Aufrufer `pipeline/sammelartikel-poc.ts` (N-332, aus N-306): Er schreibt dieselbe Vorschlagsdatei wie der Hauptlauf und
 * lädt deshalb denselben Ausschluss (`data/ausserhalb-umfang.yaml` über `ausserhalbVonHand`). Ohne ihn ordnete er „Sonic the Hedgehog“ der OVA von
 * 1996 zu (der Fehler vom 12.12.2026).
 *
 * Der Lauf geschieht als echter Kindprozess in einer Wegwerf-Wurzel unter dem Temp-Ordner (`AK_ROOT`): Artikelkopie aus dem Rohordner, kein Abruf,
 * kein Browser. Zwei Glieder je Rolle: ein Titel mit Ausschluss-Eintrag, einer ohne.
 *
 * Aufruf: npx tsx pipeline/check-sammelartikel-poc-ausschluss.ts
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import type { Ergebnis } from './lib/aussagen-abgleich.ts'

const ARTIKEL = 'https://www.anime2you.de/news/1050694/crunchyroll-herbst-2026-synchros/'
/** Wie `dateiname()` im PoC: so heißt die Kopie im Rohordner. */
const KOPIE = ARTIKEL.replace(/^https?:\/\//, '').replace(/[^a-z0-9]+/gi, '_').replace(/_+$/, '').slice(0, 140) + '.html'
const html = (titel: string[]): string =>
  `<html><head><meta property="article:published_time" content="2026-12-09T10:00:00+01:00"/></head><body><article>${titel
    .map((t) => `<p>10. Dezember: »${t}«</p><p>Sprache: Deutsch (Dub)</p><p>Stream: Prime Video</p>`)
    .join('')}</article></body></html>`

const wurzel = mkdtempSync(join(tmpdir(), 'poc-ausschluss-'))
try {
  const schreibe = (rel: string, inhalt: string): void => { mkdirSync(dirname(join(wurzel, rel)), { recursive: true }); writeFileSync(join(wurzel, rel), inhalt) }
  schreibe('public/data/titles.json', JSON.stringify({
    2263: { id: 2263, titleRomaji: 'Sonic★the★Hedgehog', titleEn: 'Sonic the Hedgehog: The Movie', format: 'OVA', jpYear: 1996, jpStart: '1996-01-26' },
    33: { id: 33, titleEn: 'Quiet Harbor', format: 'TV', jpYear: 2025 },
  }))
  for (const d of ['ohne-synchro', 'cartoons', 'releases']) schreibe(`public/data/${d}.json`, '[]')
  schreibe(`roh/${KOPIE}`, html(['Sonic the Hedgehog', 'Quiet Harbor']))
  const lauf = (): Ergebnis[] => {
    const r = spawnSync(process.execPath, [join(import.meta.dirname, '..', 'node_modules', 'tsx', 'dist', 'cli.mjs'), join(import.meta.dirname, 'sammelartikel-poc.ts'), '--roh', join(wurzel, 'roh'), '--nur', '1050694'],
      { cwd: wurzel, env: { ...process.env, AK_ROOT: wurzel }, encoding: 'utf8', timeout: 60_000 })
    assert.equal(r.status, 0, `PoC endet mit Exit 0 (stderr: ${r.stderr})`)
    return (JSON.parse(readFileSync(join(wurzel, 'data/proposals/aussagen.json'), 'utf8')) as { aussagen: Ergebnis[] }).aussagen
  }

  const ohne = lauf()
  assert.deepEqual(ohne.map((e) => e.titel), ['Sonic the Hedgehog', 'Quiet Harbor'], 'Fixture: beide Aussagen werden aus der Artikelkopie gelesen')
  assert.equal(ohne[0]!.zuordnung?.anilistId, 2263, 'Fixture: ohne Ausschlussdatei ordnet der PoC Sonic der OVA zu')

  schreibe(join('data', 'ausserhalb-umfang.yaml'), JSON.stringify([{ titel: 'Sonic the Hedgehog', art: 'Realfilm mit CG-Figur', sources: ['https://example.org/a'] }]))
  const mit = lauf()
  assert.equal(mit[0]!.zuordnung, undefined, 'mit Ausschlussdatei: der Titel außerhalb des Umfangs bekommt keine Zuordnung')
  assert.equal(mit[0]!.ausserhalb, 'Realfilm mit CG-Figur', 'und trägt die Art des Titels')
  assert.equal(mit[1]!.zuordnung?.anilistId, 33, 'der Titel im Umfang bleibt zugeordnet')
  assert.equal(mit[1]!.ausserhalb, undefined, 'und ist nicht ausgeschlossen')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

console.log('check-sammelartikel-poc-ausschluss: ok')
