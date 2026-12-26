/**
 * **Eine Wiedervorlage ist offen, auch wenn jede Folge schon einmal gemeldet wurde.**
 *
 * Daniel am 23.09.2026, nach dem ersten Durchgang über die fünfzehn neu aufgelegten Titel:
 * „ich hab nur gesehen wie es von titel zu titel gesprungen ist, der player wurde nie
 * geöffnet … ich glaub die extension hat nix gemeldet." Der Briefkasten bestätigte es: keine
 * einzige Netflix-Meldung.
 *
 * Der Bericht zeigt die Lage: Shaman King (2021), 52 Folgen, eine Staffel, Auftrag
 * `zustand: "erneut"` mit `seit: 2026-09-23T18:45:58Z`, und alle Folgen längst gemeldet. Die
 * Frage, an der der Durchgang hängt, lautet: Gilt eine Folge dann als offen?
 *
 * Geprüft wird mit denselben Funktionen aus `melder.js`, die die Erweiterung benutzt.
 */
const { readFileSync } = require('node:fs')
const { resolve } = require('node:path')
const vm = require('node:vm')

const quelle = readFileSync(resolve(__dirname, 'melder.js'), 'utf8')
const fehler = []
const pruefe = (name, bedingung, gefunden) => {
  if (bedingung) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.log(`  ✗ ${name}${gefunden === undefined ? '' : ` — ${JSON.stringify(gefunden)}`}`)
}

console.log('Wiedervorlage im Durchgang')

const schneide = (name) => new RegExp(`function ${name}\\([^)]*\\) \\{[\\s\\S]*?\\n\\}`).exec(quelle)?.[0] ?? null
const namen = [
  'staffelnGruppiert',
  'staffelnVon',
  'meldungenMerken',
  'anbieterAufteilung',
  'zaehltDurch',
  'meldungAm',
  'listenZustand',
  'folgeZustand',
  'folgenJeStaffel',
  'staffelPerKennung',
  'rechnetInNetflixStaffeln',
  'staffelnDerGruppe',
  'zustandDerFolge',
  'geladeneZustaende',
  'staffelnBereinigen',
  'titelIdFuer',
]
const teile = namen.map((n) => [n, schneide(n)])
const fehlend = teile.filter(([, c]) => !c).map(([n]) => n)
pruefe('alle benötigten Funktionen sind auffindbar', !fehlend.length, fehlend)
const strenge = /const STRENGE = \{[^}]*\}/.exec(quelle)?.[0]
if (fehlend.length || !strenge) {
  console.error('\nOhne die Funktionen prüft der Rest nichts.')
  process.exit(1)
}
const WAHL = readFileSync(resolve(__dirname, 'netflix-staffelwahl.js'), 'utf8')
const CODE = [WAHL, 'const MELDUNGEN = new Map()', strenge, ...teile.map(([, code]) => code)].join('\n\n')

/** Shaman King, wie der Bericht ihn zeigt. */
const SHAMAN = {
  titel: 'Shaman King (2021)',
  asId: 15320,
  staffeln: [
    { nr: 1, name: '', folgen: 52, erste: 1, film: false, id: 119675, offen: true, zustand: 'erneut', seit: '2026-09-23T18:45:58.809Z' },
  ],
}

function zustaende({ meldungen = [], eintrag = SHAMAN, anzahl = 52, roh: folgen } = {}) {
  const roh = folgen ?? Array.from({ length: anzahl }, (_, i) => ({ nummer: i + 1, staffel: 1, seasonId: 's1', videoId: 1000 + i + 1 }))
  const kontext = {
    anbieterStaffeln: {},
    offeneTitel: { '81239555': eintrag },
    stand: { staffel: null },
    DURCHLAUF: { folgen: [], gemeldet: new Set() },
    gemeinteReihe: () => '81239555',
    imPlayer: () => false,
    roh,
    meldungen,
    Number,
    Set,
    Map,
    Math,
    Boolean,
    String,
    Array,
    ergebnis: null,
  }
  vm.createContext(kontext)
  vm.runInContext(
    CODE + "\nDURCHLAUF.folgen = staffelnBereinigen(roh)\nmeldungenMerken('81239555', meldungen)\nergebnis = geladeneZustaende()",
    kontext,
  )
  return kontext.ergebnis
}

