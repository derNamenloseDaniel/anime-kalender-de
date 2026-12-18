/**
 * Wächter gegen still verschwindende Titel durch `angekuendigt` in `data/ankuendigungen.yaml` (N-455; Anlass N-431 und N-451, 17.12.2026).
 * Einheitenfälle für `ankuendigungNimmtTitelWeg` (`lib/ankuendigung-wegnahme.ts`) und der echte Aufrufer: der Verlust-Riegel des Baus
 * (`bau/verlust-riegel.ts`) als eigener Prozess in einer Wegwerf-Wurzel (`AK_ROOT`), mit einem harmlosen und einem wegnehmenden Eintrag.
 * Liest `data/` aus dem Repo (Kopien), nie `public/data`. Aufruf: npx tsx pipeline/check-ankuendigung-wegnahme.ts
 */
import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { Title } from '../shared/types.ts'
import { ankuendigungNimmtTitelWeg } from './lib/ankuendigung-wegnahme.ts'

const WURZEL = resolve(import.meta.dirname, '..')
const TSX = createRequire(join(WURZEL, 'package.json')).resolve('tsx/cli')
const HEUTE = '2026-12-17'

let fehler = 0
function pruefe(name: string, ok: boolean, ist?: unknown): void {
  console.log(ok ? '✓' : '✗', name, ok ? '' : JSON.stringify(ist))
  if (!ok) fehler++
}

type Ank = NonNullable<Title['ankuendigung']>
const ank = (omuAb: string, synchro: Ank['synchro'] = 'angekuendigt'): Ank => ({ platform: 'crunchyroll', omuAb, synchro, quellen: ['https://example.org/a'], stand: '2026-12-15' })
const hinten = (id: number, titleEn: string): Title => ({ id, titleEn, streams: [] }) as unknown as Title

// Einheit: zwei harmlose (bleibt im Bestand; war nie gebaut), zwei wegnehmende (hinter dem Toggle; nirgends), dazu die Gegenproben.
{
  const eintraege = new Map<number, Ank>([
    [10, ank('2027-01-09')],
    [11, ank('2027-01-10')],
    [20, ank('2027-01-09')],
    [25, ank('2027-01-09')],
    [30, ank('2027-01-13')],
    [40, ank('2027-01-09', 'offen')],
    [50, ank('2026-06-01')],
  ])
  const vorher = [10, 20, 25, 30, 40, 50]
  const jetzt = new Set([10])
  const nurRomaji = { id: 25, titleRomaji: 'Romaji Titel', streams: [] } as unknown as Title
  const meldungen = ankuendigungNimmtTitelWeg(vorher, jetzt, [hinten(20, 'Dengeki Daisy'), nurRomaji], eintraege, HEUTE, new Set())
  pruefe('drei Titel weg: genau drei Meldungen', meldungen.length === 3, meldungen)
  pruefe('Meldung 1 nennt Kennung, Titel und „hinter dem Toggle“', /Ankündigung 20 „Dengeki Daisy“.*hinter dem Toggle/.test(meldungen[0] ?? ''), meldungen)
  pruefe('Meldung 2 ohne titleEn nennt den Romaji-Namen', /Ankündigung 25 „Romaji Titel“/.test(meldungen[1] ?? ''), meldungen)
  pruefe('Meldung 3 (nirgends verschoben) nennt Kennung und „nirgends mehr“', /Ankündigung 30:.*nirgends mehr/.test(meldungen[2] ?? ''), meldungen)
  pruefe('harmlos: Titel bleibt im Bestand (10) → nicht gemeldet', !meldungen.some((m) => m.includes('Ankündigung 10')), meldungen)
  pruefe('harmlos: nie gebaut (11, nicht im bisherigen Bestand) → nicht gemeldet', !meldungen.some((m) => m.includes('Ankündigung 11')), meldungen)
  pruefe('synchro offen (40) nimmt nichts weg → nicht gemeldet', !meldungen.some((m) => m.includes('Ankündigung 40')), meldungen)
  pruefe('abgelaufene Ankündigung (50, über 60 Tage) → nicht gemeldet', !meldungen.some((m) => m.includes('Ankündigung 50')), meldungen)
  const umgekehrt = ankuendigungNimmtTitelWeg([30, 20], new Set(), [], new Map([[30, ank('2027-01-13')], [20, ank('2027-01-09')]]), HEUTE, new Set())
  pruefe('Reihenfolge nach Kennung, nicht nach Datei', /Ankündigung 20/.test(umgekehrt[0] ?? '') && /Ankündigung 30/.test(umgekehrt[1] ?? ''), umgekehrt)
}

