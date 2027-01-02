/**
 * **Der Prüfbereich des Zuordners: was er nicht kann, nach Ursache statt nach Titel** (Daniel, 30.12.2026).
 *
 * Kann der Zuordner eine Meldung nicht zuordnen, soll eine KI zuerst die Automatik verbessern und erst zuletzt von Hand eintragen.
 * `data/meldungen-liegen.json` nennt je Titel einen Satz; 254 Sätze sind aber nur knapp 20 Ursachen. Diese Liste fasst sie zusammen,
 * die mit dem größten Nutzen zuerst (Titel beim Anbieter ohne Weg
 * oder „Sprache offen“), und zeigt aus `data/zuordner-versuche.yaml`, was schon versucht wurde.
 * Anleitung: `docs/wissen/datensatz/zuordner-pruefbereich-01-01-2027.md`.
 *
 * Aufruf: `node tools/zuordner-ursachen.mjs [--json]`
 */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse } from 'yaml'
import { grundVon } from '../pipeline/lib/meldungen-liegen.ts'
import { offeneWege } from '../pipeline/lib/sprache-netz.ts'

export const LIEGEN = 'data/meldungen-liegen.json'
export const VERSUCHE = 'data/zuordner-versuche.yaml'
export const LISTE = 'daniel-zum-abarbeiten/listen/11-meldungen-ohne-zuordnung.md'
export const TITEL = ['public/data/titles.json', 'public/data/cartoons.json', 'public/data/animationsfilme.json']
export const RELEASES = 'public/data/releases.json'

/** Was der Zuordner ohne Grund liegen lässt: Dort fehlt zuerst der Grund. */
export const OHNE_GRUND = 'ohne Grund: Der Zuordner nennt nur den Namen'

/** Der Satz ohne das, was nur diesen einen Titel meint: Adressen, Kennungen, Namen in Anführungszeichen, Zahlen. */
export function ursacheVon(grund) {
  if (/^nicht zugeordnet: /.test(grund)) return OHNE_GRUND
  return grund
    .replace(/https?:\/\/[^\s,;]+/g, 'X')
    .replace(/\b(?=[A-Z0-9]*\d)[A-Z0-9]{10,}\b/g, 'X')
    .replace(/„[^“]*“/g, '„…“')
    .replace(/\d+(?:, \d+)*/g, 'N')
    .replace(/\s+/g, ' ')
    .trim()
}

const einig = (urteile) => (new Set(urteile).size === 1 ? urteile[0] : null)

/**
 * Brächte die Zuordnung etwas? `true`: Unser Titel hat beim Anbieter keinen Weg oder „Sprache offen“; `false`: Der Weg ist geklärt;
 * `null`: kein Titel bestimmbar, auch wenn die möglichen Titel sich widersprechen.
 */
export function wegeUrteil(titel, releases) {
  const offen = new Set(offeneWege(titel, Map.groupBy(releases, (r) => r.titleId)).map(({ t, s }) => `${t.id}|${s.platform}`))
  const anbieter = new Map(titel.map((t) => [t.id, new Set((t.streams ?? []).map((s) => s.platform))]))
  return (plattform, ids) =>
    einig(ids.filter((id) => anbieter.has(id)).map((id) => !anbieter.get(id).has(plattform) || offen.has(`${id}|${plattform}`)))
}

const OHNE_AUFTRAG = /^(Titel von Hand suchen$|Vorschlag bestätigen|nichts — )/

/** Die Zeilen der Arbeitsliste: Anbieter, mögliche Titel und der Grund, wie er in `meldungen-liegen.json` steht. */
export function listenZeilen(md) {
  return md.split('\n').flatMap((zeile) => {
    const zellen = zeile.slice(2, -2).split(' | ')
    if (!zeile.startsWith('| ') || !zellen[1]?.startsWith('https://')) return []
    const [plattform, url] = zellen
    const zuTun = zellen.at(-1)
    const vorschlag = [...zellen.at(-2).matchAll(/anime\/(-?\d+)\)/g)].map((m) => Number(m[1]))
    const name = zellen.slice(2, -3).join(' | ')
    const grund = grundVon({ url, name: name === '—' ? '' : name, vorschlag, zuTun: OHNE_AUFTRAG.test(zuTun) ? undefined : zuTun })
    return [{ plattform, vorschlag, grund }]
  })
}

/**
 * Das Urteil je Meldung aus `bezug` (der Lauf nennt Anbieter und Titel). Ein Stand ohne `bezug` geht über die Arbeitsliste: Dort
 * stehen die Titel je Adresse ohne Meldungsnummern, also zählt ein Grund nur, wenn alle seine Zeilen dasselbe sagen.
 */
