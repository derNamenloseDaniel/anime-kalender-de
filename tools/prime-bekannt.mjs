/**
 * **Welche Prime-Seiten wir kennen** (Daniel, 30.12.2026: „titelseiten die wir nicht kennen sollten entsprechend angezeigt werden“).
 *
 * Die Prüfliste nennt nur offene Seiten. Steht eine Seite nicht darauf, wusste die Erweiterung nicht, ob sie erledigt ist oder uns neu: Beides
 * hieß „Nicht auf der Prüfliste“. Diese Datei nennt zu jeder bekannten Kennung den Titel und unser Urteil zum deutschen Ton.
 *
 *   node tools/prime-bekannt.mjs   schreibt public/data/prime-bekannt.json: { titel: ["<Name>", …], seiten: { "<Kennung>": [<Platz in titel> | -1, <Stand>] } }
 *   Stand: 1 deutsch, 0 kein Deutsch, null Ton offen, "weg" dort läuft nichts, "liegt" gemeldet und noch keinem Titel zugeordnet
 *
 * Eine Seite hat bis zu drei Kennungen (ASIN, lange Kennung, gti). Fehlt eine davon hier, hielte die Erweiterung eine erledigte Seite für neu und
 * ließe sie ein zweites Mal melden. Darum zählen alle Quellen: Wege, Belege samt „Amazon-Seite …“ in ihren Notizen, zugeordnete,
 * liegengebliebene und entfernte Meldungen, die gti-Brücke. Eine frühere Quelle gewinnt gegen eine spätere. Was in keiner steht, fragt die
 * Erweiterung beim Worker nach (`?seite=`), bevor sie eine Seite neu nennt.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import yaml from 'js-yaml'
import { kennung } from './prime-liste-namen.mjs'
import { leseZugeordnet } from '../pipeline/lib/prime-meldung-riegel.ts'

const IN_NOTIZ = /\b(?:Amazon-Seite|Seitenadresse:) ([A-Z0-9]{10,32})\b|\bgti=(amzn1\.dv\.gti\.[0-9a-f-]{36})/g
const IN_GRUND = /\bSeite (?:https:\/\/\S+\/detail\/)?([A-Z0-9]{10,32})\b/

const AMAZON = /^https:\/\/(?:www|watch)\.amazon\.de\//

const urteil = (dub) => (dub === true ? 1 : dub === false ? 0 : null)

/** Was ein Beleg über seine Seite sagt; `undefined`, wenn er kein Urteil trägt. */
const belegStand = (b) => (b.available === false || b.staffelseiteGesperrt ? 'weg' : (urteil(b.dub) ?? undefined))

/** Je Seite der jüngste Beleg mit Urteil; die Seiten eines Belegs sind seine Adresse und die in der Notiz. */
function ausBelegen(belege, namen) {
  const seiten = new Map()
  const jeTag = belege.filter((b) => b?.platform === 'primevideo' && namen.has(b.anilistId)).sort((a, b) => String(a.checkedAt ?? '').localeCompare(String(b.checkedAt ?? '')))
  for (const b of jeTag) {
    const genannt = [...String(b.note ?? '').matchAll(IN_NOTIZ)].map((m) => m[1] ?? m[2])
    for (const k of [kennung(b.url ?? ''), ...genannt]) if (k) seiten.set(k, [namen.get(b.anilistId), belegStand(b) ?? seiten.get(k)?.[1] ?? null])
  }
  return seiten
}

/** Nach der Adresse, nicht nach dem Anbieter: Ein Kanal wie Aniverse steht als eigener Anbieter da und liegt auf derselben Amazon-Seite. */
function ausWegen(titel, namen) {
  const wege = titel.flatMap((t) => (t.streams ?? []).filter((s) => AMAZON.test(s.url ?? '')).map((s) => [kennung(s.url), [namen.get(t.id), urteil(s.dub)]]))
  return new Map(wege.filter(([k]) => k))
}

/** Rohfolgen, die der Zuordner einem Titel gegeben hat: Deutsch, sobald eine Folge es nennt; ohne Angabe bleibt der Ton offen. */
function ausZuordnung(zugeordnet, namen) {
  const seiten = new Map()
  for (const [url, z] of Object.entries(zugeordnet)) {
    if (z.plattform !== 'primevideo' || !namen.has(z.titleId)) continue
    const deutsch = (z.folgen ?? []).some((f) => f.sprachen?.includes('Deutsch'))
    for (const k of [z.seite, z.asin, kennung(url)]) if (k) seiten.set(k, [namen.get(z.titleId), deutsch ? 1 : null])
  }
  return seiten
}

