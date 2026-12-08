/**
 * **Eine Meldung an der älteren von zwei Adressen schließt die Wiedervorlage** (07.12.2026).
 *
 * Anlass (Daniel, 07.12.2026, 4.32.267): Call of the Night stand zweimal auf der Prime-Liste (`B0B6FVJXST`, `0HGZCX1WR9YH6FJX0HXEO8182Y`),
 * beide Adressen zeigen dieselbe Seite (dieselbe gti in den Belegen). Der Tonspur-Verdacht (`seit` 2026-10-23) schließt erst mit einem Beleg ab
 * `seit`. Die Belege: `B0B6FVJXST` vom 12.10., die zweite Adresse vom 13.10., beide „Deutsch“. Eine Meldung an `B0B6FVJXST` wiederholt den
 * Block vom 12.10. bis aufs Datum; `rueckeDatumVor()` rückte bis dahin nur den jüngsten Beleg des Titels vor — der vom 12.10. ist es nicht, also
 * blieb der Verdacht nach jeder Meldung offen. Der Kreislauftest `wiedervorlage-schliesst.test.mjs` hatte nur eine Adresse.
 *
 * Fälle: (a) Meldung an der älteren Adresse, jüngerer Beleg mit gleichem Urteil: schließt; (b) jüngerer Beleg mit anderem Urteil: rückt nicht vor
 * (der Schutz bleibt); (c) jüngerer Beleg mit gleichem Urteil, aber anderen Folgenbereichen: rückt nicht vor.
 */
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import yaml from 'js-yaml'

const kulisse = mkdtempSync(join(tmpdir(), 'wiedervorlage-zwei-adressen-'))
process.env.AK_ROOT = kulisse
mkdirSync(join(kulisse, 'data'), { recursive: true })
const { verdachtsfaelle } = await import('./verdacht.mjs')
const { haengeBelegeAn } = await import('../pipeline/lib/belege-anhaengen.ts')

const fehler = []
const pruefe = (name, ok, gefunden) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const datei = (name) => join(kulisse, 'data', name)
const GTI = 'amzn1.dv.gti.271e53da-023c-4e5c-8eac-f0c3be87672a'
const block = (id, seite, datum, extra = '  dub: true\n  kanalMessung: ja\n') =>
  `- anilistId: ${id}\n  title: "Titel ${id}"\n  platform: primevideo\n  url: https://www.amazon.de/gp/video/detail/${seite}\n${extra}` +
  `  checkedAt: '${datum}'\n  note: "Tonspuren: Deutsch, 日本語 — Amazon-Seite ${seite}: alle 13 Folgen geprüft, gti=${GTI}"\n`
const zeilenVon = (text) => text.trimEnd().split('\n')
const melde = (zeilen) => haengeBelegeAn({ datei: datei('dub-confirmed.yaml'), zeilen, heute: '2026-12-08', log: () => {}, warn: () => {} })
const belege = () => yaml.load(readFileSync(datei('dub-confirmed.yaml'), 'utf8'))
const datumAn = (id, seite) => belege().filter((b) => b.anilistId === id && b.url.endsWith(seite)).map((b) => b.checkedAt)
const verdacht = (id, seit) => ({ titleId: id, name: `Titel ${id}`, platform: 'primevideo', url: 'x', von: 1, bis: 13, vorherSeit: '2026-08-31', seit, zuletzt: seit })

const ALT = 'B0B6FVJXST'
const NEU = '0HGZCX1WR9YH6FJX0HXEO8182Y'
const bereiche = '  dub: true\n  dubRanges:\n    - { from: 1, to: 6, dub: true }\n    - { from: 7, to: 13, dub: false }\n'
writeFileSync(
  datei('dub-confirmed.yaml'),
  /* (a) Call of the Night, wie in data/dub-confirmed.yaml: ältere Adresse 12.10., zweite Adresse 13.10., beide Deutsch */
  block(141391, ALT, '2026-10-12') +
    block(141391, NEU, '2026-10-13') +
    /* (b) jüngerer Beleg an der zweiten Adresse sagt „kein Deutsch“ */
    block(501, ALT, '2026-10-12') +
    block(501, NEU, '2026-10-13', '  dub: false\n') +
    /* (c) jüngerer Beleg sagt Deutsch, aber nur Folgen 1–6 */
    block(502, ALT, '2026-10-12', '  dub: true\n') +
    block(502, NEU, '2026-10-13', bereiche),
)
writeFileSync(datei('tonspur-verdacht.json'), JSON.stringify([verdacht(141391, '2026-10-23'), verdacht(501, '2026-10-23'), verdacht(502, '2026-10-23')]))

console.log('Vorher')
const vorher = verdachtsfaelle(kulisse, 'primevideo')
pruefe('Call of the Night steht auf der Liste', vorher.has(141391))

console.log('Gleiche Meldung an der älteren Adresse, nach seit')
melde(zeilenVon(block(141391, ALT, '2026-12-06') + block(501, ALT, '2026-12-06') + block(502, ALT, '2026-12-06', '  dub: true\n')))
const nachher = verdachtsfaelle(kulisse, 'primevideo')
pruefe('(a) Call of the Night: die Meldung an der älteren Adresse schließt den Verdacht', !nachher.has(141391), nachher.get(141391))
pruefe('(a) der Block der älteren Adresse trägt das Meldedatum', datumAn(141391, ALT).join() === '2026-12-06', datumAn(141391, ALT))
pruefe('(a) der Block der zweiten Adresse bleibt unberührt', datumAn(141391, NEU).join() === '2026-10-13', datumAn(141391, NEU))
pruefe('(a) nichts angehängt: zwei Blöcke wie vorher', belege().filter((b) => b.anilistId === 141391).length === 2)
pruefe('(b) jüngeres Gegenurteil: das ältere Ja rückt nicht vor', datumAn(501, ALT).join() === '2026-10-12' && nachher.has(501), datumAn(501, ALT))
pruefe('(c) jüngerer Beleg mit anderen Folgenbereichen: das ältere rückt nicht vor', datumAn(502, ALT).join() === '2026-10-12' && nachher.has(502), datumAn(502, ALT))

if (fehler.length) {
  console.error(`✖ ${fehler.length} Fehler`)
  process.exit(1)
}
console.log('wiedervorlage-zwei-adressen: ok')
