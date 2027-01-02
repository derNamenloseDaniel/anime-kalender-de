import { providerName } from '../../shared/mappings-anbieter.ts'

/** Anzeigename eines Kanal-Wegs mit Amazon-Adresse: „Aniverse Amazon Channel“ und „aniverse“ heißen „Amazon Prime (Aniverse)“. */
export function amazonKanalName(name: string): string {
  const kanal = / Amazon Channel$/i.test(name) ? providerName(name.replace(/ Amazon Channel$/i, '')) : name
  return `Amazon Prime (${kanal})`
}

/** Der Kanalname eines Amazon-Kanal-Angebots in der Schreibweise der Wege („ADN“, „aniverse“), sonst `undefined`. */
export function amazonKanal(anbieter: string): string | undefined {
  if (!/ Amazon Channel$/i.test(anbieter)) return undefined
  const name = anbieter.replace(/ Amazon Channel$/i, '')
  if (/^Anime Digital Network$/i.test(name)) return 'ADN'
  /* „RTL+ Max“ ist JustWatchs Name, Amazon nennt denselben Kanal „RTL+“ (`docs/wissen/datensatz/rtl-plus-max-kanalname-02-01-2027.md`). */
  if (/^RTL\+ Max$/i.test(name)) return 'RTL+'
  return /^Aniverse$/i.test(name) ? 'aniverse' : name
}

/** Ist dieses Angebot der Kanal `kanal`? Groß und klein zählt nicht: JustWatch schreibt „ProSieben Fun“, der Termin „ProSieben FUN“. */
export const istAmazonKanal = (anbieter: string, kanal: string): boolean => amazonKanal(anbieter)?.toLowerCase() === kanal.toLowerCase()
