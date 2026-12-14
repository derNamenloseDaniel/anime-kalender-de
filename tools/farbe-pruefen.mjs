#!/usr/bin/env node
/**
 * Farbe prüfen (14.12.2026, Skill `farbdesign`): WCAG-2-Kontrast zweier Hex-Farben und Simulation von
 * Protanopie/Deuteranopie/Tritanopie (Machado et al. 2009, Stärke 1,0, im linearen RGB).
 *
 * Aufruf:
 *   node tools/farbe-pruefen.mjs "#f5c542" "#151922"          Kontrast plus Kontrast unter Farbfehlsichtigkeit
 *   node tools/farbe-pruefen.mjs "#f5c542" "#c9a24a" --paar    Unterscheidbarkeit zweier Farben (Kontrast und Abstand je Sicht)
 *   node tools/farbe-pruefen.mjs "#f5c542" "#151922" --min 3  Exit 1, wenn der Kontrast unter 3 liegt
 */
import { pathToFileURL } from 'node:url'

const rgb = (h) => {
  const t = h.replace('#', '')
  const v = t.length === 3 ? [...t].map((c) => c + c).join('') : t
  if (!/^[0-9a-f]{6}$/i.test(v)) throw new Error(`Kein Hex-Wert: ${h}`)
  return [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16))
}
const linear = (c) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const sRgb = (l) => Math.round(255 * Math.min(1, Math.max(0, l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055)))
/** Relative Luminanz nach WCAG 2.x (Schwelle der Kanäle 0,04045 nach sRGB-Norm; WCAG nennt 0,03928, Unterschied < 0,0001). */
export const luminanz = (c) => 0.2126 * linear(c[0]) + 0.7152 * linear(c[1]) + 0.0722 * linear(c[2])
export function kontrast(a, b) {
  const [x, y] = [luminanz(rgb(a)), luminanz(rgb(b))]
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}
export const SICHTEN = {
  protanopie: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deuteranopie: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  tritanopie: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
}
/** Farbe, wie sie bei der Sicht erscheint (Hex). */
export function simuliere(hex, sicht) {
  const l = rgb(hex).map(linear)
  const m = SICHTEN[sicht]
  return '#' + m.map((z) => sRgb(z[0] * l[0] + z[1] * l[1] + z[2] * l[2]).toString(16).padStart(2, '0')).join('')
}
/** Kontrast je Sicht (normal und die drei Fehlsichtigkeiten). */
export function kontrastJeSicht(a, b) {
  const aus = { normal: kontrast(a, b) }
  for (const s of Object.keys(SICHTEN)) aus[s] = kontrast(simuliere(a, s), simuliere(b, s))
  return aus
}
/** Euklidischer Abstand in OKLab (ΔE_ok × 100): unter ~4 sehen die meisten Menschen zwei Flächen als gleich. */
export function abstandOklab(a, b) {
  const lab = (h) => {
    const [r, g, bl] = rgb(h).map(linear)
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * bl)
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * bl)
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * bl)
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]
  }
  const [p, q] = [lab(a), lab(b)]
  return 100 * Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])
}
export function abstandJeSicht(a, b) {
  const aus = { normal: abstandOklab(a, b) }
  for (const s of Object.keys(SICHTEN)) aus[s] = abstandOklab(simuliere(a, s), simuliere(b, s))
  return aus
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [a, b, ...rest] = process.argv.slice(2)
  if (!a || !b) {
    console.error('Aufruf: node tools/farbe-pruefen.mjs <hex> <hex> [--paar] [--min <Zahl>]')
    process.exit(2)
  }
  const fmt = (o) => Object.entries(o).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(' · ')
  console.log(`Kontrast ${a} / ${b}: ${fmt(kontrastJeSicht(a, b))}`)
  if (rest.includes('--paar')) console.log(`Abstand OKLab×100: ${fmt(abstandJeSicht(a, b))}`)
  const i = rest.indexOf('--min')
  if (i >= 0 && kontrast(a, b) < Number(rest[i + 1])) {
    console.error(`unter ${rest[i + 1]}`)
    process.exit(1)
  }
}
