export function wirksamOderNull<T extends object>(eigen: T, pfad: string, optionen?: { cwd: string; env?: NodeJS.ProcessEnv }, melde?: (text: string) => void): T | null
/** Exit-Code nach einem null von wirksamOderNull: 3 (nicht prüfbar, Netz) oder 1. */
export function ratscheExit(): number
/** Exit-Code „nicht prüfbar (Netz)“ (tools/netz-exit.mjs). */
export const NETZ_EXIT: number
