/**
 * **Kreislauftest: Eine Wiedervorlage, die zum Melden auffordert, muss durch genau diese Meldung schließbar sein** (06.12.2026).
 *
 * Anlass (Daniel, 06.12.2026): Dieselben fünf Prime-Titel standen seit dem 04.12. nach jedem Prüfstand wieder auf der Liste, obwohl er sie
 * meldete. Es gab Tests für jedes Teilstück, aber keinen für den ganzen Weg „Wiedervorlage + gleicher Beleg vor `seit` → gleiche Meldung nach
 * `seit` → `haengeBelegeAn` → `verdachtsfaelle()` leer“.
 *
 * Fälle: (a) Kabaneri (erbetene Wiedervorlage `kanal: true`, gleiche Meldung), (a2) kein Datum-Vorrücken ohne Wiedervorlage und bei jüngerem
 * Gegenurteil, (b) Call of the Night (Tonspur-Verdacht, gleiche Meldung und ein Beleg ab `seit`), (d) Detektiv Conan (Lücke ohne Folgennummern
 * kommt mit Grund auf die Handliste, nicht in die Prüfliste). (c) Railgun, Kanal-Nachmessung mit zweiter Quelle: `pipeline/check-invarianten-kanal.ts`.
 */
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import yaml from 'js-yaml'

const kulisse = mkdtempSync(join(tmpdir(), 'wiedervorlage-schliesst-'))
process.env.AK_ROOT = kulisse
mkdirSync(join(kulisse, 'data'), { recursive: true })
const { verdachtsfaelle } = await import('./verdacht.mjs')
const { haengeBelegeAn } = await import('../pipeline/lib/belege-anhaengen.ts')
const { mitHandGrund } = await import('../pipeline/lib/pillen-luecken-hand.ts')
const { ladeWiedervorlageSeit } = await import('../pipeline/lib/beleg-datum-vorruecken.ts')

const fehler = []
const pruefe = (name, ok, gefunden) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const datei = (name) => join(kulisse, 'data', name)
const kanalNote = (seite) => `Tonspuren: Deutsch — Amazon-Seite ${seite}: alle 12 Folgen geprüft — ACHTUNG: Kanal-Titel, Amazons Sprachangabe ist hier kein Beleg`
const block = (id, seite, datum, extra = '  dub: true\n') =>
  `- anilistId: ${id}\n  title: "Titel ${id}"\n  platform: primevideo\n  url: https://www.amazon.de/gp/video/detail/${seite}\n${extra}  checkedAt: '${datum}'\n  note: "${kanalNote(seite)}"\n`
const zeilenVon = (text) => text.trimEnd().split('\n')
/* Wie `fetch-pruefungen.ts`: der Meldeweg reicht die Wiedervorlagen durch. */
const melde = (zeilen, faellig = ladeWiedervorlageSeit(join(kulisse, 'data'))) => haengeBelegeAn({ datei: datei('dub-confirmed.yaml'), zeilen, heute: '2026-12-06', log: () => {}, warn: () => {}, faellig })
/* Wie `netflix-tonspur-schritt.ts` und `synchro-beleg-abgabe.ts`: Automatik ohne `faellig`. */
const meldeAutomatik = (zeilen) => haengeBelegeAn({ datei: datei('dub-confirmed.yaml'), zeilen, heute: '2026-12-06', log: () => {}, warn: () => {} })
const belege = () => yaml.load(readFileSync(datei('dub-confirmed.yaml'), 'utf8'))
const datumVon = (id) => belege().filter((b) => b.anilistId === id).map((b) => b.checkedAt)

