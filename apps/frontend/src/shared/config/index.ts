import { parseEnv } from './env'

export type { AppEnv } from './env'

/**
 * The validated environment. Importing it fails fast, at startup, if a
 * variable is missing or invalid. Read config only through this module.
 */
export const env = parseEnv(import.meta.env)
