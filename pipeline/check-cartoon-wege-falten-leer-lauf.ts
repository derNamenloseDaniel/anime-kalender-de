/**
 * Prozesstest zur Bestandsprüfung `check-cartoon-wege-falten-bestand.ts` (Prüfer 1579 H7, PR 2926): Fehlt die Cartoon-Datei oder ist sie
 * leer, gibt es nichts zu prüfen und das ist rot, nicht „erfüllt“. Das Skript läuft ganz durch gegen eine `AK_ROOT`-Kulisse.
 * Gegenprobe: ein Bestand mit einem Cartoon ohne Wege bleibt grün.
 *
 * Dazu (23.12.2026, Tageslauf zwei Tage rot): Die Prüfung hängt an keinem einzelnen echten Titel. Om Nom Stories ohne Teilwege (TMDB und
 * JustWatch zählen verschieden, der Bau verteilt den Weg nicht) ist grün; fehlt eine Zeilenform im Bestand, steht es als Warnung da.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..')
const tsx = createRequire(join(wurzel, 'package.json')).resolve('tsx/cli')
const pruefung = join(wurzel, 'pipeline', 'check-cartoon-wege-falten-bestand.ts')

let fehler = 0
function pruefe(name: string, ok: boolean, info = ''): void {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✗ ${name} ${info}`)
}

/** Läuft die Prüfung in einer Kulisse; `inhalt` undefiniert = Datei fehlt. */
function lauf(inhalt?: string): { status: number | null; ausgabe: string } {
  const kulisse = mkdtempSync(join(tmpdir(), 'ak-falten-leer-'))
  try {
    mkdirSync(join(kulisse, 'public', 'data'), { recursive: true })
    if (inhalt !== undefined) writeFileSync(join(kulisse, 'public', 'data', 'cartoons.json'), inhalt)
    const l = spawnSync(process.execPath, [tsx, pruefung], { cwd: wurzel, encoding: 'utf8', timeout: 120000, env: { ...process.env, AK_ROOT: kulisse } })
    return { status: l.status, ausgabe: `${l.stdout}${l.stderr}` }
  } finally {
    rmSync(kulisse, { recursive: true, force: true })
  }
}

const fehlt = lauf()
pruefe('Datei fehlt: Exit 1 und Grund im Text', fehlt.status === 1 && fehlt.ausgabe.includes('fehlt oder ist leer'), fehlt.ausgabe)
const leer = lauf('[]')
pruefe('leere Liste: Exit 1 und Grund im Text', leer.status === 1 && leer.ausgabe.includes('fehlt oder ist leer'), leer.ausgabe)
const eins = lauf(JSON.stringify([{ id: 1, streams: [] }]))
pruefe('ein Cartoon ohne Wege: Exit 0 (Gegenprobe)', eins.status === 0 && eins.ausgabe.includes('VERSTÖSSE: 0'), eins.ausgabe)

const OHNE_FLG = 'kein Cartoon mit einer Zeile „Flg.“ im Bestand'
const OHNE_FG = 'kein Cartoon mit einer Zeile „Fg.“ im Bestand'
pruefe('ohne Teilweg im Bestand: beide Formen als Warnung, Zahl 0', eins.ausgabe.includes('0 Cartoons mit Teilweg') && eins.ausgabe.includes(OHNE_FLG) && eins.ausgabe.includes(OHNE_FG), eins.ausgabe)

pruefe('ohne Teilweg im Bestand: die zwei Kunstfälle mit acht Zeilen laufen trotzdem', eins.ausgabe.includes('dazu 2 Kunstfälle, zusammen 8 Zeilen geprüft'), eins.ausgabe)

const staffeln = [{ nr: 1, folgen: 11 }, { nr: 2, folgen: 10 }]
const ganz = { platform: 'disneyplus', url: 'https://disneyplus.invalid/serie' }
const weg = (von: number, bis: number, extra = {}) => ({ ...ganz, teilBereich: { von, bis }, ...extra })
const haken = (von: number, bis: number) => weg(von, bis, { dub: true, dubRanges: [{ from: von, to: bis, dub: true }] })
const bestand = (...titel: { id: number; streams: object[] }[]) => lauf(JSON.stringify(titel.map((t) => ({ episodes: 21, staffeln, staffelnQuelle: 'justwatch', ...t }))))

// Der Anlass: der Titel, an dem die Prüfung hing, steht ohne Teilweg im Bestand.
const omNom = bestand({ id: -57480, streams: [ganz] })
pruefe('Om Nom Stories mit ungeteiltem Weg: Exit 0', omNom.status === 0 && omNom.ausgabe.includes('VERSTÖSSE: 0'), omNom.ausgabe)

const ohneHaken = bestand({ id: -900011, streams: [weg(1, 11)] }, { id: -900012, streams: [weg(12, 21), weg(1, 5, { platform: 'rtlplus' })] })
pruefe('nur Zeilen „Flg.“: gezählt, nur „Fg.“ als Warnung', ohneHaken.status === 0 && ohneHaken.ausgabe.includes('2 Cartoons mit Teilweg, Zeilen: 3 mit „Flg.“, 0 mit „Fg.“') && ohneHaken.ausgabe.includes(OHNE_FG) && !ohneHaken.ausgabe.includes(OHNE_FLG), ohneHaken.ausgabe)
pruefe('jede Teil-Pille des Bestands wird geprüft: drei Zeilen mehr als ohne', ohneHaken.ausgabe.includes('zusammen 11 Zeilen geprüft'), ohneHaken.ausgabe)
const mitHaken = bestand({ id: -900013, streams: [haken(1, 11)] }, { id: -900014, streams: [haken(12, 21)] })
pruefe('nur Zeilen „Fg.“: gezählt, nur „Flg.“ als Warnung', mitHaken.status === 0 && mitHaken.ausgabe.includes('2 Cartoons mit Teilweg, Zeilen: 0 mit „Flg.“, 2 mit „Fg.“') && mitHaken.ausgabe.includes(OHNE_FLG) && !mitHaken.ausgabe.includes(OHNE_FG), mitHaken.ausgabe)
const beide = bestand({ id: -900015, streams: [weg(1, 11)] }, { id: -900016, streams: [haken(12, 21)] })
pruefe('beide Formen im Bestand: keine Warnung', beide.status === 0 && !beide.ausgabe.includes('WARNUNG'), beide.ausgabe)

// Rot aus dem Bestand allein: die Kunstfälle sind grün, der mittlere Titel verliert seinen Weg (unbekannte Zugangsart, keine Pille).
const verloren = bestand({ id: -900017, streams: [weg(1, 11)] }, { id: -900018, streams: [weg(1, 11, { zugang: 'unbekannte-art' })] }, { id: -900019, streams: [haken(12, 21)] })
pruefe('ein Titel verliert Folgen: Exit 1, nur er steht im Fehler', verloren.status === 1 && verloren.ausgabe.includes('FEHLER: -900018 disneyplus|unbekannte-art: Folgen 11 im Datensatz, 0 in den Pillen') && !/FEHLER: (?!-900018 )/.test(verloren.ausgabe), verloren.ausgabe)

if (fehler) {
  console.error(`${fehler} Zusicherung(en) zur leeren Bestandsprüfung der Cartoon-Wege verletzt`)
  process.exit(1)
}
console.log('Cartoon-Wege falten (leerer und einseitiger Bestand): Zusicherungen erfüllt')