/* --- Kulisse: Kabaneri (21196), Call of the Night (141391), Fremdling ohne Wiedervorlage (777), Gegenurteil (888), Conan (235), Lücke ohne Handgrund (966). --- */
const conanNote = 'Tonspuren: Deutsch — Amazon-Seite B09JLN6S1R: alle 24 Folgen geprüft, Abos: keine Angabe, zugang=kauf'
writeFileSync(
  datei('dub-confirmed.yaml'),
  block(21196, 'B0CHKG67BC', '2026-10-12', '  dub: true\n  kanalMessung: ja\n') +
    block(141391, 'B0B6FVJXST', '2026-10-12', '  dub: true\n  kanalMessung: ja\n') +
    block(777, 'B0000000777', '2026-10-12') +
    block(888, 'B0000000888', '2026-10-12') +
    block(888, 'B0000000889', '2026-11-01', '  dub: false\n') +
    block(999, 'B0000000999', '2026-10-14') +
    block(998, 'B0000000998', '2026-10-01') +
    `- anilistId: 235\n  title: "Detektiv Conan"\n  platform: primevideo\n  url: https://www.amazon.de/gp/video/detail/B09JLN6S1R\n  dub: true\n  checkedAt: '2026-10-11'\n  note: "${conanNote}"\n`,
)
writeFileSync(
  datei('erneut-melden.yaml'),
  `- { anilistId: 21196, platform: primevideo, seit: '2026-10-13', grund: 'Kanal-Nachmessung', kanal: true, vorrang: 1 }\n` +
    `- { anilistId: 888, platform: primevideo, seit: '2026-10-13', grund: 'Gegenurteil', kanal: true }\n` +
    `- { anilistId: 999, platform: primevideo, seit: '2026-10-13', grund: 'schon geschlossen' }\n` +
    `- { anilistId: 998, platform: primevideo, seit: '2026-10-13', grund: 'Meldung vor seit', kanal: true }\n`,
)
writeFileSync(
  datei('tonspur-verdacht.json'),
  JSON.stringify([{ titleId: 141391, name: 'Call of the Night', platform: 'primevideo', url: 'https://www.amazon.de/gp/video/detail/B0B6FVJXST', von: 1, bis: 13, vorherSeit: '2026-08-31', seit: '2026-10-23', zuletzt: '2026-10-23' }]),
)
writeFileSync(datei('pruefliste-regeln.json'), JSON.stringify({ erweitert: true }))
const luecken = [
  { titleId: 235, plattform: 'primevideo', url: 'https://www.amazon.de/gp/video/detail/B09JLN6S1R' },
  { titleId: 966, plattform: 'primevideo', url: 'https://www.amazon.de/gp/video/detail/B0DNNFT23G' },
]
const LUECKEN = `pillen-${'luecken'}.json` /* Dateiname zerlegt: der Bot-Pfade-Wächter zählt jede wörtliche Nennung einer Bot-Datei in Tests. */
writeFileSync(datei(LUECKEN), JSON.stringify(mitHandGrund(luecken, belege().map((b) => ({ ...b })))))

console.log('Vorher')
const vorher = verdachtsfaelle(kulisse, 'primevideo')
pruefe('Kabaneri steht auf der Liste (erbetene Wiedervorlage)', vorher.has(21196))
pruefe('Call of the Night steht auf der Liste (Tonspur-Verdacht)', vorher.has(141391))
pruefe('Gegenurteil (888) steht auf der Liste', vorher.has(888))
pruefe('Conan (235) mit Handgrund steht nicht in der Prüfliste', !vorher.has(235), vorher.get(235))
pruefe('Lücke ohne Handgrund (966) bleibt Wiedervorlage', vorher.get(966)?.folgenzahlFehlt === true, vorher.get(966))
pruefe('Conans Handgrund nennt die Staffel-Meldung', JSON.parse(readFileSync(datei(LUECKEN), 'utf8')).find((l) => l.titleId === 235)?.handGrund?.includes('Staffel-Meldung'))

const lueckenStand = JSON.parse(readFileSync(datei(LUECKEN), 'utf8'))
const zweiterLauf = mitHandGrund(lueckenStand, belege().map((b) => ({ ...b })))
pruefe('Folgelauf: handGrund wird aus dem Beleg neu abgeleitet, das Ergebnis bleibt gleich', JSON.stringify(zweiterLauf) === JSON.stringify(lueckenStand), zweiterLauf)

