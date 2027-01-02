/**
 * Zusicherung am Bestand: **Keine Adresse aus `data/netflix-fremde-meldungen.json` steckt neu in der Staffelliste oder in einem
 * Netflix-Handbeleg** (13.12.2026, Anlass Tougen Anki 177474: Adresse 81969861 stand in der Sperrliste und trug trotzdem Staffelzahlen
 * und einen Beleg). Bekannte Altfälle stehen mit Grund in `BEKANNT` (`pipeline/lib/netflix-fremde-genutzt.ts`) und sind nicht rot;
 * ein Eintrag ohne Fund ist eine Warnung (streichen). Betroffene Titel (Beleg-Kennung oder Netflix-Weg an der Adresse) meldet `melde`.
 * Liest `public/data/titles.json` und gehört deshalb in `check:bestand`; die Fälle mit Kulisse stehen in `check-netflix-fremde-genutzt.ts`.
 */
import { readFileSync } from 'node:fs'
import { BEKANNT, ladeGenutzteFremde, netflixAdresse, teileFunde } from './lib/netflix-fremde-genutzt.ts'
import { meldeVerletzte } from './lib/quarantaene.ts'

type Titel = { id: number; streams?: { url?: string }[] }
const titel = JSON.parse(readFileSync('public/data/titles.json', 'utf8')) as Titel[]
const funde = ladeGenutzteFremde()
const { neu, veraltet } = teileFunde(funde)
const betroffen = new Set(neu.flatMap((f) => f.belege))
const neueAdressen = new Set(neu.map((f) => f.adresse))
meldeVerletzte(
  titel,
  'netflix-fremde-genutzt',
  'Adresse der Sperrliste netflix-fremde-meldungen.json steckt in Staffelliste oder Handbeleg',
  (t) => betroffen.has(t.id) || (t.streams ?? []).some((s) => neueAdressen.has(netflixAdresse(s.url) ?? '')),
)
for (const a of veraltet) console.log(`⚠ WARNUNG netflix-fremde-genutzt: BEKANNT enthält ${a} ohne Fund (Eintrag streichen, Datei pipeline/lib/netflix-fremde-genutzt.ts)`)

const offen = neu.map((f) => `${f.adresse} (richtig ${f.richtig}; Staffelliste ${f.staffelliste ? 'ja' : 'nein'}; Belege ${f.belege.join(', ') || 'keine'})`)
if (offen.length) {
  console.error(`✖ Adresse der Sperrliste in Staffelliste oder Handbeleg genutzt, nicht in BEKANNT: ${offen.join('; ')}`)
  console.log(`VERSTÖSSE: ${offen.length}`)
  process.exit(1)
}
console.log(`check-netflix-fremde-genutzt-bestand: ${funde.length} genutzte Sperrlisten-Adressen, ${Object.keys(BEKANNT).length - veraltet.length} bekannt, die übrigen eigene Seiten (EIGENE).`)
console.log('VERSTÖSSE: 0')
