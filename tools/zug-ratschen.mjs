/**
 * Grenzdateien des Bestandsbaus bei der Abfahrt des Zugs (Anlass 26.12.2026, Fahrt-Lauf 51886069413). Der Bestandsbau senkt sie in der Stunde 02 UTC auf main
 * (`grenzen_festschreiben` in tools/commit-data.sh), also während der Kette der Fahrt von 02:00. Bis dahin zählte das als fremder Commit und die Fahrt fiel aus.
 * Die Kette hat den Zug noch gegen die alte Zahl geprüft. Darum fährt er nur, wenn
 *   1. der Commit vom Bestandsbau stammt (`formFehler`: Verfasser und Einreicher samt Adresse, Betreff, genau ein Elternteil),
 *   2. er Grenzen nur senkt (`gestiegen`) und
 *   3. der zusammengeführte Stand jede neue Grenze einhält (`rechneNach`): je geänderter Grenzdatei läuft ihr eigener Wächter, sonst nichts aus der Kette.
 * Gemessen wird mit dem Werkzeug von main, nie mit Code aus dem Zug: Der Job hält das App-Token (`.git/config`) und das Workflow-Token (Umgebung). Auch die Pakete
 * des Werkzeugs sind fremder Code. Darum laufen `npm ci` und jeder Wächter in der Kapsel (tools/zug-tests-kapsel.mjs): anderer Benutzer, kein fremder Prozess
 * sichtbar, Checkout und Heimatordner verdeckt, Umgebung leer. Steht sie nicht, läuft nichts davon, also keine Abfahrt. Ändert der Zug
 * das Werkzeug selbst, gilt nach der Abfahrt eine andere Messung als hier, also keine Abfahrt. Jeder Fehler heißt „nicht nachgerechnet“: keine Abfahrt.
 * Nur Bordmittel: zug-fahrt.yml lädt keine Pakete, `npm ci` läuft erst hier und nur bei einer geänderten Grenzdatei.
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { istQuelle, verweise } from './abhaengigkeits-graph.mjs'
import { neueBuehne } from './zug-tests-buehne.mjs'
import { neueKapsel } from './zug-tests-kapsel.mjs'

/** So committet tools/commit-data.sh im Bestandsbau (BOT_NAME, BOT_MAIL; Betreff aus bestand-bauen.yml). */
export const BAU_KENNUNG = 'github-actions[bot] <41898282+github-actions[bot]@users.noreply.github.com>'
export const BAU_BETREFF = 'chore(data): Bestand neu gebaut'

/**
 * Jede Grenzdatei, die der Bestandsbau senkt, mit ihrem Wächter (Vollständigkeit gegen commit-data.sh: zug-ratschen.test.mjs).
 * `args(stand, grenze)`: Ordner mit dem zusammengeführten Stand und dessen Grenzdatei; `konfig`: Datei, die der Wächter lädt, ohne sie zu importieren.
 * `daten`: Er misst die Daten selbst. Wächter in TypeScript lesen den Ordner aus AK_ROOT.
 */
export const RATSCHEN = {
  'tools/umfang-grenzen.json': { skript: 'tools/umfang-pruefen.mjs', args: (stand) => ['--wurzel', stand] },
  'tools/design-klassen-grenzen.json': { skript: 'tools/design-klassen.mjs', args: (stand, grenze) => ['--quelle', join(stand, 'web/src'), '--grenzen', grenze] },
  'tools/shared-ungetestet-grenzen.json': { skript: 'tools/shared-ungetestet.mjs', args: (stand) => [stand] },
  'tools/detektiv-ungetestet-grenze.json': { skript: 'tools/detektiv-ungetestet.mjs', args: (stand) => [stand] },
  'tools/stumme-pfade-grenzen.json': { skript: 'tools/stumme-pfade.mjs', konfig: 'eslint.stumm.config.js', args: (stand, grenze) => ['--wurzel', stand, '--git', stand, '--grenzen', grenze] },
  'tools/uhr-in-tests-grenzen.json': { skript: 'tools/uhr-in-tests.mjs', args: (stand, grenze) => ['--quelle', stand, '--grenzen', grenze] },
  'tools/heute-utc-grenzen.json': { skript: 'tools/heute-utc.mjs', args: (stand, grenze) => ['--quelle', stand, '--grenzen', grenze] },
  'tools/kalender-plausibilitaet-grenzen.json': { skript: 'pipeline/check-kalender-plausibilitaet-bestand.ts', konfig: 'tsconfig.json', daten: true, args: () => [] },
  'tools/erstausgabe-abruf-grenze.json': { skript: 'pipeline/check-erstausgabe-ankuendigung-bestand.ts', konfig: 'tsconfig.json', daten: true, args: () => [] },
}
export const istGrenzdatei = (datei) => Object.hasOwn(RATSCHEN, datei)

