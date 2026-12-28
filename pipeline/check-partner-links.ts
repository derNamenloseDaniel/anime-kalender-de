/**
 * Partner-Weiterleitungen: `stripAffiliate` löst das Ziel heraus, das die Adresse selbst nennt, und die Bestandswache `check-partner-links-bestand.ts`
 * lässt keinen weiteren Partner-Rechner durch. Erfundene Adressen, Wegwerf-Ordner.
 * Aufruf: npx tsx pipeline/check-partner-links.ts
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { stripAffiliate } from '../shared/mappings-anbieter.ts'
import { istPartnerLink, main } from './check-partner-links-bestand.ts'

let verletzt = 0
function gleich(name: string, ist: unknown, soll: unknown): void {
  if (ist === soll) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name} — gefunden: ${JSON.stringify(ist)}`)
}

const ZIEL = 'https://www.hugendubel.de/de/dvd/zz_probe-24253073-produkt-details.html'
const TD = 'https://pdt.tradedoubler.com/click?'
const ROH = `${TD}a(2850890)p(249407)product(108906-24253073)ttid(3)url(${encodeURIComponent(ZIEL)})`
/* So stand die Adresse im gebauten Bestand, nachdem `searchParams` sie neu geschrieben hatte. */
const NEU_KODIERT = `${TD}a%282850890%29p%28249407%29product%28108906-24253073%29ttid%283%29url%28${encodeURIComponent(ZIEL)}%29=`
const AWIN = 'https://www.awin1.com/pclick.php?p=43811250931&a=400165&m=14584'

gleich('Tradedoubler: das Ziel aus url(…)', stripAffiliate(ROH), ZIEL)
gleich('… auch neu kodiert aus dem Bestand', stripAffiliate(NEU_KODIERT), ZIEL)
gleich('… ein Ziel mit Klammern bleibt ganz', stripAffiliate(`${TD}a(1)url(${encodeURIComponent('https://shop.example/film_(2001).html')})`), 'https://shop.example/film_(2001).html')
gleich('… das Ziel verliert seine eigene Kennung', stripAffiliate(`${TD}a(1)url(${encodeURIComponent(`${ZIEL}?utm_source=x`)})`), ZIEL)
gleich('… auch mit clk.tradedoubler.com', stripAffiliate(`https://clk.tradedoubler.com/click?p(1)url(${encodeURIComponent(ZIEL)})`), ZIEL)
const ohne = `${TD}a(1)p(2)`
gleich('ohne url(…) wird nichts geraten', stripAffiliate(ohne).includes('tradedoubler'), true)
gleich('kaputte Kodierung wirft nicht', stripAffiliate(`${TD}url(https%3A%2F%2Fx.example%2F%E0%A4%A)`).includes('tradedoubler'), true)
gleich('fremder Rechner mit derselben Form bleibt', stripAffiliate(`https://shop.example/click?url(${encodeURIComponent(ZIEL)})`).includes('shop.example'), true)
gleich('Awin nennt kein Ziel und bleibt', stripAffiliate(AWIN), AWIN)

gleich('Wache: Awin für bücher.de ist offen', istPartnerLink(AWIN), 'offen')
gleich('… Awin für einen anderen Händler ist rot', istPartnerLink('https://www.awin1.com/pclick.php?p=1&a=400165&m=1'), 'partner')
gleich('… Awins andere Weiterleitung ist rot', istPartnerLink('https://www.awin1.com/cread.php?awinmid=14584&m=14584'), 'partner')
gleich('… ein anderer Awin-Rechner ist rot', istPartnerLink('https://awin.com/pclick.php?m=14584'), 'partner')
gleich('… Tradedoubler ist rot', istPartnerLink(ohne), 'partner')
gleich('… ein neues Netz ist rot', istPartnerLink('https://ad.zanox.com/ppc/?1C2'), 'partner')
gleich('… der Händler selbst nicht', istPartnerLink(ZIEL), undefined)
gleich('… ein ähnlicher Name nicht', istPartnerLink('https://notawin1.com/x'), undefined)
gleich('… kein Link', istPartnerLink('http'), undefined)

const wurzel = mkdtempSync(join(tmpdir(), 'partner-links-'))
const alt = { log: console.log, error: console.error }
try {
  const dir = join(wurzel, 'public', 'data')
  mkdirSync(dir, { recursive: true })
  const lauf = (link: string, leer = ''): { code: number; aus: string } => {
    for (const name of ['titles', 'titles-core', 'cartoons', 'animationsfilme', 'ohne-synchro']) writeFileSync(join(dir, `${name}.json`), JSON.stringify(name === leer ? [] : [{ id: 900001 }]))
    writeFileSync(join(dir, 'releases.json'), JSON.stringify([{ titleId: 900002, platformUrl: link }]))
    let aus = ''
    console.log = console.error = (text: unknown) => (aus += `${String(text)}\n`)
    const code = main(wurzel)
    Object.assign(console, alt)
    return { code, aus }
  }
  const gut = lauf(ZIEL)
  gleich('Bestand ohne Partner-Link ist grün', gut.code, 0)
  const awin = lauf(AWIN)
  gleich('… bücher.de bleibt grün, wird aber genannt', awin.code === 0 && awin.aus.includes('1 Adressen bei bücher.de'), true)
  const rot = lauf(ohne)
  gleich('ein Partner-Link am Termin ist rot und nennt den Titel', rot.code === 1 && rot.aus.includes('releases 900002'), true)
  gleich('eine leere Datei ist rot', lauf(ZIEL, 'cartoons').code, 1)
} finally {
  Object.assign(console, alt)
  rmSync(wurzel, { recursive: true, force: true })
}

if (verletzt) {
  console.error(`${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
