/** Fälle für `tasteZuSprung`: ← → T blättern den Kalender nur ohne Alt, Strg, Befehl, Umschalt und nur in Woche und Monat. */
import { tasteZuSprung, type KalenderTaste } from '../web/src/lib/kalender-tasten.ts'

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

if (verletzt > 0) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\nKalender-Tasten: Sprünge nur ohne Modifikator und nur in Woche und Monat')
