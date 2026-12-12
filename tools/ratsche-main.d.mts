export function wirksamOderNull<T extends object>(eigen: T, pfad: string, optionen?: { cwd: string; env?: NodeJS.ProcessEnv }, melde?: (text: string) => void): T | null
