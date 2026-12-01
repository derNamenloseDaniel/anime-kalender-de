/**
 * Bilanz der Erstveröffentlichungen gegen die Synchro-Prüfungen in `dub-confirmed.yaml` (`check:handbelege`). Rechnet bewusst ohne
 * `istErstausgabe`: ein Termin mit `erstausgabe`, zu dem eine Prüfung ab dem Katalogtag keinen deutschen Ton fand, widerlegt die Marke
 * (Bleach „The Calamity“, Disney+ 25.07.2026: am 20.08. „nur mit Untertiteln“).
 */
type Zeile = { anilistId: number; platform: string; dub?: boolean; checkedAt?: unknown }
type Termin = { slug: string; titleId: number; platform: string; erstausgabe?: boolean; schedule: { firstEpisodeDate: string } }

export type ErstausgabeBilanz = { gesamt: number; jaAmTag: number; ohnePruefungAmTag: number; neinAbTag: string[] }

const tagVon = (d: unknown): string => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d ?? ''))
const tagDanach = (iso: string): string => new Date(Date.parse(`${iso}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10)

export function erstausgabeBilanz(termine: readonly Termin[], zeilen: readonly Zeile[]): ErstausgabeBilanz {
  const bilanz: ErstausgabeBilanz = { gesamt: 0, jaAmTag: 0, ohnePruefungAmTag: 0, neinAbTag: [] }
  for (const r of termine) {
    if (!r.erstausgabe) continue
    bilanz.gesamt++
    const tag = r.schedule.firstEpisodeDate
    const eigene = zeilen.filter((z) => z.anilistId === r.titleId && z.platform === r.platform && typeof z.dub === 'boolean')
    if (eigene.some((z) => z.dub === false && tagVon(z.checkedAt) >= tag)) bilanz.neinAbTag.push(r.slug)
    else if (eigene.some((z) => z.dub === true && tagVon(z.checkedAt) >= tag && tagVon(z.checkedAt) <= tagDanach(tag))) bilanz.jaAmTag++
    else bilanz.ohnePruefungAmTag++
  }
  return bilanz
}