function ausLiegenden(unzugeordnet, liegt) {
  const seiten = unzugeordnet.map((u) => [kennung(u.url ?? ''), [u.titel ?? null, 'liegt']])
  const gruende = Object.keys(liegt).map((grund) => [IN_GRUND.exec(grund)?.[1], [null, 'liegt']])
  return new Map([...gruende, ...seiten].filter(([k]) => k))
}

/** Entfernte Belege: Ohne Folgen entfällt der Weg (`wegEntfaellt`), sonst gehört die Seite zu einem anderen Titel und ist gemeldet. */
const ausEntfernten = (entfernt, namen) =>
  new Map(entfernt.filter((e) => AMAZON.test(e.url ?? '')).map((e) => [kennung(e.url), e.wegEntfaellt ? [namen.get(e.anilistId) ?? null, 'weg'] : [null, 'liegt']]).filter(([k]) => k))

/** Kennt die Brücke zu einer bekannten Seite die andere Kennung (`amazon:<asin klein>` → gti), gilt dort dasselbe. */
function ueberGti(seiten, gti) {
  for (const [schluessel, g] of Object.entries(gti)) {
    const paar = [schluessel.replace(/^amazon:/, '').toUpperCase(), g]
    const bekannt = seiten.get(paar[0]) ?? seiten.get(paar[1])
    if (bekannt) for (const k of paar) if (!seiten.has(k)) seiten.set(k, bekannt)
  }
}

export function bekanntePrimeSeiten({ titel, belege, zugeordnet = {}, unzugeordnet = [], liegt = {}, entfernt = [], gti = {} }) {
  const namen = new Map(titel.map((t) => [t.id, t.titleDe ?? t.titleEn ?? t.titleRomaji ?? String(t.id)]))
  const seiten = new Map()
  for (const quelle of [ausBelegen(belege, namen), ausWegen(titel, namen), ausZuordnung(zugeordnet, namen), ausEntfernten(entfernt, namen), ausLiegenden(unzugeordnet, liegt)]) {
    for (const [k, wert] of quelle) {
      const da = seiten.get(k)
      if (!da) seiten.set(k, wert)
      else if (da[1] === null && typeof wert[1] === 'number') seiten.set(k, [da[0], wert[1]])
    }
  }
  ueberGti(seiten, gti)
  return Object.fromEntries([...seiten].sort(([a], [b]) => (a < b ? -1 : 1)))
}

/** Jeder Name steht einmal in `titel`, die Seiten nennen seinen Platz: halb so groß wie ein Name je Seite. */
export function gepackt(seiten) {
  const titel = [...new Set(Object.values(seiten).map(([name]) => name).filter((name) => name !== null))]
  const platz = new Map(titel.map((name, i) => [name, i]))
  return { titel, seiten: Object.fromEntries(Object.entries(seiten).map(([k, [name, stand]]) => [k, [platz.get(name) ?? -1, stand]])) }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const wurzel = process.env.AK_ROOT ?? resolve(import.meta.dirname, '..')
  const lies = (pfad) => readFileSync(resolve(wurzel, pfad), 'utf8')
  const liesOder = (pfad, leer) => (existsSync(resolve(wurzel, pfad)) ? JSON.parse(lies(pfad)) : leer)
  const seiten = bekanntePrimeSeiten({
    titel: ['titles', 'cartoons', 'animationsfilme'].flatMap((name) => JSON.parse(lies(`public/data/${name}.json`))),
    belege: yaml.load(lies('data/dub-confirmed.yaml')) ?? [],
    zugeordnet: leseZugeordnet(),
    unzugeordnet: liesOder('data/prime-unzugeordnet.json', []),
    liegt: liesOder('data/meldungen-liegen.json', {}).liegt ?? {},
    entfernt: existsSync(resolve(wurzel, 'data/belege-entfernt.yaml')) ? (yaml.load(lies('data/belege-entfernt.yaml')) ?? []) : [],
    gti: liesOder('data/amazon-gti-belegt.json', {}),
  })
  writeFileSync(resolve(wurzel, 'public/data/prime-bekannt.json'), JSON.stringify(gepackt(seiten)) + '\n')
  console.log(`Prime: ${Object.keys(seiten).length} bekannte Seiten`)
}