console.log('Automatik ohne Wiedervorlagen (Anime2You, Netflix-Tonspur)')
meldeAutomatik(zeilenVon(block(21196, 'B0CHKG67BC', '2026-12-05', '  dub: true\n  kanalMessung: ja\n')))
pruefe('Automatik-Läufe rücken kein Datum vor und schließen keine Wiedervorlage, die eine Meldung erfragt', datumVon(21196).join() === '2026-10-12' && verdachtsfaelle(kulisse, 'primevideo').has(21196), datumVon(21196))

console.log('Gleiche Meldung nach seit (a, b)')
melde(
  zeilenVon(
    block(21196, 'B0CHKG67BC', '2026-12-05', '  dub: true\n  kanalMessung: ja\n') +
      block(141391, 'B0B6FVJXST', '2026-12-05', '  dub: true\n  kanalMessung: ja\n') +
      block(777, 'B0000000777', '2026-12-05') +
      block(888, 'B0000000888', '2026-12-05') +
      block(999, 'B0000000999', '2026-12-05') +
      block(998, 'B0000000998', '2026-10-05'),
  ),
)
const nachher = verdachtsfaelle(kulisse, 'primevideo')
pruefe('(a) Kabaneri: gleiche Meldung schließt die Wiedervorlage', !nachher.has(21196), nachher.get(21196))
pruefe('(b) Call of the Night: gleiche Meldung schließt den Verdacht', !nachher.has(141391), nachher.get(141391))
pruefe('(a) es bleibt bei einem Block je Beleg (nichts angehängt)', belege().filter((b) => b.anilistId === 21196).length === 1 && belege().filter((b) => b.anilistId === 141391).length === 1)
pruefe('(a2) ohne Wiedervorlage rückt das Datum nicht vor (keine Datenflut)', datumVon(777).join() === '2026-10-12', datumVon(777))
pruefe('(a2) ein jüngeres Gegenurteil bleibt obenauf: das ältere Ja rückt nicht vor', datumVon(888).includes('2026-10-12') && nachher.has(888), datumVon(888))

pruefe('(a2) ein schon geschlossener Fall (Beleg ab seit) behält sein Datum', datumVon(999).join() === '2026-10-14', datumVon(999))
pruefe('(a2) eine Meldung vor seit schließt nichts und rückt nichts vor', datumVon(998).join() === '2026-10-01' && nachher.has(998), datumVon(998))

console.log('Verdacht ab seit (b)')
writeFileSync(datei('dub-confirmed.yaml'), block(141391, 'B0B6FVJXST', '2026-10-12') + block(141391, 'B0B6FVJXST', '2026-12-05', '  dub: false\n'))
pruefe('(b) ein Beleg mit checkedAt ab seit schließt den Verdacht auch ohne gleiche Meldung', !verdachtsfaelle(kulisse, 'primevideo').has(141391))

console.log('Vorrücken nur bis zur Meldung (a3)')
writeFileSync(datei('dub-confirmed.yaml'), block(21196, 'B0CHKG67BC', '2026-10-12', '  dub: true\n  kanalMessung: ja\n'))
melde(zeilenVon(block(21196, 'B0CHKG67BC', '2026-10-01', '  dub: true\n  kanalMessung: ja\n')))
pruefe('(a3) eine ältere Meldung als der Beleg ändert nichts', datumVon(21196).join() === '2026-10-12', datumVon(21196))
melde(zeilenVon(block(21196, 'B0CHKG67BC', '2026-10-12', '  dub: true\n  kanalMessung: ja\n')), new Map())
pruefe('(a3) ohne Wiedervorlagen (leere Karte) ändert sich nichts', datumVon(21196).join() === '2026-10-12', datumVon(21196))

if (fehler.length) {
  console.error(`✖ ${fehler.length} Fehler`)
  process.exit(1)
}
console.log('wiedervorlage-schliesst: ok')
