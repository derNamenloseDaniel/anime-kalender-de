/**
 * Zusicherung: **Eine Ankündigung ist keine Beobachtung, und über einen Termin nach dem Kalenderende urteilt nur ein frischer, eindeutiger
 * Katalog** (`pipeline/lib/verpasst-ankuendigung.ts`, Anlass The Vermilion Mask Folge 3, 14.11.2026). Geprüft werden `ohneAnkuendigung`
 * (welche Beobachtungen bleiben) und `darfUrteilen` (Fenster, Frist, 24-Stunden-Grenze, Staffel-Eindeutigkeit) als reine Funktionen
 * mit festen Werten; alle Soll-Werte sind Literale. Läuft in `check:logic`.
 */
import { darfUrteilen, KATALOG_ALTER_MAX_STUNDEN, ohneAnkuendigung, type AngekuendigteFolge } from './lib/verpasst-ankuendigung.ts'

const fehler: string[] = []
let zahl = 0
const pruefe = (name: string, ok: boolean, wert?: unknown) => {
  zahl++
  if (!ok) fehler.push(`${name}: ${JSON.stringify(wert)}`)
}

/* --- ohneAnkuendigung --- */
type Beob = { date: string; episode?: number; quelle?: string }
const beob: Beob[] = [
  { date: '2026-11-14', episode: 3 }, // genau die Ankündigung von S1 → fällt weg
  { date: '2026-11-21', episode: 4 }, // Ankündigung ohne Serienkennung zählt nicht → bleibt
  { date: '2026-11-14', episode: 3, quelle: 'woche' }, // Wochenprogramm → fällt immer weg
  { date: '2026-11-07', episode: 2, quelle: 'katalog' }, // Ankündigung gehört zu S2 → bleibt
  { date: '2026-11-15' }, // ohne Folgennummer → bleibt
  { date: '2026-11-28', episode: 5 }, // gleiche Folge, anderer Tag als die Ankündigung → bleibt
  { date: '2026-12-05', episode: 7 }, // anderer Tag, gleiche Serie, andere Folge als die Ankündigung → bleibt
]
const angekuendigt: AngekuendigteFolge[] = [
  { seriesId: 'S1', episode: 3, date: '2026-11-14' },
  { seriesId: null, episode: 4, date: '2026-11-21' },
  { seriesId: 'S2', episode: 2, date: '2026-11-07' },
  { seriesId: 'S1', episode: 5, date: '2026-11-27' },
  { seriesId: 'S1', episode: 6, date: '2026-12-05' },
]
const tage = (l: Beob[]) => l.map((o) => `${o.date}#${o.episode ?? '-'}`)
pruefe(
  'Serie S1: nur die angekündigte Folge und das Wochenprogramm fallen weg',
  JSON.stringify(tage(ohneAnkuendigung(beob, 'S1', angekuendigt))) === '["2026-11-21#4","2026-11-07#2","2026-11-15#-","2026-11-28#5","2026-12-05#7"]',
  tage(ohneAnkuendigung(beob, 'S1', angekuendigt)),
)
pruefe(
  'Serie S2: ihre Ankündigung nimmt die Folge 2 vom 07.11. heraus, die von S1 bleibt',
  JSON.stringify(tage(ohneAnkuendigung(beob, 'S2', angekuendigt))) === '["2026-11-14#3","2026-11-21#4","2026-11-15#-","2026-11-28#5","2026-12-05#7"]',
  tage(ohneAnkuendigung(beob, 'S2', angekuendigt)),
)
pruefe(
  'ohne Serienkennung: nur das Wochenprogramm fällt weg',
  JSON.stringify(tage(ohneAnkuendigung(beob, undefined, angekuendigt))) === '["2026-11-14#3","2026-11-21#4","2026-11-07#2","2026-11-15#-","2026-11-28#5","2026-12-05#7"]',
  tage(ohneAnkuendigung(beob, undefined, angekuendigt)),
)
pruefe('keine Ankündigungen: nur das Wochenprogramm fällt weg', ohneAnkuendigung(beob, 'S1', []).length === 6, ohneAnkuendigung(beob, 'S1', []).length)
pruefe('leere Beobachtungen: leer', ohneAnkuendigung([], 'S1', angekuendigt).length === 0)
pruefe(
  'Folge 0 ist eine Folge (nicht „keine Nummer“): die angekündigte Folge 0 fällt weg',
  ohneAnkuendigung([{ date: '2026-11-01', episode: 0 }, { date: '2026-11-02', episode: 0 }], 'S3', [{ seriesId: 'S3', episode: 0, date: '2026-11-01' }]).length === 1,
)
pruefe('das Ergebnis behält die Eingabeobjekte (kein Umbau)', ohneAnkuendigung(beob, 'S1', angekuendigt)[0] === beob[1])