/** Stammt der Commit vom Bestandsbau? '' = ja, sonst der Grund. `commit`: { verfasser, einreicher, eltern, betreff } (leseCommits in tools/zug-abfahrt.mjs). */
export function formFehler({ verfasser, einreicher, eltern, betreff }) {
  if (verfasser !== BAU_KENNUNG) return `Verfasser ${verfasser}, nicht der Bestandsbau`
  if (einreicher !== BAU_KENNUNG) return `eingereicht von ${einreicher}, nicht vom Bestandsbau`
  if (betreff !== BAU_BETREFF) return `Betreff „${betreff}“, nicht „${BAU_BETREFF}“`
  return eltern.length === 1 ? '' : `${eltern.length} Eltern statt einem`
}

/** Stellen, an denen `neu` mehr erlaubt als `alt`; fehlt dort eine Zahl, galt 0. Eine Liste zählt nach Länge, `_hinweis` ist frei, anderes muss gleich sein. */
export function gestiegen(alt, neu, ort = '') {
  if (Array.isArray(neu)) return gestiegen(Array.isArray(alt) ? alt.length : 0, neu.length, ort)
  if (typeof neu === 'number') {
    const bisher = typeof alt === 'number' ? alt : 0
    return neu > bisher ? [`${ort} ${bisher} → ${neu}`] : []
  }
  if (typeof neu === 'object' && neu !== null) return Object.entries(neu).flatMap(([k, wert]) => (k === '_hinweis' ? [] : gestiegen(alt?.[k], wert, ort === '' ? k : `${ort}/${k}`)))
  return neu === alt ? [] : [`${ort} ist ${JSON.stringify(neu)}`]
}

/** Zeile, die den Fehler nennt (ein Absturz von Node beginnt mit der Fundstelle), sonst die erste. */
export function grundVon(e) {
  const zeilen = String(e?.stderr || e?.message || e).trim().split('\n')
  return (zeilen.find((z) => /^(?:npm )?(?:\w*error|err!|fatal|fehler)\b/i.test(z)) ?? zeilen[0]).trim()
}

/** Hebt einer der Commits eine Grenze an, statt sie zu senken? Grund oder nichts. `commits`: { sha, eltern, dateien }. */
export function hebtAn(git, commits) {
  const lies = (ref, datei) => JSON.parse(git(['show', `${ref}:${datei}`]))
  for (const { sha, eltern, dateien } of commits) {
    for (const datei of dateien.filter(istGrenzdatei)) {
      try {
        const mehr = gestiegen(lies(eltern[0], datei), lies(sha, datei))
        if (mehr.length > 0) return `${sha.slice(0, 9)} hebt ${datei} an (${mehr[0]})`
      } catch (e) {
        return `${datei} in ${sha.slice(0, 9)} nicht vergleichbar (${grundVon(e)})`
      }
    }
  }
}

/** Frist je Wächter; gemessen am 26.12.2026: der längste (stumme Pfade) 47 s. Der Job hat 10 Minuten. */
const FRIST_S = 180
/** Daten und Doku, über 600 MB: Nur Wächter mit `daten` lesen sie, und nur im Stand. Listet ein anderer dort eine Datei, scheitert er am Lesen, also keine Abfahrt. */
const OHNE = ['data', 'public/data', 'public/og', 'docs', 'daniel-zum-abarbeiten']
/** Der zusammengeführte Stand, wie ihn ein Befehl in der Kapsel sieht: nur lesbar. */
const STAND = '/mnt/quelle'
/** AK_ROOT für die Wächter in TypeScript. Der Stand gehört dort einem anderen Benutzer; ohne die Freigabe liest git ihn nicht. */
const VARIABLEN = { AK_ROOT: STAND, GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'safe.directory', GIT_CONFIG_VALUE_0: STAND }

