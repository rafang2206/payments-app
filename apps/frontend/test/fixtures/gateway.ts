import type { AcceptanceContracts } from '../../src/features/card/paymentTermsApi'

/** Fake merchant contracts, as the app keeps them. */
export const aContracts = (): AcceptanceContracts => ({
  acceptance: {
    token: 'acceptance-token-fake',
    permalink: 'https://payments.example.test/terms.pdf',
  },
  personalData: {
    token: 'personal-data-token-fake',
    permalink: 'https://payments.example.test/personal-data.pdf',
  },
})

/** The backend's `GET /payment-terms` body for `aContracts()`. */
export const paymentTermsBody = () => ({
  endUserPolicy: {
    token: 'acceptance-token-fake',
    permalink: 'https://payments.example.test/terms.pdf',
  },
  personalDataAuth: {
    token: 'personal-data-token-fake',
    permalink: 'https://payments.example.test/personal-data.pdf',
  },
})

/** A throwaway RSA key pair, with the public key as PEM (SPKI). */
export async function rsaKeyPair() {
  const { subtle } = globalThis.crypto
  const keys = await subtle.generateKey(
    {
      name: 'RSA-OAEP',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['encrypt', 'decrypt'],
  )
  const spki = new Uint8Array(await subtle.exportKey('spki', keys.publicKey))
  const base64 = Buffer.from(spki).toString('base64')
  const pem = `-----BEGIN PUBLIC KEY-----\n${base64.match(/.{1,64}/g)!.join('\n')}\n-----END PUBLIC KEY-----\n`
  return { pem, spki, privateKey: keys.privateKey }
}

const fromBase64Url = (part: string) =>
  new Uint8Array(Buffer.from(part, 'base64url'))

/** Decrypts a compact JWE as the gateway would, to check it in tests. */
export async function decryptJwe(jwe: string, privateKey: CryptoKey) {
  const { subtle } = globalThis.crypto
  const [header, wrappedKey, iv, ciphertext, tag] = jwe.split('.')
  const contentKey = await subtle.decrypt(
    { name: 'RSA-OAEP' },
    privateKey,
    fromBase64Url(wrappedKey),
  )
  const aesKey = await subtle.importKey('raw', contentKey, 'AES-GCM', false, [
    'decrypt',
  ])
  const plaintext = await subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: fromBase64Url(iv),
      additionalData: new TextEncoder().encode(header),
      tagLength: 128,
    },
    aesKey,
    new Uint8Array([...fromBase64Url(ciphertext), ...fromBase64Url(tag)]),
  )
  return {
    header: JSON.parse(Buffer.from(header, 'base64url').toString()) as unknown,
    plaintext: new TextDecoder().decode(plaintext),
  }
}
