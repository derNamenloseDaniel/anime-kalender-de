#!/usr/bin/env node
/**
 * Die RTL+-Angaben, die nur ein Artikel trägt, als Liste zum Nachsehen (25.12.2026). Entschieden wird nicht hier: aufgenommen ist, was die Seite
 * als unbestätigt zeigt (`gemeldet`, `dubBeleg` „artikel@…“, `shared/anbieter-stand.ts`). Kein Netzabruf; plus.rtl.de wird nie gelesen.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

export const ZIEL = 'daniel-zum-abarbeiten/listen/24-rtlplus-ton.md'
const unbestaetigt = (s) => Boolean(s.gemeldet) || Boolean(s.dubBeleg?.startsWith('artikel@'))
const istRtlWeg = (s) => s.platform === 'rtlplus'
const istKanalWeg = (s) => s.platform === 'primevideo' && s.kanal === 'RTL+'

/** `wege`: RTL+ selbst, `kanal`: der Prime-Kanal „RTL+“, `uebrige`: deutsche RTL+-Wege ohne die Kennzeichnung. */
export function rtlplusTonListe(titles, releases) {
  const zeile = (t, s) => {
    const r = releases.find((x) => x.titleId === t.id && x.platform === s.platform && (s.platform !== 'primevideo' || x.kanal === 'RTL+'))
    return {
      id: t.id,
      titel: t.titleDe ?? t.titleEn ?? t.titleRomaji ?? String(t.id),
      start: r?.schedule?.firstEpisodeDate ?? '',
      link: s.url || r?.platformUrl || '',
      quelle: r?.sources?.[0] ?? '',
    }
  }
  const wege = []
  const kanal = []
  let uebrige = 0
  for (const t of titles) {
    for (const s of t.streams ?? []) {
      if (istRtlWeg(s) && unbestaetigt(s)) wege.push(zeile(t, s))
      else if (istRtlWeg(s) && s.dub === true) uebrige++
      else if (istKanalWeg(s) && unbestaetigt(s)) kanal.push(zeile(t, s))
    }
  }
  const nachTitel = (a, b) => a.titel.localeCompare(b.titel, 'de') || a.id - b.id
  return { wege: wege.sort(nachTitel), kanal: kanal.sort(nachTitel), uebrige }
}

const datum = (iso) => (iso ? iso.split('-').reverse().join('.') : '–')
const tabelle = (zeilen) =>
  zeilen.length
    ? [
        '| Titel | Kennung | Start | Seite | Quelle | Deutsch / kein Deutsch / nicht da |',
        '|---|---|---|---|---|---|',
        ...zeilen.map((z) => `| ${z.titel.replaceAll('|', '/')} | ${z.id} | ${datum(z.start)} | ${z.link ? `[öffnen](${z.link})` : 'Titelseite fehlt'} | ${z.quelle ? `[Artikel](${z.quelle})` : '–'} | |`),
      ]
    : ['Nichts offen.']

export function rtlplusTonText(liste) {
  return [
    '# RTL+: nur laut Artikel',
    '',
    'Je Zeile die Seite öffnen und den Ton melden. Die Liste erzeugt `tools/rtlplus-ton-liste.mjs`.',
    '',
    `Nicht aufgeführt: ${liste.uebrige} weitere RTL+-Wege mit „deutsch“ (Festlegung „RTL+ ist rein deutschsprachig“ oder anderer Beleg).`,
    '',
    `## RTL+ (${liste.wege.length})`,
    '',
    ...tabelle(liste.wege),
    '',
    `## Prime-Video-Kanal RTL+ (${liste.kanal.length})`,
    '',
    ...tabelle(liste.kanal),
    '',
  ].join('\n')
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const wurzel = process.env.AK_ROOT ?? resolve(import.meta.dirname, '..')
  const lies = (datei) => JSON.parse(readFileSync(resolve(wurzel, datei), 'utf8'))
  const liste = rtlplusTonListe(lies('public/data/titles.json'), lies('public/data/releases.json'))
  writeFileSync(resolve(wurzel, ZIEL), rtlplusTonText(liste))
  console.log(`RTL+ nur laut Artikel: ${liste.wege.length} Wege, ${liste.kanal.length} im Prime-Kanal → ${ZIEL}`)
}