export function urteile({ liegt = {}, bezug }, zeilen, urteil) {
  const jeMeldung = new Map()
  if (bezug) {
    for (const [schluessel, ids] of Object.entries(bezug)) {
      const [plattform, titel] = schluessel.split(' ')
      const u = urteil(plattform, titel.split(',').map(Number))
      for (const id of ids) jeMeldung.set(id, u)
    }
    return jeMeldung
  }
  const jeGrund = Map.groupBy(zeilen, (z) => z.grund)
  for (const [grund, ids] of Object.entries(liegt)) {
    const teile = jeGrund.has(grund) ? [grund] : grund.split('; ')
    if (!teile.every((teil) => jeGrund.has(teil))) continue
    const u = einig(teile.flatMap((teil) => jeGrund.get(teil)).map((z) => urteil(z.plattform, z.vorschlag)))
    for (const id of ids) jeMeldung.set(id, u)
  }
  return jeMeldung
}

/** Je Ursache Meldungen (mit Nutzen, ohne, unbestimmt), Fälle, zwei Beispiele und der letzte Versuch; die nützlichste zuerst. */
export function ursachen(liegt, versuche = [], jeMeldung = new Map()) {
  const gruppen = new Map()
  for (const [grund, ids] of Object.entries(liegt)) {
    const ursache = ursacheVon(grund)
    const g = gruppen.get(ursache) ?? { ursache, meldungen: 0, nutzen: 0, ohneNutzen: 0, unbestimmt: 0, faelle: [] }
    g.meldungen += ids.length
    for (const id of ids) {
      const u = jeMeldung.get(id) ?? null
      g[u === null ? 'unbestimmt' : u ? 'nutzen' : 'ohneNutzen']++
    }
    g.faelle.push({ grund, ids })
    gruppen.set(ursache, g)
  }
  return [...gruppen.values()]
    .map((g) => ({
      ...g,
      faelle: g.faelle.length,
      beispiele: g.faelle.sort((a, b) => b.ids.length - a.ids.length).slice(0, 2),
      versuch: versuche.filter((v) => v.ursache === g.ursache).at(-1) ?? null,
    }))
    .sort((a, b) => b.nutzen - a.nutzen || b.meldungen - a.meldungen || a.ursache.localeCompare(b.ursache))
}

const ERGEBNISSE = ['regel', 'nicht-automatisch']

/** Ein Vermerk ohne Beleg sperrte eine Ursache still: Jeder nennt Ursache, Tag, Ergebnis und Begründung. */
export function pruefeVersuche(versuche) {
  return versuche.flatMap((v, i) => {
    const fehlt = ['ursache', 'am', 'ergebnis', 'notiz'].filter((feld) => !v?.[feld])
    if (fehlt.length) return [`Eintrag ${i + 1}: ${fehlt.join(', ')} fehlt`]
    return ERGEBNISSE.includes(v.ergebnis) ? [] : [`Eintrag ${i + 1}: ergebnis „${v.ergebnis}“ ist weder ${ERGEBNISSE.join(' noch ')}`]
  })
}

const stand = (v) => {
  if (!v) return 'noch nicht angefasst: Regel verbessern'
  if (v.ergebnis === 'regel') return `Regel verbessert am ${v.am}, der Rest braucht die nächste: ${v.notiz}`
  return `geht nicht automatisch (${v.am}), von Hand eintragen: ${v.notiz}`
}

const spalten = (u) => `Nutzen ${u.nutzen} · ohne Nutzen ${u.ohneNutzen} · Titel nicht bestimmbar ${u.unbestimmt}`

export function text(liste) {
  const summe = Object.fromEntries(['meldungen', 'nutzen', 'ohneNutzen', 'unbestimmt'].map((f) => [f, liste.reduce((n, u) => n + u[f], 0)]))
  const zeilen = liste.flatMap((u, i) => [
    `${i + 1}. ${u.ursache}`,
    `   ${spalten(u)}`,
    `   ${u.meldungen} Meldungen, ${u.faelle} Fälle · ${stand(u.versuch)}`,
    ...u.beispiele.map((b) => `   z. B. ${b.grund} (Meldung ${b.ids.slice(0, 3).join(', ')}${b.ids.length > 3 ? ' …' : ''})`),
  ])
  return [`${summe.meldungen} Meldungen ohne Zuordnung, ${liste.length} Ursachen`, spalten(summe), ...zeilen].join('\n')
}

function main(wurzel, argv) {
  const lies = (datei) => readFileSync(join(wurzel, datei), 'utf8')
  const versuche = existsSync(join(wurzel, VERSUCHE)) ? (parse(lies(VERSUCHE)) ?? []) : []
  const fehler = pruefeVersuche(versuche)
  if (fehler.length) {
    console.error(`${VERSUCHE}:\n${fehler.join('\n')}`)
    return 1
  }
  const liegen = JSON.parse(lies(LIEGEN))
  const zeilen = existsSync(join(wurzel, LISTE)) ? listenZeilen(lies(LISTE)) : []
  const urteil = wegeUrteil(TITEL.flatMap((datei) => JSON.parse(lies(datei))), JSON.parse(lies(RELEASES)))
  const liste = ursachen(liegen.liegt ?? {}, versuche, urteile(liegen, zeilen, urteil))
  console.log(argv.includes('--json') ? JSON.stringify(liste, null, 1) : text(liste))
  return 0
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exitCode = main(process.env.AK_ROOT ?? process.cwd(), process.argv.slice(2))