/** Wächter samt allem, was er (auch mittelbar) importiert, dazu seine Konfiguration und die Sperrdatei der Pakete: Pfade im Repo. */
export function werkzeugDateien(ordner, { skript, konfig }) {
  const gibtEs = (p) => existsSync(join(ordner, p)) && statSync(join(ordner, p)).isFile()
  const dateien = new Set([skript, ...(konfig ? [konfig] : [])])
  // Ein Set läuft in Einfügereihenfolge und nimmt neue Einträge mit.
  for (const p of dateien) if (istQuelle(p)) for (const ziel of verweise(p, readFileSync(join(ordner, p), 'utf8'), gibtEs)) dateien.add(ziel)
  return [...dateien, 'package-lock.json']
}

/** Zeilen des Wächters, die den Verstoß nennen, höchstens zwei; ohne solche fiel kein Urteil (Absturz, Frist), dann die erste Zeile. */
function verstoss(e) {
  const treffer = String(e?.stderr ?? '').split('\n').map((z) => z.trim()).filter((z) => /höchstens|FEHLER/.test(z))
  return (treffer.length > 0 ? treffer.slice(0, 2).join('; ') : `Wächter ohne Urteil, ${grundVon(e)}`).slice(0, 600)
}

/** Wächter zu `datei` im Werk der Kapsel über den Stand: Grund, wenn die Grenze nicht belegt eingehalten ist, sonst nichts. */
function miss(kapsel, datei) {
  const { skript, args } = RATSCHEN[datei]
  const vorspann = skript.endsWith('.ts') ? ['--import', 'tsx'] : []
  try {
    kapsel.fahre([process.execPath, ...vorspann, skript, ...args(STAND, join(STAND, datei))], FRIST_S, VARIABLEN)
  } catch (e) {
    return `${datei}: ${verstoss(e)}`
  }
}

/** Kapsel, die den Stand `kopf` als Quelle sieht: eigenes Repo in `ordner` mit den Objekten des Klons, ohne dessen Git-Konfiguration und ohne die Ordner `ohne`. `main` steht dort als origin/main. */
function richteEin(git, ordner, { kopf, main, ohne }) {
  const unter = (name) => {
    mkdirSync(join(ordner, name))
    return join(ordner, name)
  }
  const wurzel = git(['rev-parse', '--show-toplevel']).trim()
  // Die Bühne fragt git nur nach Pfaden im Klon; ganz ausgeschrieben gelten sie in jedem Ordner
  const pfadImKlon = ([befehl, ...rest]) => git([befehl, '--path-format=absolute', ...rest])
  const buehne = neueBuehne({ git: pfadImKlon, ordner: unter('stand'), wurzel })
  buehne.checkeAus(kopf, { ohne })
  buehne.merkeZweig('main', main)
  return neueKapsel({ buehne, ordner: unter('kapsel'), wurzel })
}

/** Hält der zusammengeführte Stand `kopf` die Grenzen in `dateien` ein? '' = ja, sonst der Grund gegen die Abfahrt. */
export function rechneNach(git, kopf, dateien) {
  const ordner = mkdtempSync(join(tmpdir(), 'zug-ratschen-'))
  let kapsel = null
  try {
    const main = git(['rev-parse', 'origin/main']).trim()
    kapsel = richteEin(git, ordner, { kopf, main, ohne: dateien.some((d) => RATSCHEN[d].daten) ? [] : OHNE })
    kapsel.stelle(main, { ohne: OHNE })
    const pfade = [...new Set(dateien.flatMap((d) => werkzeugDateien(join(kapsel.ort().werk, 'stand'), RATSCHEN[d])))]
    const anders = git(['diff', '--no-renames', '--name-only', main, kopf, '--', ...pfade]).split('\n').filter(Boolean)
    if (anders.length > 0) return `neue Grenze nicht nachrechenbar, der Zug ändert das Messwerkzeug (${anders.slice(0, 3).join(', ')})`
    const zuViel = dateien.map((d) => miss(kapsel, d)).filter(Boolean)
    return zuViel.length > 0 ? `die neue Grenze von main ist mit dem Zug nicht belegt eingehalten: ${zuViel.join(' | ')}` : ''
  } catch (e) {
    return `neue Grenze nicht nachgerechnet (${grundVon(e)})`
  } finally {
    // Was in der Kapsel entstand, gehört einem anderen Benutzer und muss vor dem Ordner weg
    kapsel?.ende()
    rmSync(ordner, { recursive: true })
  }
}
