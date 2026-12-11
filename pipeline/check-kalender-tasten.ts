/** Fälle für `tasteZuSprung`: ← → T blättern den Kalender nur ohne Alt, Strg, Befehl, Umschalt und nur in Woche und Monat. */
import { behandleTaste, istEingabeElement, tasteZuSprung, zielDatum, type KalenderTaste } from '../web/src/lib/kalender-tasten.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const ohne = { altKey: false, ctrlKey: false, metaKey: false, shiftKey: false }
const taste = (key: string, mehr: Partial<KalenderTaste> = {}): KalenderTaste => ({ key, ...ohne, ...mehr })
const MODIFIKATOREN = ['altKey', 'ctrlKey', 'metaKey', 'shiftKey'] as const

console.log('Kalender-Tasten: ohne Modifikator')
for (const ansicht of ['woche', 'monat']) {
  pruefe(`${ansicht}: ← springt zurück`, tasteZuSprung(taste('ArrowLeft'), ansicht) === 'zurueck')
  pruefe(`${ansicht}: → springt vor`, tasteZuSprung(taste('ArrowRight'), ansicht) === 'vor')
  pruefe(`${ansicht}: t springt auf heute`, tasteZuSprung(taste('t'), ansicht) === 'heute')
  pruefe(`${ansicht}: T (Feststelltaste, ohne Umschalt) springt auf heute`, tasteZuSprung(taste('T'), ansicht) === 'heute')
  pruefe(`${ansicht}: andere Tasten lösen nichts aus`, ['ArrowUp', 'ArrowDown', 'x', 'Escape', 'Enter', ' ', 'Tab'].every((k) => tasteZuSprung(taste(k), ansicht) === undefined))
}

console.log('Kalender-Tasten: mit Modifikator nie (Alt+← ist „Browser zurück“, Strg+T „neuer Tab“)')
for (const mod of MODIFIKATOREN) {
  for (const key of ['ArrowLeft', 'ArrowRight', 't', 'T']) {
    for (const ansicht of ['woche', 'monat']) {
      const r = tasteZuSprung(taste(key, { [mod]: true }), ansicht)
      pruefe(`${ansicht}: ${mod}+${key} löst nichts aus`, r === undefined, r)
    }
  }
}
pruefe('Alle vier Modifikatoren zugleich: nichts', tasteZuSprung(taste('ArrowLeft', { altKey: true, ctrlKey: true, metaKey: true, shiftKey: true }), 'woche') === undefined)
pruefe('Zwei Modifikatoren (Strg+Umschalt+T): nichts', tasteZuSprung(taste('T', { ctrlKey: true, shiftKey: true }), 'monat') === undefined)

console.log('Kalender-Tasten: andere Ansichten')
for (const ansicht of ['liste', 'detail', 'entdecken', 'meine-woche', '', 'Woche']) {
  for (const key of ['ArrowLeft', 'ArrowRight', 't']) {
    pruefe(`Ansicht „${ansicht}“: ${key} löst nichts aus`, tasteZuSprung(taste(key), ansicht) === undefined)
  }
}

console.log('Kalender-Tasten: Sprung zum neuen Datum')
// 2026-03-31 im Monat: ein Monat zurück ist der 28.02. (kürzerer Vormonat), vor der 30.04.; Woche: genau 7 Tage
const HEUTE = '2026-12-01'
const dz = (s: Parameters<typeof zielDatum>[0], a: string, d: string): string | undefined => zielDatum(s, a, d, HEUTE)
pruefe('Woche: zurück = 7 Tage vorher', dz('zurueck', 'woche', '2026-03-15') === '2026-03-08', dz('zurueck', 'woche', '2026-03-15'))
pruefe('Woche: vor = 7 Tage später', dz('vor', 'woche', '2026-03-15') === '2026-03-22', dz('vor', 'woche', '2026-03-15'))
pruefe('Woche: über die Monatsgrenze', dz('vor', 'woche', '2026-03-29') === '2026-04-05' && dz('zurueck', 'woche', '2026-03-03') === '2026-02-24')
pruefe('Monat: zurück = ein Monat vorher (28.02. statt 31.02.)', dz('zurueck', 'monat', '2026-03-31') === '2026-02-28', dz('zurueck', 'monat', '2026-03-31'))
pruefe('Monat: vor = ein Monat später (30.04. statt 31.04.)', dz('vor', 'monat', '2026-03-31') === '2026-04-30', dz('vor', 'monat', '2026-03-31'))
pruefe('Monat: über den Jahreswechsel', dz('vor', 'monat', '2026-12-15') === '2027-01-15' && dz('zurueck', 'monat', '2026-01-15') === '2025-12-15')
for (const ansicht of ['woche', 'monat']) {
  pruefe(`${ansicht}: heute springt auf das übergebene heutige Datum`, dz('heute', ansicht, '2026-03-15') === HEUTE, dz('heute', ansicht, '2026-03-15'))
  pruefe(`${ansicht}: ohne Sprung bleibt alles unverändert (kein Datum, nichts tun)`, dz(undefined, ansicht, '2026-03-15') === undefined, dz(undefined, ansicht, '2026-03-15'))
}
pruefe('Kette Taste → Datum: Alt+← in der Woche ändert nichts', zielDatum(tasteZuSprung(taste('ArrowLeft', { altKey: true }), 'woche'), 'woche', '2026-03-15', HEUTE) === undefined)
pruefe('Kette Taste → Datum: → im Monat', zielDatum(tasteZuSprung(taste('ArrowRight'), 'monat'), 'monat', '2026-03-31', HEUTE) === '2026-04-30')

