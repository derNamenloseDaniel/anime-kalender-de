import { providerName } from '../../shared/mappings-anbieter.ts'

/** Anzeigename eines Kanal-Wegs mit Amazon-Adresse: „Aniverse Amazon Channel“ und „aniverse“ heißen „Amazon Prime (Aniverse)“. */
export function amazonKanalName(name: string): string {
  const kanal = / Amazon Channel$/i.test(name) ? providerName(name.replace(/ Amazon Channel$/i, '')) : name
  return `Amazon Prime (${kanal})`
}
