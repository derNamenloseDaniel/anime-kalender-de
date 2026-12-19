/**
 * Datenbilanz lokal (Auftrag N-736, 19.12.2026): die Kette misst die Bilanz mit dem echten AniList-Cache (`data/cache`, Actions-Cache `anilist-cache-`),
 * der lokal fehlt; Bauer konnten vor dem Einreichen nicht prüfen, ob jede Datenänderung im PR-Text steht. Hier wird statt des Baus im Arbeitsbaum
 * die Ausgabe von `tools/bau-vergleich.mjs` gelesen (Basis und Kopf, beide auf dem Ersatz-Cache gebaut, deshalb vergleichbar).
 *
 * Die Ablage eines Baus enthält nur Dateien, die der Bau gegenüber dem committeten Stand der Basis ändert; eine fehlende Datei gilt dort als
 * unverändert, also gleich `<basis-ref>:public/data/<datei>` (wie `bau-vergleich-stand.mjs`). Fehlt sie auch dort, steht sie als „nicht gemessen“
 * im Bericht (nie stilles Überspringen). Reine Funktionen hier, Aufruf und Prozess in `pr-datenbilanz.mjs` (`--lokal`, `--basis-ordner/--kopf-ordner`).
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { MESS_DATEIEN, momentaufnahme } from './pr-datenbilanz-messen.mjs'

/** Der Ordner, in dem `bau-vergleich.mjs` seine Ablagen anlegt. */
export const BAU_ABLAGE = () => join(tmpdir(), 'bau-vergleich')

/** Text von `ref:pfad` oder null, wenn es die Datei dort nicht gibt (Frist: 60 s). */
export function basisDatei(ref, pfad, cwd = process.cwd()) {
  const r = spawnSync('git', ['show', `${ref}:${pfad}`], { cwd, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, timeout: 60000 })
  return r.status === 0 ? r.stdout : null
}

/** Die Ablage eines Baus muss einen erfolgreichen Bau tragen; sonst wirft die Funktion (kein Vergleich mit einer halben Ablage). */
export function pruefeAblage(ordner) {
  const protokoll = join(ordner, '_protokoll.txt')
  if (!existsSync(protokoll)) throw new Error(`Ablage ${ordner} hat kein Bauprotokoll — erst „node tools/bau-vergleich.mjs <basis> HEAD“ fahren`)
  if (!readFileSync(protokoll, 'utf8').startsWith('exit 0')) throw new Error(`Bau in ${ordner} ist gescheitert (Protokoll: ${protokoll})`)
}

/**
 * Messdateien einer Ablage als Momentaufnahme. `liesBasis(pfad)` liefert den committeten Stand der Basis (Text oder null).
 * Rückgabe: { stand, herkunft: { <datei>: 'ablage' | 'basis' | 'fehlt' } }.
 */
export function ladeAusAblage(ordner, liesBasis) {
  const herkunft = {}
  const lies = (datei) => {
    const pfad = `public/data/${datei}`
    if (existsSync(join(ordner, pfad))) {
      herkunft[datei] = 'ablage'
      return JSON.parse(readFileSync(join(ordner, pfad), 'utf8'))
    }
    const text = liesBasis(pfad)
    herkunft[datei] = text === null ? 'fehlt' : 'basis'
    return text === null ? [] : JSON.parse(text)
  }
  const stand = momentaufnahme(Object.fromEntries(Object.entries(MESS_DATEIEN).map(([schluessel, datei]) => [schluessel, lies(datei)])))
  return { stand, herkunft }
}

/** Berichtszeilen: was lokal nicht gemessen wurde oder anders gemessen wurde als in der Kette (jede ausgelassene Quelle eine Zeile). */
export function lokaleZeilen({ herkunftBasis, herkunftKopf, mitKatalog }) {
  const zeilen = [
    '**Lokal gemessen (kein `data/cache`):** Basis und Kopf stammen aus `tools/bau-vergleich.mjs` (Ersatz-Cache aus dem Basis-Commit), nicht aus dem echten AniList-Cache der Kette. Zahlen können dort abweichen.',
    '- Nicht gemessen: PR-Kommentare und Nachträge (es gilt nur der übergebene PR-Text).',
    '- Nicht gemessen: Fracht der Fahrt (Unter-PRs) — lokal nicht gelesen.',
    '- Nicht gemessen: Gegenprobe gegen einen frischen Bau der Basis (`--basis-bau`) — entfällt, beide Seiten sind gebaut.',
  ]
  if (!mitKatalog) zeilen.push('- Nicht gemessen: Katalogpfad (`ohne-synchro.json`, Katalog-Reihen) — ohne `BAU_VERGLEICH_KATALOG` läuft er im Bau nicht mit.')
  for (const [seite, herkunft] of [['Basis', herkunftBasis], ['Kopf', herkunftKopf]]) {
    for (const [datei, art] of Object.entries(herkunft)) {
      if (art === 'fehlt') zeilen.push(`- Nicht gemessen: ${datei} (${seite}) — weder in der Bau-Ablage noch im Basis-Commit; als leer gewertet.`)
    }
  }
  return zeilen
}
