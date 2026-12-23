/** Gültigkeit des Codes aus der Mail. */
export const CODE_MINUTEN = 30

/**
 * Der achtstellige Code zu einem `restore_token`: aus dem Token gerechnet, also ohne eigene Spalte. Der Token selbst verlässt den Server nicht.
 */
export async function geraetCode(token: string): Promise<string> {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`geraet-code:${token}`)))
  const zahl = hash.slice(0, 6).reduce((summe, byte) => summe * 256 + byte, 0)
  return String(zahl % 100_000_000).padStart(8, '0')
}

/** Lesbar in zwei Vierergruppen; beim Einlösen zählen nur die Ziffern. */
export const codeLesbar = (code: string): string => `${code.slice(0, 4)} ${code.slice(4)}`
