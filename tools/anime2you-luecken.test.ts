/** Tests für tools/anime2you-luecken.ts: nur Deutsch-Zusage + Start + fehlender Bestand zählt als Lücke. */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import type { AusgabeTitel, Ergebnis } from '../pipeline/lib/aussagen-abgleich.ts'
import { Katalog } from '../pipeline/lib/aussagen-zuordnung.ts'
import type { Aussage } from '../pipeline/lib/aussagen.ts'
import type { Ausserhalb } from '../pipeline/lib/ausserhalb-umfang.ts'
import { luecken, neuAbgleichen } from './anime2you-luecken.ts'

let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown): void {
  if (bedingung) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const ergebnis = (titel: string, extra: Record<string, unknown>) =>
  ({
    titel,
    art: 'start',
    plattformen: ['primevideo'],
    deutsch: 'ja',
    zitat: `»${titel}«`,
    quelle: { url: `https://www.anime2you.de/news/1/${titel}/`, veroeffentlicht: '2026-10-01', leser: 'anime2you-sammel' },
    bestand: { status: 'neu' },
    ...extra,
  }) as unknown as Ergebnis

const liste = [
  ergebnis('Lücke', {}),
  ergebnis('Unbekannt', { bestand: { status: 'ohne-zuordnung' } }),
  ergebnis('Schon da', { bestand: { status: 'bekannt' } }),
  ergebnis('Anderer Tag', { bestand: { status: 'abweichend' } }),
  ergebnis('Nur Untertitel', { deutsch: 'nein' }),
  ergebnis('Unklar', { deutsch: 'unklar' }),
  ergebnis('Ankündigung', { art: 'synchro-angekuendigt' }),
  ergebnis('Alt', { quelle: { url: 'https://www.anime2you.de/news/2/alt/', veroeffentlicht: '2026-08-01', leser: 'anime2you-sammel' } }),
]

pruefe('Lücke: neu und ohne Zuordnung, alle Fälle mit Bestand oder ohne Deutsch-Zusage nicht', luecken(liste).map((l) => l.titel).join() === 'Lücke,Unbekannt,Alt', luecken(liste).map((l) => l.titel))
pruefe('Lücke: --seit schneidet ältere Artikel ab', luecken(liste, '2026-09-01').map((l) => l.titel).join() === 'Lücke,Unbekannt')
pruefe('Lücke: Status und Artikel stehen im Ergebnis', luecken(liste)[1]?.status === 'ohne-zuordnung' && luecken(liste)[0]?.artikel.endsWith('/Lücke/'))

// Neuabgleich mit Ausschluss (N-332): zwei Glieder je Rolle, ein Titel außerhalb des Umfangs und ein Titel im Umfang, beide mit Namensgleichen im Katalog.
const aussage = (titel: string): Aussage => ({ quelle: { url: 'https://www.anime2you.de/news/3/x/', veroeffentlicht: '2026-12-09', leser: 'anime2you-sammel' }, titel, art: 'start', plattformen: ['primevideo'], deutsch: 'ja', konfidenz: 0.9, gruende: [], zitat: `»${titel}«` })
const katalogTitel = new Map<number, AusgabeTitel>([
  [2263, { id: 2263, titleRomaji: 'Sonic★the★Hedgehog', titleEn: 'Sonic the Hedgehog: The Movie', format: 'OVA', jpYear: 1996, jpStart: '1996-01-26' }],
  [33, { id: 33, titleEn: 'Quiet Harbor', format: 'TV', jpYear: 2025 }],
])
const katalog = new Katalog([...katalogTitel.values()])
const aussagen = [aussage('Sonic the Hedgehog'), aussage('Quiet Harbor')]
const ausschluss: Ausserhalb[] = [{ titel: 'Sonic the Hedgehog', art: 'Realfilm mit CG-Figur', sources: ['https://example.org/a'] }]
const ohne = neuAbgleichen(aussagen, katalog, katalogTitel, [], [])
pruefe('Fixture: ohne Ausschluss gelten beide als Lücke (Sonic wird der OVA zugeordnet)', luecken(ohne).map((l) => l.titel).join() === 'Sonic the Hedgehog,Quiet Harbor' && ohne[0]!.zuordnung?.anilistId === 2263, luecken(ohne).map((l) => l.titel))
const mit = neuAbgleichen(aussagen, katalog, katalogTitel, [], ausschluss)
pruefe('Ausschluss: der Titel außerhalb des Umfangs bekommt keine Zuordnung und ist keine Lücke', mit[0]!.zuordnung === undefined && mit[0]!.ausserhalb === 'Realfilm mit CG-Figur' && luecken(mit).map((l) => l.titel).join() === 'Quiet Harbor', luecken(mit).map((l) => l.titel))
pruefe('Ausschluss: der Titel im Umfang bleibt zugeordnet', mit[1]!.zuordnung?.anilistId === 33 && mit[1]!.ausserhalb === undefined)

// Der echte Aufrufer (N-332): `main` lädt den Ausschluss aus `data/ausserhalb-umfang.yaml` seiner Wurzel (Kulisse in tmpdir, `AK_ROOT`).
const kulisse = mkdtempSync(join(tmpdir(), 'a2y-luecken-'))
try {
  const schreibe = (rel: string, inhalt: unknown): void => { mkdirSync(dirname(join(kulisse, rel)), { recursive: true }); writeFileSync(join(kulisse, rel), JSON.stringify(inhalt)) }
  schreibe('public/data/titles.json', Object.fromEntries([...katalogTitel].map(([id, t]) => [String(id), t])))
  for (const d of ['ohne-synchro', 'cartoons', 'releases']) schreibe(`public/data/${d}.json`, [])
  schreibe('data/proposals/aussagen.json', { aussagen: aussagen.map((a) => ({ ergebnis: { ...a, bestand: { status: 'neu' } } })) })
  const lauf = (): string => {
    const r = spawnSync(process.execPath, [join(import.meta.dirname, '..', 'node_modules', 'tsx', 'dist', 'cli.mjs'), join(import.meta.dirname, 'anime2you-luecken.ts')], { cwd: kulisse, env: { ...process.env, AK_ROOT: kulisse }, encoding: 'utf8', timeout: 60_000 })
    if (r.status !== 0) throw new Error(`Exit ${r.status}: ${r.stderr}`)
    return r.stdout
  }
  const ohneListe = lauf()
  pruefe('Aufrufer ohne Ausschlussdatei: beide Titel erscheinen als Lücke', ohneListe.includes('Sonic the Hedgehog') && ohneListe.includes('Quiet Harbor') && ohneListe.includes('2 Lücken'), ohneListe)
  schreibe('data/ausserhalb-umfang.yaml', ausschluss)
  const mitListe = lauf()
  pruefe('Aufrufer mit Ausschlussdatei: Sonic fehlt, Quiet Harbor bleibt, Zahl sinkt auf 1', !mitListe.includes('Sonic the Hedgehog') && mitListe.includes('Quiet Harbor') && mitListe.includes('1 Lücken'), mitListe)
} finally { rmSync(kulisse, { recursive: true, force: true }) }

if (fehler) process.exit(1)
