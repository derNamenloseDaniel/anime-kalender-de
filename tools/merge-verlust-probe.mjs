/**
 * Merge-Verlust-Probe: zeigt vor dem Push, welche Zeilen von main der Kopf verloren hat.
 * Aufruf: node tools/merge-verlust-probe.mjs [basis] [kopf=HEAD]
 * Ohne Basis: origin/zug, wenn der Sammelzug aktiv ist (tools/zug-aktiv.json) und der Kopf von zug abstammt, sonst origin/main
 * (N-212; auf Zug-Zweigen meldete die Probe sonst Zeilen, die zug gegenüber main schon geändert hat). Ein Argument gewinnt immer.
 * Eine Zeile gilt als verloren, wenn ihr Text (ohne führendes `-`, getrimmt, nicht leer)
 * nirgends im Inhalt der Datei auf <kopf> steht. Exit 1 bei Verlust oder gelöschter Datei.
 * Ausnahme (N-351): in tools/mutationen/*.json gilt sie auch dann als vorhanden, wenn der Kopf eine Zeile trägt, die sich nur
 * im Wert von `"zeile"` unterscheidet (verschobener Anker); in allen anderen Dateien bleibt jede Zahl wörtlich.
 */
import { spawnSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import { leseZugAktiv } from './zug-aktiv.mjs'

const FRIST_MS = 60_000

function git(args, cwd) {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, timeout: FRIST_MS, windowsHide: true })
  if (r.error || r.status !== 0) throw new Error(`git ${args.join(' ')} fehlgeschlagen: ${r.error?.message ?? r.stderr}`)
  return r.stdout
}

/** Geänderte Dateien als { datei, geloescht } (Umbenennungen zählen als gelöscht + neu). */
export function geaenderteDateien(basis, kopf, cwd) {
  const aus = git(['diff', '--name-status', '--no-renames', '-z', `${basis}...${kopf}`], cwd)
  const teile = aus.split('\0').filter((t) => t !== '')
  const liste = []
  for (let i = 0; i + 1 < teile.length; i += 2) liste.push({ datei: teile[i + 1], geloescht: teile[i] === 'D' })
  return liste
}

/** Entfernte Zeilen (ohne Kopfzeilen vor dem ersten Hunk) aus einem Diff. */
export function entfernteZeilen(diff) {
  const zeilen = []
  let imHunk = false
  for (const z of diff.split('\n')) {
    if (z.startsWith('@@')) imHunk = true
    else if (imHunk && z.startsWith('-')) zeilen.push(z.slice(1))
  }
  return zeilen
}

/** Mutationslisten: dort verschiebt sich die `zeile` eines Ankers bei jeder Einfügung in der Quelldatei (N-351). */
export function istMutationsliste(datei) {
  return /^tools\/mutationen\/[^/]+\.json$/.test(datei)
}

/** Ort eines Ankers unkenntlich machen: `"zeile": <n>` wird zum festen Platzhalter, ein `zeilentext` dahinter fällt weg; alles andere bleibt wörtlich. */
export function ohneZeilenwert(text) {
  return text.replace(/"zeile":\s*\d+(?:\s*,\s*"zeilentext":\s*"(?:[^"\\]|\\.)*")?/g, '"zeile": #')
}

/** Zeilen, deren getrimmter Text nicht als Teilstring im Inhalt steht; mit `zeilenwertEgal` zählt der Wert von `"zeile"` nicht. */
export function verloren(zeilen, inhalt, zeilenwertEgal = false) {
  const vergleich = zeilenwertEgal ? ohneZeilenwert(inhalt) : inhalt
  return zeilen.map((z) => z.trim()).filter((t) => t !== '' && !vergleich.includes(zeilenwertEgal ? ohneZeilenwert(t) : t))
}

export function pruefe(basis, kopf, cwd) {
  const befunde = []
  for (const { datei, geloescht } of geaenderteDateien(basis, kopf, cwd)) {
    if (geloescht) {
      befunde.push({ datei, geloescht: true, zeilen: [] })
      continue
    }
    const diff = git(['diff', '--no-renames', '-U0', `${basis}...${kopf}`, '--', datei], cwd)
    const inhalt = git(['show', `${kopf}:${datei}`], cwd)
    const weg = verloren(entfernteZeilen(diff), inhalt, istMutationsliste(datei))
    if (weg.length) befunde.push({ datei, geloescht: false, zeilen: weg })
  }
  return befunde
}

export function bericht(befunde) {
  const aus = []
  let summe = 0
  for (const b of befunde) {
    if (b.geloescht) {
      aus.push(`${b.datei}: gelöscht`)
      continue
    }
    aus.push(`${b.datei}: ${b.zeilen.length} verloren`)
    for (const z of b.zeilen) aus.push(`  - ${z.slice(0, 120)}`)
    summe += b.zeilen.length
  }
  const geloescht = befunde.filter((b) => b.geloescht).length
  aus.push(`Merge-Verlust-Probe: ${summe} Zeilen verloren, ${geloescht} Dateien gelöscht`)
  return aus.join('\n')
}

/**
 * Standardbasis ohne Argument. `git(args)` liefert die getrimmte Ausgabe oder null bei Fehler.
 * origin/zug nur, wenn der Schalter aktiv ist und die Merge-Basis mit main ein echter Vorfahr der Merge-Basis mit zug ist.
 */
export function basisWaehlen(argument, kopf, zugAktiv, git) {
  if (argument) return { ref: argument, grund: 'Argument' }
  if (!zugAktiv) return { ref: 'origin/main', grund: 'Standard, Sammelzug aus' }
  const mbZug = git(['merge-base', 'origin/zug', kopf])
  const mbMain = git(['merge-base', 'origin/main', kopf])
  if (mbZug && mbMain && mbZug !== mbMain && git(['merge-base', '--is-ancestor', mbMain, mbZug]) !== null) return { ref: 'origin/zug', grund: 'Kopf stammt von zug' }
  return { ref: 'origin/main', grund: 'Standard, Kopf stammt nicht von zug' }
}

function main() {
  const [argument, kopf = 'HEAD'] = process.argv.slice(2)
  const gitAus = (args) => {
    const r = spawnSync('git', args, { cwd: process.cwd(), encoding: 'utf8', timeout: FRIST_MS, windowsHide: true })
    return r.error || r.status !== 0 ? null : r.stdout.trim()
  }
  const basis = basisWaehlen(argument, kopf, leseZugAktiv(), gitAus)
  console.log(`Merge-Verlust-Probe: Basis ${basis.ref} (${basis.grund})`)
  const befunde = pruefe(basis.ref, kopf, process.cwd())
  console.log(bericht(befunde))
  return befunde.length ? 1 : 0
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(main())
