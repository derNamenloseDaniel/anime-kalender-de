import { useEffect, useState, type RefObject } from 'react'
import { fruehBilder } from './kachel-bild.ts'

/** Zwei Bilder des Browsers später: Dann ist, was geladen war, auch zu sehen. */
function nachDemZeichnen(f: () => void): () => void {
  let marke = requestAnimationFrame(() => (marke = requestAnimationFrame(f)))
  return () => cancelAnimationFrame(marke)
}

/**
 * Ob das erste gemerkte Bild (`KACHEL_BILD_WAHL`; mit `nr` das an dieser Stelle) in `wurzel` zu sehen ist (oder gescheitert oder gar nicht da); `bereit`: Der Bereich steht. Früher als `useKachelBilderFrei`, das in Schritten
 * prüft: Was danach anfragt, liegt noch vor den vollen Dateien in der Leitung und zählt nicht mehr gegen das größte Bild.
 */
export function useBildGezeichnet(wurzel: RefObject<HTMLElement | null>, bereit: boolean, nr = 0): boolean {
  const [gezeichnet, setGezeichnet] = useState(false)
  useEffect(() => {
    if (!bereit || gezeichnet) return
    const bild = fruehBilder(wurzel.current)[nr] as HTMLImageElement | undefined
    let halt = () => {}
    const los = () => (halt = nachDemZeichnen(() => setGezeichnet(true)))
    if (!bild || bild.complete) los()
    else {
      bild.addEventListener('load', los, { once: true })
      bild.addEventListener('error', los, { once: true })
    }
    return () => {
      halt()
      bild?.removeEventListener('load', los)
      bild?.removeEventListener('error', los)
    }
  }, [wurzel, bereit, gezeichnet, nr])
  return gezeichnet
}
