/** Die Zusammenfassung eines Extraktionslaufs als Markdown – Kommentar am Pull Request und Lauf-Zusammenfassung. */
import type { GespeicherterVorschlag } from './anime2you-bestand.ts'

export interface Verworfen {
  artikelId: string
  titel: string
  /** Welcher Vorschlag des Artikels es war (Titel, Art, Tag). */
  vorschlag: string
  grund: string
}

/** Ein gelesener Artikel ohne Vorschlag: Grund laut Claude (fehlt er: „ohne Grund“) und die Aktionswörter im Text (`aktionsSignal`). */
export interface OhneVorschlag {
  artikelId: string
  titel: string
  grund?: string
  signal: string[]
}

/**
 * **Kein Artikel verschwindet still als „0 Vorschläge“** (Lehre 1082439, 09.12.2026): gezählt nach Grund, „ohne Grund“ mit Kennungen,
 * und jeder Artikel mit Aktionswörtern ohne Vorschlag namentlich — dort fehlte die Art `aktion`.
 */
export function ohneVorschlagZeilen(liste: OhneVorschlag[]): string[] {
  if (!liste.length) return []
  const jeGrund = new Map<string, string[]>()
  for (const a of liste) jeGrund.set(a.grund ?? '', [...(jeGrund.get(a.grund ?? '') ?? []), a.artikelId])
  const ohne = jeGrund.get('') ?? []
  const mitGrund = [...jeGrund].filter(([g]) => g).sort((a, b) => b[1].length - a[1].length).map(([g, ids]) => `${zelle(g)}: ${ids.length}`)
  const zeilen = ['', `### Ohne Vorschlag: ${liste.length}`, `- nach Grund: ${mitGrund.join(', ') || '–'}`]
  if (ohne.length) zeilen.push(`- **ohne Grund: ${ohne.length}** (${ohne.join(', ')}) – Antwortdatei ohne \`grund\``)
  for (const a of liste.filter((x) => x.signal.length)) zeilen.push(`- ⚠ Aktionswörter ohne Vorschlag: ${a.artikelId} „${zelle(a.titel)}“ (${a.signal.join(', ')}) – Art \`aktion\` prüfen`)
  return zeilen
}

export interface LaufErgebnis {
  /** Gelesene Artikel ohne Vorschlag (fehlt bei älteren Aufrufern). */
  ohneVorschlag?: OhneVorschlag[]
  neu: GespeicherterVorschlag[]
  verworfen: Verworfen[]
  /** Artikel, die Claude nicht als gelesen gemeldet hat – sie kommen morgen wieder. */
  ungelesen: string[]
  uebersprungen: number
  /** Artikel, die die Regel statt Claude gelesen hat (Kennungen); fehlt oder leer ohne Router. */
  regel?: string[]
}

const zelle = (s: string | null | undefined): string => (s ?? '–').replace(/[|\r\n[\]]+/g, ' ').trim()

function zeile(v: GespeicherterVorschlag): string {
  const weg = [v.sender ?? v.anbieter, v.plattform ? `(${v.plattform})` : '(nicht im Datenmodell)'].filter(Boolean).join(' ')
  const tag = v.art === 'rhythmus' ? `bis ${v.bis}` : v.datum ? `${v.wochentag}, ${v.datum}` : 'kein Tag'
  const folgen = v.proWoche ? `${v.proWoche[0] === v.proWoche[1] ? v.proWoche[0] : v.proWoche.join('–')} je Woche` : v.folgen
  const hinweise = [...v.warnungen, ...(v.unsicher ? [`unsicher: ${v.unsicher}`] : [])]
  return `| [${zelle(v.artikel)}](${v.quelle}) | ${zelle(v.titel)} | ${v.art} | ${zelle(weg)} | ${tag}${v.uhrzeit ? ` ${v.uhrzeit}` : ''}${v.wochentage ? ` (${zelle(v.wochentage)})` : ''} | ${v.sprache} | ${zelle(folgen)} | „${zelle(v.zitat)}“ | ${zelle(hinweise.join('; '))} |`
}

export function zusammenfassung(e: LaufErgebnis, heute: string): string {
  const kopf = ['| Artikel | Titel | Art | Weg | Tag | Sprache | Folgen | Beleg (wörtlich) | Hinweis |', '|---|---|---|---|---|---|---|---|---|']
  const teile = [
    `## Anime2You-Extraktion ${heute}`,
    '',
    `${e.neu.length} Vorschläge, ${e.verworfen.length} verworfen, ${e.ungelesen.length} Artikel ungelesen (morgen erneut), ${e.uebersprungen} ohne Deutschland-Bezug übersprungen.`,
    'Vorschläge sind keine Termine: Jeder braucht einen Handeintrag mit der Quelle. Wochentag und Uhrzeit vor der Übernahme gegenlesen. Entwurf: npx tsx pipeline/anime2you-entwurf.ts',
  ]
  if (e.regel?.length) teile.push('', `Von der Regel gelesen, Claude hat sie nicht gelesen: ${e.regel.length} (${e.regel.join(', ')}).`)
  if (e.neu.length) teile.push('', ...kopf, ...e.neu.map(zeile))
  const ohneModell = e.neu.filter((v) => v.plattform === null && v.anbieter)
  if (ohneModell.length) teile.push('', `Offen: Anbieter ohne Plattform im Datenmodell – ${[...new Set(ohneModell.map((v) => v.anbieter))].join(', ')}.`)
  teile.push(...ohneVorschlagZeilen(e.ohneVorschlag ?? []))
  if (e.verworfen.length) teile.push('', '### Verworfen', ...e.verworfen.map((v) => `- ${v.artikelId} „${zelle(v.titel)}“, ${zelle(v.vorschlag)}: ${v.grund}`))
  return teile.join('\n')
}
