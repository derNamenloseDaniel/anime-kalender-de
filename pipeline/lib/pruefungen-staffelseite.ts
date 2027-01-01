/**
 * Meldungen „nur diese Staffelseite ist gesperrt“ (Prime, 27.12.2026) annehmen: Sie gehen an der Gruppierung und an
 * `wegGiltGanzerAdresse` vorbei, weil dort ein „weg“ an einer Serie mit einer Kennung den ganzen Weg verneint.
 *
 * Geschrieben wird `staffelseiteGesperrt: true` mit der Seite selbst als Adresse (Regeln: `lib/staffelseite-gesperrt.ts`), und nur an
 * Titel, denen genau diese Seite schon gehört. Geraten wird nicht: Prime nennt jede Staffel wie die Serie, und die Staffelnummer von
 * Prime ist nicht unsere. Eine Seite, die niemandem gehört, trägt bei uns keinen Weg; die Meldung wird gezählt verworfen.
 */
import { amazonTitelAdresse } from './amazon-adresse.ts'
import { berlinDatum } from './beleg-fremd-zugeordnet.ts'
import { adressKern, type DubCheck } from './dub-confirmed.ts'
import type { Verworfen } from './meldungen-liegen.ts'
import type { ListenTitel, Pruefung } from './pruefungen-hilfen.ts'
import { mitGesperrten } from './staffelseite-gesperrt.ts'
import { wegWiderspruchtSich } from './weg-entwerten.ts'
import { schluesselAdresse } from './zuordnung.ts'

/** Das Zeichen der Erweiterung in der Notiz (`akPrimeNurStaffelseite`, `extension/prime-region.js`). */
const MARKE = /\bnur-staffelseite=1\b/

export const GRUND_OHNE_TITEL = 'Gesperrte Staffelseite gehört zu keinem Titel'

/** Meint die Meldung nur die Seite, auf der sie entstand? Ein „weg“, das selbst Deutsch nennt, geht den üblichen Weg und bleibt dort liegen. */
export const istStaffelseite = (p: Pruefung): boolean =>
  p.plattform === 'primevideo' && p.befund === 'weg' && p.folge_nr == null && MARKE.test(p.notiz ?? '') && /^[A-Z0-9]{10,26}$/.test(p.seiten_kennung ?? '') && !wegWiderspruchtSich(p)

/** Titel, denen die Seite gehört: Handbelege, Wege des Bestands, die Zuordnung der Rohfolgen. */
function titelDerSeite(seite: string, quellen: { handbelege: DubCheck[]; nachUrl: Map<string, number[]>; zugeordnet: readonly [string, { titleId: number; seite?: string | null }][] }): number[] {
  const adresse = amazonTitelAdresse(seite)
  const kern = adressKern(adresse)
  const ausBelegen = mitGesperrten(quellen.handbelege).filter((c) => c.platform === 'primevideo' && adressKern(c.url) === kern).map((c) => c.anilistId)
  const ausWegen = quellen.nachUrl.get(schluesselAdresse(adresse)) ?? [] // `/dp/` hat denselben Schlüssel
  const ausFolgen = quellen.zugeordnet.filter(([url, z]) => z.seite === seite || adressKern(url) === kern).map(([, z]) => z.titleId)
  return [...new Set([...ausBelegen, ...ausWegen, ...ausFolgen])]
}

/**
 * Der Titel des Auftrags an dessen eigener Adresse (01.01.2027): Die Prüfliste nennt viele Seiten mit Amazons gti, geöffnet wird eine andere
 * Kennung, und die Seite gehörte dann niemandem. Die Erweiterung schickt `titel_id` nur mit, wenn die Seite die des Auftrags ist.
 * Zurück kommt unsere Schreibweise (Weg oder Handbeleg des Titels), nie der Text der Meldung: Er ginge ungeprüft in die Belegdatei.
 */
const auftragsAdresse = (p: Pruefung, liste: ListenTitel[], handbelege: DubCheck[]): string | null => {
  const schluessel = schluesselAdresse(p.url)
  if (p.titel_id == null || schluessel === schluesselAdresse(amazonTitelAdresse(p.seiten_kennung!))) return null
  const wege = liste.find((t) => t.id === p.titel_id)?.streams ?? []
  const belege = handbelege.filter((c) => c.anilistId === p.titel_id)
  return [...wege, ...belege].find((w) => w.platform === 'primevideo' && w.url && schluesselAdresse(w.url) === schluessel)?.url ?? null
}

const zeilenFuer = (id: number, t: ListenTitel | undefined, p: Pruefung, url: string): string[] => {
  const name = t?.titleDe ?? t?.titleEn
  return [
    '',
    `- anilistId: ${id}`,
    ...(name ? [`  title: ${JSON.stringify(name)}`] : []),
    '  platform: primevideo',
    `  url: ${url}`,
    '  staffelseiteGesperrt: true',
    ...(typeof p.staffel === 'number' ? [`  staffel: ${p.staffel}`] : []),
    `  checkedAt: '${berlinDatum(p.gemeldet_am)}'`,
    `  note: ${JSON.stringify(p.notiz)}`,
  ]
}

/** Schreibt die Zeilen der Staffelseiten nach `zeilen`, hakt sie ab und gibt die übrigen Meldungen und die Zahl der Belege zurück. */
export function nimmStaffelseiten(o: {
  pruefungen: Pruefung[]
  liste: ListenTitel[]
  handbelege: DubCheck[]
  nachUrl: Map<string, number[]>
  zugeordnet: readonly [string, { titleId: number; seite?: string | null }][]
  zeilen: string[]
  erledigteIds: Set<number>
  verworfen: Verworfen[]
  heute: string
  log: (text: string) => void
}): { rest: Pruefung[]; geschrieben: number } {
  const seiten = o.pruefungen.filter(istStaffelseite)
  if (!seiten.length) return { rest: o.pruefungen, geschrieben: 0 }
  let geschrieben = 0
  let ohneTitel = 0
  for (const p of seiten) {
    const wege = titelDerSeite(p.seiten_kennung!, o).map((id) => ({ id, url: amazonTitelAdresse(p.seiten_kennung!) }))
    const auftrag = auftragsAdresse(p, o.liste, o.handbelege)
    if (auftrag) wege.push({ id: p.titel_id!, url: auftrag })
    for (const { id, url } of wege) o.zeilen.push(...zeilenFuer(id, o.liste.find((t) => t.id === id), p, url))
    geschrieben += wege.length
    o.erledigteIds.add(p.id)
    if (wege.length) continue
    ohneTitel++
    o.verworfen.push({ id: p.id, url: amazonTitelAdresse(p.seiten_kennung!), plattform: p.plattform, grund: GRUND_OHNE_TITEL, am: o.heute })
  }
  o.log(`${seiten.length} gesperrte Staffelseite(n) gemeldet: ${geschrieben} Beleg(e), ${ohneTitel} ohne Titel verworfen`)
  return { rest: o.pruefungen.filter((p) => !istStaffelseite(p)), geschrieben }
}
