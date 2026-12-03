/**
 * Zusicherungen zum Hinweis am Abzeichen „✓ Deutsch“ und zu den Bereichsköpfen (Daniel, 03.12.2026). Aufruf: `npm run check:logic`.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { belegText } from '../web/src/components/detail/beleg-text.ts'
import { BereichKopf } from '../web/src/components/detail/bereich-kopf.tsx'
import { DubStatus } from '../web/src/components/detail/pille.tsx'
import { TEXTE_ZEILEN } from '../web/src/lib/i18n-zeilen.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}
const t = (k: string, v?: Record<string, string | number>) => (TEXTE_ZEILEN[k as keyof typeof TEXTE_ZEILEN] ?? k).replace('{datum}', String(v?.datum ?? ''))

console.log('\nHinweis am Abzeichen:')
pruefe('belegt ohne Herkunft: allgemeiner Satz', belegText('belegt', undefined, t) === t('detail.belegDeutsch'))
pruefe('Handbeleg: nennt den Handbeleg', belegText('belegt', { herkunft: 'handbeleg' }, t).includes('Handbeleg'))
pruefe('andere Herkunft behauptet keinen Handbeleg', !belegText('belegt', { herkunft: 'justwatch' }, t).startsWith('Deutsche Synchro belegt per Handbeleg'))
const jw = belegText('jwDeutsch', { stand: '2026-11-20' }, t)
pruefe('JustWatch: Quelle und Stand genannt', jw.includes('JustWatch') && jw.includes('2026-11-20'), jw)

console.log('\nAbzeichen im Markup:')
const blase = (art: Parameters<typeof DubStatus>[0]['art']) => renderToStaticMarkup(createElement(DubStatus, { art }))
pruefe('✓ Deutsch ist fokussierbar (Tooltip-Anker, tabindex 0)', /tabindex="0"[^>]*>✓ Deutsch/.test(blase('belegt')), blase('belegt'))
pruefe('jwDeutsch ebenso', /tabindex="0"[^>]*>✓ Deutsch/.test(blase('jwDeutsch')))
pruefe('„laut JustWatch“ bleibt ohne Hinweis (Legende erklärt es)', !blase('justwatch').includes('tabindex'))
pruefe('Text im Abzeichen unverändert', blase('belegt').replace(/<[^>]+>/g, '').startsWith('✓ Deutsch'))

console.log('\nBereichsköpfe:')
const kopf = (g: Parameters<typeof BereichKopf>[0]['gruppe']) => renderToStaticMarkup(createElement(BereichKopf, { gruppe: g, text: 'X' }))
const klassen = (['abo', 'kauf', 'tv', 'unbekannt', 'offen'] as const).map((g) => [g, kopf(g)] as const)
for (const [g, h] of klassen) pruefe(`${g}: Zeichen (SVG, aria-hidden) und Text`, h.includes('<svg') && h.includes('aria-hidden="true"') && h.endsWith('X</span>'))
pruefe('jede Zeichnung ist eigen', new Set(klassen.map(([, h]) => h.match(/<svg.*<\/svg>/)![0])).size === 5)
pruefe('Kauf: Münze (Kreis mit Euro-Strich) und Warnungs-Farbe', kopf('kauf').includes('bg-ak-warnung-grund') && kopf('kauf').includes('M14.8 9.3'))
pruefe('Abo blau, TV eigene Rolle', kopf('abo').includes('bg-ak-info-grund') && kopf('tv').includes('bg-ak-tv/10'))
pruefe('nur ak-Rollen, keine alten Farbklassen', klassen.every(([, h]) => !/(?:bg|text|ring)-(?:red|green|blue|amber|yellow|orange|zinc|slate|gray|neutral|white|black)\b/.test(h)))

if (verletzt) {
  console.error(`\n✖ ${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\n✓ Beleg-Abzeichen und Bereichsköpfe: Zusicherungen ok')
