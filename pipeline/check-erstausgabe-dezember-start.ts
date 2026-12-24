/**
 * Ein deutscher Starttag fällt nicht weg, weil AniList einen Dezember-Start zur Wintersaison des Folgejahrs zählt (V-N28, 24.12.2026): „Attack on Titan:
 * Final Season“ begann am 07.12.2020, `jpYear` ist 2021, der deutsche Tag 06.12.2020 galt als „vor Japan“. Ein Tag, der wirklich vor Japan liegt, bleibt draußen.
 * Läuft über die echte Übernahme (`uebernehmeAnisearchErstausgabe`) gegen einen Wegwerf-Ordner (`AK_ROOT`).
 *
 *   npx tsx pipeline/check-erstausgabe-dezember-start.ts
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const wurzel = mkdtempSync(join(tmpdir(), 'erstausgabe-dezember-start-'))
process.env.AK_ROOT = wurzel

/** `deutsch`: Tag am deutschen aniSearch-Block; `disc`: Tag von Band 1; `start`: AniLists Starttag, fehlt, wo nur Jahr oder Monat bekannt ist. */
interface Fall { name: string; jpYear?: number; start?: string; japan?: string; deutsch: string; verlage?: string[]; disc?: string; von: string | undefined; publisher?: string }

const DISC_VERLAG = 'KSM Anime'
const FAELLE: Fall[] = [
  { name: 'Start 07.12.2020, Saisonjahr 2021, deutsch einen Tag davor', jpYear: 2021, start: '2020-12-07', deutsch: '06.12.2020', von: '2020-12-06', publisher: DISC_VERLAG },
  { name: 'Start 23.12.2026, Saisonjahr 2027, deutsch am selben Tag', jpYear: 2027, start: '2026-12-23', deutsch: '23.12.2026', von: '2026-12-23', publisher: DISC_VERLAG },
  { name: 'Untertitel-Simulcast im Dezember: der Tag von Band 1 gilt', jpYear: 2019, start: '2018-12-21', japan: '21.12.2018', deutsch: '20.12.2018', verlage: ['Wakanim DE', DISC_VERLAG], disc: '2020-04-23', von: '2020-04-23', publisher: DISC_VERLAG },
  { name: 'Untertitel-Simulcast im Dezember ohne Disc: nur der Verlag', jpYear: 2022, start: '2021-12-05', japan: '05.12.2021', deutsch: '05.12.2021', verlage: ['Crunchyroll', DISC_VERLAG], von: undefined, publisher: DISC_VERLAG },
  { name: 'Dezember-Start, deutsch ein Jahr zu früh: bleibt draußen', jpYear: 2021, start: '2020-12-07', deutsch: '30.12.2019', von: undefined },
  { name: 'Start im Januar, deutsch im Dezember davor: bleibt draußen', jpYear: 2021, start: '2021-01-09', deutsch: '20.12.2020', von: undefined },
  { name: 'Start im April, deutsch im Vorjahr: bleibt draußen', jpYear: 2020, start: '2020-04-01', deutsch: '15.12.2019', von: undefined },
  { name: 'ohne Starttag: der Dezember davor beweist nichts', jpYear: 2021, deutsch: '20.12.2020', von: '2020-12-20', publisher: DISC_VERLAG },
  { name: 'ohne Starttag: der November davor bleibt draußen', jpYear: 2021, deutsch: '30.11.2020', von: undefined },
  { name: 'ohne Japanjahr wird nichts verworfen', deutsch: '01.01.2010', von: '2010-01-01', publisher: DISC_VERLAG },
]
const kennung = (i: number): number => 902901 + i

function schreibeKulisse(): void {
  const je = <T>(wert: (f: Fall) => T | undefined) => JSON.stringify(Object.fromEntries(FAELLE.map((f, i) => [kennung(i), wert(f)])))
  mkdirSync(join(wurzel, 'data'), { recursive: true })
  writeFileSync(join(wurzel, 'data', 'anisearch.json'), je((f) => ({ info: { languages: [
    ...(f.japan ? [{ language: 'Japanisch', released: f.japan }] : []),
    { language: 'Deutsch', released: f.deutsch, publisher: f.verlage ?? [DISC_VERLAG], dubbed: true },
  ] } })))
  writeFileSync(join(wurzel, 'data', 'disc-ausgaben.json'), je((f) => (f.disc ? [{ edition: 'Reihe - Vol. 1/2', datum: f.disc, kurz: 'Vol. 1/2' }] : undefined)))
  writeFileSync(join(wurzel, 'data', 'anisearch-ids-hand.yaml'), '')
}

let verletzt = 0
try {
  schreibeKulisse()
  const { uebernehmeAnisearchErstausgabe } = await import('./bau/09-5-0-erstausgabe.ts')
  const titles = new Map(FAELLE.map((f, i) => [kennung(i), { id: kennung(i), jpYear: f.jpYear, jpStartTag: f.start, format: 'TV', episodes: 12, streams: [], keywords: [], genres: [] }]))
  uebernehmeAnisearchErstausgabe({ releases: [], titles: titles as never })
  FAELLE.forEach((f, i) => {
    const erst = (titles.get(kennung(i)) as { deErstausgabe?: { von?: string; publisher?: string } }).deErstausgabe
    const ok = erst?.von === f.von && erst?.publisher === f.publisher
    if (!ok) verletzt++
    console.log(ok ? `  ✓ ${f.name}` : `  ✖ ${f.name} — gefunden: ${JSON.stringify(erst)}`)
  })
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

console.log(verletzt ? `\nErstausgabe bei Dezember-Start: ${verletzt} Fälle rot` : '\nErstausgabe bei Dezember-Start: alle Fälle grün')
if (verletzt) process.exit(1)
