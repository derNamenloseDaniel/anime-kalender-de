/**
 * Disney+-Prüfliste (`dialogOeffnen` und Helfer): Ausgabe gleich vor und nach dem Umbau.
 *
 * Der Treiber öffnet den Dialog der echten `disney-dialog.js` (Abschnitt dialogSchliessen bis dialogOeffnen) in einer Kulisse mit
 * festem DOM, fester Uhr und festem Speicher, klickt danach jedes Klickziel einzeln an und hasht DOM, Aufrufe und Zustand.
 * Der Hash stammt aus `origin/main` vor der Zerlegung (nicht aus dem Umbau selbst); jede Änderung der sichtbaren Liste ändert ihn.
 */
const { createHash } = require('node:crypto')
const GOLDEN = 'fe050c1c466c1b16e3d7c1de6b9fcfdb0209c696cf6fe49696e37c8064f842c9' // 13.12.2026: Zurückgestellte stehen nicht mehr als Zeilen da (vorher a9cf1612…); ohne Zurückgestellte im Speicher war die Ausgabe vor und nach der Änderung gleich (25de3199…)
const { readFileSync } = require('node:fs')
const vm = require('node:vm')
const quelle = readFileSync(`${__dirname}/disney.js`, 'utf8')
/* Die Prüfliste steht seit dem Umbau in `disney-dialog.js` (Rümpfe unverändert, `with`-Welt statt Namen der Seite). */
const dialogQuelle = readFileSync(`${__dirname}/disney-dialog.js`, 'utf8')
const von = dialogQuelle.indexOf('  function dialogSchliessen() {')
const bis = dialogQuelle.indexOf('  globalThis.AK_DISNEY_DIALOG = ')
const region = dialogQuelle.slice(von, bis)
const zurueckBisZeile = quelle.split('\n').find((z) => z.startsWith('  const zurueckBis = '))
const durchgang = readFileSync(`${__dirname}/disney-durchgang.js`, 'utf8')
const JETZT = Date.parse('2026-11-30T10:00:00Z')

class El {
  constructor(tag, log) { this.tag = tag; this.kinder = []; this.style = {}; this.log = log; this.angehaengt = false }
  appendChild(k) { this.kinder.push(k); return k }
  remove() { this.log.push('remove ' + this.tag); this.entfernt = true }
  getBoundingClientRect() { return { top: this.log.oben } }
}
const baum = (e) => {
  const o = { tag: e.tag }
  for (const k of ['href', 'textContent', 'type', 'title', 'disabled', 'entfernt']) if (e[k] !== undefined) o[k] = e[k]
  if (e.style.cssText !== undefined) o.css = e.style.cssText
  if (e.onclick) o.klick = true
  if (e.kinder.length) o.kinder = e.kinder.map(baum)
  return o
}
const alleMitKlick = (e, a = []) => { if (e.onclick) a.push(e); e.kinder.forEach((k) => alleMitKlick(k, a)); return a }

const titel = (n, extra = {}) => ({ id: `id${n}`, url: `https://www.disneyplus.com/browse/entity-${n}`, titel: `Titel ${n}`, staffeln: [{ offen: true, folgen: 12 }, { offen: false, folgen: 3 }], ...extra })
const FAELLE = {
  leer: { alle: [], briefkasten: [], erledigt: [], lauf: 'aus' },
  einfach: { alle: [titel(1), titel(2)], briefkasten: [], erledigt: [], lauf: 'aus' },
  gruen: { alle: [titel(1), titel(2), titel(3)], briefkasten: [[1, [{ staffel: 1, nummer: 1 }, { staffel: 1, nummer: 2 }, { staffel: 2, nummer: 5 }]]], erledigt: [], lauf: 'aus' },
  briefkastenLeereListe: { alle: [titel(1), titel(2)], briefkasten: [[2, []]], erledigt: [], lauf: 'an' },
  erledigtWartet: { alle: [titel(1), titel(2), titel(3)], briefkasten: [[1, [{ staffel: 1, nummer: 1 }]]], erledigt: ['id2', 'id1'], lauf: 'aus' },
  nurErledigt: { alle: [titel(1), titel(2)], briefkasten: [], erledigt: ['id1', 'id2'], lauf: 'laeuft', hoehe: 300, oben: 290 },
  zurueck: { alle: [titel(1), titel(2)], briefkasten: [], erledigt: [], lauf: 'aus', zurueck: { 'https://www.disneyplus.com/browse/entity-1': JETZT - 86400000 }, oben: 20 },
  wiedervorlage: { alle: [titel(1, { seit: '2026-11-01' }), titel(2)], briefkasten: [], erledigt: ['id2'], lauf: 'aus' },
  ohneDurchgang: { alle: [titel(1), titel(2)], briefkasten: [], erledigt: [], lauf: 'keiner', oben: 820 },
  wegFehler: { alle: [titel(1), titel(2)], briefkasten: [], erledigt: [], lauf: 'aus', wegOk: false },
}
const ZAEHL = { dialogAus: 0, hinweis: 0, umschalter: 0, umschalterZeigtErledigte: 0, gruen: 0, wartet: 0, grau: 0, wegOk: 0, wegFehler: 0, durchgangAn: 0, durchgangLaeuft: 0, durchgangAus: 0, zweitesOeffnen: 0, titelKlick: 0, zuKlick: 0, unten16: 0, untenGross: 0 }

