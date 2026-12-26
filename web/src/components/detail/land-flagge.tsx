import type { ReactNode } from 'react'

/**
 * Vereinfachte Flaggen (20 × 14) für die Länder hinter der Filtergruppe „USA & Co.“: Die Zeile „Herkunft“ zeigt das belegte Land,
 * nicht die Flagge der Gruppe. Ein Land ohne Zeichnung bekommt keine Flagge;
 * die USA tragen die Flagge der Gruppe (`filter/Flagge.tsx`).
 */
const flaeche = (farbe: string) => <rect width="20" height="14" fill={farbe} />

/** Gleich breite Streifen quer (`h`) oder längs (`v`). */
const streifen = (richtung: 'h' | 'v', ...farben: string[]) =>
  farben.map((farbe, i) =>
    richtung === 'h' ? (
      <rect key={i} y={(14 / farben.length) * i} width="20" height={14 / farben.length + 0.1} fill={farbe} />
    ) : (
      <rect key={i} x={(20 / farben.length) * i} width={20 / farben.length + 0.1} height="14" fill={farbe} />
    ),
  )

/** Skandinavisches Kreuz; `innen` legt ein schmaleres darüber. */
const kreuz = (grund: string, farbe: string, innen?: string) => (
  <>
    {flaeche(grund)}
    <path d="M0 7h20M7 0v14" stroke={farbe} strokeWidth="3" />
    {innen && <path d="M0 7h20M7 0v14" stroke={innen} strokeWidth="1.4" />}
  </>
)

const stern = (x: number, y: number, r: number, farbe: string) => <circle cx={x} cy={y} r={r} fill={farbe} />

/** Das Kreuz der britischen Flagge in ein Feld der Breite `b`. */
const union = (b: number, h: number) => (
  <>
    <rect width={b} height={h} fill="#012169" />
    <path d={`M0 0 ${b} ${h}M${b} 0 0 ${h}`} stroke="#fff" strokeWidth={h / 5} />
    <path d={`M${b / 2} 0v${h}M0 ${h / 2}h${b}`} stroke="#fff" strokeWidth={h / 3} />
    <path d={`M${b / 2} 0v${h}M0 ${h / 2}h${b}`} stroke="#c8102e" strokeWidth={h / 5} />
  </>
)

export const LAND_ZEICHNUNG: Record<string, ReactNode> = {
  DE: streifen('h', '#000', '#dd0000', '#ffce00'),
  FR: streifen('v', '#0055a4', '#fff', '#ef4135'),
  IT: streifen('v', '#009246', '#fff', '#ce2b37'),
  IE: streifen('v', '#169b62', '#fff', '#ff883e'),
  BE: streifen('v', '#000', '#fae042', '#ed2939'),
  RU: streifen('h', '#fff', '#0039a6', '#d52b1e'),
  NL: streifen('h', '#ae1c28', '#fff', '#21468b'),
  LU: streifen('h', '#ed2939', '#fff', '#00a1de'),
  AT: streifen('h', '#c8102e', '#fff', '#c8102e'),
  PL: streifen('h', '#fff', '#dc143c'),
  UA: streifen('h', '#0057b7', '#ffd700'),
  TH: streifen('h', '#a51931', '#f4f5f8', '#2d2a4a', '#2d2a4a', '#f4f5f8', '#a51931'),
  DK: kreuz('#c8102e', '#fff'),
  SE: kreuz('#006aa7', '#fecc00'),
  FI: kreuz('#fff', '#003580'),
  CH: (
    <>
      {flaeche('#da291c')}
      <path d="M10 3v8M6 7h8" stroke="#fff" strokeWidth="2.6" />
    </>
  ),
  GB: union(20, 14),
  AU: (
    <>
      {flaeche('#012169')}
      {union(10, 7)}
      {stern(5, 10.5, 1.5, '#fff')}
      {stern(15, 3, 1, '#fff')}
      {stern(15, 11, 1, '#fff')}
      {stern(17.5, 6.5, 1, '#fff')}
    </>
  ),
  CA: (
    <>
      {flaeche('#fff')}
      <path d="M0 0h5v14H0zM15 0h5v14h-5z" fill="#d80621" />
      <path d="m10 3 1 2 2-.5-.8 3 1.3 1-3 .5.2 2h-1.4l.2-2-3-.5 1.3-1-.8-3 2 .5Z" fill="#d80621" />
    </>
  ),
  ES: (
    <>
      {flaeche('#aa151b')}
      <rect y="3.5" width="20" height="7" fill="#f1bf00" />
    </>
  ),
  IN: (
    <>
      {streifen('h', '#ff9933', '#fff', '#138808')}
      <circle cx="10" cy="7" r="1.7" fill="none" stroke="#000080" strokeWidth="0.8" />
    </>
  ),
  MX: (
    <>
      {streifen('v', '#006847', '#fff', '#ce1126')}
      {stern(10, 7, 1.8, '#8c6a3a')}
    </>
  ),
  AR: (
    <>
      {streifen('h', '#74acdf', '#fff', '#74acdf')}
      {stern(10, 7, 1.6, '#f6b40e')}
    </>
  ),
  EG: (
    <>
      {streifen('h', '#ce1126', '#fff', '#000')}
      {stern(10, 7, 1.6, '#c09300')}
    </>
  ),
  HR: (
    <>
      {streifen('h', '#ff0000', '#fff', '#171796')}
      <path d="M8 4h4v4q-2 3-4 0Z" fill="#ff0000" stroke="#fff" strokeWidth="0.5" />
    </>
  ),
  PH: (
    <>
      {streifen('h', '#0038a8', '#ce1126')}
      <path d="m0 0 9 7-9 7Z" fill="#fff" />
      {stern(3, 7, 1.5, '#fcd116')}
    </>
  ),
  SG: (
    <>
      {streifen('h', '#ed2939', '#fff')}
      {stern(5, 3.5, 2.2, '#fff')}
      {stern(6, 3.5, 2, '#ed2939')}
    </>
  ),
  TR: (
    <>
      {flaeche('#e30a17')}
      {stern(7, 7, 3.5, '#fff')}
      {stern(8, 7, 2.8, '#e30a17')}
      {stern(12.5, 7, 1.3, '#fff')}
    </>
  ),
  BD: (
    <>
      {flaeche('#006a4e')}
      {stern(9, 7, 4, '#f42a41')}
    </>
  ),
  BR: (
    <>
      {flaeche('#009c3b')}
      <path d="M10 1.5 18 7l-8 5.5L2 7Z" fill="#ffdf00" />
      {stern(10, 7, 3, '#002776')}
    </>
  ),
  ZA: (
    <>
      {streifen('h', '#de3831', '#002395')}
      <path d="M0 0 9 7H20M0 14 9 7" fill="none" stroke="#fff" strokeWidth="4.6" />
      <path d="M0 0 9 7H20M0 14 9 7" fill="none" stroke="#007a4d" strokeWidth="3" />
      <path d="m0 2.5 5.5 4.5L0 11.5Z" fill="#000" />
    </>
  ),
  SA: (
    <>
      {flaeche('#006c35')}
      <path d="M5 5h10M6 9.5h8" stroke="#fff" strokeWidth="1.4" />
    </>
  ),
}

export function LandFlagge({ code }: { code: string }) {
  const zeichnung = LAND_ZEICHNUNG[code]
  if (!zeichnung) return null
  return (
    <svg width="20" height="14" viewBox="0 0 20 14" aria-hidden="true" data-land={code} className="shrink-0 rounded-[2px] ring-1 ring-ak-schleier-15">
      {zeichnung}
    </svg>
  )
}
