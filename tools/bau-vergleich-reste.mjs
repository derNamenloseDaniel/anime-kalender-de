/**
 * Räumt Reste abgebrochener `bau-vergleich`- und `panel-vergleich`-Läufe auf: `git worktree prune` entfernt gesperrte Einträge nicht,
 * und ein hart beendeter `git worktree add` hinterlässt genau so einen (Sperre „initializing“, Ordner fehlt).
 * Der nächste `worktree add` auf denselben Hash scheitert dann. Angefasst werden nur `baum-*` direkt unter der eigenen Ablage:
 * gesperrte Einträge, deren Ordner fehlt (ein lebender Lauf hat seinen Ordner), und Ordner über 24 Stunden (mtime), registriert
 * oder nicht — ein laufender Vergleich dauert unter einer Stunde. Gelöscht wird per `rmSync`, nicht `git worktree remove`
 * (Junction, siehe `bau-vergleich.mjs`).
 */
import { existsSync, rmSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { ablageEintraege } from './bau-vergleich-grenze.mjs'

const gleich = (a, b) => resolve(a).toLowerCase() === resolve(b).toLowerCase()

/** Einträge `{ pfad, gesperrt }` aus der Ausgabe von `git worktree list --porcelain`. */
export function worktreeEintraege(porcelain) {
  return porcelain
    .split(/\r?\n\r?\n/)
    .map((block) => block.split(/\r?\n/))
    .map((zeilen) => ({
      pfad: zeilen.find((z) => z.startsWith('worktree '))?.slice('worktree '.length),
      gesperrt: zeilen.some((z) => z === 'locked' || z.startsWith('locked ')),
    }))
    .filter((e) => e.pfad)
}

/** Ist `pfad` ein `baum-*` direkt unter `ablage`? */
export const istAblageBaum = (pfad, ablage) => basename(pfad).startsWith('baum-') && gleich(dirname(pfad), ablage)

/** Pfade der gesperrten `baum-*`-Einträge in `ablage` aus der Ausgabe von `git worktree list --porcelain`, deren Ordner `existiert` nicht kennt. */
export function verwaisteBaeume(porcelain, ablage, existiert = existsSync) {
  return worktreeEintraege(porcelain)
    .filter((e) => e.gesperrt && istAblageBaum(e.pfad, ablage) && !existiert(e.pfad))
    .map((e) => e.pfad)
}

/** Ein laufender Vergleich dauert unter einer Stunde, sein Baum ist frisch; älter als dies ist ein Rest. */
export const REST_ALTER_MS = 24 * 60 * 60 * 1000

/**
 * `baum-*`-Ordner direkt unter `ablage`, deren mtime vor `jetzt - 24 h` liegt: `{ pfad, gesperrt, registriert }`.
 * `ordner`: `{ name, mtimeMs }` der Ordner der Ablage (wie `ablageEintraege`).
 */
export function alteBaeume(porcelain, ablage, jetzt, ordner) {
  const bekannt = worktreeEintraege(porcelain).filter((e) => istAblageBaum(e.pfad, ablage))
  return ordner
    .filter((o) => o.name.startsWith('baum-') && o.mtimeMs < jetzt - REST_ALTER_MS)
    .map((o) => {
      const pfad = join(ablage, o.name)
      const eintrag = bekannt.find((e) => gleich(e.pfad, pfad))
      return { pfad, gesperrt: Boolean(eintrag?.gesperrt), registriert: Boolean(eintrag) }
    })
}

/**
 * Räumt die Reste abgebrochener Läufe (Meldung je Eintrag) und beendet mit `prune`; liefert die betroffenen Pfade.
 * Verwaist: gesperrt, Ordner fehlt (nur entsperren). Alt: Ordner über 24 h, registriert oder nicht (entsperren, `loesche`).
 * `io`: `existiert`, `ordner(ablage)`, `loesche(pfad)` sind für Tests austauschbar; `jetzt` in ms.
 */
export function raeumeVerwaisteBaeume(git, ablage, jetzt, io = {}) {
  const { existiert = existsSync, ordner = ablageEintraege, loesche = (pfad) => rmSync(pfad, { recursive: true, force: true }) } = io
  const porcelain = git('worktree', 'list', '--porcelain')
  const verwaist = verwaisteBaeume(porcelain, ablage, existiert)
  for (const pfad of verwaist) {
    console.log(`Vergleichswerkzeug: gesperrten, auf der Platte fehlenden Worktree ${pfad} entfernt (Rest eines abgebrochenen Laufs).`)
    git('worktree', 'unlock', pfad)
  }
  const alt = alteBaeume(porcelain, ablage, jetzt, ordner(ablage))
  for (const { pfad, gesperrt, registriert } of alt) {
    console.log(`Vergleichswerkzeug: Worktree-Ordner ${pfad} (${registriert ? 'registriert' : 'nicht registriert'}) ist über 24 Stunden alt und entfernt (Rest eines abgebrochenen Laufs).`)
    if (gesperrt) git('worktree', 'unlock', pfad)
    loesche(pfad)
  }
  git('worktree', 'prune')
  return [...verwaist, ...alt.map((a) => a.pfad)]
}