async function lauf(name, f, ziel, zweimal) {
  const log = []
  log.oben = f.oben ?? 500
  const speicher = f.zurueck ?? {}
  const zk = { JSON, Math, Date, Intl }
  zk.globalThis = zk
  vm.runInNewContext(durchgang, zk)
  zk.AK_DISNEY_DURCHGANG = f.lauf === 'keiner' ? undefined : { laeuft: () => f.lauf === 'laeuft', beenden: () => log.push('beenden'), starten: () => log.push('starten') }
  const dok = { createElement: (t) => new El(t, log), body: new El('body', log) }
  const ctx = vm.createContext({
    globalThis: zk,
    Math,
    JSON,
    Intl,
    Date: class extends Date { static now() { return JETZT } },
    window: { innerHeight: f.hoehe ?? 800 },
    document: dok,
    localStorage: { getItem: () => JSON.stringify(speicher) },
    disneyKasten: () => new El('kasten', log),
    offeneEintraege: () => f.alle.map((e) => ({ ...e, offen: 1 })),
    istErledigt: (e) => f.erledigt.includes(e.id),
    uhrzeit: () => '12:00',
    naechsteUebernahme: () => 0,
    merkeZiel: (id) => log.push('merkeZiel ' + id),
    nachStaffeln: (g) => 'S' + JSON.stringify(g),
    meldeWeg: async (e) => (log.push('meldeWeg ' + e.id), f.wegOk !== false),
    briefkastenHolen: async () => log.push('briefkastenHolen'),
    zeigeUebersicht: () => log.push('zeigeUebersicht'),
  })
  const start = `let dialog = null\nlet zeigeErledigte = false\nlet zeigeZurueck = false\nlet briefkasten = new Map(${JSON.stringify(f.briefkasten.map(([n, v]) => [`https://www.disneyplus.com/browse/entity-${n}`, v]))})\n${zurueckBisZeile}\n${region}\n`
  vm.runInContext(start, ctx)
  const nimmDialog = () => vm.runInContext('dialog', ctx)
  const bericht = []
  vm.runInContext('dialogOeffnen()', ctx)
  if (zweimal) { vm.runInContext('dialogOeffnen()', ctx); ZAEHL.zweitesOeffnen++ }
  let d = nimmDialog()
  if (!d) ZAEHL.dialogAus++
  else {
    const ziele = alleMitKlick(d)
    const z = ziele[ziel]
    if (z) {
      bericht.push('klick ' + ziel + ' ' + z.tag + ' ' + z.textContent)
      const r = z.onclick({ preventDefault: () => log.push('preventDefault') })
      if (r && r.then) { bericht.push('zwischen ' + JSON.stringify(baum(z))); await r }
    }
  }
  d = nimmDialog()
  bericht.push('dialog ' + JSON.stringify(d ? baum(d) : null))
  bericht.push('body ' + JSON.stringify(baum(dok.body)))
  bericht.push('zeigeErledigte ' + vm.runInContext('zeigeErledigte', ctx))
  bericht.push('log ' + JSON.stringify(log))
  bericht.push('anzahlKlickziele ' + (d ? alleMitKlick(d).length : 0))
  return { text: `== ${name} ziel ${ziel} zweimal ${!!zweimal}\n` + bericht.join('\n'), n: d ? alleMitKlick(d).length : 0, d }
}

function zaehle(r, f) {
  const t = r.text
  if (!r.d) return
  if (t.includes('Übernahme ab')) ZAEHL.hinweis++
  if (t.includes('gemeldet zeigen') || t.includes('gemeldet ausblenden')) ZAEHL.umschalter++
  if (t.includes('gemeldet ausblenden')) ZAEHL.umschalterZeigtErledigte++
  if (t.includes('4ade80')) ZAEHL.gruen++
  if (t.includes('gemeldet, wartet auf Übernahme')) ZAEHL.wartet++
  if (t.includes('opacity:.6') && !t.includes('wartet auf Übernahme')) ZAEHL.grau++
  if (t.includes('meldeWeg') && t.includes('ging nicht')) ZAEHL.wegFehler++
  else if (t.includes('meldeWeg')) ZAEHL.wegOk++
  if (t.includes('alle durchgehen')) ZAEHL.durchgangAn++
  if (t.includes('Durchgang beenden')) ZAEHL.durchgangLaeuft++
  if (!t.includes('alle durchgehen') && !t.includes('Durchgang beenden')) ZAEHL.durchgangAus++
  if (t.includes('merkeZiel')) ZAEHL.titelKlick++
  if (t.includes('bottom:16px')) ZAEHL.unten16++
  else ZAEHL.untenGross++
}

void (async () => {
  let ausgabe = ''
  for (const [name, f] of Object.entries(FAELLE)) {
    const ersterLauf = await lauf(name, f, 99, false)
    const zweiter = await lauf(name, f, 99, true)
    ausgabe += ersterLauf.text + '\n' + zweiter.text + '\n'
    zaehle(ersterLauf, f)
    for (let i = 0; i < ersterLauf.n; i++) {
      const r = await lauf(name, f, i, false)
      zaehle(r, f)
      ausgabe += r.text + '\n'
    }
  }
  const hash = createHash('sha256').update(ausgabe).digest('hex')
  const ausnahmen = ['zuKlick']
  const weichenOk = Object.entries(ZAEHL).every(([k, n]) => ausnahmen.includes(k) || n >= 2)
  const ok = hash === GOLDEN && weichenOk
  console.log(ok ? '  ✓ Disney-Prüfliste: Ausgabe wie vor dem Umbau, jede Weiche mindestens zweimal' : `  ✗ Disney-Prüfliste: ${hash} statt ${GOLDEN}; Zähler ${JSON.stringify(ZAEHL)}`)
  process.exit(ok ? 0 : 1)
})().catch((e) => { console.error('WIRFT', e); process.exit(1) })
