/**
 * Suchauftrag „Fischen Impossible: Eine tierische Rettungsaktion“ (PR 2557, 3 Karten, 2 erkannt; nachgerechnet 18.12.2026).
 *
 * Die dritte Karte heißt bei Prime „Fischen Impossible Uncut [dt./OV]“ (`prime-fassungen-kauf.fixture.json`, B01MSMV5MA).
 * `ohneBeiwerk` strich die Klammer, das nackte „Uncut“ blieb stehen; der Kopf vor dem Doppelpunkt („fischenimpossible“) passte
 * damit nur auf die beiden anderen Karten, und `genauZeigen` bot nur sie zur Auswahl an.
 */
const { readFileSync } = require('node:fs')
const vm = require('node:vm')

vm.runInThisContext(readFileSync(__dirname + '/prime-treffer-kopf.js', 'utf8'))
vm.runInThisContext(readFileSync(__dirname + '/prime-titel-abgleich.js', 'utf8'))
const { beurteileTreffer } = globalThis.akPrimeTitelAbgleich

const fehler = []
function pruefe(name, bedingung, gefunden) {
  if (bedingung) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const fixture = JSON.parse(readFileSync(__dirname + '/prime-fassungen-kauf.fixture.json', 'utf8'))
const uncut = JSON.stringify(fixture).match(/"title":"(Fischen Impossible Uncut[^"]*)"/)?.[1]
pruefe('die Fixture führt die Uncut-Karte unter ihrem echten Namen', uncut === 'Fischen Impossible Uncut [dt./OV]', uncut)

const karte = (titel, typ = 'Movie') => ({ titel, typ })
const titel = 'Fischen Impossible: Eine tierische Rettungsaktion'
const suchUrl = 'https://www.amazon.de/s?k=' + encodeURIComponent(titel) + '&i=instant-video'
{
  const b = beurteileTreffer({ titel, folgen: 1, suchUrl }, { treffer: [karte('Fischen Impossible'), karte('Fischen Impossible [dt./OV]'), karte(uncut)], gesehen: 3 })
  const namen = (b.namensgleich ?? []).map((t) => t.titel)
  pruefe('alle drei Fassungen gelten als Namenstreffer', b.art === 'genau' && namen.length === 3 && namen.includes(uncut), { art: b.art, namen })
}

/* Gegenproben: das Wort „Uncut“ macht keinen anderen Titel passend. */
{
  const b = beurteileTreffer({ titel: 'Gundam: Iron-Blooded Orphans', folgen: 25 }, { treffer: [karte('Gundam Uncut', 'TV Show')], gesehen: 1 })
  pruefe('„Gundam Uncut“ ist nicht „Gundam: Iron-Blooded Orphans“', b.art !== 'genau', b.art)
}
{
  const b = beurteileTreffer({ titel: 'Uncut Gems', folgen: 1 }, { treffer: [karte('Uncut Gems')], gesehen: 1 })
  pruefe('ein Titel, der mit „Uncut“ beginnt, bleibt genau', b.art === 'genau', b.art)
}

if (fehler.length) {
  console.error(`✖ ${fehler.length} Fehler`)
  process.exit(1)
}
console.log('prime-titel-uncut: ok')
