/**
 * Stand der Wochenwache (`tools/wache-woechentlich.mjs`): gegen welchen Commit die Zahlen gezählt sind und wie weit `zug` schon ist.
 *
 * Anlass (N-299, N-301, 12.12.2026): Der Workflow `delta-wache.yml` holt `main`; im Sammelzug landen Änderungen aber zuerst auf `zug`.
 * Die Meldung vom 12.12. 14:33 zählte 17 Detektiv-Funde und 47 offene Sammelartikel-Aussagen, die auf `zug` großenteils schon entschieden waren.
 * Darum nennt die Meldung jetzt beide Commits, und die Funde des Daten-Detektivs werden gegen die Bekannt-Liste der `zug`-Spitze gezählt.
 *
 * `git` ist einspeisbar: Funktion `(args: string[]) => string`, wirft bei Fehler. Alles ist reine Logik, kein Netz außer dem einen `fetch`.
 */

const ISO = /^\d{4}-\d{2}-\d{2}$/

/** Liest Commit von HEAD, die `zug`-Spitze und wie viele Commits `zug` voraus ist; jeder Teil einzeln, ein Fehler macht ihn `null`; im flachen Klon (delta-wache.yml checkt flach aus) fehlen HEAD die Eltern, die Zählung wäre überhöht, dort ist `voraus` immer `null`. */
export function ermittleStand(git, melde = () => {}) {
  const versuche = (args) => {
    try {
      return git(args).trim()
    } catch (e) {
      melde(`Stand: git ${args[0]} nicht lesbar (${String(e.message).split('\n')[0]})`)
      return null
    }
  }
  const haupt = versuche(['rev-parse', '--short=9', 'HEAD'])
  versuche(['fetch', '-q', 'origin', '+zug:refs/remotes/origin/zug'])
  const zug = versuche(['rev-parse', '--short=9', 'origin/zug'])
  const n = zug && versuche(['rev-parse', '--is-shallow-repository']) === 'false' ? Number(versuche(['rev-list', '--count', 'HEAD..origin/zug']) || NaN) : NaN
  return { haupt, zug, voraus: Number.isInteger(n) ? n : null }
}

/** Die eine Zeile für die Meldung. */
export function standText({ haupt, zug, voraus }) {
  if (!haupt) return 'Stand: nicht ermittelbar (kein Git-Stand lesbar)'
  if (!zug) return `Stand: main ${haupt}; zug nicht lesbar, Zahlen können schon Erledigtes enthalten`
  if (voraus === 0) return `Stand: main ${haupt}, zug-Spitze ${zug} (gleich)`
  const wie = voraus === null ? 'ist weiter' : `ist ${voraus} Commits weiter`
  return `Stand: Zahlen aus main ${haupt}, zug-Spitze ${zug} ${wie}; Detektiv-Funde gegen die Bekannt-Liste von zug gezählt, Sammelartikel nur aus main`
}

/** Die Sammelartikel-Zeile der Wochenwache: Zahlen plus Stand in eckigen Klammern. */
export function sammelZeile(neu, offen, standZeile) {
  return `Sammelartikel: ${neu} neue Aussagen, davon ${offen} offen/unklar [${standZeile}]`
}

/** `data/detektiv-bekannt.json` der zug-Spitze oder `null` (nicht lesbar: dann wird nichts herausgefiltert). */
export function bekanntVonZug(git, melde = () => {}) {
  try {
    return JSON.parse(git(['show', 'origin/zug:data/detektiv-bekannt.json']))
  } catch (e) {
    melde(`Stand: Bekannt-Liste von zug nicht lesbar (${String(e.message).split('\n')[0]})`)
    return null
  }
}

function vollstaendig(e) {
  return Boolean(e?.grund?.trim()) && ISO.test(e.geprueft ?? '') && ISO.test(e.ablauf ?? '')
}

/**
 * Zieht von `neu` (neue Schlüssel) und `liste` (Mängel der Bekannt-Liste) ab, was die Bekannt-Liste von `zug` schon entschieden hat:
 * ein neuer Schlüssel, der dort steht, ist nicht neu; ein toter Eintrag, der dort fehlt, ist schon gestrichen;
 * ein abgelaufener oder unvollständiger Eintrag, der dort vollständig und nicht abgelaufen ist (`ablauf` >= `heute`), ist schon erneuert.
 * `bekanntZug` = `null`: unverändert.
 */
export function gegenZug(neu, liste, bekanntZug, heute) {
  if (!bekanntZug) return { neu, liste, abgezogen: 0 }
  const eintrag = (id, schluessel) => bekanntZug[id]?.[schluessel]
  const neuRest = neu.filter((n) => !eintrag(n.id, n.schluessel))
  const listeRest = liste.filter((b) => {
    const e = eintrag(b.id, b.schluessel)
    if (b.art === 'tot') return Boolean(e)
    if (!e) return false
    return !(vollstaendig(e) && e.ablauf >= heute)
  })
  return { neu: neuRest, liste: listeRest, abgezogen: neu.length - neuRest.length + (liste.length - listeRest.length) }
}

/** Heutiges Datum in Berliner Ortszeit als „YYYY-MM-DD“ (wie `todayIso()` in `shared/time.ts`; dieses Skript läuft ohne tsx). */
export function heuteBerlin(jetzt) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(jetzt)
}
