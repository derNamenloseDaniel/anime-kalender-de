#!/usr/bin/env node
/**
 * **Die Seite bedienen** (Issue 7883): lädt die gebaute Seite aus `dist/` (ohne Server, `page.route`) in Breiten 320, 390, 820 und 1280,
 * hell und dunkel, und gibt nur Verstöße aus — Knöpfe ohne Wirkung, Überstand, Überdeckung, Knöpfe neben ihrer Pille, Tippziele unter 44 px, Konsolenfehler,
 * Zurück, Escape, Merken über Neuladen, Kalender-Zeichen, Stelle je Reiter. Teile in `tools/seiten-bedienung/`.
 *
 * Titel mit kommendem TV-Termin laufen jeden Tag zuerst (`tvAuftraege`). Reicht die Zeit nicht für alles, folgt die Scheibe des Tages (`reihenfolge`), und die Ausgabe nennt das Ausgelassene.
 *
 * Aufruf: npx vite build && node tools/seiten-bedienung.mjs [--dist <ordner>] [--titel 40] [--json <datei>] [--nur <Ansicht>]
 * Exit 0 ohne Verstöße, 1 mit Verstößen, 2 wenn nichts geprüft werden konnte.
 */
import { existsSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { laden, neueSeite, starteBrowser, vermerkt } from './seiten-bedienung/seite.mjs'
import { pruefeFilterBleibt } from './seiten-bedienung/filterfenster.mjs'
import { pruefeLayout } from './seiten-bedienung/layout.mjs'
import { bedieneAnsicht } from './seiten-bedienung/bedienen.mjs'
import { titelAus, tvTitelAus } from './seiten-bedienung/titel.mjs'
import { pruefeReiterZurueck } from './seiten-bedienung/reiter-zurueck.mjs'
import { pruefeScrollStelle } from './seiten-bedienung/scroll-stelle.mjs'
import { pruefeEscape, pruefeKalenderZeichen, pruefeMerken, pruefeVerpasstGleich, pruefeZurueck } from './seiten-bedienung/verhalten.mjs'

export const BREITEN = [320, 390, 820, 1280]
const PARALLEL = 6
/** Gesamtbudget 5 Minuten; danach beginnt nichts Neues, der Rest wird gemeldet. */
const BUDGET_MS = 285_000
export const SCHEIBEN = 7

const einstellungenOeffnen = async (seite) => {
  await seite.getByRole('button', { name: /Menü/ }).filter({ visible: true }).first().click()
  await seite.getByRole('button', { name: /Einstellungen/ }).or(seite.getByRole('menuitem', { name: /Einstellungen/ })).filter({ visible: true }).first().click()
}

export const ANSICHTEN = [
  { name: 'Woche', adresse: '#/woche' },
  { name: 'Monat', adresse: '#/monat' },
  { name: 'Saison', adresse: '#/saison' },
  { name: 'Datenbank', adresse: '#/datenbank' },
  { name: 'Suche', adresse: '#/datenbank?q=one%20piece' },
  { name: 'News', adresse: '#/news' },
  { name: 'Verpasst', adresse: '#/verpasst', merkliste: true },
  { name: 'Abo', adresse: '#/abo' },
  { name: 'Einstellungen', adresse: '#/woche', vorbereiten: einstellungenOeffnen },
]

export function argument(name, ersatz) {
  const i = process.argv.indexOf(name)
  return i > 0 ? process.argv[i + 1] : ersatz
}

/** Gleiche Funde über Breiten und Themen zu einer Zeile zusammenfassen. */
export function sammler() {
  const funde = new Map()
  const zaehler = new Map()
  return {
    funde,
    zaehler,
    geprueft(ansicht, breite, n = 1) {
      const k = `${ansicht}|${breite}`
      zaehler.set(k, { geprueft: (zaehler.get(k)?.geprueft ?? 0) + n, funde: zaehler.get(k)?.funde ?? 0 })
    },
    melde(ansicht, breite, liste) {
      for (const f of liste) {
        const k = `${f.art}|${f.text}`
        const e = funde.get(k) ?? { art: f.art, text: f.text, gruppe: f.gruppe, wo: new Set() }
        e.wo.add(`${ansicht} ${breite}`)
        funde.set(k, e)
        const z = zaehler.get(`${ansicht}|${breite}`)
        if (z) z.funde += 1
      }
    },
  }
}

/**
 * Aufträge mit `taeglich` laufen immer als erste. Von den übrigen bildet jeder siebte eine Scheibe; die Scheibe des Tages kommt zuerst, danach alles Übrige in der gewohnten Folge.
 * Schafft jeder Lauf mindestens die Scheibe, ist nach einer Woche jeder Auftrag dran gewesen.
 */
export function reihenfolge(liste, heute) {
  const tag = (Date.parse(heute) / 86_400_000) % SCHEIBEN
  const dran = (_, i) => i % SCHEIBEN === tag
  const uebrige = liste.filter((a) => !a.taeglich)
  return [...liste.filter((a) => a.taeglich), ...uebrige.filter(dran), ...uebrige.filter((a, i) => !dran(a, i))]
}

/** „Woche 1280, Titelpanel 390 ×12“ */
export function nenne(auftraege) {
  const zahl = new Map()
  for (const a of auftraege) zahl.set(`${a.ansicht} ${a.breite}`, (zahl.get(`${a.ansicht} ${a.breite}`) ?? 0) + 1)
  return [...zahl].map(([k, n]) => (n > 1 ? `${k} ×${n}` : k)).join(', ')
}

/** Die Ausgabezeile zum Ausgelassenen; weniger als ein Siebtel begonnen heißt, die Wochen-Zusage hält heute nicht. */
export function zeitAus(anzahl, ausgelassen, offen) {
  const zuWenig = anzahl - ausgelassen.length < Math.ceil(anzahl / SCHEIBEN)
  return `Zeit aus: ${ausgelassen.length} von ${anzahl} Aufträgen nicht begonnen (${nenne(ausgelassen) || '–'}); offen: ${offen.join('; ') || '–'}${zuWenig ? '; Tagesscheibe unvollständig' : ''}`
}

/** Arbeitet die Aufträge mit `PARALLEL` Läufern ab; ein gescheiterter Auftrag wird Fund, nicht Abbruch. Liefert die nicht begonnenen. */
export async function abarbeiten(auftraege, ende, ergebnis) {
  let i = 0
  const ausgelassen = []
  const laeufer = async () => {
    while (i < auftraege.length) {
      const a = auftraege[i++]
      if (Date.now() > ende) { ausgelassen.push(a); continue }
      await a.lauf().catch((e) => ergebnis.melde(a.ansicht, a.breite, [{ art: 'Werkzeug', text: `${a.ansicht}: ${e.message.split('\n')[0]}` }]))
    }
  }
  await Promise.all(Array.from({ length: PARALLEL }, laeufer))
  return ausgelassen
}

const konsole = (fehler) => [...new Set(fehler)].map((t) => ({ art: 'Konsole', text: t.slice(0, 160) }))

async function mitSeite({ browser, dist }, breite, thema, speicher, tun) {
  const s = await neueSeite(browser, { dist, breite, thema, speicher })
  try {
    await tun(s.seite, s.fehler)
  } finally {
    await s.kontext.close()
  }
}

function layoutAuftrag(umfeld, ergebnis, { name, adresse, vorbereiten, merkliste }, breite, thema) {
  return {
    ansicht: name,
    breite,
    lauf: () =>
      mitSeite(umfeld, breite, thema, merkliste ? umfeld.merkliste : undefined, async (seite, fehler) => {
        await laden(seite, adresse)
        if (vorbereiten) await vorbereiten(seite)
        ergebnis.geprueft(name, breite)
        ergebnis.melde(name, breite, [...(await pruefeLayout(seite, breite < 1024 && thema === 'light')), ...konsole(fehler)])
      }),
  }
}

/** Ein Titel: Layout je Reiter. */
function panelAuftrag(umfeld, ergebnis, titel, breite, thema) {
  return {
    ansicht: 'Titelpanel',
    breite,
    lauf: () =>
      mitSeite(umfeld, breite, thema, undefined, async (seite, fehler) => {
        await laden(seite, `#/datenbank?t=${titel.id}`)
        if (!(await seite.locator('[data-panel="titel"]').count())) return ergebnis.melde('Titelpanel', breite, [{ art: 'Werkzeug', text: `Titel ${titel.id} (${titel.gruppe}) öffnet kein Panel` }])
        ergebnis.geprueft('Titelpanel', breite)
        if (titel.gruppe === 'tv' && !(await seite.locator('[data-tv-karte]').count())) ergebnis.melde('Titelpanel', breite, [{ art: 'aus der Pille', text: `Titel ${titel.id}: TV-Termin steht aus, aber keine TV-Karte zu sehen` }])
        /* Trefferflächen hängen nicht vom Thema ab. */
        const tippen = breite < 1024 && thema === 'light'
        const funde = await pruefeLayout(seite, tippen)
        const reiter = seite.locator('[data-panel="titel"] [role="tab"]:visible')
        const zahl = Math.min(await reiter.count(), 6)
        for (let i = 0; i < zahl; i += 1) {
          if ((await reiter.nth(i).getAttribute('aria-selected').catch(() => 'true')) === 'true') continue
          await reiter.nth(i).click({ timeout: 2000 }).catch(vermerkt(`Titel ${titel.id}, Reiter ${i}`))
          await seite.waitForTimeout(150)
          funde.push(...(await pruefeLayout(seite, tippen)))
        }
        ergebnis.melde('Titelpanel', breite, [...funde, ...konsole(fehler)])
      }),
  }
}

function klickAuftrag(umfeld, ergebnis, { name, adresse, vorbereiten, merkliste }, breite) {
  return {
    ansicht: name,
    breite,
    lauf: () =>
      mitSeite(umfeld, breite, 'light', merkliste ? umfeld.merkliste : undefined, async (seite, fehler) => {
        const r = await bedieneAnsicht(seite, adresse, { vorbereiten, ende: umfeld.ende, erledigt: (umfeld.erledigt[breite] ??= new Set()) })
        ergebnis.geprueft(name, breite, r.geprueft)
        ergebnis.melde(name, breite, [...r.funde, ...konsole(fehler)])
        if (r.offen) umfeld.offen.push(`${name} ${breite}: ${r.offen} Elemente`)
      }),
  }
}

function verhaltenAuftraege(umfeld, ergebnis, titel) {
  const einer = (name, breite, tun) => ({
    ansicht: name,
    breite,
    lauf: () => mitSeite(umfeld, breite, 'light', undefined, async (seite) => { ergebnis.geprueft(name, breite); ergebnis.melde(name, breite, await tun(seite)) }),
  })
  const laufend = titel.filter((t) => t.gruppe === 'laufend')
  return [390, 1280].flatMap((breite) => [
    { ...einer('Scroll-Stelle', breite, (s) => pruefeScrollStelle(s)), taeglich: true },
    { ...einer('Reiter und Zurück', breite, (s) => pruefeReiterZurueck(s)), taeglich: true },
    einer('Zurück', breite, (s) => pruefeZurueck(s, ['#/woche', '#/monat', '#/datenbank', '#/news', '#/saison', '#/verpasst'])),
    einer('Escape', breite, (s) => pruefeEscape(s, `#/datenbank?t=${titel[0].id}`)),
    einer('Merken', breite, (s) => pruefeMerken(s, (laufend[0] ?? titel[0]).id)),
    ...laufend.slice(0, 3).map((t) => einer('Kalender-Zeichen', breite, (s) => pruefeKalenderZeichen(s, `#/datenbank?t=${t.id}`, umfeld.heute))),
  ])
}

/** Jeder Titel auf zwei Breiten; reihum kommen alle vier Breiten und beide Themen vor (breite < 1024 hell: Tippziele). */
function panelAuftraege(umfeld, ergebnis, titel) {
  return titel.flatMap((t, j) => [0, 2].map((v) => panelAuftrag(umfeld, ergebnis, t, BREITEN[(j + v) % 4], Math.floor(j / 4) % 2 ? 'dark' : 'light')))
}

/** Jede TV-Karte auf Handy (schmal, üblich) und Rechner; ein Titel mit TV-Termin ohne Karte ist auch ein Fund. */
export function tvAuftraege(umfeld, ergebnis, titel, nur) {
  if (nur && nur !== 'Titelpanel') return []
  return titel.flatMap((t) => [320, 390, 1280].map((b) => panelAuftrag(umfeld, ergebnis, t, b, 'light')))
}

export function auftraege(umfeld, ergebnis, titel, nur) {
  const ansichten = ANSICHTEN.filter((a) => !nur || a.name === nur)
  const panel = !nur || nur === 'Titelpanel'
  const liste = [
    ...BREITEN.flatMap((b) => ['light', 'dark'].flatMap((th) => ansichten.map((a) => layoutAuftrag(umfeld, ergebnis, a, b, th)))),
    ...(nur ? [] : verhaltenAuftraege(umfeld, ergebnis, titel)),
    ...[390, 1280].flatMap((b) => ansichten.map((a) => klickAuftrag(umfeld, ergebnis, a, b))),
    ...(panel ? [390, 1280].flatMap((b) => [...new Map(titel.map((t) => [t.gruppe, t])).values()].map((t) => klickAuftrag(umfeld, ergebnis, { name: 'Titelpanel', adresse: `#/datenbank?t=${t.id}` }, b))) : []),
    ...(panel ? panelAuftraege(umfeld, ergebnis, titel) : []),
  ]
  return liste
}

/** Die Aufträge eines Laufs: zuerst jeden Tag die TV-Karten, dann die Scheibe des Tages und der Rest. */
export function tagesliste(umfeld, ergebnis, titel, tvTitel, nur) {
  return [...tvAuftraege(umfeld, ergebnis, tvTitel, nur), ...reihenfolge(auftraege(umfeld, ergebnis, titel, nur), umfeld.heute)]
}

export function bericht(ergebnis) {
  const rang = ['ohne Wirkung', 'nicht klickbar', 'Konsole', 'Merken', 'Verpasst', 'Scroll-Stelle', 'Zurück', 'Escape', 'Fokus', 'Kalender-Zeichen', 'Überstand', 'aus der Pille', 'verdeckt', 'Tippziel', 'Werkzeug']
  const funde = [...ergebnis.funde.values()].sort((a, b) => rang.indexOf(a.art) - rang.indexOf(b.art) || b.wo.size - a.wo.size)
  return funde.map((f) => `${f.art}: ${f.text} — ${[...f.wo].slice(0, 4).join(', ')}${f.wo.size > 4 ? ` +${f.wo.size - 4}` : ''}`)
}

/** Die Ergebnisdatei (`--json`), wie `seiten-bedienung/issue.mjs` sie liest: `offen` nennt Ansichten mit nicht mehr betätigten Elementen. */
export function ergebnisDatei(ergebnis, { titel, ausgelassen, offen, sekunden }) {
  const funde = [...ergebnis.funde.values()].map((f) => ({ ...f, wo: [...f.wo] }))
  return { funde, zaehler: Object.fromEntries(ergebnis.zaehler), titel, ausgelassen: ausgelassen.length, ausgelassenWas: nenne(ausgelassen), offen, sekunden }
}

async function main() {
  const start = Date.now()
  const dist = path.resolve(argument('--dist', 'dist'))
  if (!existsSync(path.join(dist, 'index.html'))) {
    console.error(`${dist} fehlt: erst npx vite build.`)
    process.exit(2)
  }
  const heute = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date())
  const titel = titelAus(dist, heute, Number(argument('--titel', '40')))
  const browser = await starteBrowser()
  const umfeld = { browser, dist, heute, ende: start + BUDGET_MS, offen: [], erledigt: {}, merkliste: { favorites: JSON.stringify(titel.slice(0, 12).map((t) => t.id)) } }
  const ergebnis = sammler()
  const nur = argument('--nur', '')
  const liste = tagesliste(umfeld, ergebnis, titel, tvTitelAus(dist, heute), nur)
  const ausgelassen = await abarbeiten(liste, umfeld.ende, ergebnis)
  if (!nur) ergebnis.melde('Verpasst', 390, await pruefeVerpasstGleich(browser, dist, titel.map((t) => t.id)))
  /* Täglich, auch wenn die Zeit für die Aufträge aus ist; allein mit `--nur Filterfenster`. */
  if (!nur || nur === 'Filterfenster') {
    ergebnis.geprueft('Filterfenster', 390)
    ergebnis.melde('Filterfenster', 390, await pruefeFilterBleibt(browser, dist))
  }
  await browser.close()
  const zeilen = bericht(ergebnis)
  console.log(zeilen.join('\n'))
  if (ausgelassen.length || umfeld.offen.length) console.log(zeitAus(liste.length, ausgelassen, umfeld.offen))
  const json = argument('--json', '')
  if (json) writeFileSync(json, JSON.stringify(ergebnisDatei(ergebnis, { titel, ausgelassen, offen: umfeld.offen, sekunden: Math.round((Date.now() - start) / 1000) }), null, 1))
  console.error(`${zeilen.length} Verstöße, ${titel.length} Titel, ${Math.round((Date.now() - start) / 1000)} s`)
  if (!ergebnis.zaehler.size) process.exit(2)
  process.exit(zeilen.length || ausgelassen.length ? 1 : 0)
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main()