const meldung = (nummer, am) => ({ nummer, staffel: 1, staffelBekannt: true, folge: String(1000 + nummer), am })

/* 1. Ohne Meldungen ist alles offen — die Grundlage. */
const ohne = zustaende()
pruefe('ohne Meldungen sind alle 52 Folgen offen', ohne?.length === 52 && ohne.every((z) => z.zustand === 'erneut'), ohne?.[0])

/* 2. Der Fall von heute: jede Folge gemeldet, aber vor der Wiedervorlage. */
const alt = zustaende({ meldungen: Array.from({ length: 52 }, (_, i) => meldung(i + 1, '2026-09-20T12:00:00.000Z')) })
pruefe(
  'Meldungen von vor der Wiedervorlage machen sie nicht zu „gemeldet"',
  alt?.every((z) => z.zustand === 'erneut'),
  alt?.filter((z) => z.zustand !== 'erneut').slice(0, 3),
)

/* 3. Und nach der Wiedervorlage gilt sie als erledigt — sonst liefe der Durchgang endlos. */
const neu = zustaende({ meldungen: Array.from({ length: 52 }, (_, i) => meldung(i + 1, '2026-09-23T20:00:00.000Z')) })
pruefe('Meldungen nach der Wiedervorlage zählen', neu?.every((z) => z.zustand === 'gemeldet'), neu?.filter((z) => z.zustand !== 'gemeldet').slice(0, 3))

/* 4. Ein Datum ohne Uhrzeit darf die Wiedervorlage nicht aushebeln. */
const nurTag = zustaende({ meldungen: Array.from({ length: 52 }, (_, i) => meldung(i + 1, '2026-09-23')) })
pruefe(
  'ein Beleg mit „2026-09-23" gilt nicht als jünger als 18:45 desselben Tages',
  nurTag?.every((z) => z.zustand === 'erneut'),
  nurTag?.filter((z) => z.zustand !== 'erneut').slice(0, 3),
)

/*
  5. Steel Ball Run, 26.12.2026: zwei Staffeln, Netflix zählt durch, Folge 2 bis 12 nach der Wiedervorlage ohne Staffel gemeldet. Worker
  und Bau geben sie keiner Staffel, der Auftrag bleibt offen; also dürfen sie auch hier nicht als gemeldet gelten.
*/
const PHASEN = {
  titel: 'Steel Ball Run',
  laut: 'anbieter',
  staffeln: [
    { nr: 1, folgen: 1, erste: 1, film: false, offen: false, zustand: 'belegt', am: '2026-09-25' },
    { nr: 2, folgen: 11, erste: 2, film: false, offen: true, zustand: 'erneut', seit: '2026-10-09' },
  ],
}
const phase2 = Array.from({ length: 11 }, (_, i) => ({ nummer: i + 2, staffel: 2, seasonId: 's2', videoId: 1002 + i }))
const ohneStaffel = phase2.map((f) => ({ ...meldung(f.nummer, '2026-12-25T17:39:56Z'), staffelBekannt: false }))
const frueher = { ...meldung(2, '2026-09-25T14:59:43Z'), staffel: 2 }
const stand = (meldungen, eintrag = PHASEN) => zustaende({ meldungen, eintrag, roh: phase2 })
const zaehle = (liste, zustand) => liste?.filter((z) => z.zustand === zustand).length
pruefe('mehrere Staffeln: Meldungen ohne Staffel lassen die Wiedervorlage offen', zaehle(stand([frueher, ...ohneStaffel]), 'erneut') === 11, stand([frueher, ...ohneStaffel])?.[1])
pruefe('dieselben Folgen mit Staffel gemeldet: erledigt', zaehle(stand([...ohneStaffel, ...ohneStaffel.map((m) => ({ ...m, staffel: 2, staffelBekannt: true }))]), 'gemeldet') === 11)
pruefe('die Reihenfolge ist egal: später ohne Staffel nimmt nichts weg', zaehle(stand([...ohneStaffel.map((m) => ({ ...m, staffel: 2, staffelBekannt: true })), ...ohneStaffel]), 'gemeldet') === 11)
const eine = { ...PHASEN, staffeln: [{ ...PHASEN.staffeln[1], nr: 1 }] }
pruefe('eine Staffel: Meldungen ohne Staffel zählen weiter', zaehle(stand(ohneStaffel, eine), 'gemeldet') === 11, stand(ohneStaffel, eine)?.[0])
const mitFilm = { ...eine, staffeln: [...eine.staffeln, { nr: 9, folgen: 1, erste: 1, film: true, offen: false, zustand: 'belegt' }] }
pruefe('ein Film daneben ist keine zweite Staffel', zaehle(stand(ohneStaffel, mitFilm), 'gemeldet') === 11, stand(ohneStaffel, mitFilm)?.[0])

