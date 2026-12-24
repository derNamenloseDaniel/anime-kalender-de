/**
 * Funde von `tools/seiten-bedienung.mjs` für das Sammel-Issue des Seiten-Detektivs: gleichartige (gleiche Art am gleichen Element, etwa
 * Tippziele derselben Klasse) als eine Zeile mit Anzahl und Beispiel. Die Kennungen des Laufs stehen unsichtbar im Issue, der nächste
 * Lauf zählt daran, was neu ist und was verschwunden.
 */
import { createHash } from 'node:crypto'

export const JE_ISSUE = 25
const MARKE = /<!-- bedienung-stand: ([0-9a-f,]*) -->/

/** Ohne Klasse entscheidet der Wortlaut ohne die Namen in „…“ und ohne Zahlen. */
const gruppeVon = (f) => `${f.art}|${f.gruppe ?? f.text.replace(/„[^“]*“/g, '„…“').replace(/\d+/g, '#')}`

export function buendle(funde) {
  const gruppen = new Map()
  for (const f of funde) {
    const k = gruppeVon(f)
    const g = gruppen.get(k) ?? { schluessel: createHash('sha1').update(k).digest('hex').slice(0, 8), art: f.art, beispiel: f.text, wo: f.wo[0], anzahl: 0 }
    g.anzahl += 1
    gruppen.set(k, g)
  }
  return [...gruppen.values()]
}

/** Die Kennungen des vorigen Laufs aus dem Issue-Text; `undefined`, wenn dort noch keine stehen. */
export function alterStand(body) {
  const m = MARKE.exec(body ?? '')
  return m ? new Set(m[1].split(',').filter(Boolean)) : undefined
}

const marke = (schluessel) => `<!-- bedienung-stand: ${[...schluessel].sort().join(',')} -->`

/**
 * Der Abschnitt im Issue. `lauf` ist die Ergebnisdatei des Werkzeugs, fehlt sie, bleibt der alte Stand stehen. War der Lauf unvollständig
 * (Zeit aus), gilt nichts als verschwunden.
 */
export function abschnitt(lauf, alterBody) {
  const alt = alterStand(alterBody)
  if (!lauf) return { text: ['### Seite bedienen', 'Dieser Lauf hat die Seite **nicht geprüft** (Ergebnisdatei fehlt).', ...(alt ? [marke(alt)] : [])].join('\n'), offen: Boolean(alt?.size) }
  const gruppen = buendle(lauf.funde)
  const unvollstaendig = lauf.ausgelassen > 0 || lauf.offen?.length > 0
  const jetzt = new Set(gruppen.map((g) => g.schluessel))
  const neu = alt ? gruppen.filter((g) => !alt.has(g.schluessel)) : []
  const weg = alt && !unvollstaendig ? [...alt].filter((k) => !jetzt.has(k)).length : 0
  const sortiert = [...gruppen].sort((a, b) => Number(neu.includes(b)) - Number(neu.includes(a)))
  const zeilen = sortiert.slice(0, JE_ISSUE).map((g) => `- ${neu.includes(g) ? '**neu** ' : ''}${g.art}: ${g.beispiel} (${g.anzahl} ×, z. B. ${g.wo})`)
  const text = [
    '### Seite bedienen',
    `${gruppen.length} Art(en) von Funden, ${lauf.funde.length} insgesamt. ${alt ? `Neu seit dem letzten Lauf: +${neu.length} −${weg}.` : 'Erster Lauf, noch kein Vergleich.'}${unvollstaendig ? ' Lauf unvollständig (Zeit aus).' : ''}`,
    ...(lauf.ausgelassenWas ? [`Heute nicht begonnen: ${lauf.ausgelassenWas}.`] : []),
    '',
    ...zeilen,
    ...(gruppen.length > JE_ISSUE ? [`- … und ${gruppen.length - JE_ISSUE} weitere Arten`] : []),
    marke(unvollstaendig && alt ? new Set([...alt, ...jetzt]) : jetzt),
  ].join('\n')
  /* Unvollständig ohne Funde heißt nicht „alles behoben“: Der alte Stand hält das Issue offen. */
  return { text, offen: gruppen.length > 0 || (unvollstaendig && Boolean(alt?.size)) }
}
