/**
 * Typed access to the build-time environment. Everything here ends up in the
 * public JavaScript bundle, so it must never hold a secret: the payment
 * gateway's public key is the only gateway key allowed in the frontend.
 */
export interface AppEnv {
  /** Base URL of this project's backend API. */
  apiUrl: string
  /** Base URL of the payment gateway's sandbox API (card tokenization). */
  paymentApiUrl: string
  /** Sandbox public key of the payment gateway. */
  paymentPublicKey: string
}

export type RawEnv = Partial<Record<string, string | boolean | undefined>>

export class InvalidEnvError extends Error {
  constructor(readonly problems: Array<string>) {
    super(`Invalid environment:\n- ${problems.join('\n- ')}`)
    this.name = 'InvalidEnvError'
  }
}

type Check = (value: string) => string | null

const isUrl =
  (protocols: Array<string>): Check =>
  (value) => {
    let url: URL
    try {
      url = new URL(value)
    } catch {
      return 'must be a valid URL'
    }
    return protocols.includes(url.protocol)
      ? null
      : `must use ${protocols.join(' or ')}`
  }

const isSandboxPublicKey: Check = (value) => {
  if (!value.startsWith('pub_')) return 'must start with "pub_"'
  if (value.includes('_prod_')) {
    return 'production keys are not allowed; use the sandbox key'
  }
  return null
}

const rules = {
  VITE_API_URL: isUrl(['http:', 'https:']),
  VITE_PAYMENT_API_URL: isUrl(['https:']),
  VITE_PAYMENT_PUBLIC_KEY: isSandboxPublicKey,
} satisfies Record<string, Check>

/** Validates the raw variables and maps them to `AppEnv`, or throws. */
export function parseEnv(raw: RawEnv): AppEnv {
  const problems: Array<string> = []
  const values: Partial<Record<keyof typeof rules, string>> = {}

  for (const [name, check] of Object.entries(rules) as Array<
    [keyof typeof rules, Check]
  >) {
    const value = raw[name]
    if (typeof value !== 'string' || value.trim() === '') {
      problems.push(`${name} is required`)
      continue
    }
    const problem = check(value.trim())
    if (problem) problems.push(`${name} ${problem}`)
    else values[name] = value.trim()
  }

  if (problems.length > 0) throw new InvalidEnvError(problems)

  return {
    apiUrl: values.VITE_API_URL!.replace(/\/+$/, ''),
    paymentApiUrl: values.VITE_PAYMENT_API_URL!.replace(/\/+$/, ''),
    paymentPublicKey: values.VITE_PAYMENT_PUBLIC_KEY!,
  }
}
