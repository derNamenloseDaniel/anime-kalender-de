/**
 * Wohin die Titel-Links der Newsletter-Mail führen (26.12.2026): auf die Titelseite `/t/<ak>/`, wenn der Titel im Hauptbestand steht (`reihen.json`),
 * sonst auf sein Panel. Titel ohne Synchro (zurückgezogene Ankündigung) und Cartoons haben keine Seite unter ihrer Kennung; ein Link dorthin wäre tot.
 * Geprüft am echten Aufrufer `digestFuer`, HTML und Textfassung: Neuzugang (gemerkt, aus der Reihe), weiterer Anbieter, Neuigkeit.
 */
import { titelZiel } from '../shared/teilen.ts'
import type { NewsEintrag, ReleaseEvent } from '../shared/types.ts'
import { digestFuer, type DigestKontext, type SubscriberRow } from '../worker/src/digest-inhalt.ts'
import { newsBlock, newsText, titelLink } from '../worker/src/mail-abschnitte.ts'
import { digestMail, type NeuMitSynchro } from '../worker/src/templates.ts'

let fehler = 0
function gleich(name: string, ist: unknown, soll: unknown): void {
  if (JSON.stringify(ist) === JSON.stringify(soll)) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`FEHLER: ${name}\n  ist  ${JSON.stringify(ist)}\n  soll ${JSON.stringify(soll)}`)
}

const S = 'https://x.example'
gleich('titelZiel: Seite, sonst Panel; ohne Angabe in der Datenbank', [titelZiel(5, true), titelZiel(5, false), titelZiel(5, false, 'news'), titelZiel(5, true, 'woche')], ['t/5/', '#/datenbank?t=5', '#/news?t=5', 't/5/'])
gleich('titelLink: ein Schrägstrich, mit und ohne ihn am Ende der Basis', [titelLink(`${S}/`, 5, () => true), titelLink(S, 5, () => true), titelLink(`${S}/`, 5)], [`${S}/t/5/`, `${S}/t/5/`, `${S}/#/datenbank?t=5`])

/* Gerade Kennungen stehen im Hauptbestand, ungerade nicht; -900008 ist ein Cartoon. */
const neu = (id: number, franchiseId = id): NeuMitSynchro => ({ id, name: `Neu ${id}`, slug: String(id), seit: '2026-12-20', franchiseId, jahr: 2026 }) as NeuMitSynchro
const anbieter = (id: number) => ({ id, name: `Auch ${id}`, anbieter: 'Netflix', am: '2026-12-20' })
const meldung = (titelId: number) => ({ am: '2026-12-20', titelId, titel: `News ${titelId}`, slug: 'n', meldungen: [{ art: 'angekuendigt', anbieter: 'Netflix', datum: '2027-02-01' }] }) as unknown as NewsEintrag
const kontext: DigestKontext = {
  frequency: 'weekly',
  iso: '2026-12-21',
  until: '2026-12-27',
  window: [],
  alleNeu: [neu(900002), neu(900003), neu(900006, 900002), neu(-900008)],
  reihen: { 900002: { f: 900002, j: 2020 }, 900004: { f: 900004, j: 2020 }, 900006: { f: 900002, j: 2026 } },
  weitereAnbieter: [anbieter(900004), anbieter(900005)],
  kennungen: { umleitung: new Map() },
  news: [meldung(900004), meldung(900007)],
  links: new Map(),
  workerUrl: 'https://w.example',
  siteUrl: `${S}/`,
}
const abo = { id: '1', email: 'a@x.example', frequency: 'weekly', platforms: '', favorites: '900002,900003,900004,900005,-900008', franchise_hinweis: 1, unsub_token: 'u', pref_token: 'p', last_sent_at: '2026-12-14', created_at: '2026-01-01' } as SubscriberRow
const SOLL = [
  `${S}/t/900002/`, `${S}/#/datenbank?t=900003`, `${S}/#/datenbank?t=-900008`, `${S}/t/900006/`,
  `${S}/t/900004/`, `${S}/#/datenbank?t=900005`,
  `${S}/t/900004/`, `${S}/#/datenbank?t=900007`,
].sort()
const linksIn = (text: string, muster: RegExp): string[] => [...text.matchAll(muster)].map((m) => m[1]!).sort()
const mail = digestFuer(abo, kontext)!.mail
/* Eine Neuigkeit trägt im HTML zwei Links auf denselben Titel (Name und „zum Kalender“). */
gleich('digestFuer, HTML: jeder Titel führt auf die Seite, die es gibt', linksIn(mail.html, /<a href="([^"]*(?:\/t\/|[?]t=)[^"]*)"/g), [...SOLL, `${S}/t/900004/`, `${S}/#/datenbank?t=900007`].sort())
gleich('digestFuer, Text: dieselben Ziele', linksIn(mail.text, /^ {2}(https:\/\/x\.example\/\S*(?:t\/|[?]t=)\S+)$/gm), SOLL)

const ohne = digestMail([], 'weekly', `${S}/`, 'u', { neuMitSynchro: [neu(900002)], auchBei: [anbieter(900004)], news: [meldung(900004)] })
gleich('ohne Auskunft (Reihen-Datei nicht abrufbar): überall das Panel', /\/t\/\d/.test(ohne.html + ohne.text), false)
gleich('newsBlock und newsText ohne Auskunft: das Panel', [newsBlock([meldung(900004)], S), newsText([meldung(900004)], S)].map((t) => t.includes(`${S}/#/datenbank?t=900004`)), [true, true])

const termin = { id: 'r@2026-12-21', releaseSlug: 'r', titleId: 900002, name: 'Neu', date: '2026-12-21', releaseType: 'weekly', platform: 'crunchyroll' } as ReleaseEvent
gleich('der Einleitungssatz folgt dem Rhythmus', (['daily', 'weekly'] as const).map((r) => /Das steht [^:]*/.exec(digestMail([termin], r, `${S}/`, 'u').html)?.[0]), ['Das steht heute an', 'Das steht in den nächsten sieben Tagen an'])

if (fehler) process.exit(1)
console.log('Mail-Links: jeder Titel führt auf eine Adresse, die es gibt')