// Einheit, gewollt Fehlendes (Auflage 1, PR-Prüfer): je zwei zurückgestellte (Quarantäne), zwei umgezogene/aufgegangene und zwei echte Wegnahmen; nur die echten melden.
{
  const eintraege = new Map<number, Ank>([61, 62, 71, 72, 81, 82].map((id) => [id, ank('2027-01-09')]))
  const vorher = [61, 62, 71, 72, 81, 82]
  const gewollt = new Set([61, 62, 71, 72])
  const meldungen = ankuendigungNimmtTitelWeg(vorher, new Set(), [hinten(82, 'Echt Zwei')], eintraege, HEUTE, gewollt)
  pruefe('gewollt fehlend (61, 62, 71, 72) ausgenommen: genau zwei Meldungen', meldungen.length === 2, meldungen)
  pruefe('die echten Wegnahmen 81 (nirgends) und 82 (hinter dem Toggle) melden', /Ankündigung 81:.*nirgends mehr/.test(meldungen[0] ?? '') && /Ankündigung 82 „Echt Zwei“.*hinter dem Toggle/.test(meldungen[1] ?? ''), meldungen)
  pruefe('keiner der gewollt fehlenden steht in den Meldungen', !meldungen.some((m) => /Ankündigung (61|62|71|72)\b/.test(m)), meldungen)
  const nurZurueck = ankuendigungNimmtTitelWeg(vorher, new Set(), [], eintraege, HEUTE, new Set([61, 62]))
  pruefe('ohne Ausnahme für 71 und 72 melden sie wieder (Gegenprobe)', nurZurueck.length === 4 && /Ankündigung 71\b/.test(nurZurueck[0] ?? ''), nurZurueck)
}

