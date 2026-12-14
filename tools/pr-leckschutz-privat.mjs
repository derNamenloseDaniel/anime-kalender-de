/**
 * Leckschutz für den privaten Arbeitsstand (N-376): Liegt neben dem Klon ein Ordner `anime-kalender-privat` (beim Dirigenten
 * `C:/code/ai/anime-kalender-privat`), darf weder der Diff noch der PR-Text eine Zeile mit mindestens `MIN_ZEICHEN` Zeichen enthalten,
 * die wörtlich in einer Datei unter `arbeit/` oder `dirigent/` dieses Ordners steht. Vergleich nach Trimmen des Randes, über ein Set.
 * Fehlt der Ordner, läuft die Prüfung still durch. Die Befunde nennen Datei und Zeilennummer im öffentlichen Diff, nie den privaten Text.
 * Der Ordner kommt aus PR_PRIVAT_ORDNER (Test-Kulisse), sonst aus den festen Orten (`privatOrdnerFinden`).
 * Einbau: `tools/pr-vorpruefung.mjs` (main) übergibt den Diff `git diff -U0` und den PR-Text.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

/** Kürzere Zeilen („}“, Überschriften, Floskeln) kommen zufällig in beiden Welten vor und gelten nicht als Leck. */
export const MIN_ZEICHEN = 40
/** Unterordner des privaten Ordners, deren Dateien als privat gelten. */
export const PRIVAT_UNTERORDNER = ['arbeit', 'dirigent']
const ORDNER_NAME = 'anime-kalender-privat'
const DIRIGENT_ORT = 'C:/code/ai/anime-kalender-privat'
/** Mehr Fundstellen als diese werden in der Meldung gezählt statt aufgelistet. */
const MAX_ZEIGEN = 20

/** Ort des privaten Ordners oder null: PR_PRIVAT_ORDNER (auch leer = „keiner“), sonst neben dem Klon, sonst der Ort des Dirigenten. */
export function privatOrdnerFinden(wurzel, env = process.env, gibtEs = existsSync) {
  if (env.PR_PRIVAT_ORDNER !== undefined) return env.PR_PRIVAT_ORDNER && gibtEs(env.PR_PRIVAT_ORDNER) ? env.PR_PRIVAT_ORDNER : null
  return [resolve(wurzel, '..', ORDNER_NAME), DIRIGENT_ORT].find((o) => gibtEs(o)) ?? null
}

function dateienUnter(ordner) {
  if (!existsSync(ordner)) return []
  return readdirSync(ordner, { withFileTypes: true }).flatMap((e) => {
    const pfad = join(ordner, e.name)
    if (e.isDirectory()) return dateienUnter(pfad)
    return e.isFile() ? [pfad] : [] // Verknüpfungen bleiben draußen (kein Lesen außerhalb, keine Schleife)
  })
}

/** Menge der getrimmten Zeilen (≥ MIN_ZEICHEN) aller Dateien unter `arbeit/` und `dirigent/` des privaten Ordners. */
export function privateZeilen(ordner) {
  const menge = new Set()
  for (const unter of PRIVAT_UNTERORDNER) {
    for (const datei of dateienUnter(join(ordner, unter))) {
      for (const zeile of readFileSync(datei, 'utf8').split('\n')) {
        const t = zeile.trim()
        if (t.length >= MIN_ZEICHEN) menge.add(t)
      }
    }
  }
  return menge
}

/** Hinzugefügte Zeilen eines `git diff -U0` als { datei, zeile, text } (Zeilennummer in der neuen Datei). */
export function hinzugefuegteZeilen(diff) {
  const erg = []
  let datei = null
  let nr = 0
  for (const z of diff.split('\n')) {
    if (z.startsWith('+++ ')) {
      datei = z === '+++ /dev/null' ? null : z.replace(/^\+\+\+ (b\/)?/, '')
    } else if (z.startsWith('@@')) {
      nr = Number(/\+(\d+)/.exec(z)?.[1] ?? 0)
    } else if (z.startsWith('+') && datei) {
      erg.push({ datei, zeile: nr, text: z.slice(1) })
      nr++
    }
  }
  return erg
}

/** Rote Befunde: Fundstellen im Diff und im PR-Text, die eine private Zeile wörtlich tragen. Ohne `privat` (null) leer. */
export function leckRot({ diff, text, privat }) {
  if (!privat || privat.size === 0) return []
  const treffer = hinzugefuegteZeilen(diff)
    .filter((h) => privat.has(h.text.trim()))
    .map((h) => `${h.datei}:${h.zeile}`)
  const imText = text
    .split('\n')
    .map((z, i) => (privat.has(z.trim()) ? `PR-Text Zeile ${i + 1}` : null))
    .filter(Boolean)
  const alle = [...treffer, ...imText]
  if (!alle.length) return []
  const zeige = alle.slice(0, MAX_ZEIGEN).join(', ') + (alle.length > MAX_ZEIGEN ? `, … (${alle.length} Fundstellen)` : '')
  return [`Leckschutz: öffentliche Zeile(n) stehen wörtlich im privaten Arbeitsstand (Zeile ≥ ${MIN_ZEICHEN} Zeichen): ${zeige}. Text dort ändern oder entfernen; der private Text wird nicht ausgegeben.`]
}

/** Einstieg der Vorprüfung: Ordner suchen, Zeilen lesen, Diff und Text prüfen. */
export function leckschutzRot({ diff, text, wurzel, env = process.env }) {
  const ordner = privatOrdnerFinden(wurzel, env)
  return ordner ? leckRot({ diff, text, privat: privateZeilen(ordner) }) : []
}
