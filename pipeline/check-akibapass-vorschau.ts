/**
 * Regel „Akibapass-Dub-Vorschau im ausgelieferten Bestand“ (`lib/akibapass-vorschau-bestand.ts`), geprüft an erfundenen Titeln (Kennungen ab 900000)
 * in der Form des echten Falls Banana Fish (09.12.2026). Der Lauf am echten Bestand steht in `check-akibapass-vorschau-bestand.ts`.
 */
import { vorschauBefunde, type VorschauTitel, type VorschauWeg } from './lib/akibapass-vorschau-bestand.ts'

let verletzt = 0
function erwarte(name: string, ist: unknown, soll: unknown): void {
  const ok = JSON.stringify(ist) === JSON.stringify(soll)
  if (!ok) verletzt++
  console.log(`  ${ok ? '✓' : '✖'} ${name}${ok ? '' : ` — erwartet ${JSON.stringify(soll)}, gefunden ${JSON.stringify(ist)}`}`)
}

const VORSCHAU = 'https://www.akibapass.tv/exklusive-dub-previews/videos/serie-a-s1e01-titel-de'
const OHNE_DE = 'https://www.akibapass.tv/exklusive-dub-previews/videos/serie-b-s1e01-titel'
const PRODUKT = 'https://www.akibapass.tv/products/serie-c-omu-season-1'
const titel = (id: number, ...wege: VorschauWeg[]): VorschauTitel => ({ id, watchLinks: wege })
const heil = (o: Partial<VorschauWeg> = {}): VorschauWeg => ({ url: VORSCHAU, nurFolge: 1, zugang: 'kostenlos', dubRanges: [{ from: 1, to: 1, dub: true }], ...o })
const gruende = (t: VorschauTitel[]): string[] => vorschauBefunde(t).map((b) => `${b.titleId}: ${b.grund}`)

// Gegenfälle: so steht Banana Fish heute im Bestand; weitere Wege, die keine Dub-Vorschau sind, bleiben außen.
erwarte('Banana-Fish-Form (kostenlos, eine Folge, deutscher Bereich) ist ohne Befund', gruende([titel(900001, heil())]), [])
erwarte('zwei Vorschau-Folgen am selben Titel, beide heil', gruende([titel(900002, heil(), heil({ url: `${VORSCHAU}2`, nurFolge: 2, dubRanges: [{ from: 2, to: 2, dub: true }] }))]), [])
erwarte('Produktseite im Abo ohne Bereiche gehört nicht zur Regel', gruende([titel(900003, { url: PRODUKT, zugang: 'abo' })]), [])
erwarte('Vorschau-Pfad bei fremdem Host gehört nicht zur Regel', gruende([titel(900004, { url: 'https://akibapassshop.de/exklusive-dub-previews/x-de', zugang: 'abo' })]), [])
erwarte('Titel ohne Wege und Weg ohne Adresse', gruende([{ id: 900005 }, titel(900006, { zugang: 'abo' })]), [])
erwarte('Vorschau ohne -de am Ende braucht keinen deutschen Bereich (Seitentitel unbekannt)', gruende([titel(900007, heil({ url: OHNE_DE, dubRanges: undefined }))]), [])

// Fehlerfälle: je Bedingung einer.
erwarte('Zugang Abo an der Vorschau', gruende([titel(900011, heil({ zugang: 'abo' }))]), ['900011: Zugang „abo“ statt kostenlos'])
erwarte('Zugang fehlt an der Vorschau', gruende([titel(900012, heil({ zugang: undefined }))]), ['900012: Zugang „fehlt“ statt kostenlos'])
erwarte('-de ohne dubRanges (Banana Fish vor dem Fix: Sprache offen)', gruende([titel(900013, heil({ dubRanges: undefined }))]), ['900013: Adresse endet auf -de, aber kein deutscher Bereich (Sprache bliebe offen)'])
erwarte('-de mit Bereich ohne dub:true zählt nicht als deutsch', gruende([titel(900014, heil({ dubRanges: [{ from: 1, to: 1, dub: false }] }))]), ['900014: Adresse endet auf -de, aber kein deutscher Bereich (Sprache bliebe offen)'])
erwarte('Weg zu Folge 1 mit Bereich 1 bis 12 (alte Fehlerzeile: 1 bis Folgenzahl)', gruende([titel(900015, heil({ dubRanges: [{ from: 1, to: 12, dub: true }] }))]), ['900015: Weg zu Folge 1 belegt mehr als diese Folge'])
erwarte('Weg zu Folge 3 mit Bereich der Folge 2', gruende([titel(900016, heil({ nurFolge: 3, dubRanges: [{ from: 2, to: 2, dub: true }] }))]), ['900016: Weg zu Folge 3 belegt mehr als diese Folge'])
erwarte('Bereich nur ab Folge (to zu groß)', gruende([titel(900017, heil({ nurFolge: 2, dubRanges: [{ from: 2, to: 3, dub: true }] }))]), ['900017: Weg zu Folge 2 belegt mehr als diese Folge'])
erwarte('Bereich 1 bis 3 an der Vorschau zu Folge 3 (Anfang falsch, Ende gleich)', gruende([titel(900021, heil({ nurFolge: 3, dubRanges: [{ from: 1, to: 3, dub: true }] }))]), ['900021: Weg zu Folge 3 belegt mehr als diese Folge'])
erwarte('Vorschau ohne -de: Zugang Abo bleibt ein Befund', gruende([titel(900018, heil({ url: OHNE_DE, zugang: 'abo', dubRanges: undefined }))]), ['900018: Zugang „abo“ statt kostenlos'])
erwarte('zwei Fehler an einem Weg, einer am Nachbartitel: drei Zeilen in Reihenfolge', gruende([titel(900019, heil({ zugang: 'abo', dubRanges: undefined }), heil()), titel(900020, heil({ zugang: 'abo' }))]), ['900019: Zugang „abo“ statt kostenlos', '900019: Adresse endet auf -de, aber kein deutscher Bereich (Sprache bliebe offen)', '900020: Zugang „abo“ statt kostenlos'])

erwarte('der Befund nennt die Adresse des Wegs, nicht die des Nachbarwegs', vorschauBefunde([titel(900022, heil(), heil({ url: `${VORSCHAU}2`, zugang: 'abo' }))]).map((b) => b.url), [`${VORSCHAU}2`])

console.log(verletzt ? `\nVERSTÖSSE: ${verletzt}` : '\nalle Fälle ok')
process.exit(verletzt ? 1 : 0)