/* --- darfUrteilen: Fenster des Simulcast-Kalenders 01.09. bis 21.10.2026, danach Katalog --- */
const fenster = { von: '2026-09-01', bis: '2026-10-21' }
const FRIST = new Date('2026-10-25T10:00:00Z')
const katalog = (aus: Partial<{ frist: Date; jetzt: Date; geholtAm: string | undefined; staffelEindeutig: boolean }> = {}) => ({
  frist: FRIST,
  jetzt: new Date('2026-10-26T09:00:00Z'), // 23 h nach der Frist
  geholtAm: '2026-10-26T08:00:00Z', // 1 h vor jetzt, 22 h nach der Frist
  staffelEindeutig: true,
  ...aus,
})
const darf = (date: string, k = katalog()) => darfUrteilen({ date }, fenster, k)
pruefe('vor dem Fenster: nie', darf('2026-08-31') === false && darf('2026-08-31', katalog()) === false, darf('2026-08-31'))
pruefe('erster Fenstertag: ja, auch ohne Katalog', darfUrteilen({ date: '2026-09-01' }, fenster, katalog({ geholtAm: undefined, staffelEindeutig: false })) === true)
pruefe('letzter Fenstertag: ja, auch ohne Katalog', darfUrteilen({ date: '2026-10-21' }, fenster, katalog({ geholtAm: undefined, staffelEindeutig: false })) === true)
pruefe('Tag nach dem Fenster, Katalog frisch und eindeutig: ja', darf('2026-10-22') === true)
pruefe('Tag nach dem Fenster, Staffel nicht eindeutig: nein', darf('2026-10-22', katalog({ staffelEindeutig: false })) === false)
pruefe('Tag nach dem Fenster, Katalog nie geholt: nein', darf('2026-10-22', katalog({ geholtAm: undefined })) === false)
pruefe('Katalog genau zur Frist geholt: ja', darf('2026-10-22', katalog({ geholtAm: '2026-10-25T10:00:00Z', jetzt: new Date('2026-10-25T11:00:00Z') })) === true)
pruefe('Katalog eine Sekunde vor der Frist geholt: nein', darf('2026-10-22', katalog({ geholtAm: '2026-10-25T09:59:59Z', jetzt: new Date('2026-10-25T11:00:00Z') })) === false)
pruefe('Katalog-Zeitstempel unlesbar: nein', darf('2026-10-22', katalog({ geholtAm: 'gestern' })) === false)
pruefe('genau 24 h nach der Frist: ja', darf('2026-10-22', katalog({ jetzt: new Date('2026-10-26T10:00:00Z') })) === true)
pruefe('24 h und eine Sekunde nach der Frist: nein', darf('2026-10-22', katalog({ jetzt: new Date('2026-10-26T10:00:01Z') })) === false)
/* Höchstalter des Katalogstands: Fiel der Abruf aus, liegt der letzte festgeschriebene Stand in der Datei (bis zu einen Tag alt). */
const ALTER = KATALOG_ALTER_MAX_STUNDEN * 36e5
const ab = (geholt: string, nachMs: number) => katalog({ geholtAm: geholt, jetzt: new Date(Date.parse(geholt) + nachMs) })
pruefe('Katalogstand genau am Höchstalter: ja', darf('2026-10-22', ab('2026-10-25T12:00:00Z', ALTER)) === true)
pruefe('Katalogstand eine Sekunde über dem Höchstalter: nein', darf('2026-10-22', ab('2026-10-25T12:00:00Z', ALTER + 1000)) === false)
pruefe('Abruf ausgefallen: Stand nach der Frist, aber 20 h alt, Frist 22 h her: nein', darf('2026-10-22', katalog({ geholtAm: '2026-10-25T11:00:00Z', jetzt: new Date('2026-10-26T07:00:00Z') })) === false)
pruefe('Höchstalter drei Stunden', KATALOG_ALTER_MAX_STUNDEN === 3, KATALOG_ALTER_MAX_STUNDEN)
pruefe('Fenstergrenze gilt vor der Katalogregel: letzter Fenstertag trotz uralter Frist ja', darfUrteilen({ date: '2026-10-21' }, fenster, katalog({ jetzt: new Date('2027-01-01T00:00:00Z') })) === true)

if (fehler.length) {
  console.error(`check-verpasst-ankuendigung: ${fehler.join('; ')}`)
  process.exit(1)
}
console.log(`check-verpasst-ankuendigung: ${zahl} Zusicherungen grün, Ankündigungen und Wochenprogramm bestätigen keinen Termin, der Katalog urteilt nur frisch (24 h) und eindeutig.`)
