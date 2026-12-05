/**
 * Die Pille „Suchadressen“ trägt genau die Suchen, die die Erweiterung vorlegt (05.12.2026).
 * Kulisse: 19 geprüfte Termin-Suchen (die Erweiterung lässt sie aus) + 1 ungeprüfte (sie legt sie vor).
 * Aufruf: `node tools/pruefstand-suchadressen.test.mjs`
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { suchadressenFuerPille } from './pruefstand-suchadressen.mjs'

let fehler = 0
const pruefe = (ok, text, info) => {
  console.log(`  ${ok ? 'ok  ' : 'FEHL'} ${text}`)
  if (!ok) {
    fehler++
    if (info !== undefined) console.log('      ', JSON.stringify(info).slice(0, 400))
  }
}
const adresse = (n) => `https://www.amazon.de/s?k=Titel%20${n}&i=instant-video`
const eintrag = (n, plattform = 'primevideo') => ({ id: n, titel: `Titel ${n}`, plattform, url: adresse(n), termin: true })
const abgelegt = Array.from({ length: 20 }, (_, i) => eintrag(i + 1))
const vorgelegt = [adresse(20)]

/* Rechenregel. */
const f = suchadressenFuerPille(abgelegt, vorgelegt)
pruefe(f.ziele.length === 1 && f.ziele[0].url === adresse(20) && f.ungeklaert === 19, '19 geprüfte fallen weg, 1 bleibt, 19 ungeklärt', f)
const g = suchadressenFuerPille([...abgelegt.slice(0, 2), eintrag(99, 'crunchyroll')], [])
pruefe(g.ziele.length === 1 && g.ziele[0].url === adresse(99) && g.ungeklaert === 2, 'andere Plattformen bleiben unverändert', g)

const h = suchadressenFuerPille(abgelegt, null)
pruefe(h.ziele.length === 20 && h.ungeklaert === 0, 'Liste nicht lesbar (null): nichts still verworfen', h)

/* Erzeuger im Wegwerf-Ordner: Prüfstand-Anbieter und Erweiterungsliste tragen dieselbe Menge. */
const wurzel = mkdtempSync(join(tmpdir(), 'suchadressen-pille-'))
const schreibe = (pfad, inhalt) => {
  mkdirSync(join(wurzel, pfad, '..'), { recursive: true })
  writeFileSync(join(wurzel, pfad), typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt))
}
try {
  schreibe('public/data/titles.json', [])
  schreibe('public/data/cartoons.json', [])
  schreibe('public/data/releases.json', [])
  schreibe('data/anbieter-staffeln.json', {})
  schreibe('data/link-check.json', {})
  schreibe('data/pruefliste-regeln.json', { erweitert: true })
  schreibe('data/anisearch.json', {})
  schreibe('data/justwatch-audio.json', {})
  schreibe('data/dub-confirmed.yaml', '[]\n')
  schreibe('data/suchadressen-offen.json', abgelegt)
  const liste = { [adresse(20)]: { titel: 'Titel 20', id: 20 } }
  schreibe('extension/offene-amazon-suche.js', 'globalThis.AK_PRIME_SUCHE = ' + JSON.stringify(liste) + '\n')
  const lauf = spawnSync(process.execPath, [fileURLToPath(new URL('./pruefstand.mjs', import.meta.url))], {
    env: { ...process.env, AK_ROOT: wurzel },
    encoding: 'utf8',
    timeout: 60000,
  })
  pruefe(lauf.status === 0, 'Prüfstand endet mit Exit 0', lauf.stderr.slice(0, 300))
  const stand = JSON.parse(readFileSync(join(wurzel, 'public/data/pruefstand.json'), 'utf8'))
  const such = stand.anbieter.find((a) => a.plattform === 'suchadressen')
  const pille = such?.ziele.map((z) => z.url).sort() ?? []
  pruefe(such?.gesamt === 1 && such.offen === 1 && such.ungeklaert === 19, 'Anbieter „suchadressen“ trägt 1, ungeklaert 19', such)
  pruefe(JSON.stringify(pille) === JSON.stringify(Object.keys(liste).sort()), 'Menge der Pille = Menge der Erweiterungsliste', pille)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
if (fehler) {
  console.log(`  ✖ ${fehler} Fehler`)
  process.exit(1)
}
console.log('  ✓ Pille Suchadressen = Erweiterungsliste')
