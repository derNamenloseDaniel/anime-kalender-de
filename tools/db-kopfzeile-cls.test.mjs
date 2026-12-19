/**
 * Quelltext-Test zu web/src/components/db-kopfzeile.tsx: Der Ladehinweis „Wird geladen …“ neben den Schaltern der Datenbank darf nie
 * umbrechen. Im schmalen Handy-Streifen stand er sonst Wort für Wort untereinander (121 px) und hob Reihe und Raster um 75 px,
 * sobald die Liste da war (CLS 0,065 auf der Titel-Seite, N-633). Aufruf: node tools/db-kopfzeile-cls.test.mjs
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'

/** Klassen des Ladehinweis-Spans (der Span mit `db.withoutDubLoading`) oder null. */
export function ladehinweisKlassen(quelltext) {
  const m = /<span className="([^"]*)">\{t\('db\.withoutDubLoading'\)\}<\/span>/.exec(quelltext)
  return m ? m[1].split(/\s+/) : null
}

/** Fehlende Klassen, die die Reihe in einer Zeile halten. */
export function fehlendeKlassen(klassen) {
  if (!klassen) return ['Span nicht gefunden']
  return ['whitespace-nowrap', 'shrink-0'].filter((k) => !klassen.includes(k))
}

assert.deepEqual(fehlendeKlassen(ladehinweisKlassen(`<span className="text-[11px]">{t('db.withoutDubLoading')}</span>`)), ['whitespace-nowrap', 'shrink-0'])
assert.deepEqual(fehlendeKlassen(ladehinweisKlassen(`<span className="shrink-0 whitespace-nowrap">{t('db.withoutDubLoading')}</span>`)), [])
assert.deepEqual(fehlendeKlassen(null), ['Span nicht gefunden'])

const quelle = readFileSync(path.join(import.meta.dirname, '..', 'web', 'src', 'components', 'db-kopfzeile.tsx'), 'utf8')
assert.deepEqual(fehlendeKlassen(ladehinweisKlassen(quelle)), [], 'Ladehinweis der Datenbank-Schalter muss einzeilig bleiben (kein Layout-Sprung)')
console.log('db-kopfzeile-cls: ok')