/* 6. Was sich der Briefkasten je Folge merkt, und die Auskunft des Dialogs, der nur die Nummer kennt. */
const wahlWelt = {}
new Function('globalThis', WAHL)(wahlWelt)
const { ergaenzt } = wahlWelt.akStaffelWahl
const bekannt = ergaenzt(undefined, { staffel: 2, staffelBekannt: true }, '2026-09-25')
const danach = ergaenzt(bekannt, { staffel: 1, staffelBekannt: false }, '2026-12-25')
pruefe('spätere Meldung ohne Staffel lässt die bekannte Staffel und ihr Datum stehen', danach.staffel === 2 && danach.mit === '2026-09-25' && danach.am === '2026-12-25', danach)
const aelter = ergaenzt(danach, { staffel: 2, staffelBekannt: true }, '2026-09-01')
pruefe('eine ältere Meldung macht kein Datum älter', aelter.am === '2026-12-25' && aelter.mit === '2026-09-25', aelter)
const nieBekannt = ergaenzt(undefined, { staffel: 1, staffelBekannt: false }, '2026-12-25')
pruefe('nur ohne Staffel gemeldet: keine Staffel, kein Datum mit Staffel', nieBekannt.staffel === null && nieBekannt.mit === undefined, nieBekannt)

const dialog = (meldungen, eintrag) => {
  const welt = { anbieterStaffeln: {}, offeneTitel: { 1: eintrag }, zaehltDurch: () => true, meldungen, ergebnis: null }
  vm.createContext(welt)
  const code = [WAHL, 'const MELDUNGEN = new Map()', ...['meldungenMerken', 'meldungAm'].map(schneide)].join('\n\n')
  vm.runInContext(`${code}\nmeldungenMerken('1', meldungen)\nergebnis = meldungAm('1', 2, 3)`, welt)
  return welt.ergebnis
}
const folge3 = ohneStaffel.filter((m) => m.nummer === 3)
pruefe('Dialog, durchgezählt: Nummer ohne Staffel gilt bei zwei Staffeln nicht', dialog(folge3, PHASEN) === undefined, dialog(folge3, PHASEN))
pruefe('Dialog, durchgezählt: bei einer Staffel gilt sie', dialog(folge3, eine) === '2026-12-25T17:39:56Z', dialog(folge3, eine))

console.log('')
if (fehler.length) {
  console.error(`${fehler.length} Zusicherung(en) gerissen.`)
  process.exit(1)
}
console.log('Alle Zusicherungen zur Wiedervorlage halten.')