console.log('Kalender-Tasten: behandleTaste mit Navigate-Spion (ganze Kette bis navigate)')
type Route = { view: string; date: string; title?: number }
function lauf(e: KalenderTaste, aktivTag: string | undefined, route: Route): Array<{ date: string }> {
  const aufrufe: Array<{ date: string }> = []
  behandleTaste(e, aktivTag, route, HEUTE, (z) => aufrufe.push(z))
  return aufrufe
}
const woche: Route = { view: 'woche', date: '2026-03-15' }
const monat: Route = { view: 'monat', date: '2026-03-31' }
const einmal = (a: Array<{ date: string }>, datum: string): boolean => a.length === 1 && a[0].date === datum
const w1 = lauf(taste('ArrowRight'), 'BODY', woche)
pruefe('Woche: → ruft navigate genau einmal mit +7 Tagen', einmal(w1, '2026-03-22'), w1)
const w2 = lauf(taste('ArrowLeft'), undefined, woche)
pruefe('Woche: ← ohne fokussiertes Element: navigate einmal mit -7 Tagen', einmal(w2, '2026-03-08'), w2)
const m1 = lauf(taste('ArrowRight'), 'BUTTON', monat)
pruefe('Monat: → ruft navigate einmal mit +1 Monat', einmal(m1, '2026-04-30'), m1)
const h1 = lauf(taste('t'), 'DIV', woche)
pruefe('t: navigate einmal mit dem übergebenen heutigen Datum', einmal(h1, HEUTE), h1)
for (const tag of ['INPUT', 'TEXTAREA', 'SELECT', 'input', 'Textarea']) {
  for (const key of ['ArrowLeft', 'ArrowRight', 't']) {
    const r = lauf(taste(key), tag, woche)
    pruefe(`Fokus auf ${tag}: ${key} ruft navigate nie`, r.length === 0, r)
  }
}
for (const tag of ['INPUT', 'TEXTAREA', 'SELECT']) pruefe(`istEingabeElement(${tag})`, istEingabeElement(tag))
for (const tag of ['BUTTON', 'A', 'BODY', 'DIV', 'INPUTX', '', undefined]) pruefe(`istEingabeElement(${String(tag)}) ist falsch`, !istEingabeElement(tag))
for (const key of ['ArrowLeft', 'ArrowRight', 't']) {
  const r = lauf(taste(key), 'BODY', { ...woche, title: 4711 })
  pruefe(`Titel offen (route.title gesetzt): ${key} ruft navigate nie`, r.length === 0, r)
}
for (const key of ['ArrowUp', 'x', 'Escape', 'Enter']) {
  const r = lauf(taste(key), 'BODY', woche)
  pruefe(`Taste ${key} ohne Sprung: navigate nie`, r.length === 0, r)
}
const l1 = lauf(taste('ArrowRight'), 'BODY', { view: 'liste', date: '2026-03-15' })
pruefe('Andere Ansicht: navigate nie', l1.length === 0, l1)
const a1 = lauf(taste('ArrowRight', { altKey: true }), 'BODY', woche)
pruefe('Alt+→: navigate nie', a1.length === 0, a1)

if (verletzt > 0) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\nKalender-Tasten: Sprünge nur ohne Modifikator und nur in Woche und Monat')
