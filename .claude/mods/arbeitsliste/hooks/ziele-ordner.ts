// Ziele-Kasten (Daniel, 20.11.2026): je Ziel ein Ordner `ziele/<n>-<slug>/` mit `plan.md`; Status der Aufgaben nur dort.
// plan.md: `# <Name> — Gesamtplan`, optional `**Kennzahl:** <Wert> — …`, Abschnitte `## Aufgaben` und `## Meilensteine`
// (beide mit `- [status] …`, deshalb nach Abschnitt geparst).
// Zeilen „zuletzt“/„aktiv“ und Kugelfarbe je Ziel (Daniel, 13.12.2026): ziel-status.ts.
import type { ZielPlan, ZielAufgabe, ZielAktiv } from '../types'
import { zielZustand } from './ziel-status'
import type { ZielPr } from './ziel-status'
export type { ZielPlan, ZielAufgabe, ZielAktiv }

const AUFGABE = /^- \[(aktiv|bald|geplant|erledigt)\]\s+(.+?)(?:\s+—\s+(.*))?$/
// Meilensteine nummeriert (Daniel 20.12.2026): `- [erreicht] M3 …`; ohne Nummer zählt die Position.
const MEILENSTEIN = /^- \[(erreicht|in Arbeit|offen)\]\s*(?:M(\d+)\b)?/
const LINK = /\[[^\]]*\]\(([^)\s]+)\)/

// Aufgaben-Link relativ zum Planordner wird absolut, damit der Knopf die Datei öffnen kann.
function aufgabe(m: RegExpExecArray, ordner: string): ZielAufgabe {
  const link = LINK.exec(m[3] ?? '')?.[1]
  const datei = link ? `${ordner}/${link.replace(/^\.\//, '')}` : null
  return { status: m[1] as ZielAufgabe['status'], titel: m[2]!.replace(/\*\*/g, ''), datei }
}

export function leseZielPlan(text: string, ordner: string): ZielPlan {
  const z: ZielPlan = { name: '', kennzahl: null, erreicht: 0, gesamt: 0, meilenstein: 0, aufgaben: [], plan: `${ordner}/plan.md`, zuletzt: null, aktiv: null, status: 'grau' }
  let abschnitt = ''
  for (const zeile of text.split(/\r?\n/)) {
    if (zeile.startsWith('# ') && !z.name) z.name = zeile.slice(2).split(' — ')[0]!.trim()
    else if (zeile.startsWith('## ')) abschnitt = zeile.slice(3).trim()
    else if (zeile.startsWith('**Kennzahl:**') && z.kennzahl === null) z.kennzahl = zeile.slice(13).split(' — ')[0]!.trim()
    else if (abschnitt === 'Aufgaben') {
      const m = AUFGABE.exec(zeile)
      if (m) z.aufgaben.push(aufgabe(m, ordner))
    } else if (abschnitt === 'Meilensteine') {
      const m = MEILENSTEIN.exec(zeile)
      if (!m) continue
      z.gesamt++
      if (m[1] !== 'erreicht') continue
      z.erreicht++
      z.meilenstein = Math.max(z.meilenstein, m[2] ? Number(m[2]) : z.gesamt)
    }
  }
  return z
}

const erste = (z: ZielPlan, status: ZielAufgabe['status']) => z.aufgaben.find(a => a.status === status)

// Knopf unter dem Ziel: erste aktive, sonst erste baldige, sonst erste geplante Aufgabe.
export const naechsteAufgabe = (z: ZielPlan): ZielAufgabe | null => erste(z, 'aktiv') ?? erste(z, 'bald') ?? erste(z, 'geplant') ?? null

// Kugel nach Status (ziel-status.ts): grün Code in 24 h bewegt, gelb nur frische Zeile ohne Code-Bewegung, rot weder noch, grau PR-Daten fehlen (null = dimColor).
const FARBE = { aktiv: 'success', geplant: 'warning', rot: 'error', grau: null } as const
export const kugelFarbe = (z: ZielPlan): 'success' | 'warning' | 'error' | null => FARBE[z.status]

// Neben dem Namen nur die Nummer des zuletzt erreichten Meilensteins (Daniel 20.12.2026: „die prozente hinter zielen
// entfernen“). Die Kennzahl bleibt in plan.md und in `kennzahl` gesammelt, angezeigt wird sie nicht.
export const meilensteinText = (z: ZielPlan): string => (z.gesamt ? `M${z.meilenstein}` : '')

type Dateien = { list: (p: string) => Promise<{ name: string; kind: string }[]>; read: (p: string) => Promise<string> }

// Ordner nach Namen sortiert; ein Ordner ohne lesbares plan.md wird übersprungen, ein fehlender Zielordner ergibt keine Ziele.
// `kontext` (stand.md, PRs mit Ziel-Tag, Uhrzeit) füllt zuletzt, aktiv und Status; ohne ihn bleibt alles grau.
export async function ladeZiele(d: Dateien, wurzel: string, kontext?: { stand: string; prs: ZielPr[] | null; jetzt: number }): Promise<ZielPlan[]> {
  const eintraege = await d.list(wurzel).catch(() => [])
  const ordner = eintraege.filter(e => e.kind === 'dir').map(e => e.name).sort()
  const plaene = await Promise.all(
    ordner.map(n =>
      d.read(`${wurzel}/${n}/plan.md`).then(
        t => {
          const plan = leseZielPlan(t, `${wurzel}/${n}`)
          return kontext ? { ...plan, ...zielZustand(n, kontext) } : plan
        },
        () => null,
      ),
    ),
  )
  return plaene.filter((p): p is ZielPlan => p !== null)
}