// Prozess: der Verlust-Riegel als Aufrufer, mit `BAU_VERGLEICH` einmal im Vergleichsmodus.
/** Form des Riegels: bisheriger Bestand, was der Bau noch führt, was hinter dem Toggle steht, was die Quarantäne zurückstellt, welche aniSearch-Seiten in einem Titel aufgehen (Seite → Titel; die Kennung der Seite ist umgezogen). */
type Form = { vorher: number[]; slim: number[]; hinten: number[]; quarantaene: number[]; aufgenommen?: Record<number, number> }
const STANDARD: Form = { vorher: [1, 2, 3, 4], slim: [1, 3], hinten: [2, 4], quarantaene: [] }
const yamlDatei = (ids: number[], omuAb: string): string => `eintraege:\n${ids.map((id) => `  - { anilistId: ${id}, platform: crunchyroll, omuAb: "${omuAb}", synchro: angekuendigt, stand: "2026-12-15", quellen: ["https://example.org/a"] }`).join('\n')}\n`
/** `heute` null: der Riegel nimmt seine Vorgabe; dann hält der Eintrag mit `omuAb` 2099 unabhängig vom Tag als frisch. */
function riegel(eintragIds: number[], umgebung: Record<string, string> = {}, heute: string | null = HEUTE, form: Form = STANDARD): { code: number; aus: string } {
  const wo = mkdtempSync(join(tmpdir(), 'ankuendigung-wegnahme-'))
  try {
    for (const datei of ['kino-ankuendigungen.yaml', 'ohne-synchro-von-hand.yaml', 'curated'].map((n) => join('data', n))) {
      mkdirSync(dirname(join(wo, datei)), { recursive: true })
      cpSync(join(WURZEL, datei), join(wo, datei), { recursive: true })
    }
    mkdirSync(join(wo, 'public', 'data'), { recursive: true })
    writeFileSync(join(wo, 'data', 'ankuendigungen.yaml'), yamlDatei(eintragIds, heute === null ? '2099-12-01' : '2027-01-09'))
    writeFileSync(join(wo, 'public', 'data', 'titles.json'), JSON.stringify(form.vorher.map((id) => ({ id }))))
    if (form.aufgenommen) writeFileSync(join(wo, 'data', 'anisearch-seiten-aufgenommen.yaml'), Object.entries(form.aufgenommen).map(([seite, titel]) => `${seite}: ${titel}\n`).join(''))
    const riegelUrl = pathToFileURL(join(WURZEL, 'pipeline/bau/verlust-riegel.ts')).href
    const skript = join(wo, 'riegel.mts')
    // slim: 1 und 3 bleiben; 2 und 4 sind hinter den Toggle verschoben (kein Verlust im Sinne des Riegels).
    const quarantaeneDatei = join(wo, 'quarantaene.json')
    writeFileSync(quarantaeneDatei, JSON.stringify(form.quarantaene.map((titleId) => ({ titleId, pruefung: 'probe', grund: 'probe' }))))
    writeFileSync(skript, `import { pruefeVerlust } from '${riegelUrl}'\npruefeVerlust(${JSON.stringify(form.slim.map((id) => ({ id })))}, ${JSON.stringify(form.hinten)}.map((id) => ({ id, titleEn: 'Titel ' + id, streams: [] }) as never)${heute === null ? '' : `, '${heute}'`})\nconsole.log('durch')\n`)
    const r = spawnSync(process.execPath, [TSX, skript], { cwd: wo, env: { ...process.env, AK_ROOT: wo, ...(form.quarantaene.length ? { BAU_QUARANTAENE: quarantaeneDatei } : {}), ...umgebung }, encoding: 'utf8', timeout: 120_000 })
    return { code: r.status ?? -1, aus: `${r.stdout}${r.stderr}` }
  } finally {
    rmSync(wo, { recursive: true, force: true })
  }
}
{
  const nimmtWeg = riegel([3, 4])
  pruefe('Riegel: harmloser (3) und wegnehmender Eintrag (4) → Abbruch, Exit 1', nimmtWeg.code === 1 && !nimmtWeg.aus.includes('durch'), nimmtWeg.aus.slice(-500))
  pruefe('Riegel: ✖-Zeile mit Kennung und Titel des wegnehmenden Eintrags', nimmtWeg.aus.includes('✖ Ankündigung 4 „Titel 4“'), nimmtWeg.aus.slice(-500))
  pruefe('Riegel: der harmlose Eintrag (3) steht nicht in der Meldung', !nimmtWeg.aus.includes('Ankündigung 3'), nimmtWeg.aus.slice(-500))
  const nurHarmlos = riegel([1, 3])
  pruefe('Riegel: nur harmlose Einträge → durch, Exit 0', nurHarmlos.code === 0 && nurHarmlos.aus.includes('durch'), nurHarmlos.aus.slice(-500))
  const ohneEintrag = riegel([])
  pruefe('Riegel: Verschiebung ohne Eintrag bleibt erlaubt (Exit 0)', ohneEintrag.code === 0 && ohneEintrag.aus.includes('durch'), ohneEintrag.aus.slice(-500))
  const vorgabe = riegel([3, 4], {}, null)
  pruefe('Riegel ohne übergebenen Tag (Vorgabe der Produktion): wegnehmender Eintrag bricht ab', vorgabe.code === 1 && vorgabe.aus.includes('✖ Ankündigung 4'), vorgabe.aus.slice(-500))
  const vergleich = riegel([3, 4], { BAU_VERGLEICH: '1' })
  pruefe('Riegel im Vergleichsmodus: Warnung statt Abbruch', vergleich.code === 0 && vergleich.aus.includes('⚠ Widerspruch (Vergleichsmodus): Ankündigung 4'), vergleich.aus.slice(-500))
  // Zurückgestellt (Quarantäne, `BAU_QUARANTAENE`): je zwei zurückgestellte (2, 3) und zwei echte Wegnahmen (4, 5), alle mit frischem `angekuendigt`.
  const quarantaeneForm: Form = { vorher: [1, 2, 3, 4, 5], slim: [1], hinten: [], quarantaene: [2, 3] }
  const gemischt = riegel([2, 3, 4, 5], {}, HEUTE, quarantaeneForm)
  pruefe('Riegel mit Quarantäne: die echten Wegnahmen (4, 5) brechen ab', gemischt.code === 1 && gemischt.aus.includes('✖ Ankündigung 4:') && gemischt.aus.includes('✖ Ankündigung 5:'), gemischt.aus.slice(-500))
  pruefe('Riegel mit Quarantäne: die zurückgestellten (2, 3) stehen nicht in der Meldung', !/Ankündigung [23]\b/.test(gemischt.aus), gemischt.aus.slice(-500))
  const nurQuarantaene = riegel([2, 3], {}, HEUTE, { vorher: [1, 2, 3], slim: [1], hinten: [], quarantaene: [2, 3] })
  pruefe('Riegel nur mit zurückgestellten Titeln (2, 3): durch, Exit 0', nurQuarantaene.code === 0 && nurQuarantaene.aus.includes('durch'), nurQuarantaene.aus.slice(-500))
  // Umgezogen: die Seiten 5 und 6 gehen in Titel 1 auf (`data/anisearch-seiten-aufgenommen.yaml`), ihre Eigenkennungen (Basis + Seite) fehlen im neuen Bestand.
  const umgezogen = [10_000_005, 10_000_006]
  const echt = [10_000_007, 10_000_008]
  const umgezogenForm: Form = { vorher: [1, ...umgezogen, ...echt], slim: [1], hinten: [], quarantaene: [], aufgenommen: { 5: 1, 6: 1 } }
  const mitUmzug = riegel([...umgezogen, ...echt], {}, HEUTE, umgezogenForm)
  pruefe('Riegel mit umgezogenen Seiten: die echten Wegnahmen brechen ab', mitUmzug.code === 1 && echt.every((id) => mitUmzug.aus.includes(`✖ Ankündigung ${id}:`)), mitUmzug.aus.slice(-500))
  pruefe('Riegel mit umgezogenen Seiten: die umgezogenen stehen nicht in der Meldung', !umgezogen.some((id) => mitUmzug.aus.includes(`Ankündigung ${id}`)), mitUmzug.aus.slice(-500))
  const nurUmzug = riegel(umgezogen, {}, HEUTE, { ...umgezogenForm, vorher: [1, ...umgezogen] })
  pruefe('Riegel nur mit umgezogenen Seiten: durch, Exit 0', nurUmzug.code === 0 && nurUmzug.aus.includes('durch'), nurUmzug.aus.slice(-500))
  const ohneUmzug = riegel(umgezogen, {}, HEUTE, { vorher: [1, ...umgezogen], slim: [1], hinten: [], quarantaene: [] })
  pruefe('Gegenprobe ohne Zuordnung der Seiten: dieselben Kennungen brechen ab', ohneUmzug.code === 1 && ohneUmzug.aus.includes(`✖ Ankündigung ${umgezogen[0]}:`), ohneUmzug.aus.slice(-500))
  const ohneQuarantaene = riegel([2, 3], {}, HEUTE, { vorher: [1, 2, 3], slim: [1], hinten: [], quarantaene: [] })
  pruefe('Gegenprobe ohne Quarantäne: dieselben Titel (2, 3) brechen ab', ohneQuarantaene.code === 1 && ohneQuarantaene.aus.includes('✖ Ankündigung 2:'), ohneQuarantaene.aus.slice(-500))
}

if (fehler) {
  console.error(`${fehler} Fehler`)
  process.exit(1)
}
console.log('check-ankuendigung-wegnahme: alles grün')
