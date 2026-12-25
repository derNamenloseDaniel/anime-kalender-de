/**
 * Urteil über einen Lauf von tools/leistung-messen.mjs für die Wiederholung in tools/leistung-messen.test.mjs (Lehre N-251, 12.12.2026):
 * Ein ausgelasteter CI-Rechner liefert gelegentlich einen Lauf OHNE Trace-Ereignisse („lange Tasks 0, Summe 0, max 0“, Lauf 48932209752).
 * Ein Lauf gilt deshalb erst als gelungen, wenn das Zeitverhältnis (Handy-Summe > 2 × Desktop-Summe) UND die langen Tasks beider Zeilen
 * passen (Anzahl ≥ 1, größter ≥ 25 ms, Summe ≥ größter). Eine echte Panne (in allen Versuchen keine langen Tasks) bleibt rot.
 *
 * `m` ist ein gelesener Lauf: `{ r: { code }, desktop, handy }`; `desktop`/`handy` sind die Treffer des Zeilenmusters
 * (Index 6 = Summe in ms, 5 = Anzahl, 7 = größter Task) oder null.
 */
import { ersterGelungener } from './zeit-wiederholung.mjs'

export const MIN_TASK_MS = 25

/** Lange Tasks einer Zeile stimmen: mindestens einer, der größte ≥ 25 ms, Summe nicht kleiner als der größte. */
export function langeTasksOk(z) {
  if (!z) return false
  const [anzahl, summe, max] = [Number(z[5]), Number(z[6]), Number(z[7])]
  return anzahl >= 1 && max >= MIN_TASK_MS && summe >= max
}

/** Handy-Summe mehr als doppelt so lang wie die am Desktop (4× CPU-Drosselung). */
export function verhaeltnisOk(m) {
  return Boolean(m.r.code === 0 && m.desktop && m.handy && Number(m.handy[6]) > 2 * Number(m.desktop[6]))
}

/** Lauf gelungen: Verhältnis und lange Tasks beider Zeilen. */
export function laufGelungen(m) {
  return verhaeltnisOk(m) && langeTasksOk(m.desktop) && langeTasksOk(m.handy)
}

/** Pause zwischen den Versuchen (N-324): eine Lastspitze auf dem CI-Rechner soll abklingen, bevor neu gemessen wird. */
export const PAUSE_MS = 3000

/**
 * Desktop-Summe der Fixture-Aufgabe in leistung-messen.test.mjs liegt unbelastet bei 126-152 ms; deutlich darüber (Lauf 50287354511: 323 ms bei
 * Handy 64 ms) hat der Runner den Lauf gestreckt: kein Befund über die Drosselung. 230 ms = 1,5 × die gemessene Obergrenze; eine wirkungslose
 * Drossel zeigt Handy ≈ Desktop ≈ 140 ms und bleibt darunter, also rot.
 */
export const DESKTOP_BELASTET_AB = 230

/** Lauf mit gestrecktem Desktop (Runner-Last): Werkzeug endete mit 0, Desktop-Summe über DESKTOP_BELASTET_AB. */
export function desktopBelastet(m) {
  return Boolean(m.r.code === 0 && m.desktop && m.handy && Number(m.desktop[6]) > DESKTOP_BELASTET_AB)
}

/**
 * Wiederholt die Messung `messe` (bis VERSUCHE-mal, mit Pause), bis `laufGelungen` zutrifft; der Aufrufer in tools/leistung-messen.test.mjs ruft nur diese Funktion.
 * `nichtMessbar`: nicht gelungen, aber JEDER Versuch mit gestrecktem Desktop (`desktopBelastet`, Lauf 50287354511): kein Befund über die Seite.
 * „lange Tasks 0“ ist kein Messausfall mehr (25.12.2026): das Werkzeug holt die Einträge selbst ab; null Tasks in allen Versuchen heißt
 * kein Beobachter oder keine Arbeit und bleibt rot. Ein Verhältnis unter 2 bleibt ebenfalls rot.
 */
export function messeLeistung(messe, pauseMs = PAUSE_MS, schlafe) {
  const e = ersterGelungener(messe, laufGelungen, undefined, pauseMs, schlafe)
  return { ...e, nichtMessbar: !e.gelungen && e.alle.every(desktopBelastet) }
}

/**
 * Namen der Zeilen, die ein Werkzeug als „ZU LANGSAM“ meldet (`zeilen`: Name → { langsam }, so liest tools/ladezeiten-messen.test.mjs die Tabelle).
 * Eine Quelle für die Zusicherung (welche Zeile reißt) und für das Gelingen-Prädikat der Wiederholung.
 */
export function langsameNamen(zeilen) {
  return Object.entries(zeilen).filter(([, z]) => z.langsam).map(([n]) => n)
}

/** Lauf gelungen, wenn das Werkzeug mit `code` endet und allein die Zeile `name` zu langsam ist (Last kann eine zweite Zeile über ihre Grenze schieben). */
export function nurDieseLangsam(l, zeilen, code, name) {
  return l.code === code && langsameNamen(zeilen).join() === name
}

/** Alle Versuche als Text, eine Zeile je Versuch, für das Log eines roten Laufs: Exit-Code und beide Messzeilen bzw. die ganze Ausgabe. */
export function versucheText(alle) {
  return alle.map((m, i) => `Versuch ${i + 1}/${alle.length}: Exit ${m.r.code} · ${String(m.r.aus ?? '').trim().split('\n').join(' ¦ ')}`).join('\n')
}
