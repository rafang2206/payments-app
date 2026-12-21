import '@testing-library/jest-dom'
import { webcrypto } from 'node:crypto'
import { TextDecoder, TextEncoder } from 'node:util'
import { testEnv } from './test/fixtures/env'

// Fake, public-only values for the variables Vite would inject at build time.
Object.assign(process.env, testEnv)

// Browsers have WebCrypto and TextEncoder; jsdom does not, so the card
// encryption is tested with Node's implementations of the same standards.
if (!(globalThis.crypto as Crypto | undefined)?.subtle) {
  Object.defineProperty(globalThis, 'crypto', { value: webcrypto })
}
if (typeof globalThis.TextEncoder === 'undefined') {
  Object.assign(globalThis, { TextEncoder, TextDecoder })
}
